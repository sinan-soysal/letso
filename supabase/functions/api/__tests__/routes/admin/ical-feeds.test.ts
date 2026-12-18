import { describe, it, expect, vi, beforeEach, afterAll } from 'vitest';
import { Hono } from 'hono';
import { createMockDb } from '../../../../__tests__/helpers/mock-db.ts';

const mocks = { db: createMockDb() };

vi.mock('../../../lib/db.ts', () => ({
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

const originalFetch = globalThis.fetch;

function makeSelectResolving(rows: unknown[]) {
  const p = Promise.resolve(rows);
  const ch = {
    from: vi.fn(() => ch),
    where: vi.fn(() => ch),
    innerJoin: vi.fn(() => ch),
    limit: vi.fn(() => ch),
    orderBy: vi.fn(() => ch),
    then: p.then.bind(p),
  };
  return ch;
}

async function createApp() {
  const { adminIcalFeedsRouter } = await import('../../../routes/admin/ical-feeds.ts');
  const app = new Hono();
  app.use('*', (c, next) => {
    c.set('user', { id: 'user-1', email: 'host@example.com', role: 'host', tenantId: 'tenant-1' });
    return next();
  });
  app.route('/', adminIcalFeedsRouter);
  return app;
}

describe('adminIcalFeedsRouter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    globalThis.fetch = vi.fn();
  });

  afterAll(() => {
    globalThis.fetch = originalFetch;
  });

  describe('GET /', () => {
    it('lists ical feeds for the tenant', async () => {
      mocks.db.select.mockReturnValue(
        makeSelectResolving([
          {
            ical_feeds: { id: 'feed-1', unitId: 'unit-1', feedUrl: 'https://example.com/ical' },
            units: { name: 'Suite' },
          },
        ]),
      );

      const app = await createApp();
      const res = await app.request('/');
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(1);
      expect(body[0].unitName).toBe('Suite');
    });

    it('filters by unitId', async () => {
      mocks.db.select.mockReturnValue(makeSelectResolving([]));

      const app = await createApp();
      const res = await app.request('/?unitId=unit-1');
      expect(res.status).toBe(200);
    });

    it('returns empty array when no feeds', async () => {
      mocks.db.select.mockReturnValue(makeSelectResolving([]));

      const app = await createApp();
      const res = await app.request('/');
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual([]);
    });
  });

  describe('POST /', () => {
    it('creates feed after successful fetch test', async () => {
      mocks.db.select.mockReturnValueOnce(
        makeSelectResolving([{ units: { id: 'unit-1' }, properties: { tenantId: 'tenant-1' } }]),
      );
      mocks.db.setInsertReturningSimple([
        { id: 'feed-new', unitId: 'unit-1', feedUrl: 'https://example.com/ical' },
      ]);
      vi.mocked(globalThis.fetch).mockResolvedValue({ ok: true } as Response);

      const app = await createApp();
      const res = await app.request('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ unitId: 'unit-1', feedUrl: 'https://example.com/ical' }),
      });
      expect(res.status).toBe(201);
    });

    it('returns 400 when feed URL fetch fails', async () => {
      mocks.db.select.mockReturnValueOnce(
        makeSelectResolving([{ units: { id: 'unit-1' }, properties: { tenantId: 'tenant-1' } }]),
      );
      vi.mocked(globalThis.fetch).mockResolvedValue({ ok: false, status: 404 } as Response);

      const app = await createApp();
      const res = await app.request('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ unitId: 'unit-1', feedUrl: 'https://example.com/bad' }),
      });
      expect(res.status).toBe(400);
    });

    it('returns 400 when feed URL is unreachable', async () => {
      mocks.db.select.mockReturnValueOnce(
        makeSelectResolving([{ units: { id: 'unit-1' }, properties: { tenantId: 'tenant-1' } }]),
      );
      vi.mocked(globalThis.fetch).mockRejectedValue(new Error('Timeout'));

      const app = await createApp();
      const res = await app.request('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ unitId: 'unit-1', feedUrl: 'https://example.com/timeout' }),
      });
      expect(res.status).toBe(400);
    });

    it('returns 404 when unit not found or not owned', async () => {
      mocks.db.select.mockReturnValueOnce(makeSelectResolving([]));

      const app = await createApp();
      const res = await app.request('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ unitId: 'bad-unit', feedUrl: 'https://example.com/ical' }),
      });
      expect(res.status).toBe(404);
    });
  });

  describe('PUT /:id', () => {
    it('updates feed without re-fetching when url unchanged', async () => {
      mocks.db.select.mockReturnValueOnce(
        makeSelectResolving([
          {
            ical_feeds: { id: 'feed-1', feedUrl: 'https://example.com/ical' },
            units: { id: 'unit-1' },
            properties: { tenantId: 'tenant-1' },
          },
        ]),
      );
      mocks.db.setInsertReturningSimple([{ id: 'feed-1', name: 'Updated Feed' }]);

      const app = await createApp();
      const res = await app.request('/feed-1', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Updated Feed' }),
      });
      expect(res.status).toBe(200);
      expect(vi.mocked(globalThis.fetch)).not.toHaveBeenCalled();
    });

    it('re-fetches feed URL when changed', async () => {
      mocks.db.select.mockReturnValueOnce(
        makeSelectResolving([
          {
            ical_feeds: { id: 'feed-1', feedUrl: 'https://example.com/old' },
            units: { id: 'unit-1' },
            properties: { tenantId: 'tenant-1' },
          },
        ]),
      );
      mocks.db.setInsertReturningSimple([{ id: 'feed-1', feedUrl: 'https://example.com/new' }]);
      vi.mocked(globalThis.fetch).mockResolvedValue({ ok: true } as Response);

      const app = await createApp();
      const res = await app.request('/feed-1', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ feedUrl: 'https://example.com/new' }),
      });
      expect(res.status).toBe(200);
      expect(vi.mocked(globalThis.fetch)).toHaveBeenCalled();
    });

    it('returns 404 when feed not found', async () => {
      mocks.db.select.mockReturnValueOnce(makeSelectResolving([]));

      const app = await createApp();
      const res = await app.request('/nonexistent', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Updated' }),
      });
      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /:id', () => {
    it('deletes feed when found and belongs to tenant', async () => {
      mocks.db.select.mockReturnValueOnce(
        makeSelectResolving([
          {
            ical_feeds: { id: 'feed-1' },
            units: { id: 'unit-1' },
            properties: { tenantId: 'tenant-1' },
          },
        ]),
      );

      const app = await createApp();
      const res = await app.request('/feed-1', { method: 'DELETE' });
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true });
    });

    it('returns 404 when feed not found', async () => {
      mocks.db.select.mockReturnValueOnce(makeSelectResolving([]));

      const app = await createApp();
      const res = await app.request('/nonexistent', { method: 'DELETE' });
      expect(res.status).toBe(404);
    });
  });
});
