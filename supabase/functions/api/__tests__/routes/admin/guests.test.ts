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

function makeUpdateResolve(rows: unknown[]) {
  const p = Promise.resolve(rows);
  const ch = {
    set: vi.fn(() => ch),
    where: vi.fn(() => ch),
    then: p.then.bind(p),
  };
  return ch;
}

async function createApp() {
  const { adminGuestsRouter } = await import('../../../routes/admin/guests.ts');
  const app = new Hono();
  app.use('*', (c, next) => {
    c.set('user', { id: 'user-1', email: 'host@example.com', role: 'host', tenantId: 'tenant-1' });
    return next();
  });
  app.route('/', adminGuestsRouter);
  return app;
}

describe('adminGuestsRouter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.db.setTxInsertReturning();
  });

  describe('GET /:id/export', () => {
    it('returns guest data with bookings, payments, and consent logs', async () => {
      mocks.db.query.guests.findFirst.mockResolvedValue({
        id: 'guest-1',
        email: 'guest@example.com',
        firstName: 'John',
        lastName: 'Doe',
        phone: '+1234567890',
        gdprConsentAt: new Date('2026-01-01'),
        createdAt: new Date('2025-06-01'),
      });
      mocks.db.query.bookings.findMany.mockResolvedValue([
        {
          id: 'booking-1',
          checkIn: '2026-07-01',
          checkOut: '2026-07-05',
          total: '500.00',
          status: 'confirmed',
        },
      ]);
      mocks.db.query.payments.findMany.mockResolvedValue([
        { id: 'payment-1', amount: '500.00', status: 'succeeded' },
      ]);
      mocks.db.query.consentLogs.findMany.mockResolvedValue([
        {
          action: 'granted',
          bookingId: 'booking-1',
          ipAddress: '127.0.0.1',
          createdAt: new Date(),
        },
      ]);

      const app = await createApp();
      const res = await app.request('/guest-1/export');
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.guest.email).toBe('guest@example.com');
      expect(body.bookings).toHaveLength(1);
      expect(body.payments).toHaveLength(1);
      expect(body.consentLogs).toHaveLength(1);
      expect(body.exportedAt).toBeTruthy();
    });

    it('returns 404 when guest not found', async () => {
      mocks.db.query.guests.findFirst.mockResolvedValue(null);

      const app = await createApp();
      const res = await app.request('/nonexistent/export');
      expect(res.status).toBe(404);
    });
  });

  describe('PUT /:id/consent', () => {
    it('grants consent', async () => {
      mocks.db.query.guests.findFirst.mockResolvedValue({
        id: 'guest-1',
        tenantId: 'tenant-1',
      });

      const app = await createApp();
      const res = await app.request('/guest-1/consent', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ consented: true }),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.status).toBe('consent_granted');
    });

    it('withdraws consent', async () => {
      mocks.db.query.guests.findFirst.mockResolvedValue({
        id: 'guest-1',
        tenantId: 'tenant-1',
      });

      const app = await createApp();
      const res = await app.request('/guest-1/consent', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ consented: false }),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.status).toBe('consent_withdrawn');
    });

    it('returns 404 when guest not found', async () => {
      mocks.db.query.guests.findFirst.mockResolvedValue(null);

      const app = await createApp();
      const res = await app.request('/guest-1/consent', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ consented: true }),
      });
      expect(res.status).toBe(404);
    });

    it('returns 400 when body is invalid', async () => {
      const app = await createApp();
      const res = await app.request('/guest-1/consent', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ consented: 'yes' }),
      });
      expect(res.status).toBe(400);
    });
  });

  describe('GET /:id/consent-history', () => {
    it('returns consent log entries', async () => {
      mocks.db.query.guests.findFirst.mockResolvedValue({ id: 'guest-1' });
      mocks.db.query.consentLogs.findMany.mockResolvedValue([
        {
          id: 'log-1',
          action: 'granted',
          bookingId: 'booking-1',
          ipAddress: '127.0.0.1',
          createdAt: new Date(),
        },
      ]);

      const app = await createApp();
      const res = await app.request('/guest-1/consent-history');
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(1);
      expect(body[0].action).toBe('granted');
    });

    it('returns 404 when guest not found', async () => {
      mocks.db.query.guests.findFirst.mockResolvedValue(null);

      const app = await createApp();
      const res = await app.request('/nonexistent/consent-history');
      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /:id', () => {
    it('anonymizes guest PII', async () => {
      mocks.db.query.guests.findFirst.mockResolvedValue({
        id: 'guest-1',
        tenantId: 'tenant-1',
      });
      mocks.db.update.mockReturnValue(makeUpdateResolve([]));

      const app = await createApp();
      const res = await app.request('/guest-1', { method: 'DELETE' });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.status).toBe('anonymized');
    });

    it('returns 404 when guest not found', async () => {
      mocks.db.query.guests.findFirst.mockResolvedValue(null);

      const app = await createApp();
      const res = await app.request('/nonexistent', { method: 'DELETE' });
      expect(res.status).toBe(404);
    });
  });
});
