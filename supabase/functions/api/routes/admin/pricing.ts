import { Hono } from 'hono';
import { db } from '../../lib/db.ts';
import { pricingRules, units, properties } from '@repo/db/schema';
import { eq, and } from 'drizzle-orm';

export const pricingRouter = new Hono();

pricingRouter.get('/', async (c) => {
  const user = c.get('user');
  const unitId = c.req.query('unitId');

  const conditions = [eq(properties.tenantId, user.tenantId)];
  if (unitId) conditions.push(eq(pricingRules.unitId, unitId));

  const rows = await db
    .select()
    .from(pricingRules)
    .innerJoin(units, eq(pricingRules.unitId, units.id))
    .innerJoin(properties, eq(units.propertyId, properties.id))
    .where(and(...conditions))
    .orderBy(pricingRules.priority);

  return c.json(rows.map((r) => r.pricing_rules));
});

pricingRouter.post('/', async (c) => {
  const user = c.get('user');
  const body = await c.req.json();

  const [unit] = await db
    .select()
    .from(units)
    .innerJoin(properties, eq(units.propertyId, properties.id))
    .where(and(eq(units.id, body.unitId), eq(properties.tenantId, user.tenantId)))
    .limit(1);
  if (!unit) return c.json({ error: 'Unit not found' }, 404);

  const [row] = await db.insert(pricingRules).values(body).returning();
  return c.json(row, 201);
});

pricingRouter.put('/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const body = await c.req.json();

  const [existing] = await db
    .select()
    .from(pricingRules)
    .innerJoin(units, eq(pricingRules.unitId, units.id))
    .innerJoin(properties, eq(units.propertyId, properties.id))
    .where(and(eq(pricingRules.id, id), eq(properties.tenantId, user.tenantId)))
    .limit(1);
  if (!existing) return c.json({ error: 'Pricing rule not found' }, 404);

  const [row] = await db.update(pricingRules).set(body).where(eq(pricingRules.id, id)).returning();
  return c.json(row);
});

pricingRouter.delete('/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');

  const [existing] = await db
    .select()
    .from(pricingRules)
    .innerJoin(units, eq(pricingRules.unitId, units.id))
    .innerJoin(properties, eq(units.propertyId, properties.id))
    .where(and(eq(pricingRules.id, id), eq(properties.tenantId, user.tenantId)))
    .limit(1);
  if (!existing) return c.json({ error: 'Pricing rule not found' }, 404);

  await db.delete(pricingRules).where(eq(pricingRules.id, id));
  return c.json({ ok: true });
});
