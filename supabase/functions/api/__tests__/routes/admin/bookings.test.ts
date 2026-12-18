import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Hono } from 'hono';
import { createMockDb, createMockStripe } from '../../../../__tests__/helpers/mock-db.ts';

const mocks = {
  db: createMockDb(),
  stripe: createMockStripe(),
};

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

vi.mock('../../../lib/stripe.ts', () => ({ stripe: mocks.stripe }));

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
  const { adminBookingsRouter } = await import('../../../routes/admin/bookings.ts');
  const app = new Hono();
  app.use('*', (c, next) => {
    c.set('user', { id: 'user-1', email: 'host@example.com', role: 'host', tenantId: 'tenant-1' });
    return next();
  });
  app.route('/', adminBookingsRouter);
  return app;
}

describe('adminBookingsRouter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.db.select.mockReset();
    mocks.db.select.mockImplementation(() => mocks.db.selectChain);
    mocks.db.setTxInsertReturning();
    mocks.db.setTxUpdateReturning();
  });

  describe('GET /', () => {
    it('lists bookings for the tenant', async () => {
      mocks.db.select.mockReturnValue(
        makeSelectResolving([
          {
            booking: { id: 'b-1', status: 'confirmed' },
            guest: { firstName: 'Jane' },
            unit: { name: 'Suite' },
            property: { name: 'Villa' },
            payment: null,
          },
        ]),
      );

      const app = await createApp();
      const res = await app.request('/');
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(1);
      expect(body[0].booking.id).toBe('b-1');
    });

    it('filters by status, unitId, dateFrom, dateTo', async () => {
      mocks.db.select.mockReturnValue(makeSelectResolving([]));

      const app = await createApp();
      const res = await app.request(
        '/?status=confirmed&unitId=unit-1&dateFrom=2026-08-01&dateTo=2026-08-31',
      );
      expect(res.status).toBe(200);
    });

    it('returns empty array when no bookings', async () => {
      mocks.db.select.mockReturnValue(makeSelectResolving([]));

      const app = await createApp();
      const res = await app.request('/');
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual([]);
    });
  });

  describe('GET /:id', () => {
    it('returns booking when found and belongs to tenant', async () => {
      mocks.db.select.mockReturnValue(
        makeSelectResolving([
          {
            booking: { id: 'b-1', status: 'confirmed' },
            guest: { firstName: 'Jane' },
            unit: { name: 'Suite' },
            property: { name: 'Villa' },
            payment: { id: 'p-1' },
          },
        ]),
      );

      const app = await createApp();
      const res = await app.request('/b-1');
      expect(res.status).toBe(200);
    });

    it('returns 404 when booking not found', async () => {
      mocks.db.select.mockReturnValue(makeSelectResolving([]));

      const app = await createApp();
      const res = await app.request('/nonexistent');
      expect(res.status).toBe(404);
    });
  });

  describe('POST /:id/cancel', () => {
    it('cancels booking without refund when no payment', async () => {
      mocks.db.select
        .mockReturnValueOnce(
          makeSelectResolving([{ id: 'b-1', status: 'confirmed', tenantId: 'tenant-1' }]),
        )
        .mockReturnValueOnce(makeSelectResolving([]));

      const app = await createApp();
      const res = await app.request('/b-1/cancel', { method: 'POST' });
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ success: true });
    });

    it('returns 404 when booking not found', async () => {
      mocks.db.select.mockReturnValue(makeSelectResolving([]));

      const app = await createApp();
      const res = await app.request('/nonexistent/cancel', { method: 'POST' });
      expect(res.status).toBe(404);
    });

    it('returns 400 when already cancelled', async () => {
      mocks.db.select
        .mockReturnValueOnce(
          makeSelectResolving([{ id: 'b-1', status: 'cancelled', tenantId: 'tenant-1' }]),
        )
        .mockReturnValueOnce(makeSelectResolving([]));

      const app = await createApp();
      const res = await app.request('/b-1/cancel', { method: 'POST' });
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: 'Already cancelled' });
    });

    it('performs refund via stripe when payment exists', async () => {
      mocks.db.select
        .mockReturnValueOnce(
          makeSelectResolving([{ id: 'b-1', status: 'confirmed', tenantId: 'tenant-1' }]),
        )
        .mockReturnValueOnce(
          makeSelectResolving([
            { id: 'p-1', status: 'succeeded', stripeChargeId: 'ch_1', amount: '10000' },
          ]),
        );

      mocks.stripe.refunds.create.mockResolvedValue({ id: 'rf_1', amount: 1000000 });

      const app = await createApp();
      const res = await app.request('/b-1/cancel', { method: 'POST' });
      expect(res.status).toBe(200);
      expect(mocks.stripe.refunds.create).toHaveBeenCalledWith({ charge: 'ch_1' });
    });

    it('includes cancellation reason from body', async () => {
      mocks.db.select
        .mockReturnValueOnce(
          makeSelectResolving([{ id: 'b-1', status: 'confirmed', tenantId: 'tenant-1' }]),
        )
        .mockReturnValueOnce(makeSelectResolving([]));

      const app = await createApp();
      const res = await app.request('/b-1/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Guest requested' }),
      });
      expect(res.status).toBe(200);
    });
  });
});
