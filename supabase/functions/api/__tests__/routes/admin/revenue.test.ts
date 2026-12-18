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
    leftJoin: vi.fn(() => ch),
    limit: vi.fn(() => ch),
    orderBy: vi.fn(() => ch),
    groupBy: vi.fn(() => ch),
    then: p.then.bind(p),
  };
  return ch;
}

async function createApp() {
  const { adminRevenueRouter } = await import('../../../routes/admin/revenue.ts');
  const app = new Hono();
  app.use('*', (c, next) => {
    c.set('user', { id: 'user-1', email: 'host@example.com', role: 'host', tenantId: 'tenant-1' });
    return next();
  });
  app.route('/', adminRevenueRouter);
  return app;
}

describe('adminRevenueRouter', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('GET /summary', () => {
    it('returns revenue summary with ytd, mtd, occupancy, counts', async () => {
      // 5 calls to db.select: ytd, mtd, counts, units, bookedNights
      let callIndex = 0;
      mocks.db.select.mockImplementation(() => {
        const results = [
          makeSelectResolving([{ total: '5000' }]),
          makeSelectResolving([{ total: '1200' }]),
          makeSelectResolving([{ pending: 3, confirmed: 10, cancelled: 1 }]),
          makeSelectResolving([{ count: 5 }]),
          makeSelectResolving([{ nights: 40 }]),
        ];
        return results[callIndex++];
      });

      const app = await createApp();
      const res = await app.request('/summary');
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.ytd).toBe(5000);
      expect(body.mtd).toBe(1200);
      expect(body.occupancyRate).toBeGreaterThan(0);
      expect(body.counts.confirmed).toBe(10);
    });

    it('handles zero revenue gracefully', async () => {
      let callIndex = 0;
      mocks.db.select.mockImplementation(() => {
        const results = [
          makeSelectResolving([{ total: '0' }]),
          makeSelectResolving([{ total: '0' }]),
          makeSelectResolving([{ pending: 0, confirmed: 0, cancelled: 0 }]),
          makeSelectResolving([{ count: 0 }]),
          makeSelectResolving([{ nights: 0 }]),
        ];
        return results[callIndex++];
      });

      const app = await createApp();
      const res = await app.request('/summary');
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.ytd).toBe(0);
      expect(body.mtd).toBe(0);
      expect(body.occupancyRate).toBe(0);
    });
  });

  describe('GET /monthly', () => {
    it('returns monthly revenue breakdown', async () => {
      mocks.db.select.mockReturnValue(
        makeSelectResolving([
          { month: '2026-01', total: '3000' },
          { month: '2026-02', total: '4000' },
        ]),
      );

      const app = await createApp();
      const res = await app.request('/monthly');
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(2);
    });

    it('returns empty array when no revenue', async () => {
      mocks.db.select.mockReturnValue(makeSelectResolving([]));

      const app = await createApp();
      const res = await app.request('/monthly');
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual([]);
    });
  });

  describe('GET /by-unit', () => {
    it('returns revenue breakdown per unit', async () => {
      mocks.db.select.mockReturnValue(
        makeSelectResolving([
          { unitId: 'unit-1', unitName: 'Suite', total: '2000', nights: 10, count: 2 },
        ]),
      );

      const app = await createApp();
      const res = await app.request('/by-unit');
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(1);
      expect(body[0].unitName).toBe('Suite');
    });

    it('returns empty array when no bookings', async () => {
      mocks.db.select.mockReturnValue(makeSelectResolving([]));

      const app = await createApp();
      const res = await app.request('/by-unit');
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual([]);
    });
  });
});
