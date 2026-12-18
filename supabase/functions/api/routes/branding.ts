import { Hono } from 'hono';
import { db } from '../lib/db.ts';
import { tenants } from '@repo/db/schema';
import { eq } from 'drizzle-orm';

export const brandingRouter = new Hono();

brandingRouter.get('/', async (c) => {
  const tenant = c.get('tenant');
  if (!tenant) return c.json({ error: 'Unknown tenant' }, 404);

  const [row] = await db
    .select({ name: tenants.name, branding: tenants.branding, settings: tenants.settings })
    .from(tenants)
    .where(eq(tenants.id, tenant.id))
    .limit(1);

  if (!row) return c.json({ error: 'Tenant not found' }, 404);

  const settings = row.settings as Record<string, unknown>;

  return c.json({
    name: row.name,
    branding: row.branding as Record<string, string>,
    currency: (settings?.currency as string) ?? 'USD',
  });
});
