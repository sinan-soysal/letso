import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Hono } from 'hono';

function createMockSupabaseWithAdmin() {
  return {
    auth: {
      admin: {
        listUsers: vi.fn(),
        createUser: vi.fn(),
        updateUserById: vi.fn(),
        deleteUser: vi.fn(),
        generateLink: vi.fn(),
      },
    },
  };
}

const mockSupabase = createMockSupabaseWithAdmin();

vi.mock('../../../lib/db.ts', () => ({
  supabase: mockSupabase,
  db: {},
}));

async function createApp() {
  const { superadminUsersRouter } = await import('../../../routes/superadmin/users.ts');
  const app = new Hono();
  app.route('/', superadminUsersRouter);
  return app;
}

const T1 = '00000000-0000-0000-0000-000000000001';

const fakeUser = (overrides: Record<string, unknown> = {}) => ({
  id: 'user-1',
  email: 'user@example.com',
  app_metadata: { role: 'host', tenant_id: T1 },
  created_at: '2025-01-01T00:00:00Z',
  last_sign_in_at: '2025-06-01T00:00:00Z',
  email_confirmed_at: '2025-01-01T00:00:01Z',
  ...overrides,
});

describe('superadminUsersRouter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('GET /', () => {
    it('lists all users', async () => {
      mockSupabase.auth.admin.listUsers.mockResolvedValue({
        data: {
          users: [
            fakeUser({ id: 'user-1', email: 'alice@example.com' }),
            fakeUser({ id: 'user-2', email: 'bob@example.com' }),
          ],
        },
        error: null,
      });

      const app = await createApp();
      const res = await app.request('/');
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveLength(2);
      expect(body[0].email).toBe('alice@example.com');
      expect(body[0].role).toBe('host');
      expect(body[0].tenantId).toBe(T1);
    });

    it('returns empty array when no users', async () => {
      mockSupabase.auth.admin.listUsers.mockResolvedValue({
        data: { users: [] },
        error: null,
      });

      const app = await createApp();
      const res = await app.request('/');
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual([]);
    });

    it('returns 500 on supabase error', async () => {
      mockSupabase.auth.admin.listUsers.mockResolvedValue({
        data: { users: [] },
        error: new Error('Connection failed'),
      });

      const app = await createApp();
      const res = await app.request('/');
      expect(res.status).toBe(500);
      expect((await res.json()).error).toBe('Connection failed');
    });
  });

  describe('POST /', () => {
    it('creates a user and returns generated password', async () => {
      mockSupabase.auth.admin.createUser.mockResolvedValue({
        data: { user: fakeUser({ id: 'user-new', email: 'new@example.com' }) },
        error: null,
      });

      const app = await createApp();
      const res = await app.request('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'new@example.com',
          role: 'host',
          tenantId: T1,
        }),
      });

      expect(res.status).toBe(201);
      const body = await res.json();
      expect(body.id).toBe('user-new');
      expect(body.email).toBe('new@example.com');
      expect(body.role).toBe('host');
      expect(body.generatedPassword).toBeDefined();
      expect(typeof body.generatedPassword).toBe('string');
      expect(body.generatedPassword.length).toBeGreaterThanOrEqual(16);

      expect(mockSupabase.auth.admin.createUser).toHaveBeenCalledWith({
        email: 'new@example.com',
        password: body.generatedPassword,
        email_confirm: true,
        app_metadata: { role: 'host', tenant_id: T1 },
      });
    });

    it('creates a super_admin user without tenant_id', async () => {
      mockSupabase.auth.admin.createUser.mockResolvedValue({
        data: {
          user: fakeUser({
            id: 'user-sa',
            email: 'sa@example.com',
            app_metadata: { role: 'super_admin' },
          }),
        },
        error: null,
      });

      const app = await createApp();
      const res = await app.request('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'sa@example.com', role: 'super_admin' }),
      });

      expect(res.status).toBe(201);
      const body = await res.json();
      expect(body.role).toBe('super_admin');
      expect(mockSupabase.auth.admin.createUser).toHaveBeenCalledWith({
        email: 'sa@example.com',
        password: body.generatedPassword,
        email_confirm: true,
        app_metadata: { role: 'super_admin' },
      });
    });

    it('returns 400 on supabase error', async () => {
      mockSupabase.auth.admin.createUser.mockResolvedValue({
        data: { user: null },
        error: new Error('User already exists'),
      });

      const app = await createApp();
      const res = await app.request('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'exists@example.com', role: 'host' }),
      });
      expect(res.status).toBe(400);
      expect((await res.json()).error).toBe('User already exists');
    });

    it('rejects invalid email', async () => {
      const app = await createApp();
      const res = await app.request('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'not-an-email', role: 'host' }),
      });
      expect(res.status).toBe(400);
    });

    it('rejects invalid role', async () => {
      const app = await createApp();
      const res = await app.request('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'user@example.com', role: 'admin' }),
      });
      expect(res.status).toBe(400);
    });

    it('rejects non-uuid tenantId', async () => {
      const app = await createApp();
      const res = await app.request('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'user@example.com', role: 'host', tenantId: 'not-a-uuid' }),
      });
      expect(res.status).toBe(400);
    });
  });

  describe('PUT /:id', () => {
    it('updates user role and tenantId', async () => {
      mockSupabase.auth.admin.updateUserById.mockResolvedValue({
        data: {
          user: fakeUser({
            id: 'user-1',
            email: 'user@example.com',
            app_metadata: { role: 'super_admin', tenant_id: undefined },
          }),
        },
        error: null,
      });

      const app = await createApp();
      const res = await app.request('/user-1', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'super_admin', tenantId: null }),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.role).toBe('super_admin');

      expect(mockSupabase.auth.admin.updateUserById).toHaveBeenCalledWith('user-1', {
        app_metadata: { role: 'super_admin', tenant_id: undefined },
      });
    });

    it('returns 400 on supabase error', async () => {
      mockSupabase.auth.admin.updateUserById.mockResolvedValue({
        data: { user: null },
        error: new Error('User not found'),
      });

      const app = await createApp();
      const res = await app.request('/nonexistent', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'host' }),
      });
      expect(res.status).toBe(400);
    });
  });

  describe('DELETE /:id', () => {
    it('deletes a user', async () => {
      mockSupabase.auth.admin.deleteUser.mockResolvedValue({
        data: { user: null },
        error: null,
      });

      const app = await createApp();
      const res = await app.request('/user-1', { method: 'DELETE' });
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true });
      expect(mockSupabase.auth.admin.deleteUser).toHaveBeenCalledWith('user-1');
    });

    it('returns 400 on supabase error', async () => {
      mockSupabase.auth.admin.deleteUser.mockResolvedValue({
        data: { user: null },
        error: new Error('Cannot delete user'),
      });

      const app = await createApp();
      const res = await app.request('/user-1', { method: 'DELETE' });
      expect(res.status).toBe(400);
    });
  });

  describe('POST /:id/reset-password', () => {
    it('generates a recovery link', async () => {
      mockSupabase.auth.admin.generateLink.mockResolvedValue({
        data: {
          properties: { action_link: 'https://example.com/reset?token=abc' },
        },
        error: null,
      });

      const app = await createApp();
      const res = await app.request('/user-1/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'user@example.com' }),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.link).toBe('https://example.com/reset?token=abc');
      expect(body.email).toBe('user@example.com');

      expect(mockSupabase.auth.admin.generateLink).toHaveBeenCalledWith({
        type: 'recovery',
        email: 'user@example.com',
        options: { redirectTo: '' },
      });
    });

    it('returns 400 on supabase error', async () => {
      mockSupabase.auth.admin.generateLink.mockResolvedValue({
        data: null,
        error: new Error('User not found'),
      });

      const app = await createApp();
      const res = await app.request('/user-1/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'missing@example.com' }),
      });
      expect(res.status).toBe(400);
    });

    it('rejects missing email', async () => {
      const app = await createApp();
      const res = await app.request('/user-1/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      expect(res.status).toBe(400);
    });
  });
});
