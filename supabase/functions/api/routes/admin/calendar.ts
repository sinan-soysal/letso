import { Hono } from 'hono';
import { db } from '../../lib/db.ts';
import { bookings, availability, units, properties } from '@repo/db/schema';
import { eq, and, inArray, gte, lte } from 'drizzle-orm';

export const adminCalendarRouter = new Hono();

adminCalendarRouter.get('/updates', async (c) => {
  const user = c.get('user');
  const since = new Date(c.req.query('since') ?? new Date().toISOString());
  const rows = await db.query.bookings.findMany({
    where: and(eq(bookings.tenantId, user.tenantId), gte(bookings.updatedAt, since)),
  });
  return c.json(rows);
});

adminCalendarRouter.get('/blocked-dates', async (c) => {
  const user = c.get('user');
  const unitId = c.req.query('unitId');
  const from = c.req.query('from');
  const to = c.req.query('to');

  if (!from || !to) return c.json({ error: 'from and to query params required' }, 400);

  const unitIds = unitId
    ? [unitId]
    : await db
        .select({ id: units.id })
        .from(units)
        .innerJoin(properties, eq(units.propertyId, properties.id))
        .where(eq(properties.tenantId, user.tenantId))
        .then((rows) => rows.map((r) => r.id));

  const rows = await db
    .select()
    .from(availability)
    .where(
      and(
        eq(availability.status, 'blocked'),
        gte(availability.date, from),
        lte(availability.date, to),
        inArray(availability.unitId, unitIds),
      ),
    );

  return c.json(rows);
});
