import { createMiddleware } from 'hono/factory';
import { redis } from '../lib/redis.ts';
import { db } from '../lib/db.ts';
import { tenants, type Tenant } from '@repo/db/schema';
import { eq, or } from 'drizzle-orm';

declare module 'hono' {
  interface ContextVariableMap {
    tenant: Tenant;
  }
}

export const tenantMiddleware = createMiddleware(async (c, next) => {
  if (
    c.req.path.startsWith('/api/superadmin/') ||
    c.req.path.startsWith('/api/auth/') ||
    c.req.path.startsWith('/api/admin/') ||
    c.req.path.startsWith('/api/health') ||
    c.req.path.startsWith('/api/domain/') ||
    c.req.path.startsWith('/api/address/') ||
    c.req.path.startsWith('/superadmin/') ||
    c.req.path.startsWith('/auth/') ||
    c.req.path.startsWith('/admin/') ||
    c.req.path.startsWith('/health') ||
    c.req.path.startsWith('/domain/') ||
    c.req.path.startsWith('/address/')
  ) {
    await next();
    return;
  }

  const host = c.req.header('x-forwarded-host') ?? c.req.header('host') ?? '';
  const cacheKey = `tenant:${host}`;

  let tenant: Tenant | null = null;
  const cached = await redis.get(cacheKey);
  if (cached) {
    tenant = typeof cached === 'string' ? JSON.parse(cached) : (cached as Tenant);
  } else {
    const slug = host.split('.')[0];
    const rows = await db
      .select()
      .from(tenants)
      .where(or(eq(tenants.customDomain, host), eq(tenants.slug, slug)))
      .limit(1);
    tenant = rows[0] ?? null;

    if (!tenant) {
      const querySlug = c.req.query('tenant_slug');
      if (querySlug) {
        const [found] = await db.select().from(tenants).where(eq(tenants.slug, querySlug)).limit(1);
        tenant = found ?? null;
      }
    }

    if (!tenant) return c.json({ error: 'Unknown tenant' }, 404);
    await redis.set(cacheKey, JSON.stringify(tenant), { ex: 300 });
  }

  if (tenant.status === 'suspended') {
    return c.json({ error: 'Tenant is suspended' }, 403);
  }

  c.set('tenant', tenant);
  await next();
});
