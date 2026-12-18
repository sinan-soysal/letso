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
    leftJoin: vi.fn(() => ch),
    limit: vi.fn(() => ch),
    orderBy: vi.fn(() => ch),
    groupBy: vi.fn(() => ch),
    then: p.then.bind(p),
  };
  return ch;
}

async function createApp() {
  const { adminUnitsRouter } = await import('../../../routes/admin/units.ts');
  const app = new Hono();
  app.use('*', (c, next) => {
    c.set('user', { id: 'user-1', email: 'host@example.com', role: 'host', tenantId: 'tenant-1' });
    return next();
  });
  app.route('/', adminUnitsRouter);
  return app;
}

describe('adminUnitsRouter', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('GET /', () => {
    it('returns all units for tenant', async () => {
      mocks.db.select.mockReturnValue(
        makeSelectResolving([{ units: { id: 'unit-1', name: 'Suite 1', propertyId: 'prop-1' } }]),
      );

      const app = await createApp();
      const res = await app.request('/');
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(1);
      expect(body[0].name).toBe('Suite 1');
    });

    it('filters by propertyId', async () => {
      mocks.db.select.mockReturnValue(
        makeSelectResolving([{ units: { id: 'unit-2', name: 'Suite 2', propertyId: 'prop-1' } }]),
      );

      const app = await createApp();
      const res = await app.request('/?propertyId=prop-1');
      expect(res.status).toBe(200);
      expect(await res.json()).toHaveLength(1);
    });

    it('returns empty array when no units', async () => {
      mocks.db.select.mockReturnValue(makeSelectResolving([]));

      const app = await createApp();
      const res = await app.request('/');
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual([]);
    });
  });

  describe('POST /', () => {
    it('creates unit when property belongs to tenant', async () => {
      const propId = '550e8400-e29b-41d4-a716-446655440000';
      mocks.db.select.mockReturnValueOnce(makeSelectResolving([{ id: propId }]));
      mocks.db.setInsertReturningSimple([{ id: 'unit-new', name: 'New Unit', propertyId: propId }]);

      const app = await createApp();
      const res = await app.request('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'New Unit', propertyId: propId, basePricePerNight: '100' }),
      });
      expect(res.status).toBe(201);
    });

    it('returns 404 when property not found or not owned', async () => {
      const propId = '550e8400-e29b-41d4-a716-446655440001';
      mocks.db.select.mockReturnValueOnce(makeSelectResolving([]));

      const app = await createApp();
      const res = await app.request('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'New Unit', propertyId: propId, basePricePerNight: '100' }),
      });
      expect(res.status).toBe(404);
    });
  });

  describe('PUT /:id', () => {
    it('updates unit when found and belongs to tenant', async () => {
      mocks.db.select.mockReturnValueOnce(
        makeSelectResolving([{ units: { id: 'unit-1' }, properties: { tenantId: 'tenant-1' } }]),
      );
      mocks.db.setInsertReturningSimple([{ id: 'unit-1', name: 'Updated' }]);

      const app = await createApp();
      const res = await app.request('/unit-1', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Updated' }),
      });
      expect(res.status).toBe(200);
    });

    it('returns 404 when unit not found', async () => {
      mocks.db.select.mockReturnValueOnce(makeSelectResolving([]));

      const app = await createApp();
      const res = await app.request('/nonexistent', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Updated' }),
      });
      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /:id', () => {
    it('deletes unit when found and belongs to tenant', async () => {
      mocks.db.select.mockReturnValueOnce(
        makeSelectResolving([{ units: { id: 'unit-1' }, properties: { tenantId: 'tenant-1' } }]),
      );

      const app = await createApp();
      const res = await app.request('/unit-1', { method: 'DELETE' });
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true });
    });

    it('returns 404 when unit not found', async () => {
      mocks.db.select.mockReturnValueOnce(makeSelectResolving([]));

      const app = await createApp();
      const res = await app.request('/nonexistent', { method: 'DELETE' });
      expect(res.status).toBe(404);
    });
  });
});
