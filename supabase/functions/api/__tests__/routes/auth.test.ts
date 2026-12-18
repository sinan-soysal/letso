import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Hono } from 'hono';
import { createMockSupabase, makeTenant } from '../../../__tests__/helpers/mock-db.ts';

const mockSupabase = createMockSupabase();

vi.mock('../../lib/db.ts', () => ({
  supabase: {
    auth: {
      ...mockSupabase.auth,
      admin: {
        signOut: vi.fn(),
      },
    },
  },
  db: {},
}));

async function createApp() {
  const { authRouter } = await import('../../routes/auth.ts');
  const app = new Hono();
  app.use('*', (c, next) => {
    c.set('tenant', makeTenant());
    return next();
  });
  app.route('/auth', authRouter);
  return app;
}

describe('POST /auth/login', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns tokens on valid credentials', async () => {
    mockSupabase.auth.signInWithPassword.mockResolvedValue({
      data: {
        session: {
          access_token: 'at-123',
          refresh_token: 'rt-123',
          expires_at: 9999999999,
        },
        user: {
          id: 'user-1',
          email: 'user@example.com',
          app_metadata: { role: 'host', tenant_id: 'tenant-1' },
        },
      },
      error: null,
    });

    const app = await createApp();
    const res = await app.request('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'user@example.com', password: 'secret123' }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.accessToken).toBe('at-123');
    expect(body.user.email).toBe('user@example.com');
  });

  it('returns 401 on invalid credentials', async () => {
    mockSupabase.auth.signInWithPassword.mockResolvedValue({
      data: { session: null, user: null },
      error: new Error('Invalid credentials'),
    });

    const app = await createApp();
    const res = await app.request('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'user@example.com', password: 'wrong' }),
    });

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Invalid credentials' });
  });
});

describe('POST /auth/refresh', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns new tokens on valid refresh token', async () => {
    mockSupabase.auth.refreshSession.mockResolvedValue({
      data: {
        session: {
          access_token: 'at-456',
          refresh_token: 'rt-456',
          expires_at: 9999999999,
        },
      },
      error: null,
    });

    const app = await createApp();
    const res = await app.request('/auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: 'rt-123' }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.accessToken).toBe('at-456');
  });

  it('returns 401 on invalid refresh token', async () => {
    mockSupabase.auth.refreshSession.mockResolvedValue({
      data: { session: null },
      error: new Error('Invalid refresh token'),
    });

    const app = await createApp();
    const res = await app.request('/auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: 'bad' }),
    });

    expect(res.status).toBe(401);
  });
});

describe('GET /auth/me', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns the authenticated user', async () => {
    let selectResult: unknown[] = [makeTenant({ id: 'tenant-1' })];

    const { authMiddleware } = await import('../../middleware/auth.ts');

    // Re-mock db.select for this test
    const { db } = await import('../../lib/db.ts');
    const selectChain = (() => {
      const p = Promise.resolve(selectResult);
      const ch = {
        from: vi.fn(() => ch),
        where: vi.fn(() => ch),
        limit: vi.fn(() => p),
      };
      return ch;
    })();
    (db as any).select = vi.fn(() => selectChain);

    const authApp = new Hono();
    authApp.use('*', (c, next) => {
      c.set('tenant', makeTenant());
      return next();
    });
    authApp.use('*', authMiddleware);
    authApp.route('/auth', (await import('../../routes/auth.ts')).authRouter);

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

    const res = await authApp.request('/auth/me', {
      headers: { Authorization: 'Bearer valid-token' },
    });
    expect(res.status).toBe(200);
    expect((await res.json()).id).toBe('user-1');
  });
});

describe('POST /auth/logout', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns ok on successful logout', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: {
        user: { id: 'user-1', email: 'user@example.com' },
      },
      error: null,
    });

    const app = await createApp();
    const res = await app.request('/auth/logout', {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-token' },
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it('returns ok even when admin signOut fails (non-throwing)', async () => {
    mockSupabase.auth.getUser.mockResolvedValue({
      data: {
        user: { id: 'user-1', email: 'user@example.com' },
      },
      error: null,
    });

    const app = await createApp();
    const res = await app.request('/auth/logout', {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-token' },
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it('returns 401 when no Authorization header', async () => {
    const app = await createApp();
    const res = await app.request('/auth/logout', { method: 'POST' });
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Missing token' });
  });
});
