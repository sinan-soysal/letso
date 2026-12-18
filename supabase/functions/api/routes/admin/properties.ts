import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { db } from '../../lib/db.ts';
import { properties, units } from '@repo/db/schema';
import { eq } from 'drizzle-orm';
import { CreatePropertySchema, UpdatePropertySchema } from '@repo/shared-types';

export const adminPropertiesRouter = new Hono();

adminPropertiesRouter.get('/', async (c) => {
  const user = c.get('user');
  const rows = await db.query.properties.findMany({
    where: eq(properties.tenantId, user.tenantId),
  });
  return c.json(rows);
});

adminPropertiesRouter.post('/', zValidator('json', CreatePropertySchema), async (c) => {
  const user = c.get('user');
  const { unit, ...propertyData } = c.req.valid('json');

  if (propertyData.rentWholeProperty && unit) {
    const result = await db.transaction(async (tx) => {
      const [prop] = await tx
        .insert(properties)
        .values({ ...propertyData, tenantId: user.tenantId })
        .returning();

      const [createdUnit] = await tx
        .insert(units)
        .values({ ...unit, propertyId: prop.id, name: prop.name })
        .returning();

      return { property: prop, unit: createdUnit };
    });
    return c.json(result, 201);
  }

  const [row] = await db
    .insert(properties)
    .values({ ...propertyData, tenantId: user.tenantId })
    .returning();
  return c.json(row, 201);
});

adminPropertiesRouter.put('/:id', zValidator('json', UpdatePropertySchema), async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const body = c.req.valid('json');

  const [existing] = await db.select().from(properties).where(eq(properties.id, id)).limit(1);

  if (!existing || existing.tenantId !== user.tenantId) {
    return c.json({ error: 'Property not found' }, 404);
  }

  const [row] = await db.update(properties).set(body).where(eq(properties.id, id)).returning();
  return c.json(row);
});

adminPropertiesRouter.delete('/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');

  const [existing] = await db.select().from(properties).where(eq(properties.id, id)).limit(1);

  if (!existing || existing.tenantId !== user.tenantId) {
    return c.json({ error: 'Property not found' }, 404);
  }

  await db.delete(properties).where(eq(properties.id, id));
  return c.json({ ok: true });
});
