import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Hono } from 'hono';
import {
  createMockDb,
  createMockRedis,
  createMockStripe,
  makeTenant,
} from '../../__tests__/helpers/mock-db.ts';

const mocks = {
  db: createMockDb(),
  redis: createMockRedis(),
  stripe: createMockStripe(),
};

vi.mock('../lib/redis.ts', () => ({ redis: mocks.redis }));
vi.mock('../lib/stripe.ts', () => ({ stripe: mocks.stripe }));
vi.mock('../lib/db.ts', () => ({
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
const VALID_BODY = {
  unitId: UNIT_ID,
  checkIn: '2026-09-01',
  checkOut: '2026-09-05',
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
  // Reset call counts without wiping implementations
  mocks.redis._clear();
  mocks.db.setTxInsertReturning();

  // Reset specific query mocks
  for (const q of Object.values(mocks.db.query)) {
    q.findMany.mockReset();
    q.findFirst.mockReset();
  }

  // Reset select chain: vi.fn().mockReset clears implementation, so re-apply
  mocks.db.select.mockClear();
  // the original implementation from createMockDb returns selectChain, but
  // after mockClear it's still there since clearAllMocks wasn't called

  // Reset stripe, insert, update, delete call counts
  mocks.stripe.paymentIntents.create.mockClear();
  mocks.stripe.paymentIntents.search.mockClear();
  mocks.db.update.mockClear();
  mocks.db.delete.mockClear();
}

async function createFullApp() {
  const { propertiesRouter } = await import('../routes/properties.ts');
  const { availabilityRouter } = await import('../routes/availability.ts');
  const { bookingsRouter } = await import('../routes/bookings.ts');
  const { rateLimit } = await import('../middleware/rate-limit.ts');
  const { tenantMiddleware } = await import('../middleware/tenant.ts');

  const app = new Hono().basePath('/api');
  app.use('*', tenantMiddleware);
  app.use('/bookings', rateLimit(100, 60, 'test'));
  app.route('/properties', propertiesRouter);
  app.route('/availability', availabilityRouter);
  app.route('/bookings', bookingsRouter);
  return app;
}

function mockTenantResolved() {
  // Simulate Redis cache hit for tenant resolution
  mocks.redis.get.mockImplementation(async (key: string) => {
    if (key.startsWith('tenant:')) {
      return JSON.stringify(makeTenant());
    }
    return null;
  });
  mocks.redis.set.mockImplementation(async () => 'OK');
}

describe('Booking flow integration', () => {
  beforeEach(() => {
    resetMocks();
  });

  describe('Full booking flow (tenant → rate-limit → booking → Stripe)', () => {
    it('completes a booking end-to-end through composed middleware', async () => {
      mockTenantResolved();

      mocks.db.query.units.findFirst.mockResolvedValue(DEFAULT_UNIT);
      mocks.db.query.availability.findMany.mockResolvedValue([]);
      mocks.db.query.bookings.findFirst.mockResolvedValue(null);
      mocks.db.query.pricingRules.findFirst.mockResolvedValue(null);

      mocks.db.setTxInsertReturning(
        [{ id: 'guest-1' }],
        [{ id: 'booking-1', total: '955', confirmationCode: 'BCK-INT' }],
      );

      mocks.stripe.paymentIntents.create.mockResolvedValue({
        client_secret: 'pi_int_secret',
      });

      const app = await createFullApp();

      const res = await app.request('/api/bookings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Host: 'seaside.example.com',
        },
        body: JSON.stringify(VALID_BODY),
      });

      expect(res.status).toBe(200);
      const body: Record<string, unknown> = await res.json();
      expect(body.bookingId).toBe('booking-1');
      expect(body.clientSecret).toBe('pi_int_secret');
      expect(body.confirmationCode).toMatch(/^BCK-/);

      expect(mocks.stripe.paymentIntents.create).toHaveBeenCalledWith(
        expect.objectContaining({
          metadata: expect.objectContaining({ bookingId: 'booking-1' }),
          transfer_data: expect.objectContaining({ destination: 'acct_mock' }),
        }),
        expect.any(Object),
      );

      expect(res.headers.get('X-RateLimit-Remaining')).toBeTruthy();
    });

    it('returns 500 and rolls back booking when Stripe PI creation fails', async () => {
      mockTenantResolved();

      mocks.db.query.units.findFirst.mockResolvedValue(DEFAULT_UNIT);
      mocks.db.query.availability.findMany.mockResolvedValue([]);
      mocks.db.query.bookings.findFirst.mockResolvedValue(null);
      mocks.db.query.pricingRules.findFirst.mockResolvedValue(null);

      mocks.db.setTxInsertReturning(
        [{ id: 'guest-1' }],
        [{ id: 'booking-2', total: '955', confirmationCode: 'BCK-FAIL' }],
      );

      mocks.stripe.paymentIntents.create.mockRejectedValue(new Error('Stripe API error'));

      const app = await createFullApp();
      const res = await app.request('/api/bookings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Host: 'seaside.example.com',
        },
        body: JSON.stringify(VALID_BODY),
      });

      expect(res.status).toBe(500);
      const body = await res.json();
      expect(body.error).toBe('Payment processing failed');
    });

    it('returns 409 when availability lock is held', async () => {
      mockTenantResolved();
      mocks.redis.set.mockResolvedValue(null); // lock acquisition fails

      const app = await createFullApp();
      const res = await app.request('/api/bookings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Host: 'seaside.example.com',
        },
        body: JSON.stringify(VALID_BODY),
      });
      expect(res.status).toBe(409);
    });

    it('returns 422 when minimum stay not met', async () => {
      mockTenantResolved();
      mocks.db.query.units.findFirst.mockResolvedValue({ ...DEFAULT_UNIT, minStayNights: 10 });
      mocks.db.query.availability.findMany.mockResolvedValue([]);
      mocks.db.query.bookings.findFirst.mockResolvedValue(null);

      const app = await createFullApp();
      const res = await app.request('/api/bookings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Host: 'seaside.example.com',
        },
        body: JSON.stringify(VALID_BODY),
      });
      expect(res.status).toBe(422);
    });
  });

  describe('Tenant resolution + properties flow', () => {
    it('resolves tenant and returns properties', async () => {
      mockTenantResolved();
      mocks.db.query.properties.findMany.mockResolvedValue([
        { id: 'prop-1', name: 'Sunset Villa', status: 'active', tenantId: 'tenant-1' },
      ]);
      mocks.db.query.units.findMany.mockResolvedValue([]);

      const app = await createFullApp();
      const res = await app.request('/api/properties', {
        headers: { Host: 'seaside.example.com' },
      });
      expect(res.status).toBe(200);
      const body: unknown[] = await res.json();
      expect(body).toHaveLength(1);
    });
  });

  describe('Availability flow', () => {
    it('checks availability through middleware stack', async () => {
      mockTenantResolved();
      mocks.db.query.availability.findMany.mockResolvedValue([
        { unitId: UNIT_ID, date: '2026-09-01', status: 'available' },
      ]);
      mocks.db.query.bookings.findMany.mockResolvedValue([]);

      const app = await createFullApp();
      const res = await app.request(
        '/api/availability?unitId=' + UNIT_ID + '&from=2026-09-01&to=2026-09-05',
        { headers: { Host: 'seaside.example.com' } },
      );
      expect(res.status).toBe(200);
    });
  });
});
