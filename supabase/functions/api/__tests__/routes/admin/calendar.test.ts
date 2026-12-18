import { describe, it, expect, vi, beforeEach } from 'vitest';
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

function makeSelectResolving(rows: unknown[]) {
  const p = Promise.resolve(rows);
  const ch = {
    from: vi.fn(() => ch),
    where: vi.fn(() => ch),
    innerJoin: vi.fn(() => ch),
    limit: vi.fn(() => ch),
    then: p.then.bind(p),
  };
  return ch;
}

async function createApp() {
  const { adminCalendarRouter } = await import('../../../routes/admin/calendar.ts');
  const app = new Hono();
  app.use('*', (c, next) => {
    c.set('user', { id: 'user-1', email: 'host@example.com', role: 'host', tenantId: 'tenant-1' });
    return next();
  });
  app.route('/', adminCalendarRouter);
  return app;
}

describe('adminCalendarRouter', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('GET /updates', () => {
    it('returns bookings updated since timestamp', async () => {
      mocks.db.query.bookings.findMany.mockResolvedValue([
        { id: 'b-1', updatedAt: new Date(), tenantId: 'tenant-1' },
      ]);

      const app = await createApp();
      const res = await app.request('/updates?since=2026-06-01T00:00:00Z');
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(1);
    });

    it('defaults since to now when not provided', async () => {
      mocks.db.query.bookings.findMany.mockResolvedValue([]);

      const app = await createApp();
      const res = await app.request('/updates');
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual([]);
    });
  });

  describe('GET /blocked-dates', () => {
    it('returns 400 when from or to is missing', async () => {
      const app = await createApp();
      const res1 = await app.request('/blocked-dates');
      expect(res1.status).toBe(400);

      const res2 = await app.request('/blocked-dates?from=2026-08-01');
      expect(res2.status).toBe(400);
    });

    it('returns blocked dates for specific unit', async () => {
      mocks.db.select.mockReturnValue(
        makeSelectResolving([{ unitId: 'unit-1', date: '2026-08-03', status: 'blocked' }]),
      );

      const app = await createApp();
      const res = await app.request('/blocked-dates?from=2026-08-01&to=2026-08-31&unitId=unit-1');
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(1);
    });

    it('fetches unit ids when no unitId provided', async () => {
      mocks.db.select
        .mockReturnValueOnce(makeSelectResolving([{ id: 'unit-1' }, { id: 'unit-2' }]))
        .mockReturnValueOnce(
          makeSelectResolving([{ unitId: 'unit-1', date: '2026-08-03', status: 'blocked' }]),
        );

      const app = await createApp();
      const res = await app.request('/blocked-dates?from=2026-08-01&to=2026-08-31');
      expect(res.status).toBe(200);
    });

    it('returns empty array when no blocked dates', async () => {
      mocks.db.select.mockReturnValue(makeSelectResolving([]));

      const app = await createApp();
      const res = await app.request('/blocked-dates?from=2026-08-01&to=2026-08-31&unitId=unit-1');
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual([]);
    });
  });
});
