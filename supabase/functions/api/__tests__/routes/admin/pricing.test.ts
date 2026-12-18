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

function makeSelectResolving(rows: unknown[]) {
  const p = Promise.resolve(rows);
  const ch = {
    from: vi.fn(() => ch),
    where: vi.fn(() => ch),
    innerJoin: vi.fn(() => ch),
    limit: vi.fn(() => ch),
    orderBy: vi.fn(() => ch),
    then: p.then.bind(p),
  };
  return ch;
}

async function createApp() {
  const { pricingRouter } = await import('../../../routes/admin/pricing.ts');
  const app = new Hono();
  app.use('*', (c, next) => {
    c.set('user', { id: 'user-1', email: 'host@example.com', role: 'host', tenantId: 'tenant-1' });
    return next();
  });
  app.route('/', pricingRouter);
  return app;
}

describe('pricingRouter', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('GET /', () => {
    it('lists pricing rules for the tenant', async () => {
      mocks.db.select.mockReturnValue(
        makeSelectResolving([
          { pricing_rules: { id: 'rule-1', unitId: 'unit-1', pricePerNight: '200' } },
        ]),
      );

      const app = await createApp();
      const res = await app.request('/');
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(1);
      expect(body[0].pricePerNight).toBe('200');
    });

    it('filters by unitId', async () => {
      mocks.db.select.mockReturnValue(makeSelectResolving([]));

      const app = await createApp();
      const res = await app.request('/?unitId=unit-1');
      expect(res.status).toBe(200);
    });

    it('returns empty array when no rules', async () => {
      mocks.db.select.mockReturnValue(makeSelectResolving([]));

      const app = await createApp();
      const res = await app.request('/');
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual([]);
    });
  });

  describe('POST /', () => {
    it('creates rule when unit belongs to tenant', async () => {
      mocks.db.select.mockReturnValueOnce(
        makeSelectResolving([{ units: { id: 'unit-1' }, properties: { tenantId: 'tenant-1' } }]),
      );
      mocks.db.setInsertReturningSimple([
        { id: 'rule-new', unitId: 'unit-1', pricePerNight: '250' },
      ]);

      const app = await createApp();
      const res = await app.request('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ unitId: 'unit-1', pricePerNight: '250' }),
      });
      expect(res.status).toBe(201);
    });

    it('returns 404 when unit not found or not owned', async () => {
      mocks.db.select.mockReturnValueOnce(makeSelectResolving([]));

      const app = await createApp();
      const res = await app.request('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ unitId: 'bad-unit', pricePerNight: '250' }),
      });
      expect(res.status).toBe(404);
    });
  });

  describe('PUT /:id', () => {
    it('updates rule when found and belongs to tenant', async () => {
      mocks.db.select.mockReturnValueOnce(
        makeSelectResolving([
          {
            pricing_rules: { id: 'rule-1' },
            units: { id: 'unit-1' },
            properties: { tenantId: 'tenant-1' },
          },
        ]),
      );
      mocks.db.setInsertReturningSimple([{ id: 'rule-1', pricePerNight: '300' }]);

      const app = await createApp();
      const res = await app.request('/rule-1', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pricePerNight: '300' }),
      });
      expect(res.status).toBe(200);
    });

    it('returns 404 when rule not found', async () => {
      mocks.db.select.mockReturnValueOnce(makeSelectResolving([]));

      const app = await createApp();
      const res = await app.request('/nonexistent', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pricePerNight: '300' }),
      });
      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /:id', () => {
    it('deletes rule when found and belongs to tenant', async () => {
      mocks.db.select.mockReturnValueOnce(
        makeSelectResolving([
          {
            pricing_rules: { id: 'rule-1' },
            units: { id: 'unit-1' },
            properties: { tenantId: 'tenant-1' },
          },
        ]),
      );

      const app = await createApp();
      const res = await app.request('/rule-1', { method: 'DELETE' });
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true });
    });

    it('returns 404 when rule not found', async () => {
      mocks.db.select.mockReturnValueOnce(makeSelectResolving([]));

      const app = await createApp();
      const res = await app.request('/nonexistent', { method: 'DELETE' });
      expect(res.status).toBe(404);
    });
  });
});
