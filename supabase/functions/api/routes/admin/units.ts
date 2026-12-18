import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { db } from '../../lib/db.ts';
import { units, properties } from '@repo/db/schema';
import { eq, and } from 'drizzle-orm';
import { CreateUnitSchema, UpdateUnitSchema } from '@repo/shared-types';

export const adminUnitsRouter = new Hono();

adminUnitsRouter.get('/', async (c) => {
  const user = c.get('user');
  const propertyId = c.req.query('propertyId');

  const conditions = [eq(properties.tenantId, user.tenantId)];
  if (propertyId) conditions.push(eq(units.propertyId, propertyId));

  const rows = await db
    .select()
    .from(units)
    .innerJoin(properties, eq(units.propertyId, properties.id))
    .where(and(...conditions));

  return c.json(rows.map((r) => r.units));
});

adminUnitsRouter.post('/', zValidator('json', CreateUnitSchema), async (c) => {
  const user = c.get('user');
  const body = c.req.valid('json');

  const [prop] = await db
    .select()
    .from(properties)
    .where(and(eq(properties.id, body.propertyId), eq(properties.tenantId, user.tenantId)))
    .limit(1);
  if (!prop) return c.json({ error: 'Property not found' }, 404);

  const [row] = await db.insert(units).values(body).returning();
  return c.json(row, 201);
});

adminUnitsRouter.put('/:id', zValidator('json', UpdateUnitSchema), async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const body = c.req.valid('json');

  const [existing] = await db
    .select()
    .from(units)
    .innerJoin(properties, eq(units.propertyId, properties.id))
    .where(and(eq(units.id, id), eq(properties.tenantId, user.tenantId)))
    .limit(1);
  if (!existing) return c.json({ error: 'Unit not found' }, 404);

  const [row] = await db.update(units).set(body).where(eq(units.id, id)).returning();
  return c.json(row);
});

adminUnitsRouter.delete('/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');

  const [existing] = await db
    .select()
    .from(units)
    .innerJoin(properties, eq(units.propertyId, properties.id))
    .where(and(eq(units.id, id), eq(properties.tenantId, user.tenantId)))
    .limit(1);
  if (!existing) return c.json({ error: 'Unit not found' }, 404);

  await db.delete(units).where(eq(units.id, id));
  return c.json({ ok: true });
});
