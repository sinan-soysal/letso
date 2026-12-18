import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Hono } from 'hono';
import { createMockSupabase, makeTenant } from '../../../__tests__/helpers/mock-db.ts';

const mockSupabase = createMockSupabase();

let selectResult: unknown[] = [];

function makeSelectChain() {
  const p = Promise.resolve(selectResult);
  const ch = {
    from: vi.fn(() => ch),
    where: vi.fn(() => ch),
    limit: vi.fn(() => p),
  };
  return ch;
}

vi.mock('../../lib/db.ts', () => ({
  supabase: mockSupabase,
  db: {
    select: vi.fn(() => makeSelectChain()),
    query: {},
    insert: vi.fn(() => ({ values: vi.fn(() => ({ returning: vi.fn() })) })),
  },
}));

async function createApp() {
  const { tenantMiddleware } = await import('../../middleware/tenant.ts');
  const { authMiddleware } = await import('../../middleware/auth.ts');
  const app = new Hono();
  app.use('*', async (c, next) => {
    c.set('tenant', makeTenant());
    await next();
  });
  app.use('*', authMiddleware);
  app.get('/test', (c) => c.json({ userId: c.get('user').id }));
  return app;
}

describe('authMiddleware', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    selectResult = [];
  });

  it('rejects missing Authorization header', async () => {
    const app = await createApp();
    const res = await app.request('/test');
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Missing token' });
  });

  it('rejects non-Bearer Authorization header', async () => {
    const app = await createApp();
    const res = await app.request('/test', {
      headers: { Authorization: 'Basic token123' },
    });
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Missing token' });
  });

  it('rejects invalid or expired token', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: null },
      error: new Error('Invalid token'),
    });

    const app = await createApp();
    const res = await app.request('/test', {
      headers: { Authorization: 'Bearer bad-token' },
    });
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Invalid or expired token' });
  });

  it('returns 404 when user tenant_id does not match any tenant', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: {
        user: {
          id: 'user-2',
          email: 'other@example.com',
          app_metadata: { role: 'host', tenant_id: 'other-tenant' },
          user_metadata: {},
        },
      },
      error: null,
    });
    selectResult = [];

    const app = await createApp();
    const res = await app.request('/test', {
      headers: { Authorization: 'Bearer valid-token' },
    });
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'Tenant not found' });
  });

  it('allows super_admin from any tenant', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: {
        user: {
          id: 'admin-1',
          email: 'admin@example.com',
          app_metadata: { role: 'super_admin', tenant_id: 'other-tenant' },
          user_metadata: {},
        },
      },
      error: null,
    });
    selectResult = [makeTenant({ id: 'other-tenant' })];

    const app = await createApp();
    const res = await app.request('/test', {
      headers: { Authorization: 'Bearer admin-token' },
    });
    expect(res.status).toBe(200);
    expect((await res.json()).userId).toBe('admin-1');
  });

  it('allows user from the same tenant', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: {
        user: {
          id: 'user-1',
          email: 'user@example.com',
          app_metadata: { role: 'host', tenant_id: 'tenant-1' },
          user_metadata: {},
        },
      },
      error: null,
    });
    selectResult = [makeTenant({ id: 'tenant-1' })];

    const app = await createApp();
    const res = await app.request('/test', {
      headers: { Authorization: 'Bearer valid-token' },
    });
    expect(res.status).toBe(200);
    expect((await res.json()).userId).toBe('user-1');
  });

  it('falls back to user_metadata when app_metadata is missing', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: {
        user: {
          id: 'user-1',
          email: 'user@example.com',
          app_metadata: {},
          user_metadata: { role: 'host', tenant_id: 'tenant-1' },
        },
      },
      error: null,
    });
    selectResult = [makeTenant({ id: 'tenant-1' })];

    const app = await createApp();
    const res = await app.request('/test', {
      headers: { Authorization: 'Bearer valid-token' },
    });
    expect(res.status).toBe(200);
    expect((await res.json()).userId).toBe('user-1');
  });
});
