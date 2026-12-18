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

vi.mock('../../../lib/logger.ts', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

function makeSelectResolving(rows: unknown[]) {
  const p = Promise.resolve(rows);
  const ch = {
    from: vi.fn(() => ch),
    where: vi.fn(() => ch),
    limit: vi.fn(() => ch),
    then: p.then.bind(p),
  };
  return ch;
}

function makeUpdateResolve(rows: unknown[]) {
  const p = Promise.resolve(rows);
  const ch = {
    set: vi.fn(() => ch),
    where: vi.fn(() => ch),
    returning: vi.fn(() => p),
    then: p.then.bind(p),
  };
  return ch;
}

async function createApp() {
  const { adminTenantRouter } = await import('../../../routes/admin/tenant.ts');
  const app = new Hono();
  app.use('*', (c, next) => {
    c.set('user', { id: 'user-1', email: 'host@example.com', role: 'host', tenantId: 'tenant-1' });
    return next();
  });
  app.route('/', adminTenantRouter);
  return app;
}

describe('adminTenantRouter', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('GET /branding', () => {
    it('returns current branding for the user tenant', async () => {
      const branding = { primaryColor: '#2563eb' };
      mocks.db.select.mockReturnValue(makeSelectResolving([{ branding }]));

      const app = await createApp();
      const res = await app.request('/branding');
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.branding.primaryColor).toBe('#2563eb');
    });

    it('returns 404 when tenant not found', async () => {
      mocks.db.select.mockReturnValue(makeSelectResolving([]));

      const app = await createApp();
      const res = await app.request('/branding');
      expect(res.status).toBe(404);
    });
  });

  describe('PUT /branding', () => {
    it('updates branding with allowed fields', async () => {
      const newBranding = {
        primaryColor: '#16a34a',
        fontFamily: 'Georgia, serif',
        logoUrl: 'https://example.com/logo.png',
      };
      mocks.db.update.mockReturnValue(makeUpdateResolve([{ branding: newBranding }]));

      const app = await createApp();
      const res = await app.request('/branding', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newBranding),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.branding.primaryColor).toBe('#16a34a');
    });

    it('rejects unknown fields', async () => {
      mocks.db.update.mockReturnValue(makeUpdateResolve([{ branding: {} }]));

      const app = await createApp();
      const res = await app.request('/branding', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ malicious: 'should be ignored' }),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.branding).not.toHaveProperty('malicious');
    });
  });

  describe('PUT /domain', () => {
    it('sets custom domain on tenant', async () => {
      mocks.db.query.tenants.findFirst.mockResolvedValue(null);
      mocks.db.update.mockReturnValue(
        makeUpdateResolve([
          {
            customDomain: 'bookings.example.com',
            settings: { domainVerificationToken: 'abc-123' },
          },
        ]),
      );

      const app = await createApp();
      const res = await app.request('/domain', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: 'bookings.example.com' }),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.domain).toBe('bookings.example.com');
      expect(body.verificationToken).toBeTruthy();
      expect(body.verificationType).toBe('TXT');
    });

    it('rejects invalid domain format', async () => {
      const app = await createApp();
      const res = await app.request('/domain', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: 'not-a-domain' }),
      });
      expect(res.status).toBe(400);
    });

    it('returns 409 when domain already in use', async () => {
      mocks.db.query.tenants.findFirst.mockResolvedValue({ id: 'other-tenant' });

      const app = await createApp();
      const res = await app.request('/domain', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: 'bookings.example.com' }),
      });
      expect(res.status).toBe(409);
    });

    it('requires domain field', async () => {
      const app = await createApp();
      const res = await app.request('/domain', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      expect(res.status).toBe(400);
    });
  });

  describe('GET /domain/status', () => {
    it('returns current domain status', async () => {
      mocks.db.select.mockReturnValue(
        makeSelectResolving([
          {
            customDomain: 'bookings.example.com',
            settings: {
              domainVerificationToken: 'tok-1',
              domainVerifiedAt: '2026-06-21T12:00:00Z',
            },
          },
        ]),
      );

      const app = await createApp();
      const res = await app.request('/domain/status');
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.domain).toBe('bookings.example.com');
      expect(body.verifiedAt).toBeTruthy();
      expect(body.verificationToken).toBe('tok-1');
    });

    it('returns nulls when no domain configured', async () => {
      mocks.db.select.mockReturnValue(
        makeSelectResolving([
          {
            customDomain: null,
            settings: {},
          },
        ]),
      );

      const app = await createApp();
      const res = await app.request('/domain/status');
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.domain).toBeNull();
    });
  });
});
