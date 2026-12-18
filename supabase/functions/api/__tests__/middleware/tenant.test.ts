import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Hono } from 'hono';
import { createMockRedis, createMockDb, makeTenant } from '../../../__tests__/helpers/mock-db.ts';

// Use an object wrapper so the hoisted factory can assign into it
const mockState: {
  redis: ReturnType<typeof createMockRedis>;
  db: ReturnType<typeof createMockDb>;
} = {
  redis: createMockRedis(),
  db: createMockDb(),
};

vi.mock('../../lib/redis.ts', () => ({
  redis: mockState.redis,
}));

vi.mock('../../lib/db.ts', () => ({
  supabase: {},
  db: {
    query: mockState.db.query,
    select: mockState.db.select,
    insert: mockState.db.insert,
    update: mockState.db.update,
    delete: mockState.db.delete,
    transaction: mockState.db.transaction,
  },
}));

async function createApp() {
  const { tenantMiddleware } = await import('../../middleware/tenant.ts');
  const app = new Hono();
  app.use('*', tenantMiddleware);
  app.get('/test', (c) => c.json({ tenantId: c.get('tenant').id }));
  app.get('/superadmin/test', (c) => c.json({ ok: true }));
  return app;
}

function mockSelectResult(result: unknown[]) {
  mockState.db.selectChain.limit.mockReturnValue(Promise.resolve(result));
}

describe('tenantMiddleware', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockState.redis._clear();
  });

  it('resolves tenant from Redis cache', async () => {
    const tenant = makeTenant();
    await mockState.redis.set('tenant:example.com', JSON.stringify(tenant));

    const app = await createApp();
    const res = await app.request('/test', { headers: { host: 'example.com' } });

    expect(res.status).toBe(200);
    expect((await res.json()).tenantId).toBe('tenant-1');
  });

  it('resolves tenant from DB via customDomain when cache missed', async () => {
    mockSelectResult([makeTenant()]);

    const app = await createApp();
    const res = await app.request('/test', { headers: { host: 'my-custom-domain.com' } });

    expect(res.status).toBe(200);
    expect((await res.json()).tenantId).toBe('tenant-1');
  });

  it('resolves tenant from DB via slug when host subdomain matches', async () => {
    mockSelectResult([makeTenant()]);

    const app = await createApp();
    const res = await app.request('/test', { headers: { host: 'seaside.example.com' } });

    expect(res.status).toBe(200);
    expect((await res.json()).tenantId).toBe('tenant-1');
  });

  it('falls back to tenant_slug query param when host-based lookup fails', async () => {
    mockState.db.selectChain.limit.mockResolvedValueOnce([]).mockResolvedValueOnce([makeTenant()]);

    const app = await createApp();
    const res = await app.request('/test?tenant_slug=seaside', {
      headers: { host: 'unknown.com' },
    });

    expect(res.status).toBe(200);
    expect((await res.json()).tenantId).toBe('tenant-1');
  });

  it('returns 404 when no tenant found', async () => {
    mockSelectResult([]);

    const app = await createApp();
    const res = await app.request('/test', { headers: { host: 'nonexistent.com' } });

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'Unknown tenant' });
  });

  it('uses x-forwarded-host header when present', async () => {
    const tenant = makeTenant({ id: 'forwarded-tenant' });
    await mockState.redis.set('tenant:forwarded-host.com', JSON.stringify(tenant));

    const app = await createApp();
    const res = await app.request('/test', {
      headers: { 'x-forwarded-host': 'forwarded-host.com', host: 'original.com' },
    });

    expect(res.status).toBe(200);
    expect((await res.json()).tenantId).toBe('forwarded-tenant');
  });

  it('handles Redis being unavailable (noop fallback)', async () => {
    mockState.redis.get.mockResolvedValue(null);
    mockSelectResult([makeTenant()]);

    const app = await createApp();
    const res = await app.request('/test', { headers: { host: 'seaside.example.com' } });

    expect(res.status).toBe(200);
  });

  it('skips tenant resolution for /superadmin/ paths', async () => {
    const app = await createApp();
    const res = await app.request('/superadmin/test', { headers: { host: 'unknown.com' } });
    // Would return 404 if tenant middleware ran, but skips so we get 200
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it('returns 403 when tenant is suspended', async () => {
    mockSelectResult([makeTenant({ status: 'suspended' })]);

    const app = await createApp();
    const res = await app.request('/test', { headers: { host: 'suspended.example.com' } });

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: 'Tenant is suspended' });
  });
});
