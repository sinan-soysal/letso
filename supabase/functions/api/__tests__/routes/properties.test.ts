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
  const { propertiesRouter } = await import('../../routes/properties.ts');
  const app = new Hono();
  app.use('*', (c, next) => {
    c.set('tenant', makeTenant());
    return next();
  });
  app.route('/', propertiesRouter);
  return app;
}

describe('GET /properties', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.db.query.units.findMany.mockResolvedValue([]);
    mocks.db.select.mockReturnValue(makeSelectResolving([]));
  });

  it('returns active properties for the resolved tenant with unit stats', async () => {
    mocks.db.query.properties.findMany.mockResolvedValue([
      { id: 'prop-1', name: 'Sunset Villa', status: 'active', tenantId: 'tenant-1' },
    ]);

    const app = await createApp();
    const res = await app.request('/');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toHaveLength(1);
    expect(body[0].name).toBe('Sunset Villa');
    expect(body[0].unitCount).toBe(0);
    expect(body[0].minPrice).toBeNull();
    expect(body[0].maxPrice).toBeNull();
  });

  it('includes unit pricing when property has units', async () => {
    mocks.db.query.properties.findMany.mockResolvedValue([
      { id: 'prop-1', name: 'Sunset Villa', status: 'active', tenantId: 'tenant-1' },
    ]);
    mocks.db.query.units.findMany.mockResolvedValue([
      { id: 'unit-1', basePricePerNight: '150' },
      { id: 'unit-2', basePricePerNight: '250' },
    ]);

    const app = await createApp();
    const res = await app.request('/');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body[0].unitCount).toBe(2);
    expect(body[0].minPrice).toBe(150);
    expect(body[0].maxPrice).toBe(250);
  });

  it('returns empty array when tenant has no properties', async () => {
    mocks.db.query.properties.findMany.mockResolvedValue([]);

    const app = await createApp();
    const res = await app.request('/');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([]);
  });
});

describe('GET /properties/:id', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.db.query.units.findMany.mockResolvedValue([]);
    mocks.db.select.mockReturnValue(makeSelectResolving([]));
  });

  it('returns property when found', async () => {
    mocks.db.query.properties.findFirst.mockResolvedValue({
      id: 'prop-1',
      name: 'Sunset Villa',
      tenantId: 'tenant-1',
      status: 'active',
    });

    const app = await createApp();
    const res = await app.request('/prop-1');
    expect(res.status).toBe(200);
    expect((await res.json()).name).toBe('Sunset Villa');
  });

  it('returns 404 when property not found', async () => {
    mocks.db.query.properties.findFirst.mockResolvedValue(null);

    const app = await createApp();
    const res = await app.request('/nonexistent');
    expect(res.status).toBe(404);
  });

  it('includes unit pricing and counts', async () => {
    mocks.db.query.properties.findFirst.mockResolvedValue({
      id: 'prop-1',
      name: 'Sunset Villa',
      tenantId: 'tenant-1',
      status: 'active',
    });
    mocks.db.query.units.findMany.mockResolvedValue([{ id: 'unit-1', basePricePerNight: '150' }]);

    const app = await createApp();
    const res = await app.request('/prop-1');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.unitCount).toBe(1);
    expect(body.minPrice).toBe(150);
    expect(body.maxPrice).toBe(150);
  });

  it('includes average rating when property has units with reviews', async () => {
    mocks.db.query.properties.findFirst.mockResolvedValue({
      id: 'prop-1',
      name: 'Sunset Villa',
      tenantId: 'tenant-1',
      status: 'active',
    });
    mocks.db.query.units.findMany.mockResolvedValue([{ id: 'unit-1', basePricePerNight: '150' }]);
    mocks.db.select.mockImplementation(() => {
      const ch = {
        from: vi.fn(() => ch),
        where: vi.fn(() => ch),
        innerJoin: vi.fn(() => ch),
        leftJoin: vi.fn(() => ch),
        orderBy: vi.fn(() => ch),
        groupBy: vi.fn(() => ch),
        limit: vi.fn(() => ch),
        then: Promise.resolve([
          {
            avg: '4.5',
            count: 10,
            clean: '4.7',
            accurate: '4.3',
            comm: '4.8',
          },
        ]).then.bind(
          Promise.resolve([
            {
              avg: '4.5',
              count: 10,
              clean: '4.7',
              accurate: '4.3',
              comm: '4.8',
            },
          ]),
        ),
      };
      return ch;
    });

    const app = await createApp();
    const res = await app.request('/prop-1');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.averageRating).toBe(4.5);
    expect(body.totalReviews).toBe(10);
    expect(body.averageCleanliness).toBe(4.7);
    expect(body.averageAccuracy).toBe(4.3);
    expect(body.averageCommunication).toBe(4.8);
  });
});
