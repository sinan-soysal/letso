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

async function createApp(platformFeePct = '10') {
  const { bookingsRouter } = await import('../../routes/bookings.ts');
  const app = new Hono();
  app.use('*', (c, next) => {
    c.set('tenant', makeTenant({ platformFeePct }));
    return next();
  });
  app.route('/', bookingsRouter);
  return app;
}

async function initiateBooking(unit: Record<string, unknown>, platformFeePct?: string) {
  mocks.db.query.units.findFirst.mockResolvedValue(unit);
  const app = await createApp(platformFeePct);
  const res = await app.request('/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(VALID_BODY),
  });
  const intent = mocks.stripe.paymentIntents.create.mock.calls[0]?.[0];
  return { res, intent };
}

type TxCallback = (tx: Record<string, any>) => Promise<void>;

function captureTxInserts(): unknown[] {
  const inserted: unknown[] = [];
  const runTransaction = mocks.db.transaction.getMockImplementation()!;
  mocks.db.transaction.mockImplementationOnce((cb: TxCallback) =>
    runTransaction((tx: Record<string, any>) =>
      cb({
        ...tx,
        insert: (table: unknown) => {
          const chain = tx.insert(table);
          const values = chain.values;
          chain.values = (row: unknown) => {
            inserted.push(row);
            return values(row);
          };
          return chain;
        },
      }),
    ),
  );
  return inserted;
}

describe('POST /bookings pricing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.redis._clear();
    mocks.db.query.availability.findMany.mockResolvedValue([]);
    mocks.db.query.bookings.findFirst.mockResolvedValue(null);
    mocks.db.query.pricingRules.findFirst.mockResolvedValue(null);
    mocks.db.setTxInsertReturning(
      [{ id: 'guest-1' }],
      [{ id: 'booking-1', confirmationCode: 'BCK-FEE' }],
    );
    mocks.stripe.paymentIntents.create.mockResolvedValue({ client_secret: 'pi_fee' });
  });

  it('charges the platform fee on the nightly subtotal plus the cleaning fee', async () => {
    const { res, intent } = await initiateBooking(DEFAULT_UNIT);

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.subtotal).toBe(800);
    expect(data.cleaningFee).toBe(75);
    expect(data.platformFee).toBe(87.5);
    expect(data.total).toBe(962.5);
    expect(intent.amount).toBe(96250);
    expect(intent.application_fee_amount).toBe(Math.round(data.platformFee * 100));
    expect(intent.application_fee_amount).toBe(8750);
    expect(intent.currency).toBe('eur');
    expect(intent.transfer_data.destination).toBe('acct_mock');
  });

  it('stores the same breakdown on the booking that the guest is charged', async () => {
    const inserted = captureTxInserts();
    await initiateBooking(DEFAULT_UNIT);

    expect(inserted[1]).toMatchObject({
      subtotal: 800,
      cleaningFee: 75,
      platformFee: 87.5,
      total: 962.5,
    });
  });

  it('charges the platform fee on the subtotal alone when there is no cleaning fee', async () => {
    const { res, intent } = await initiateBooking({ ...DEFAULT_UNIT, cleaningFee: '0' });

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.subtotal).toBe(800);
    expect(data.cleaningFee).toBe(0);
    expect(data.platformFee).toBe(80);
    expect(data.total).toBe(880);
    expect(intent.amount).toBe(88000);
    expect(intent.application_fee_amount).toBe(8000);
  });

  it('charges no platform fee when the tenant fee is 0%', async () => {
    const { res, intent } = await initiateBooking(DEFAULT_UNIT, '0');

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.platformFee).toBe(0);
    expect(data.total).toBe(875);
    expect(intent.amount).toBe(87500);
    expect(intent.application_fee_amount).toBe(0);
  });

  it('rounds the platform fee to whole cents so the quote matches the charge', async () => {
    const { res, intent } = await initiateBooking(
      { ...DEFAULT_UNIT, basePricePerNight: '33.33', cleaningFee: '10' },
      '7.5',
    );

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.subtotal).toBeCloseTo(133.32, 2);
    expect(data.platformFee).toBe(10.75);
    expect(data.total).toBeCloseTo(154.07, 2);
    expect(intent.amount).toBe(15407);
    expect(intent.application_fee_amount).toBe(1075);
  });
});
