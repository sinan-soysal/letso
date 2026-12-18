import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Hono } from 'hono';
import {
  createMockDb,
  createMockRedis,
  createMockStripe,
  makeTenant,
} from '../../../__tests__/helpers/mock-db.ts';

const mocks = {
  db: createMockDb(),
  redis: createMockRedis(),
  stripe: createMockStripe(),
};

vi.mock('../../lib/redis.ts', () => ({ redis: mocks.redis }));
vi.mock('../../lib/stripe.ts', () => ({ stripe: mocks.stripe }));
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

const UNIT_ID = '550e8400-e29b-41d4-a716-446655440000';
const DEFAULT_BODY = {
  unitId: UNIT_ID,
  checkIn: '2026-10-01',
  checkOut: '2026-10-05',
  guestCount: 2,
  guest: { firstName: 'Jane', lastName: 'Doe', email: 'jane@example.com' },
  consent: true,
};
const DEFAULT_UNIT = {
  id: UNIT_ID,
  basePricePerNight: '200',
  cleaningFee: '75',
  minStayNights: 1,
  maxStayNights: 14,
  status: 'active',
};

function resetMocks() {
  mocks.redis._clear();
  mocks.db.setTxInsertReturning();
  mocks.stripe.paymentIntents.create.mockReset();
  mocks.stripe.paymentIntents.search.mockReset();
  mocks.db.update.mockClear();
  mocks.db.delete.mockClear();
  for (const q of Object.values(mocks.db.query)) {
    q.findMany.mockReset();
    q.findFirst.mockReset();
  }
}

function setupHappyPath() {
  mocks.db.query.units.findFirst.mockResolvedValue(DEFAULT_UNIT);
  mocks.db.query.availability.findMany.mockResolvedValue([]);
  mocks.db.query.bookings.findFirst.mockResolvedValue(null);
  mocks.db.query.pricingRules.findFirst.mockResolvedValue(null);
  mocks.stripe.paymentIntents.create.mockResolvedValue({ client_secret: 'pi_secret' });
}

function setupTxAlwaysSucceeds() {
  // Override transaction to always return valid guest+booking regardless of call order
  let callCount = 0;
  mocks.db.transaction.mockImplementation(async (cb: (tx: any) => Promise<void>) => {
    const txObj: Record<string, any> = {};
    txObj.select = vi.fn(() => txObj);
    txObj.from = vi.fn(() => txObj);
    txObj.where = vi.fn(() => txObj);
    txObj.insert = vi.fn(() => {
      const c: Record<string, any> = {};
      c.values = vi.fn(() => c);
      c.set = vi.fn(() => c);
      c.onConflictDoNothing = vi.fn(() => c);
      c.onConflictDoUpdate = vi.fn(() => c);
      c.returning = vi.fn(() => {
        const idx = callCount++;
        if (idx % 2 === 0) return Promise.resolve([{ id: 'guest-' + idx }]);
        const bookingNum = Math.floor(idx / 2);
        return Promise.resolve([
          { id: 'booking-' + bookingNum, total: '955', confirmationCode: 'BCK-LD' + bookingNum },
        ]);
      });
      return c;
    });
    txObj.update = vi.fn(() => txObj);
    txObj.delete = vi.fn(() => txObj);
    txObj.values = vi.fn(() => txObj);
    return cb(txObj);
  });
}

function mockTenantResolved() {
  mocks.redis.get.mockImplementation(async (key: string) => {
    if (key.startsWith('tenant:')) return JSON.stringify(makeTenant());
    return null;
  });
}

async function createApp() {
  const { bookingsRouter } = await import('../../routes/bookings.ts');
  const { rateLimit } = await import('../../middleware/rate-limit.ts');
  const { tenantMiddleware } = await import('../../middleware/tenant.ts');

  const app = new Hono().basePath('/api');
  app.use('*', tenantMiddleware);
  app.use('/bookings', rateLimit(100, 60, 'load-test'));
  app.route('/bookings', bookingsRouter);
  return app;
}

