import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Hono } from 'hono';
import { createMockDb, makeTenant } from '../../../__tests__/helpers/mock-db.ts';

const mocks = { db: createMockDb() };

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

async function createApp() {
  const { brandingRouter } = await import('../../routes/branding.ts');
  const app = new Hono();
  app.use('*', (c, next) => {
    c.set('tenant', makeTenant());
    return next();
  });
  app.route('/', brandingRouter);
  return app;
}

describe('brandingRouter', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('GET /', () => {
    it('returns branding and currency for the resolved tenant', async () => {
      const branding = { primaryColor: '#2563eb', fontFamily: 'Inter, sans-serif' };
      const settings = { currency: 'EUR' };
      mocks.db.select.mockReturnValue(makeSelectResolving([{ branding, settings }]));

      const app = await createApp();
      const res = await app.request('/');
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.branding.primaryColor).toBe('#2563eb');
      expect(body.branding.fontFamily).toBe('Inter, sans-serif');
      expect(body.currency).toBe('EUR');
    });

    it('defaults currency to USD when not set in settings', async () => {
      const branding = {};
      const settings = {};
      mocks.db.select.mockReturnValue(makeSelectResolving([{ branding, settings }]));

      const app = await createApp();
      const res = await app.request('/');
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.currency).toBe('USD');
    });

    it('returns 404 when tenant not found', async () => {
      mocks.db.select.mockReturnValue(makeSelectResolving([]));

      const app = await createApp();
      const res = await app.request('/');
      expect(res.status).toBe(404);
      expect(await res.json()).toEqual({ error: 'Tenant not found' });
    });
  });
});
