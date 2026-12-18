import { Hono } from 'hono';
import { db } from '../../lib/db.ts';
import { bookings, payments, units, availability } from '@repo/db/schema';
import { eq, and, gte, lte, sql } from 'drizzle-orm';

export const adminRevenueRouter = new Hono();

adminRevenueRouter.get('/summary', async (c) => {
  const user = c.get('user');
  const now = new Date();
  const yearStart = new Date(now.getFullYear(), 0, 1).toISOString();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString();

  const [[ytdResult], [mtdResult], [countsResult], [unitsResult]] = await Promise.all([
    db
      .select({ total: sql<string>`coalesce(sum(${bookings.total}), 0)` })
      .from(bookings)
      .where(
        and(
          eq(bookings.tenantId, user.tenantId),
          eq(bookings.status, 'confirmed'),
          gte(bookings.createdAt, new Date(yearStart)),
        ),
      ),
    db
      .select({ total: sql<string>`coalesce(sum(${bookings.total}), 0)` })
      .from(bookings)
      .where(
        and(
          eq(bookings.tenantId, user.tenantId),
          eq(bookings.status, 'confirmed'),
          gte(bookings.createdAt, new Date(monthStart)),
        ),
      ),
    db
      .select({
        pending: sql<number>`count(*) filter (where ${bookings.status} = 'pending')`,
        confirmed: sql<number>`count(*) filter (where ${bookings.status} = 'confirmed')`,
        cancelled: sql<number>`count(*) filter (where ${bookings.status} = 'cancelled')`,
      })
      .from(bookings)
      .where(eq(bookings.tenantId, user.tenantId)),
    db
      .select({ count: sql<number>`count(*)` })
      .from(units)
      .innerJoin(bookings, eq(units.id, bookings.unitId))
      .where(and(eq(bookings.tenantId, user.tenantId), eq(bookings.status, 'confirmed'))),
  ]);

  const totalUnits = unitsResult?.count ?? 0;
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const maxPossibleNights = totalUnits * daysInMonth;

  // Calculate actual booked nights in current month from confirmed bookings
  const [bookedNightsResult] = await db
    .select({ nights: sql<number>`coalesce(sum(${bookings.nights}), 0)` })
    .from(bookings)
    .where(
      and(
        eq(bookings.tenantId, user.tenantId),
        eq(bookings.status, 'confirmed'),
        gte(bookings.checkIn, monthStart),
        lte(bookings.checkOut, monthEnd),
      ),
    );

  const occupancyRate =
    maxPossibleNights > 0
      ? Math.round(((bookedNightsResult?.nights ?? 0) / maxPossibleNights) * 100)
      : 0;

  return c.json({
    ytd: Number(ytdResult?.total ?? 0),
    mtd: Number(mtdResult?.total ?? 0),
    occupancyRate,
    counts: {
      pending: countsResult?.pending ?? 0,
      confirmed: countsResult?.confirmed ?? 0,
      cancelled: countsResult?.cancelled ?? 0,
    },
  });
});

adminRevenueRouter.get('/monthly', async (c) => {
  const user = c.get('user');
  const now = new Date();
  const yearStart = new Date(now.getFullYear(), 0, 1);

  const rows = await db
    .select({
      month: sql<string>`to_char(${bookings.createdAt}, 'YYYY-MM')`,
      total: sql<string>`coalesce(sum(${bookings.total}), 0)`,
    })
    .from(bookings)
    .where(
      and(
        eq(bookings.tenantId, user.tenantId),
        eq(bookings.status, 'confirmed'),
        gte(bookings.createdAt, yearStart),
      ),
    )
    .groupBy(sql`to_char(${bookings.createdAt}, 'YYYY-MM')`)
    .orderBy(sql`to_char(${bookings.createdAt}, 'YYYY-MM')`);

  return c.json(rows);
});

adminRevenueRouter.get('/by-unit', async (c) => {
  const user = c.get('user');

  const rows = await db
    .select({
      unitId: bookings.unitId,
      unitName: units.name,
      total: sql<string>`coalesce(sum(${bookings.total}), 0)`,
      nights: sql<number>`coalesce(sum(${bookings.nights}), 0)`,
      count: sql<number>`count(*)`,
    })
    .from(bookings)
    .where(and(eq(bookings.tenantId, user.tenantId), eq(bookings.status, 'confirmed')))
    .innerJoin(units, eq(bookings.unitId, units.id))
    .groupBy(bookings.unitId, units.name);

  return c.json(rows);
});