describe('Booking concurrency load test', () => {
  beforeEach(() => {
    resetMocks();
    mockTenantResolved();
  });

  describe('Lock contention', () => {
    it('allows exactly 1 of 20 concurrent requests for the same unit/dates', async () => {
      setupHappyPath();
      setupTxAlwaysSucceeds();
      const app = await createApp();

      const responses = await Promise.all(
        Array.from({ length: 20 }, (_, i) =>
          app.request('/api/bookings', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Host: 'seaside.example.com',
              'X-Forwarded-For': `10.0.0.${i}`,
            },
            body: JSON.stringify(DEFAULT_BODY),
          }),
        ),
      );

      const statuses = responses.map((r) => r.status);
      expect(statuses.filter((s) => s === 200)).toHaveLength(1);
      expect(statuses.filter((s) => s === 409)).toHaveLength(19);
    });
  });

  describe('No contention (different date ranges)', () => {
    it('allows all 10 concurrent requests for different date ranges', async () => {
      setupHappyPath();
      setupTxAlwaysSucceeds();
      const app = await createApp();

      const bodies = Array.from({ length: 10 }, (_, i) => ({
        ...DEFAULT_BODY,
        checkIn: `2026-11-${String(i + 1).padStart(2, '0')}`,
        checkOut: `2026-11-${String(i + 4).padStart(2, '0')}`,
      }));

      const responses = await Promise.all(
        bodies.map((body, i) =>
          app.request('/api/bookings', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Host: 'seaside.example.com',
              'X-Forwarded-For': `10.0.1.${i}`,
            },
            body: JSON.stringify(body),
          }),
        ),
      );

      const statuses = responses.map((r) => r.status);
      expect(statuses.filter((s) => s === 200)).toHaveLength(10);
      expect(statuses.filter((s) => s !== 200)).toHaveLength(0);
    });
  });

  describe('Lock release after completion', () => {
    it('allows a second booking for the same dates after the first lock key is removed', async () => {
      setupHappyPath();
      setupTxAlwaysSucceeds();
      const app = await createApp();

      // First request acquires the lock
      const res1 = await app.request('/api/bookings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Host: 'seaside.example.com',
          'X-Forwarded-For': '10.0.2.1',
        },
        body: JSON.stringify(DEFAULT_BODY),
      });
      expect(res1.status).toBe(200);

      // Simulate lock TTL expiry or explicit release by deleting the lock key
      await mocks.redis.del(`lock:${UNIT_ID}:${DEFAULT_BODY.checkIn}:${DEFAULT_BODY.checkOut}`);

      // Second request should now see the DB overlap (the first booking is in the DB)
      mocks.db.query.bookings.findFirst.mockResolvedValue({ id: 'booking-0', status: 'pending' });

      const res2 = await app.request('/api/bookings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Host: 'seaside.example.com',
          'X-Forwarded-For': '10.0.2.2',
        },
        body: JSON.stringify(DEFAULT_BODY),
      });

      expect(res2.status).toBe(409);
      const body = await res2.json();
      expect(body.error).toBe('Selected dates are not available');
    });
  });

  describe('DB overlap detection (safety net)', () => {
    it('catches overlapping booking when lock is acquired but DB finds existing booking', async () => {
      setupHappyPath();
      // Lock is always acquired (redis.set returns 'OK')
      // But DB overlap check finds an existing confirmed booking
      mocks.db.query.bookings.findFirst.mockResolvedValue({
        id: 'existing-booking',
        status: 'confirmed',
      });

      const app = await createApp();
      const res = await app.request('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Host: 'seaside.example.com' },
        body: JSON.stringify(DEFAULT_BODY),
      });

      expect(res.status).toBe(409);
      expect(await res.json()).toEqual({ error: 'Selected dates are not available' });
    });

    it('catches blocked dates from availability table', async () => {
      setupHappyPath();
      mocks.db.query.availability.findMany.mockResolvedValue([
        { date: '2026-10-01', status: 'booked' },
      ]);

      const app = await createApp();
      const res = await app.request('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Host: 'seaside.example.com' },
        body: JSON.stringify(DEFAULT_BODY),
      });

      expect(res.status).toBe(409);
      expect(await res.json()).toEqual({ error: 'Some selected dates are not available' });
    });
  });

  describe('Rate limiting under load', () => {
    it('returns 429 for some requests when 30 rapid POSTs share the same IP (rate limit: 5/60s)', async () => {
      setupHappyPath();
      setupTxAlwaysSucceeds();

      // Override eval mock to actually track sliding-window counts per key
      const rateCounts = new Map<string, number>();
      const maxPerWindow = 5;
      mocks.redis.eval.mockImplementation(
        async (_script: string, keys: string[], _args: string[]) => {
          const key = keys[0];
          const count = (rateCounts.get(key) ?? 0) + 1;
          rateCounts.set(key, count);
          if (count > maxPerWindow) return [0, count, 55];
          return [1, count, 55];
        },
      );

      const { bookingsRouter } = await import('../../routes/bookings.ts');
      const { tenantMiddleware } = await import('../../middleware/tenant.ts');
      const { rateLimit } = await import('../../middleware/rate-limit.ts');

      const app = new Hono().basePath('/api');
      app.use('*', tenantMiddleware);
      app.use('/bookings', rateLimit(maxPerWindow, 60, 'load-rate'));
      app.route('/bookings', bookingsRouter);

      // All requests share the same IP so rate limit kicks in
      const responses = await Promise.all(
        Array.from({ length: 30 }, (_, i) =>
          app.request('/api/bookings', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Host: 'seaside.example.com',
              'X-Forwarded-For': '10.0.5.1',
            },
            body: JSON.stringify({
              ...DEFAULT_BODY,
              checkIn: `2026-12-${String(i + 1).padStart(2, '0')}`,
              checkOut: `2026-12-${String(i + 3).padStart(2, '0')}`,
            }),
          }),
        ),
      );

      const statuses = responses.map((r) => r.status);
      const rateLimited = statuses.filter((s) => s === 429).length;
      const succeeded = statuses.filter((s) => s === 200).length;

      // 30 requests with limit of 5 — at least 25 should be rate-limited
      expect(rateLimited).toBeGreaterThanOrEqual(25);
      expect(succeeded + rateLimited).toBe(30);
    });
  });
});
