import { createMiddleware } from 'hono/factory';
import { supabase } from '../lib/db.ts';

export const superAdminMiddleware = createMiddleware(async (c, next) => {
  const authHeader = c.req.header('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return c.json({ error: 'Missing token' }, 401);
  }

  const token = authHeader.slice(7);
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) {
    return c.json({ error: 'Invalid or expired token' }, 401);
  }

  if (data.user.app_metadata?.role !== 'super_admin') {
    return c.json({ error: 'Forbidden' }, 403);
  }

  c.set('user', {
    id: data.user.id,
    email: data.user.email!,
    role: 'super_admin',
    tenantId: '',
  });

  await next();
});
