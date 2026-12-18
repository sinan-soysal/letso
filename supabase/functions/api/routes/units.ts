import { Hono } from 'hono';
import { db } from '../lib/db.ts';
import { units, properties, tenants } from '@repo/db/schema';
import { eq, and, or } from 'drizzle-orm';

export const unitsRouter = new Hono();

unitsRouter.get('/', async (c) => {
  const tenant = c.get('tenant');
  const slug = c.req.query('tenant_slug');
  const propertyId = c.req.query('propertyId');

  if (!propertyId) return c.json({ error: 'propertyId required' }, 400);

  let tenantId = tenant.id;
  if (slug) {
    const [found] = await db
      .select()
      .from(tenants)
      .where(or(eq(tenants.slug, slug), eq(tenants.customDomain, slug)))
      .limit(1);
    if (!found) return c.json({ error: 'Tenant not found' }, 404);
    tenantId = found.id;
  }

  const [property] = await db
    .select({ id: properties.id })
    .from(properties)
    .where(and(eq(properties.id, propertyId), eq(properties.tenantId, tenantId)))
    .limit(1);
  if (!property) return c.json({ error: 'Property not found' }, 404);

  const rows = await db.query.units.findMany({
    where: eq(units.propertyId, propertyId),
  });

  return c.json(rows);
});
