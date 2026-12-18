import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { supabase } from '../lib/db.ts';

export const authRouter = new Hono();

authRouter.post(
  '/login',
  zValidator(
    'json',
    z.object({
      email: z.string().email(),
      password: z.string(),
    }),
  ),
  async (c) => {
    const { email, password } = c.req.valid('json');
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) return c.json({ error: 'Invalid credentials' }, 401);

    return c.json({
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      expiresAt: data.session.expires_at,
      user: {
        id: data.user.id,
        email: data.user.email,
        role: data.user.app_metadata?.role ?? 'host',
        tenantId: data.user.app_metadata?.tenant_id,
      },
    });
  },
);

authRouter.post(
  '/refresh',
  zValidator(
    'json',
    z.object({
      refreshToken: z.string(),
    }),
  ),
  async (c) => {
    const { refreshToken } = c.req.valid('json');
    const { data, error } = await supabase.auth.refreshSession({
      refresh_token: refreshToken,
    });
    if (error) return c.json({ error: 'Invalid refresh token' }, 401);

    return c.json({
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      expiresAt: data.session.expires_at,
    });
  },
);

authRouter.get('/me', async (c) => {
  const authHeader = c.req.header('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return c.json({ error: 'Missing token' }, 401);
  }
  const token = authHeader.slice(7);
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) {
    return c.json({ error: 'Invalid or expired token' }, 401);
  }

  return c.json({
    id: data.user.id,
    email: data.user.email,
    role: data.user.app_metadata?.role ?? 'host',
    tenantId: data.user.app_metadata?.tenant_id,
  });
});

authRouter.post('/logout', async (c) => {
  const authHeader = c.req.header('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return c.json({ error: 'Missing token' }, 401);
  }
  const token = authHeader.slice(7);
  const { data } = await supabase.auth.getUser(token);

  if (data?.user) {
    await supabase.auth.admin.signOut(data.user.id);
  }

  return c.json({ ok: true });
});
