import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Hono } from 'hono';
import { createMockDb, makeTenant } from '../../../__tests__/helpers/mock-db.ts';

const mocks = { db: createMockDb() };

const mockCal = {
  createEvent: vi.fn(),
  toString: vi.fn(() => 'BEGIN:VCALENDAR\nEND:VCALENDAR'),
};

vi.mock('ical-generator', () => ({
  default: vi.fn(() => mockCal),
}));

vi.mock('../../lib/db.ts', () => ({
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

async function createApp() {
  const { calendarRouter } = await import('../../routes/calendar.ts');
  const app = new Hono();
  app.use('*', (c, next) => {
    c.set('tenant', makeTenant());
    return next();
  });
  app.route('/', calendarRouter);
  return app;
}

describe('GET /:unitId/ics', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCal.toString.mockReturnValue('BEGIN:VCALENDAR\nEND:VCALENDAR');
  });

  it('returns ICS content for a unit with consecutive booked days', async () => {
    mocks.db.query.availability.findMany.mockResolvedValue([
      { unitId: 'unit-1', date: '2026-07-01', status: 'booked', bookingId: 'booking-1' },
      { unitId: 'unit-1', date: '2026-07-02', status: 'booked', bookingId: 'booking-1' },
      { unitId: 'unit-1', date: '2026-07-03', status: 'booked', bookingId: 'booking-1' },
    ]);

    const app = await createApp();
    const res = await app.request('/unit-1/ics');
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('text/calendar; charset=utf-8');
    expect(mockCal.createEvent).toHaveBeenCalledTimes(1);
    expect(mockCal.createEvent).toHaveBeenCalledWith({
      start: new Date('2026-07-01'),
      end: new Date('2026-07-04'),
      summary: 'Reserved',
    });
  });

  it('handles non-consecutive dates as separate events', async () => {
    mocks.db.query.availability.findMany.mockResolvedValue([
      { unitId: 'unit-1', date: '2026-07-01', status: 'booked', bookingId: 'booking-1' },
      { unitId: 'unit-1', date: '2026-07-03', status: 'booked', bookingId: 'booking-1' },
    ]);

    const app = await createApp();
    const res = await app.request('/unit-1/ics');
    expect(res.status).toBe(200);
    expect(mockCal.createEvent).toHaveBeenCalledTimes(2);
  });

  it('marks blocked dates with Blocked summary', async () => {
    mocks.db.query.availability.findMany.mockResolvedValue([
      { unitId: 'unit-1', date: '2026-08-01', status: 'blocked', bookingId: null },
    ]);

    const app = await createApp();
    await app.request('/unit-1/ics');
    expect(mockCal.createEvent).toHaveBeenCalledWith({
      start: new Date('2026-08-01'),
      end: new Date('2026-08-02'),
      summary: 'Blocked',
    });
  });

  it('returns empty ICS when no booked or blocked days', async () => {
    mocks.db.query.availability.findMany.mockResolvedValue([]);

    const app = await createApp();
    const res = await app.request('/unit-1/ics');
    expect(res.status).toBe(200);
    expect(mockCal.createEvent).not.toHaveBeenCalled();
  });

  it('groups mixed booked and blocked consecutive days separately', async () => {
    mocks.db.query.availability.findMany.mockResolvedValue([
      { unitId: 'unit-1', date: '2026-07-01', status: 'booked', bookingId: 'b1' },
      { unitId: 'unit-1', date: '2026-07-02', status: 'booked', bookingId: 'b1' },
      { unitId: 'unit-1', date: '2026-07-05', status: 'blocked', bookingId: null },
      { unitId: 'unit-1', date: '2026-07-06', status: 'blocked', bookingId: null },
    ]);

    const app = await createApp();
    await app.request('/unit-1/ics');
    expect(mockCal.createEvent).toHaveBeenCalledTimes(2);
    expect(mockCal.createEvent).toHaveBeenCalledWith(
      expect.objectContaining({ summary: 'Reserved' }),
    );
    expect(mockCal.createEvent).toHaveBeenCalledWith(
      expect.objectContaining({ summary: 'Blocked' }),
    );
  });
});
