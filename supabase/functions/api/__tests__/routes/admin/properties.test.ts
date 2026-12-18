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
    limit: vi.fn(() => ch),
    then: p.then.bind(p),
  };
  return ch;
}

async function createApp() {
  const { adminPropertiesRouter } = await import('../../../routes/admin/properties.ts');
  const app = new Hono();
  app.use('*', (c, next) => {
    c.set('user', { id: 'user-1', email: 'host@example.com', role: 'host', tenantId: 'tenant-1' });
    return next();
  });
  app.route('/', adminPropertiesRouter);
  return app;
}

describe('adminPropertiesRouter', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('GET /', () => {
    it('lists properties for the user tenant', async () => {
      mocks.db.query.properties.findMany.mockResolvedValue([
        { id: 'prop-1', name: 'Villa', tenantId: 'tenant-1' },
      ]);

      const app = await createApp();
      const res = await app.request('/');
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(1);
      expect(body[0].name).toBe('Villa');
    });

    it('returns empty array when no properties', async () => {
      mocks.db.query.properties.findMany.mockResolvedValue([]);

      const app = await createApp();
      const res = await app.request('/');
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual([]);
    });
  });

  describe('POST /', () => {
    it('creates a property with tenantId from user', async () => {
      mocks.db.setInsertReturningSimple([
        { id: 'prop-new', name: 'New Villa', tenantId: 'tenant-1' },
      ]);

      const app = await createApp();
      const res = await app.request('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'New Villa',
          address: { line1: '123 St', city: 'London', postalCode: 'SW1A', country: 'UK' },
          propertyType: 'villa',
        }),
      });
      expect(res.status).toBe(201);
      expect((await res.json()).name).toBe('New Villa');
    });

    it('returns 400 when name is missing', async () => {
      const app = await createApp();
      const res = await app.request('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          address: { line1: '123 St', city: 'London', postalCode: 'SW1A', country: 'UK' },
        }),
      });
      expect(res.status).toBe(400);
    });

    it('returns 400 when address is missing required fields', async () => {
      const app = await createApp();
      const res = await app.request('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Villa', address: { line1: '123 St' } }),
      });
      expect(res.status).toBe(400);
    });
  });

  describe('PUT /:id', () => {
    it('updates property when found and belongs to tenant', async () => {
      mocks.db.select.mockReturnValue(
        makeSelectResolving([{ id: 'prop-1', tenantId: 'tenant-1' }]),
      );
      mocks.db.setInsertReturningSimple([{ id: 'prop-1', name: 'Updated' }]);

      const app = await createApp();
      const res = await app.request('/prop-1', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Updated' }),
      });
      expect(res.status).toBe(200);
      expect((await res.json()).name).toBe('Updated');
    });

    it('returns 404 when property not found', async () => {
      mocks.db.select.mockReturnValue(makeSelectResolving([]));

      const app = await createApp();
      const res = await app.request('/nonexistent', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Updated' }),
      });
      expect(res.status).toBe(404);
    });

    it('returns 404 when property belongs to another tenant', async () => {
      mocks.db.select.mockReturnValue(
        makeSelectResolving([{ id: 'prop-1', tenantId: 'other-tenant' }]),
      );

      const app = await createApp();
      const res = await app.request('/prop-1', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Updated' }),
      });
      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /:id', () => {
    it('deletes property when found and belongs to tenant', async () => {
      mocks.db.select.mockReturnValue(
        makeSelectResolving([{ id: 'prop-1', tenantId: 'tenant-1' }]),
      );

      const app = await createApp();
      const res = await app.request('/prop-1', { method: 'DELETE' });
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true });
    });

    it('returns 404 when property not found', async () => {
      mocks.db.select.mockReturnValue(makeSelectResolving([]));

      const app = await createApp();
      const res = await app.request('/nonexistent', { method: 'DELETE' });
      expect(res.status).toBe(404);
    });
  });
});
