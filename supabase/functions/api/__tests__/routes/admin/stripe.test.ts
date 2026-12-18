import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Hono } from 'hono';
import {
  createMockDb,
  createMockStripe,
  makeTenant,
} from '../../../../__tests__/helpers/mock-db.ts';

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

async function createApp() {
  const { adminStripeRouter } = await import('../../../routes/admin/stripe.ts');
  const app = new Hono();
  app.use('*', (c, next) => {
    c.set('tenant', makeTenant());
    c.set('user', { id: 'user-1', email: 'host@example.com', role: 'host', tenantId: 'tenant-1' });
    return next();
  });
  app.route('/', adminStripeRouter);
  return app;
}

describe('adminStripeRouter', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('GET /', () => {
    it('returns stripe account status when connected', async () => {
      mocks.stripe.accounts.retrieve.mockResolvedValue({
        id: 'acct_mock',
        charges_enabled: true,
        payouts_enabled: true,
        details_submitted: true,
      });

      const app = await createApp();
      const res = await app.request('/');
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.connected).toBe(true);
      expect(body.chargesEnabled).toBe(true);
    });

    it('returns connected:false when no stripe account', async () => {
      const app = await createApp();
      // Override tenant to have no stripeAccountId
      const app2 = new Hono();
      const { adminStripeRouter } = await import('../../../routes/admin/stripe.ts');
      app2.use('*', (c, next) => {
        c.set('tenant', makeTenant({ stripeAccountId: null }));
        c.set('user', {
          id: 'user-1',
          email: 'host@example.com',
          role: 'host',
          tenantId: 'tenant-1',
        });
        return next();
      });
      app2.route('/', adminStripeRouter);

      const res = await app2.request('/');
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ connected: false });
    });
  });

  describe('POST /onboarding', () => {
    it('creates account link for existing stripe account', async () => {
      mocks.stripe.accountLinks.create.mockResolvedValue({
        url: 'https://connect.stripe.com/setup/acct_mock',
      });

      const app = await createApp();
      const res = await app.request('/onboarding', {
        method: 'POST',
        headers: { Origin: 'https://example.com' },
      });
      expect(res.status).toBe(200);
      expect((await res.json()).url).toContain('stripe.com');
      expect(mocks.stripe.accountLinks.create).toHaveBeenCalled();
    });

    it('creates new stripe account when none exists and returns account link', async () => {
      const app = new Hono();
      const { adminStripeRouter } = await import('../../../routes/admin/stripe.ts');
      app.use('*', (c, next) => {
        c.set('tenant', makeTenant({ stripeAccountId: null }));
        c.set('user', {
          id: 'user-1',
          email: 'host@example.com',
          role: 'host',
          tenantId: 'tenant-1',
        });
        return next();
      });
      app.route('/', adminStripeRouter);

      mocks.stripe.accounts.create.mockResolvedValue({ id: 'acct_new' });
      mocks.stripe.accountLinks.create.mockResolvedValue({
        url: 'https://connect.stripe.com/setup/acct_new',
      });

      const res = await app.request('/onboarding', {
        method: 'POST',
        headers: { Origin: 'https://example.com' },
      });
      expect(res.status).toBe(200);
      expect(mocks.stripe.accounts.create).toHaveBeenCalled();
      expect(mocks.db.update).toHaveBeenCalled();
    });

    it('defaults origin to localhost:3000 when not provided', async () => {
      mocks.stripe.accountLinks.create.mockResolvedValue({
        url: 'https://connect.stripe.com/setup/acct_mock',
      });

      const app = await createApp();
      const res = await app.request('/onboarding', { method: 'POST' });
      expect(res.status).toBe(200);
    });
  });
});
