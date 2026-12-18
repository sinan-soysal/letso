import { Hono } from 'hono';
import { db } from '../lib/db.ts';
import { tenants } from '@repo/db/schema';
import { eq, or } from 'drizzle-orm';

export const domainRouter = new Hono();

domainRouter.get('/lookup', async (c) => {
  const host = c.req.query('host');
  if (!host) return c.json({ error: 'host query param required' }, 400);

  const slug = host.split('.')[0];

  const [row] = await db
    .select({ slug: tenants.slug })
    .from(tenants)
    .where(or(eq(tenants.customDomain, host), eq(tenants.slug, slug)))
    .limit(1);

  if (!row) return c.json({ slug: null });
  return c.json({ slug: row.slug });
});
