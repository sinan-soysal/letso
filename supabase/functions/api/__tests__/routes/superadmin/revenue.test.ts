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
    leftJoin: vi.fn(() => ch),
    where: vi.fn(() => ch),
    groupBy: vi.fn(() => ch),
    orderBy: vi.fn(() => ch),
    then: p.then.bind(p),
  };
  return ch;
}

async function createApp() {
  const { superadminRevenueRouter } = await import('../../../routes/superadmin/revenue.ts');
  const app = new Hono();
  app.route('/', superadminRevenueRouter);
  return app;
}

describe('superadminRevenueRouter', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('GET /', () => {
    it('returns revenue aggregation across all tenants', async () => {
      mocks.db.select.mockReturnValue(
        makeSelectResolving([
          {
            id: 'tenant-1',
            name: 'Seaside Rentals',
            slug: 'seaside',
            platformFeePct: '10',
            status: 'active',
            bookingCount: 5,
            totalRevenue: '2500.00',
            platformFees: '250.00',
          },
          {
            id: 'tenant-2',
            name: 'Other',
            slug: 'other',
            platformFeePct: '5',
            status: 'active',
            bookingCount: 2,
            totalRevenue: '800.00',
            platformFees: '40.00',
          },
        ]),
      );

      const app = await createApp();
      const res = await app.request('/');
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(2);
      expect(body[0].platformFees).toBe('250.00');
      expect(body[0].bookingCount).toBe(5);
    });

    it('returns empty array when no tenants', async () => {
      mocks.db.select.mockReturnValue(makeSelectResolving([]));

      const app = await createApp();
      const res = await app.request('/');
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual([]);
    });
  });
});
