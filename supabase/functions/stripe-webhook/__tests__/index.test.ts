import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest';
import { createMockDb, createMockStripe } from '../../__tests__/helpers/mock-db.ts';

const mocks = {
  db: createMockDb(),
  stripe: createMockStripe(),
  sendBookingConfirmation: vi.fn(),
  sendBookingFailed: vi.fn(),
};

vi.mock('../../api/lib/stripe.ts', () => ({ stripe: mocks.stripe }));
vi.mock('../../api/lib/db.ts', () => ({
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

vi.mock('../../api/lib/email.ts', () => ({
  sendBookingConfirmation: mocks.sendBookingConfirmation,
  sendBookingFailed: mocks.sendBookingFailed,
}));

let handler: ((req: Request) => Promise<Response>) | null = null;

beforeAll(async () => {
  const g = globalThis as Record<string, any>;
  const origServe = g.Deno.serve;
  g.Deno.serve = (fn: (req: Request) => Promise<Response>) => {
    handler = fn;
  };
  await import('../index.ts');
  g.Deno.serve = origServe;
});

beforeEach(() => {
  vi.clearAllMocks();
  // Reset select to use the shared chain (clearAllMocks doesn't undo mockReturnValue)
  mocks.db.select.mockImplementation(() => mocks.db.selectChain);
  mocks.db.setInsertReturning();
  mocks.db.setTxInsertReturning();
  mocks.db.setTxUpdateReturning();
});

function makeEvent(type: string, data: Record<string, unknown>) {
  return { type, data: { object: data } };
}

async function postEvent(event: Record<string, unknown>, sig = 'test_sig'): Promise<Response> {
  return handler!(
    new Request('http://localhost', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'stripe-signature': sig,
      },
      body: JSON.stringify(event),
    }),
  );
}

describe('stripe-webhook', () => {
  describe('signature verification', () => {
    it('returns 400 when stripe-signature header is missing', async () => {
      const res = await handler!(
        new Request('http://localhost', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        }),
      );
      expect(res.status).toBe(400);
      const text = await res.text();
      expect(text).toBe('Missing signature');
    });

    it('returns 400 when signature is invalid', async () => {
      mocks.stripe.webhooks.constructEventAsync.mockRejectedValue(new Error('Invalid signature'));
      const res = await postEvent(makeEvent('payment_intent.succeeded', {}));
      expect(res.status).toBe(400);
      const text = await res.text();
      expect(text).toBe('Invalid signature');
    });
  });

  describe('payment_intent.succeeded', () => {
    const pi = {
      id: 'pi_success',
      metadata: { bookingId: 'booking-1' },
      amount: 10000,
      currency: 'eur',
      latest_charge: 'ch_success',
    };

    beforeEach(() => {
      mocks.stripe.webhooks.constructEventAsync.mockResolvedValue(
        makeEvent('payment_intent.succeeded', pi),
      );
    });

    it('confirms booking, inserts availability + payment, sends email', async () => {
      mocks.db.query.payments.findFirst.mockResolvedValue(null);
      mocks.db.setTxUpdateReturning([
        {
          id: 'booking-1',
          unitId: 'unit-1',
          checkIn: '2026-08-01',
          checkOut: '2026-08-05',
        },
      ]);

      const fullBookingData = [
        {
          bookings: {
            id: 'booking-1',
            checkIn: '2026-08-01',
            checkOut: '2026-08-05',
            confirmationCode: 'BCK-TEST',
            total: '955',
            currency: 'EUR',
          },
          guests: {
            email: 'guest@test.com',
            firstName: 'Jane',
            lastName: 'Doe',
          },
          units: { id: 'unit-1' },
          properties: { name: 'Test Property' },
          tenants: { name: 'Test Tenant' },
        },
      ];
      const selectPromise = Promise.resolve(fullBookingData);
      const emailSelectChain = {
        from: vi.fn(() => emailSelectChain),
        where: vi.fn(() => emailSelectChain),
        innerJoin: vi.fn(() => emailSelectChain),
        leftJoin: vi.fn(() => emailSelectChain),
        limit: vi.fn(() => emailSelectChain),
        then: selectPromise.then.bind(selectPromise),
      };
      mocks.db.select.mockReturnValue(emailSelectChain);

      const res = await postEvent(makeEvent('payment_intent.succeeded', pi));
      expect(res.status).toBe(200);

      // Idempotency check
      expect(mocks.db.query.payments.findFirst).toHaveBeenCalled();

      // Transaction updates booking
      expect(mocks.db.transaction).toHaveBeenCalled();

      // Confirmation email sent
      expect(mocks.sendBookingConfirmation).toHaveBeenCalledWith(
        'guest@test.com',
        expect.objectContaining({ confirmationCode: 'BCK-TEST' }),
      );
    });

    it('skips when no bookingId in metadata', async () => {
      mocks.stripe.webhooks.constructEventAsync.mockResolvedValue(
        makeEvent('payment_intent.payment_failed', { id: 'pi_no_meta', metadata: {} }),
      );

      const res = await postEvent(
        makeEvent('payment_intent.payment_failed', { id: 'pi_no_meta', metadata: {} }),
      );
      expect(res.status).toBe(200);
      expect(mocks.db.update).not.toHaveBeenCalled();
      expect(mocks.sendBookingFailed).not.toHaveBeenCalled();
    });

    it('skips idempotently when payment already recorded', async () => {
      mocks.db.query.payments.findFirst.mockResolvedValue({
        id: 'payment-exists',
      });

      const res = await postEvent(makeEvent('payment_intent.succeeded', pi));
      expect(res.status).toBe(200);
      expect(mocks.db.transaction).not.toHaveBeenCalled();
      expect(mocks.sendBookingConfirmation).not.toHaveBeenCalled();
    });

    it('handles email sending failure gracefully', async () => {
      mocks.db.query.payments.findFirst.mockResolvedValue(null);
      mocks.db.setTxUpdateReturning([
        {
          id: 'booking-1',
          unitId: 'unit-1',
          checkIn: '2026-08-01',
          checkOut: '2026-08-05',
        },
      ]);
      mocks.sendBookingConfirmation.mockRejectedValue(new Error('SMTP error'));

      const fullBookingData = [
        {
          bookings: {
            id: 'booking-1',
            checkIn: '2026-08-01',
            checkOut: '2026-08-05',
            confirmationCode: 'BCK-TEST',
            total: '955',
            currency: 'EUR',
          },
          guests: {
            email: 'guest@test.com',
            firstName: 'Jane',
            lastName: 'Doe',
          },
          units: { id: 'unit-1' },
          properties: { name: 'Test Property' },
          tenants: { name: 'Test Tenant' },
        },
      ];
      const selectPromise = Promise.resolve(fullBookingData);
      const emailSelectChain = {
        from: vi.fn(() => emailSelectChain),
        where: vi.fn(() => emailSelectChain),
        innerJoin: vi.fn(() => emailSelectChain),
        leftJoin: vi.fn(() => emailSelectChain),
        limit: vi.fn(() => emailSelectChain),
        then: selectPromise.then.bind(selectPromise),
      };
      mocks.db.select.mockReturnValue(emailSelectChain);

      const res = await postEvent(makeEvent('payment_intent.succeeded', pi));
      expect(res.status).toBe(200);
      // Transaction still completed
      expect(mocks.db.transaction).toHaveBeenCalled();
    });
  });

  describe('payment_intent.payment_failed', () => {
    const pi = {
      id: 'pi_fail',
      metadata: { bookingId: 'booking-fail' },
    };

    beforeEach(() => {
      mocks.stripe.webhooks.constructEventAsync.mockResolvedValue(
        makeEvent('payment_intent.payment_failed', pi),
      );
    });

    it('cancels booking and sends failure email', async () => {
      mocks.db.query.payments.findFirst.mockResolvedValue(null);

      const fullBookingData = [
        {
          bookings: { id: 'booking-fail' },
          guests: {
            email: 'fail@test.com',
            firstName: 'Jane',
            lastName: 'Doe',
          },
          units: { id: 'unit-1' },
          properties: { name: 'Test Property' },
          tenants: { name: 'Test Tenant' },
        },
      ];
      const selectPromise = Promise.resolve(fullBookingData);
      const failSelectChain = {
        from: vi.fn(() => failSelectChain),
        where: vi.fn(() => failSelectChain),
        innerJoin: vi.fn(() => failSelectChain),
        leftJoin: vi.fn(() => failSelectChain),
        limit: vi.fn(() => failSelectChain),
        then: selectPromise.then.bind(selectPromise),
      };
      mocks.db.select.mockReturnValue(failSelectChain);

      const res = await postEvent(makeEvent('payment_intent.payment_failed', pi));
      expect(res.status).toBe(200);

      // Booking updated to cancelled
      expect(mocks.db.update).toHaveBeenCalled();
      expect(mocks.sendBookingFailed).toHaveBeenCalledWith(
        'fail@test.com',
        expect.objectContaining({ guestName: 'Jane Doe' }),
      );
    });

    it('skips when no bookingId in metadata', async () => {
      mocks.stripe.webhooks.constructEventAsync.mockResolvedValue(
        makeEvent('payment_intent.payment_failed', { id: 'pi_no_meta', metadata: {} }),
      );

      const res = await postEvent(
        makeEvent('payment_intent.payment_failed', { id: 'pi_no_meta', metadata: {} }),
      );
      expect(res.status).toBe(200);
      expect(mocks.db.update).not.toHaveBeenCalled();
      expect(mocks.sendBookingFailed).not.toHaveBeenCalled();
    });

    it('skips idempotently when payment already recorded', async () => {
      mocks.db.query.payments.findFirst.mockResolvedValue({
        id: 'payment-exists',
      });

      const res = await postEvent(makeEvent('payment_intent.payment_failed', pi));
      expect(res.status).toBe(200);
      expect(mocks.db.update).not.toHaveBeenCalled();
      expect(mocks.sendBookingFailed).not.toHaveBeenCalled();
    });
  });

  describe('charge.refunded', () => {
    const charge = {
      id: 'ch_refund',
      amount: 10000,
      amount_refunded: 10000,
      refunds: { data: [{ id: 're_full' }] },
    };

    beforeEach(() => {
      mocks.stripe.webhooks.constructEventAsync.mockResolvedValue(
        makeEvent('charge.refunded', charge),
      );
    });

    it('marks payment as refunded and cancels booking on full refund', async () => {
      mocks.db.query.payments.findFirst.mockResolvedValue({
        id: 'payment-1',
        bookingId: 'booking-refund',
      });

      const res = await postEvent(makeEvent('charge.refunded', charge));
      expect(res.status).toBe(200);

      // Two db.update calls: payments then bookings
      expect(mocks.db.update).toHaveBeenCalledTimes(2);
      // First update chain: .set() receives payment status
      const paymentSet = mocks.db.update.mock.results[0].value.set;
      expect(paymentSet).toHaveBeenCalledWith({
        status: 'refunded',
        refundAmount: 100,
        stripeRefundId: 're_full',
      });
      // Second update chain: .set() receives booking cancellation
      const bookingSet = mocks.db.update.mock.results[1].value.set;
      expect(bookingSet).toHaveBeenCalledWith({ status: 'cancelled' });
    });

    it('marks payment as partially_refunded and does NOT cancel booking on partial refund', async () => {
      mocks.stripe.webhooks.constructEventAsync.mockResolvedValue(
        makeEvent('charge.refunded', {
          ...charge,
          amount_refunded: 5000,
        }),
      );
      mocks.db.query.payments.findFirst.mockResolvedValue({
        id: 'payment-1',
        bookingId: 'booking-partial',
      });

      const res = await postEvent(makeEvent('charge.refunded', charge));
      expect(res.status).toBe(200);

      // Only one db.update call (payment only — no booking cancellation)
      expect(mocks.db.update).toHaveBeenCalledTimes(1);
      // Payment status set to partially_refunded
      const paymentSet = mocks.db.update.mock.results[0].value.set;
      expect(paymentSet).toHaveBeenCalledWith({
        status: 'partially_refunded',
        refundAmount: 50,
        stripeRefundId: 're_full',
      });
    });

    it('skips when no matching payment found', async () => {
      mocks.db.query.payments.findFirst.mockResolvedValue(null);

      const res = await postEvent(makeEvent('charge.refunded', charge));
      expect(res.status).toBe(200);
      expect(mocks.db.update).not.toHaveBeenCalled();
    });
  });

  describe('account.updated', () => {
    const account = {
      id: 'acct_updated',
      charges_enabled: true,
      payouts_enabled: true,
      details_submitted: true,
    };

    beforeEach(() => {
      mocks.stripe.webhooks.constructEventAsync.mockResolvedValue(
        makeEvent('account.updated', account),
      );
    });

    function makeSelectResolving(rows: unknown[]) {
      const p = Promise.resolve(rows);
      const ch = {
        from: vi.fn(() => ch),
        where: vi.fn(() => ch),
        innerJoin: vi.fn(() => ch),
        leftJoin: vi.fn(() => ch),
        limit: vi.fn(() => ch),
        then: p.then.bind(p),
      };
      return ch;
    }

    it('updates tenant settings with stripe account status', async () => {
      const tenantRow = {
        id: 'tenant-1',
        stripeAccountId: 'acct_updated',
        settings: { currency: 'EUR' },
      };
      mocks.db.select.mockReturnValue(makeSelectResolving([tenantRow]));

      const res = await postEvent(makeEvent('account.updated', account));
      expect(res.status).toBe(200);
      expect(mocks.db.update).toHaveBeenCalled();
    });

    it('skips when no tenant matches the stripe account', async () => {
      mocks.db.select.mockReturnValue(makeSelectResolving([]));

      const res = await postEvent(makeEvent('account.updated', account));
      expect(res.status).toBe(200);
      expect(mocks.db.update).not.toHaveBeenCalled();
    });
  });

  describe('unknown event type', () => {
    it('returns 200 for unrecognised event types', async () => {
      mocks.stripe.webhooks.constructEventAsync.mockResolvedValue(makeEvent('unknown.event', {}));

      const res = await postEvent(makeEvent('unknown.event', {}));
      expect(res.status).toBe(200);
      expect(mocks.db.transaction).not.toHaveBeenCalled();
      expect(mocks.db.update).not.toHaveBeenCalled();
    });
  });
});
