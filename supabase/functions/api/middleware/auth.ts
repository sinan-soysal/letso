import { createMiddleware } from 'hono/factory';
import { supabase, db } from '../lib/db.ts';
import { tenants, type Tenant } from '@repo/db/schema';
import { eq } from 'drizzle-orm';

declare module 'hono' {
  interface ContextVariableMap {
    user: {
      id: string;
      email: string;
      role: string;
      tenantId: string;
    };
  }
}

export const authMiddleware = createMiddleware(async (c, next) => {
  const authHeader = c.req.header('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return c.json({ error: 'Missing token' }, 401);
  }

  const token = authHeader.slice(7);
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) {
    return c.json({ error: 'Invalid or expired token' }, 401);
  }

  const meta = data.user.app_metadata ?? {};
  const userMeta = data.user.user_metadata ?? {};
  const role = meta.role ?? userMeta.role ?? 'host';
  const userTenantId = meta.tenant_id ?? userMeta.tenant_id;
  const isSuperAdmin = role === 'super_admin';

  let tenant: Tenant | null = null;
  let tenantId = userTenantId;

  if (isSuperAdmin) {
    const slug = c.req.query('tenant_slug');
    if (slug) {
      const [found] = await db.select().from(tenants).where(eq(tenants.slug, slug)).limit(1);
      tenant = found ?? null;
      if (tenant) tenantId = tenant.id;
    } else if (userTenantId) {
      const [found] = await db.select().from(tenants).where(eq(tenants.id, userTenantId)).limit(1);
      tenant = found ?? null;
    }
  } else {
    if (!userTenantId) {
      return c.json({ error: 'No tenant assigned to user' }, 403);
    }
    const [found] = await db.select().from(tenants).where(eq(tenants.id, userTenantId)).limit(1);
    if (!found) {
      return c.json({ error: 'Tenant not found' }, 404);
    }
    tenant = found;
  }

  if (tenant) {
    c.set('tenant', tenant);
  }

  c.set('user', {
    id: data.user.id,
    email: data.user.email!,
    role,
    tenantId: tenantId ?? '',
  });

  await next();
});
