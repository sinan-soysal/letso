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
const VALID_BODY = {
  unitId: UNIT_ID,
  checkIn: '2026-08-01',
  checkOut: '2026-08-05',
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
  checkInTime: '15:00:00',
  checkOutTime: '11:00:00',
};

async function createApp() {
  const { bookingsRouter } = await import('../../routes/bookings.ts');
  const app = new Hono();
  app.use('*', (c, next) => {
    c.set('tenant', makeTenant());
    return next();
  });
  app.route('/', bookingsRouter);
  return app;
}

describe('POST /bookings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.redis._clear();
    mocks.db.setInsertReturning();
    mocks.db.setTxInsertReturning();
  });

  it('returns 409 when Redis lock is held', async () => {
    mocks.redis.set.mockResolvedValueOnce(null);

    const app = await createApp();
    const res = await app.request('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(VALID_BODY),
    });
    expect(res.status).toBe(409);
  });

  it('returns 404 when unit not found', async () => {
    mocks.db.query.units.findFirst.mockResolvedValue(null);

    const app = await createApp();
    const res = await app.request('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(VALID_BODY),
    });
    expect(res.status).toBe(404);
  });

  it('returns 409 when dates already booked', async () => {
    mocks.db.query.units.findFirst.mockResolvedValue(DEFAULT_UNIT);
    mocks.db.query.availability.findMany.mockResolvedValue([
      { unitId: UNIT_ID, date: '2026-08-03', status: 'booked' },
    ]);

    const app = await createApp();
    const res = await app.request('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(VALID_BODY),
    });
    expect(res.status).toBe(409);
  });

  it('returns 409 when overlapping booking exists', async () => {
    mocks.db.query.units.findFirst.mockResolvedValue(DEFAULT_UNIT);
    mocks.db.query.availability.findMany.mockResolvedValue([]);
    mocks.db.query.bookings.findFirst.mockResolvedValue({ id: 'existing' });

    const app = await createApp();
    const res = await app.request('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(VALID_BODY),
    });
    expect(res.status).toBe(409);
  });

  it('returns 422 when below minimum stay', async () => {
    mocks.db.query.units.findFirst.mockResolvedValue({ ...DEFAULT_UNIT, minStayNights: 10 });
    mocks.db.query.availability.findMany.mockResolvedValue([]);
    mocks.db.query.bookings.findFirst.mockResolvedValue(null);

    const app = await createApp();
    const res = await app.request('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(VALID_BODY),
    });
    expect(res.status).toBe(422);
  });

  it('returns 422 for zero-length stay (same day)', async () => {
    mocks.db.query.units.findFirst.mockResolvedValue(DEFAULT_UNIT);
    mocks.db.query.availability.findMany.mockResolvedValue([]);
    mocks.db.query.bookings.findFirst.mockResolvedValue(null);

    const app = await createApp();
    const res = await app.request('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...VALID_BODY, checkIn: '2026-08-01', checkOut: '2026-08-01' }),
    });
    // 0 nights < 1 min stay
    expect(res.status).toBe(422);
  });

  it('allows same-day turnover when checkOutTime < checkInTime', async () => {
    mocks.db.query.units.findFirst.mockResolvedValue({
      ...DEFAULT_UNIT,
      checkInTime: '15:00:00',
      checkOutTime: '11:00:00',
    });
    mocks.db.query.availability.findMany.mockResolvedValue([]);
    // Overlapping booking where checkout == new checkin (same-day adjacency)
    mocks.db.query.bookings.findFirst.mockResolvedValue({
      id: 'existing',
      checkOut: '2026-08-01',
      checkIn: '2026-07-29',
    });
    mocks.db.query.pricingRules.findFirst.mockResolvedValue(null);

    mocks.db.setTxInsertReturning(
      [{ id: 'guest-1' }],
      [{ id: 'booking-1', total: '962.5', confirmationCode: 'BCK-TURN' }],
    );
    mocks.stripe.paymentIntents.create.mockResolvedValue({ client_secret: 'pi_turn' });

    const app = await createApp();
    const res = await app.request('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...VALID_BODY, checkIn: '2026-08-01', checkOut: '2026-08-05' }),
    });
    // 11:00 < 15:00, so turnover is fine → should succeed
    expect(res.status).toBe(200);
  });

  it('blocks same-day turnover when checkOutTime >= checkInTime', async () => {
    mocks.db.query.units.findFirst.mockResolvedValue({
      ...DEFAULT_UNIT,
      checkInTime: '14:00:00',
      checkOutTime: '16:00:00',
    });
    mocks.db.query.availability.findMany.mockResolvedValue([]);
    // Overlapping booking where checkout == new checkin (same-day adjacency)
    mocks.db.query.bookings.findFirst.mockResolvedValue({
      id: 'existing',
      checkOut: '2026-08-01',
      checkIn: '2026-07-29',
    });

    const app = await createApp();
    const res = await app.request('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...VALID_BODY, checkIn: '2026-08-01', checkOut: '2026-08-05' }),
    });
    // 16:00 >= 14:00, so turnover conflicts → should be blocked
    expect(res.status).toBe(409);
  });

  it('uses pricing rule when matching', async () => {
    mocks.db.query.units.findFirst.mockResolvedValue(DEFAULT_UNIT);
    mocks.db.query.availability.findMany.mockResolvedValue([]);
    mocks.db.query.bookings.findFirst.mockResolvedValue(null);
    mocks.db.query.pricingRules.findFirst.mockResolvedValue({
      pricePerNight: '300',
      minStayNights: 1,
      priority: 1,
    });

    mocks.db.setTxInsertReturning(
      [{ id: 'guest-1' }],
      [{ id: 'booking-1', total: '1395', confirmationCode: 'BCK-PR' }],
    );
    mocks.stripe.paymentIntents.create.mockResolvedValue({ client_secret: 'pi_pr' });

    const app = await createApp();
    const res = await app.request('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(VALID_BODY),
    });
    expect(res.status).toBe(200);
    expect((await res.json()).bookingId).toBe('booking-1');
  });

  it('succeeds with valid booking (no pricing rule)', async () => {
    mocks.db.query.units.findFirst.mockResolvedValue(DEFAULT_UNIT);
    mocks.db.query.availability.findMany.mockResolvedValue([]);
    mocks.db.query.bookings.findFirst.mockResolvedValue(null);
    mocks.db.query.pricingRules.findFirst.mockResolvedValue(null);

    mocks.db.setTxInsertReturning(
      [{ id: 'guest-1' }],
      [{ id: 'booking-1', total: '962.5', confirmationCode: 'BCK-OK' }],
    );
    mocks.stripe.paymentIntents.create.mockResolvedValue({ client_secret: 'pi_ok' });

    const app = await createApp();
    const res = await app.request('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(VALID_BODY),
    });
    expect(res.status).toBe(200);
    expect((await res.json()).bookingId).toBe('booking-1');
  });

  it('logs the Stripe error and returns 500 when the payment intent fails', async () => {
    mocks.db.query.units.findFirst.mockResolvedValue(DEFAULT_UNIT);
    mocks.db.query.availability.findMany.mockResolvedValue([]);
    mocks.db.query.bookings.findFirst.mockResolvedValue(null);
    mocks.db.query.pricingRules.findFirst.mockResolvedValue(null);
    mocks.db.setTxInsertReturning(
      [{ id: 'guest-1' }],
      [{ id: 'booking-1', total: '962.5', confirmationCode: 'BCK-ERR' }],
    );
    mocks.stripe.paymentIntents.create.mockRejectedValue(
      Object.assign(new Error('No such destination'), {
        code: 'resource_missing',
        type: 'StripeInvalidRequestError',
      }),
    );
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});

    const app = await createApp();
    const res = await app.request('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(VALID_BODY),
    });

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'Payment processing failed' });
    const logged = errors.mock.calls.map((call) => String(call[0])).join('\n');
    expect(logged).toContain('No such destination');
    expect(logged).toContain('resource_missing');
    errors.mockRestore();
  });

  it('removes the consent log before the orphaned booking when the payment intent fails', async () => {
    const { bookings, consentLogs } = await import('@repo/db/schema');
    mocks.db.query.units.findFirst.mockResolvedValue(DEFAULT_UNIT);
    mocks.db.query.availability.findMany.mockResolvedValue([]);
    mocks.db.query.bookings.findFirst.mockResolvedValue(null);
    mocks.db.query.pricingRules.findFirst.mockResolvedValue(null);
    mocks.db.setTxInsertReturning(
      [{ id: 'guest-1' }],
      [{ id: 'booking-1', total: '962.5', confirmationCode: 'BCK-ERR' }],
    );
    mocks.stripe.paymentIntents.create.mockRejectedValue(new Error('declined'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const app = await createApp();
    await app.request('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(VALID_BODY),
    });

    const deleted = mocks.db.delete.mock.calls.map((call) => call[0]);
    expect(deleted).toEqual([consentLogs, bookings]);
  });

  it('accepts optional phone and specialRequests', async () => {
    mocks.db.query.units.findFirst.mockResolvedValue(DEFAULT_UNIT);
    mocks.db.query.availability.findMany.mockResolvedValue([]);
    mocks.db.query.bookings.findFirst.mockResolvedValue(null);
    mocks.db.query.pricingRules.findFirst.mockResolvedValue(null);

    mocks.db.setTxInsertReturning(
      [{ id: 'guest-1' }],
      [{ id: 'booking-2', total: '962.5', confirmationCode: 'BCK-OPT' }],
    );
    mocks.stripe.paymentIntents.create.mockResolvedValue({ client_secret: 'pi_opt' });

    const app = await createApp();
    const res = await app.request('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...VALID_BODY,
        specialRequests: 'Late check-in',
        guest: { ...VALID_BODY.guest, phone: '+1-555-0100' },
      }),
    });
    expect(res.status).toBe(200);
  });

  it('rejects validation errors', async () => {
    const app = await createApp();

    const res1 = await app.request('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...VALID_BODY, unitId: 'bad' }),
    });
    expect(res1.status).toBe(400);

    const res2 = await app.request('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...VALID_BODY, guestCount: -1 }),
    });
    expect(res2.status).toBe(400);
  });
});

