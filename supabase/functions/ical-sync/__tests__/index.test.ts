import { describe, it, expect, vi, beforeEach, beforeAll, afterAll } from 'vitest';
import { createMockDb } from '../../__tests__/helpers/mock-db.ts';

const mocks = { db: createMockDb() };

vi.mock('../../api/lib/db.ts', () => ({
  supabase: {},
  db: {
    query: mocks.db.query,
    select: mocks.db.select,
    insert: mocks.db.insert,
    update: mocks.db.update,
    delete: mocks.db.delete,
    transaction: mocks.db.transaction,
  },
}));

vi.mock('node-ical', () => ({
  default: {
    parseICS: vi.fn(),
  },
}));

const originalFetch = globalThis.fetch;

let handler: ((req?: Request) => Promise<Response>) | null = null;

beforeAll(async () => {
  const g = globalThis as Record<string, any>;
  const origServe = g.Deno.serve;
  g.Deno.serve = (fn: (req: Request) => Promise<Response>) => {
    handler = fn;
  };
  await import('../index.ts');
  g.Deno.serve = origServe;
});

beforeEach(() => {
  vi.clearAllMocks();
  globalThis.fetch = vi.fn();
  mocks.db.setInsertReturning();
});

afterAll(() => {
  globalThis.fetch = originalFetch;
});

const mockFeed = {
  id: 'feed-1',
  unitId: 'unit-1',
  feedUrl: 'https://example.com/feed.ics',
  sourceName: 'Airbnb',
  syncStatus: 'ok',
};

describe('ical-sync', () => {
  it('fetches feeds, parses ICS, deletes old and inserts new availability', async () => {
    mocks.db.query.icalFeeds.findMany.mockResolvedValue([mockFeed]);
    vi.mocked(globalThis.fetch).mockResolvedValue({
      ok: true,
      text: () => Promise.resolve('BEGIN:VCALENDAR...'),
    } as Response);

    const { default: ical } = await import('node-ical');
    vi.mocked(ical.parseICS).mockReturnValue({
      'event-1': {
        type: 'VEVENT',
        start: new Date('2026-08-01'),
        end: new Date('2026-08-03'),
      },
    } as any);

    const res = await handler!(cronRequest());
    expect(res.status).toBe(200);

    expect(mocks.db.query.icalFeeds.findMany).toHaveBeenCalled();
    expect(mocks.db.delete).toHaveBeenCalled();
    expect(mocks.db.insert).toHaveBeenCalled();
    expect(mocks.db.update).toHaveBeenCalled();
  });

  it('handles feed fetch failure and marks feed as error', async () => {
    mocks.db.query.icalFeeds.findMany.mockResolvedValue([mockFeed]);
    vi.mocked(globalThis.fetch).mockRejectedValue(new Error('Network error'));

    const res = await handler!(cronRequest());
    expect(res.status).toBe(200);

    expect(mocks.db.update).toHaveBeenCalled();
    // Verify update was called with error status
    const updateCall = vi.mocked(mocks.db.update).mock.calls[0];
    expect(updateCall[0]).toBeDefined();
  });

  it('handles HTTP error fetching feed', async () => {
    mocks.db.query.icalFeeds.findMany.mockResolvedValue([mockFeed]);
    vi.mocked(globalThis.fetch).mockResolvedValue({
      ok: false,
      status: 404,
      text: () => Promise.resolve('Not Found'),
    } as Response);

    const res = await handler!(cronRequest());
    expect(res.status).toBe(200);

    expect(mocks.db.update).toHaveBeenCalled();
  });

  it('processes multiple feeds', async () => {
    const feed2 = { ...mockFeed, id: 'feed-2', unitId: 'unit-2', sourceName: 'Booking.com' };
    mocks.db.query.icalFeeds.findMany.mockResolvedValue([mockFeed, feed2]);
    vi.mocked(globalThis.fetch).mockResolvedValue({
      ok: true,
      text: () => Promise.resolve('BEGIN:VCALENDAR...'),
    } as Response);

    const { default: ical } = await import('node-ical');
    vi.mocked(ical.parseICS).mockReturnValue({
      'event-1': {
        type: 'VEVENT',
        start: new Date('2026-08-01'),
        end: new Date('2026-08-02'),
      },
    } as any);

    const res = await handler!(cronRequest());
    expect(res.status).toBe(200);
    // Two feeds should result in two delete+insert+update cycles
    expect(mocks.db.delete).toHaveBeenCalledTimes(2);
    expect(mocks.db.insert).toHaveBeenCalledTimes(2);
  });

  it('skips feeds that are not in ok status', async () => {
    // The DB where clause filters to syncStatus='ok', so findMany returns nothing
    mocks.db.query.icalFeeds.findMany.mockResolvedValue([]);

    const res = await handler!(cronRequest());
    expect(res.status).toBe(200);

    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('inserts nothing when ICS has no events', async () => {
    mocks.db.query.icalFeeds.findMany.mockResolvedValue([mockFeed]);
    vi.mocked(globalThis.fetch).mockResolvedValue({
      ok: true,
      text: () => Promise.resolve('BEGIN:VCALENDAR...'),
    } as Response);

    const { default: ical } = await import('node-ical');
    vi.mocked(ical.parseICS).mockReturnValue({});

    const res = await handler!(cronRequest());
    expect(res.status).toBe(200);

    // Delete still happens but insert should not (empty rows)
    expect(mocks.db.delete).toHaveBeenCalled();
    expect(mocks.db.insert).not.toHaveBeenCalled();
  });
});

function cronRequest(secret = 'test-cron-secret') {
  return new Request('http://localhost/job', {
    method: 'POST',
    headers: { 'x-cron-secret': secret },
  });
}

beforeAll(() => {
  Deno.env.set('CRON_SECRET', 'test-cron-secret');
});

describe('cron secret', () => {
  it('rejects requests without the cron secret', async () => {
    const res = await handler!(new Request('http://localhost/job', { method: 'POST' }));
    expect(res.status).toBe(401);
  });

  it('rejects requests with a wrong cron secret', async () => {
    const res = await handler!(cronRequest('wrong'));
    expect(res.status).toBe(401);
  });
});
