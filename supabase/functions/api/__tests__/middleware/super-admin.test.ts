import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Hono } from 'hono';
import { createMockSupabase } from '../../../__tests__/helpers/mock-db.ts';

const mockSupabase = createMockSupabase();

vi.mock('../../lib/db.ts', () => ({
  supabase: mockSupabase,
  db: {},
}));

async function createApp() {
  const { superAdminMiddleware } = await import('../../middleware/super-admin.ts');
  const app = new Hono();
  app.use('*', superAdminMiddleware);
  app.get('/test', (c) => c.json({ role: c.get('user').role }));
  return app;
}

describe('superAdminMiddleware', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects missing Authorization header', async () => {
    const app = await createApp();
    const res = await app.request('/test');
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Missing token' });
  });

  it('rejects invalid token', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: { user: null },
      error: new Error('Invalid token'),
    });

    const app = await createApp();
    const res = await app.request('/test', {
      headers: { Authorization: 'Bearer bad-token' },
    });
    expect(res.status).toBe(401);
  });

  it('rejects non-super-admin role', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: {
        user: {
          id: 'user-1',
          email: 'host@example.com',
          app_metadata: { role: 'host' },
          user_metadata: {},
        },
      },
      error: null,
    });

    const app = await createApp();
    const res = await app.request('/test', {
      headers: { Authorization: 'Bearer host-token' },
    });
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: 'Forbidden' });
  });

  it('allows super_admin role', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: {
        user: {
          id: 'admin-1',
          email: 'admin@example.com',
          app_metadata: { role: 'super_admin' },
          user_metadata: {},
        },
      },
      error: null,
    });

    const app = await createApp();
    const res = await app.request('/test', {
      headers: { Authorization: 'Bearer admin-token' },
    });
    expect(res.status).toBe(200);
    expect((await res.json()).role).toBe('super_admin');
  });
});
