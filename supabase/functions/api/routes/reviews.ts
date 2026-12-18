import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { CreateReviewSchema } from '@repo/shared-types';
import { db } from '../lib/db.ts';
import { reviews, bookings, guests, units, properties } from '@repo/db/schema';
import { eq, and, sql } from 'drizzle-orm';

export const reviewsRouter = new Hono();

reviewsRouter.post('/', zValidator('json', CreateReviewSchema), async (c) => {
  const tenant = c.get('tenant');
  const body = c.req.valid('json');

  const booking = await db.query.bookings.findFirst({
    where: and(eq(bookings.id, body.bookingId), eq(bookings.tenantId, tenant.id)),
    with: { guest: true },
  });
  if (!booking) return c.json({ error: 'Booking not found' }, 404);
  if (booking.status !== 'confirmed') return c.json({ error: 'Booking is not confirmed' }, 422);
  if (booking.guest.email !== body.email)
    return c.json({ error: 'Email does not match booking' }, 403);

  const existing = await db.query.reviews.findFirst({
    where: eq(reviews.bookingId, body.bookingId),
  });
  if (existing) return c.json({ error: 'Review already exists for this booking' }, 409);

  const [review] = await db
    .insert(reviews)
    .values({
      bookingId: body.bookingId,
      tenantId: tenant.id,
      unitId: booking.unitId,
      cleanlinessRating: body.cleanlinessRating,
      accuracyRating: body.accuracyRating,
      communicationRating: body.communicationRating,
      overallRating: body.overallRating,
      comment: body.comment ?? null,
      publishedAt: new Date(),
    })
    .returning();

  return c.json(review, 201);
});

reviewsRouter.get('/', async (c) => {
  const tenant = c.get('tenant');
  const unitId = c.req.query('unitId');
  const propertyId = c.req.query('propertyId');

  if (!unitId && !propertyId) {
    return c.json({ error: 'Provide unitId or propertyId query parameter' }, 400);
  }

  let unitIds: string[] = [];
  if (unitId) {
    unitIds = [unitId];
  } else {
    const rows = await db.query.units.findMany({
      where: and(eq(units.propertyId, propertyId!), eq(units.tenantId, tenant.id)),
      columns: { id: true },
    });
    unitIds = rows.map((r) => r.id);
  }

  if (unitIds.length === 0) return c.json([]);

  const rows = await db
    .select({
      review: reviews,
      guestName: sql`${guests.firstName} || ' ' || ${guests.lastName}`,
    })
    .from(reviews)
    .where(
      and(
        sql`${reviews.unitId} = ANY(ARRAY[${sql.join(
          unitIds.map((id) => sql`${id}::uuid`),
          sql`, `,
        )}]::uuid[])`,
        sql`${reviews.publishedAt} IS NOT NULL`,
      ),
    )
    .innerJoin(bookings, eq(reviews.bookingId, bookings.id))
    .innerJoin(guests, eq(bookings.guestId, guests.id))
    .orderBy(sql`${reviews.createdAt} desc`);

  return c.json(rows);
});

reviewsRouter.get('/property/:propertyId/stats', async (c) => {
  const tenant = c.get('tenant');
  const propertyId = c.req.param('propertyId');

  const unitRows = await db.query.units.findMany({
    where: and(eq(units.propertyId, propertyId), eq(units.tenantId, tenant.id)),
    columns: { id: true },
  });
  if (unitRows.length === 0) return c.json({ averageRating: null, totalReviews: 0 });

  const unitIds = unitRows.map((r) => r.id);

  const [stats] = await db
    .select({
      averageRating: sql`ROUND(AVG(${reviews.overallRating})::numeric, 1)`,
      totalReviews: sql`COUNT(*)`,
      averageCleanliness: sql`ROUND(AVG(${reviews.cleanlinessRating})::numeric, 1)`,
      averageAccuracy: sql`ROUND(AVG(${reviews.accuracyRating})::numeric, 1)`,
      averageCommunication: sql`ROUND(AVG(${reviews.communicationRating})::numeric, 1)`,
    })
    .from(reviews)
    .where(
      and(
        sql`${reviews.unitId} = ANY(ARRAY[${sql.join(
          unitIds.map((id) => sql`${id}::uuid`),
          sql`, `,
        )}]::uuid[])`,
        sql`${reviews.publishedAt} IS NOT NULL`,
      ),
    );

  return c.json({
    averageRating: stats?.averageRating ? Number(stats.averageRating) : null,
    totalReviews: Number(stats?.totalReviews ?? 0),
    averageCleanliness: stats?.averageCleanliness ? Number(stats.averageCleanliness) : null,
    averageAccuracy: stats?.averageAccuracy ? Number(stats.averageAccuracy) : null,
    averageCommunication: stats?.averageCommunication ? Number(stats.averageCommunication) : null,
  });
});