describe('GET /bookings/:id/checkout-state', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns clientSecret when booking and PI exist', async () => {
    mocks.db.query.bookings.findFirst.mockResolvedValue({ id: 'booking-1' });
    mocks.stripe.paymentIntents.search.mockResolvedValue({
      data: [{ client_secret: 'pi_secret' }],
    });

    const app = await createApp();
    const res = await app.request('/booking-1/checkout-state');
    expect(res.status).toBe(200);
    expect((await res.json()).clientSecret).toBe('pi_secret');
  });

  it('returns 404 when booking not found', async () => {
    mocks.db.query.bookings.findFirst.mockResolvedValue(null);
    const app = await createApp();
    const res = await app.request('/nonexistent/checkout-state');
    expect(res.status).toBe(404);
  });
});

describe('GET /bookings/:id/public', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns public booking fields', async () => {
    mocks.db.query.bookings.findFirst.mockResolvedValue({
      id: 'booking-1',
      confirmationCode: 'BCK-PUB',
      status: 'confirmed',
    });
    const app = await createApp();
    const res = await app.request('/booking-1/public');
    expect(res.status).toBe(200);
    expect((await res.json()).confirmationCode).toBe('BCK-PUB');
  });

  it('returns 404 when not found', async () => {
    mocks.db.query.bookings.findFirst.mockResolvedValue(null);
    const app = await createApp();
    const res = await app.request('/nonexistent/public');
    expect(res.status).toBe(404);
  });
});
