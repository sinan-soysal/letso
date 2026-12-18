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
    returning: vi.fn(() => p),
    then: p.then.bind(p),
  };
  return ch;
}

async function createApp() {
  const { tenantsRouter } = await import('../../../routes/superadmin/tenants.ts');
  const app = new Hono();
  app.route('/', tenantsRouter);
  return app;
}

describe('tenantsRouter (superadmin)', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('GET /', () => {
    it('lists all tenants', async () => {
      mocks.db.query.tenants.findMany.mockResolvedValue([
        { id: 'tenant-1', name: 'Seaside Rentals', slug: 'seaside' },
        { id: 'tenant-2', name: 'Other', slug: 'other' },
      ]);

      const app = await createApp();
      const res = await app.request('/');
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(2);
    });

    it('returns empty array when no tenants', async () => {
      mocks.db.query.tenants.findMany.mockResolvedValue([]);

      const app = await createApp();
      const res = await app.request('/');
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual([]);
    });
  });

  describe('POST /', () => {
    it('creates a new tenant', async () => {
      mocks.db.setInsertReturningSimple([{ id: 'tenant-new', name: 'New Tenant', slug: 'new' }]);

      const app = await createApp();
      const res = await app.request('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'New Tenant', slug: 'new' }),
      });
      expect(res.status).toBe(201);
      expect((await res.json()).slug).toBe('new');
    });
  });

  describe('GET /:id', () => {
    it('returns a tenant by id', async () => {
      const mockRows = [{ id: 'tenant-1', name: 'Seaside Rentals', slug: 'seaside' }];
      mocks.db.select.mockReturnValue({
        from: vi.fn(() => ({
          where: vi.fn(() => ({
            limit: vi.fn(() => Promise.resolve(mockRows)),
          })),
        })),
      });

      const app = await createApp();
      const res = await app.request('/tenant-1');
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.id).toBe('tenant-1');
    });

    it('returns 404 when tenant not found', async () => {
      mocks.db.select.mockReturnValue({
        from: vi.fn(() => ({
          where: vi.fn(() => ({
            limit: vi.fn(() => Promise.resolve([])),
          })),
        })),
      });

      const app = await createApp();
      const res = await app.request('/nonexistent');
      expect(res.status).toBe(404);
    });
  });

  describe('PUT /:id', () => {
    it('updates allowed fields on a tenant', async () => {
      mocks.db.update.mockReturnValue(
        makeUpdateResolve([{ id: 'tenant-1', name: 'Updated', status: 'suspended' }]),
      );

      const app = await createApp();
      const res = await app.request('/tenant-1', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Updated', status: 'suspended' }),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.name).toBe('Updated');
      expect(body.status).toBe('suspended');
    });

    it('ignores disallowed fields', async () => {
      mocks.db.update.mockReturnValue(makeUpdateResolve([{ id: 'tenant-1', name: 'Seaside' }]));

      const app = await createApp();
      const res = await app.request('/tenant-1', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ malicious: 'injected' }),
      });
      expect(res.status).toBe(200);
    });

    it('returns 404 when tenant not found', async () => {
      mocks.db.update.mockReturnValue(makeUpdateResolve([]));

      const app = await createApp();
      const res = await app.request('/nonexistent', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Nope' }),
      });
      expect(res.status).toBe(404);
    });
  });
});
