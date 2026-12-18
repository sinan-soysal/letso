import { Hono } from 'hono';
import { db } from '../../lib/db.ts';
import { tenants } from '@repo/db/schema';
import { eq, and, ne, sql } from 'drizzle-orm';
import { logger } from '../../lib/logger.ts';

export const adminTenantRouter = new Hono();

adminTenantRouter.get('/branding', async (c) => {
  const user = c.get('user');
  const [row] = await db
    .select({ branding: tenants.branding })
    .from(tenants)
    .where(eq(tenants.id, user.tenantId))
    .limit(1);

  if (!row) return c.json({ error: 'Tenant not found' }, 404);
  return c.json({ branding: row.branding as Record<string, string> });
});

adminTenantRouter.put('/branding', async (c) => {
  const user = c.get('user');
  const body = (await c.req.json()) as Record<string, unknown>;
  const allowed = ['logoUrl', 'primaryColor', 'accentColor', 'fontFamily'];

  const branding: Record<string, string> = {};
  for (const key of allowed) {
    const val = body[key];
    if (typeof val === 'string' && val.length > 0) {
      branding[key] = val;
    }
  }

  const [row] = await db
    .update(tenants)
    .set({ branding })
    .where(eq(tenants.id, user.tenantId))
    .returning({ branding: tenants.branding });

  if (!row) return c.json({ error: 'Tenant not found' }, 404);
  return c.json({ branding: row.branding as Record<string, string> });
});

adminTenantRouter.put('/domain', async (c) => {
  const user = c.get('user');
  const body = (await c.req.json()) as { domain?: string };
  const domain = body.domain?.trim().toLowerCase();

  if (!domain) {
    return c.json({ error: 'Domain is required' }, 400);
  }

  const domainPattern = /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/;
  if (!domainPattern.test(domain)) {
    return c.json({ error: 'Invalid domain format' }, 400);
  }

  const existing = await db.query.tenants.findFirst({
    where: and(eq(tenants.customDomain, domain), ne(tenants.id, user.tenantId)),
  });
  if (existing) {
    return c.json({ error: 'Domain is already in use' }, 409);
  }

  const verificationToken = crypto.randomUUID();

  const [row] = await db
    .update(tenants)
    .set({
      customDomain: domain,
      settings: sql`jsonb_set(
        COALESCE(settings, '{}'::jsonb),
        '{domainVerificationToken}',
        ${JSON.stringify(verificationToken)}::jsonb
      )`,
    })
    .where(eq(tenants.id, user.tenantId))
    .returning({ customDomain: tenants.customDomain, settings: tenants.settings });

  if (!row) return c.json({ error: 'Tenant not found' }, 404);

  return c.json({
    domain: row.customDomain,
    verificationToken,
    verificationType: 'TXT',
    verificationRecord: `letso-verify=${verificationToken}`,
  });
});

adminTenantRouter.post('/domain/verify', async (c) => {
  const user = c.get('user');
  const [row] = await db
    .select({ customDomain: tenants.customDomain, settings: tenants.settings })
    .from(tenants)
    .where(eq(tenants.id, user.tenantId))
    .limit(1);

  if (!row) return c.json({ error: 'Tenant not found' }, 404);
  if (!row.customDomain) return c.json({ error: 'No domain configured' }, 400);

  const domain = row.customDomain;
  const settings = row.settings as Record<string, unknown>;
  const token = settings?.domainVerificationToken as string | undefined;

  try {
    const response = await fetch(`https://${domain}/api/health`, {
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      return c.json({ verified: false, detail: 'Domain does not resolve to this app' });
    }

    const healthBody = await response.json();
    const verified = healthBody?.status === 'ok' || healthBody?.status === 'degraded';

    if (!verified) {
      return c.json({ verified: false, detail: 'Domain resolved but health check failed' });
    }

    await db
      .update(tenants)
      .set({
        settings: sql`jsonb_set(
          COALESCE(settings, '{}'::jsonb),
          '{domainVerifiedAt}',
          ${JSON.stringify(new Date().toISOString())}::jsonb
        )`,
      })
      .where(eq(tenants.id, user.tenantId));

    logger.info('Domain verified', { tenant: user.tenantId, domain });

    return c.json({ verified: true, domain });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return c.json({ verified: false, detail: `Could not reach domain: ${message}` });
  }
});

adminTenantRouter.get('/settings', async (c) => {
  const user = c.get('user');
  const [row] = await db
    .select({ settings: tenants.settings, platformFeePct: tenants.platformFeePct })
    .from(tenants)
    .where(eq(tenants.id, user.tenantId))
    .limit(1);

  if (!row) return c.json({ error: 'Tenant not found' }, 404);
  return c.json({
    settings: row.settings as Record<string, unknown>,
    platformFeePct: row.platformFeePct,
  });
});

adminTenantRouter.put('/settings', async (c) => {
  const user = c.get('user');
  const body = (await c.req.json()) as Record<string, unknown>;
  const allowed = ['currency'];

  const updates: Record<string, unknown> = {};
  for (const key of allowed) {
    if (key in body) {
      updates[key] = body[key];
    }
  }

  if (Object.keys(updates).length === 0) {
    return c.json({ error: 'No valid settings provided' }, 400);
  }

  const [row] = await db
    .update(tenants)
    .set({
      settings: sql`COALESCE(settings, '{}'::jsonb) || ${JSON.stringify(updates)}::jsonb`,
    })
    .where(eq(tenants.id, user.tenantId))
    .returning({ settings: tenants.settings });

  if (!row) return c.json({ error: 'Tenant not found' }, 404);
  return c.json({ settings: row.settings as Record<string, unknown> });
});

adminTenantRouter.get('/domain/status', async (c) => {
  const user = c.get('user');
  const [row] = await db
    .select({ customDomain: tenants.customDomain, settings: tenants.settings })
    .from(tenants)
    .where(eq(tenants.id, user.tenantId))
    .limit(1);

  if (!row) return c.json({ error: 'Tenant not found' }, 404);

  const settings = row.settings as Record<string, unknown>;
  return c.json({
    domain: row.customDomain ?? null,
    verifiedAt: (settings?.domainVerifiedAt as string) ?? null,
    verificationToken: (settings?.domainVerificationToken as string) ?? null,
  });
});
