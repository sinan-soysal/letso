import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { HostReplySchema } from '@repo/shared-types';
import { db } from '../../lib/db.ts';
import { reviews, bookings, guests, units, properties } from '@repo/db/schema';
import { eq, and, sql } from 'drizzle-orm';

export const adminReviewsRouter = new Hono();

adminReviewsRouter.get('/', async (c) => {
  const user = c.get('user');

  const rows = await db
    .select({
      review: reviews,
      guestName: sql`${guests.firstName} || ' ' || ${guests.lastName}`,
      unitName: units.name,
      propertyName: properties.name,
    })
    .from(reviews)
    .where(eq(reviews.tenantId, user.tenantId))
    .innerJoin(bookings, eq(reviews.bookingId, bookings.id))
    .innerJoin(guests, eq(bookings.guestId, guests.id))
    .innerJoin(units, eq(reviews.unitId, units.id))
    .innerJoin(properties, eq(units.propertyId, properties.id))
    .orderBy(sql`${reviews.createdAt} desc`);

  return c.json(rows);
});

adminReviewsRouter.get('/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');

  const [row] = await db
    .select({
      review: reviews,
      guestName: sql`${guests.firstName} || ' ' || ${guests.lastName}`,
      guestEmail: guests.email,
      unitName: units.name,
      propertyName: properties.name,
    })
    .from(reviews)
    .where(and(eq(reviews.id, id), eq(reviews.tenantId, user.tenantId)))
    .innerJoin(bookings, eq(reviews.bookingId, bookings.id))
    .innerJoin(guests, eq(bookings.guestId, guests.id))
    .innerJoin(units, eq(reviews.unitId, units.id))
    .innerJoin(properties, eq(units.propertyId, properties.id));

  if (!row) return c.json({ error: 'Review not found' }, 404);

  return c.json(row);
});

adminReviewsRouter.put('/:id/reply', zValidator('json', HostReplySchema), async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const body = c.req.valid('json');

  const [existing] = await db
    .select()
    .from(reviews)
    .where(and(eq(reviews.id, id), eq(reviews.tenantId, user.tenantId)));

  if (!existing) return c.json({ error: 'Review not found' }, 404);

  const [updated] = await db
    .update(reviews)
    .set({ hostReply: body.reply, hostRepliedAt: new Date() })
    .where(eq(reviews.id, id))
    .returning();

  return c.json(updated);
});

adminReviewsRouter.put('/:id/publish', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');

  const [existing] = await db
    .select()
    .from(reviews)
    .where(and(eq(reviews.id, id), eq(reviews.tenantId, user.tenantId)));

  if (!existing) return c.json({ error: 'Review not found' }, 404);

  const [updated] = await db
    .update(reviews)
    .set({ publishedAt: existing.publishedAt ?? new Date() })
    .where(eq(reviews.id, id))
    .returning();

  return c.json(updated);
});

adminReviewsRouter.delete('/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');

  const [existing] = await db
    .select()
    .from(reviews)
    .where(and(eq(reviews.id, id), eq(reviews.tenantId, user.tenantId)));

  if (!existing) return c.json({ error: 'Review not found' }, 404);

  await db.delete(reviews).where(eq(reviews.id, id));

  return c.json({ success: true });
});
