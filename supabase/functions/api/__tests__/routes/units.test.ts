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

async function createApp() {
  const { unitsRouter } = await import('../../routes/units.ts');
  const app = new Hono();
  app.use('*', (c, next) => {
    c.set('tenant', makeTenant());
    return next();
  });
  app.route('/', unitsRouter);
  return app;
}

describe('GET /units', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns 400 when propertyId is missing', async () => {
    const app = await createApp();
    const res = await app.request('/');
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'propertyId required' });
  });

  it('returns 404 when property does not belong to tenant', async () => {
    mocks.db.selectChain.limit.mockResolvedValue([]);

    const app = await createApp();
    const res = await app.request('/?propertyId=prop-1');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'Property not found' });
  });

  it('returns units for the property', async () => {
    mocks.db.selectChain.limit.mockResolvedValue([{ id: 'prop-1' }]);
    mocks.db.query.units.findMany.mockResolvedValue([
      { id: 'unit-1', name: 'Ocean View Suite', propertyId: 'prop-1' },
    ]);

    const app = await createApp();
    const res = await app.request('/?propertyId=prop-1');
    expect(res.status).toBe(200);
    expect(await res.json()).toHaveLength(1);
  });

  it('returns empty array when property has no units', async () => {
    mocks.db.selectChain.limit.mockResolvedValue([{ id: 'prop-1' }]);
    mocks.db.query.units.findMany.mockResolvedValue([]);

    const app = await createApp();
    const res = await app.request('/?propertyId=prop-1');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([]);
  });
});
