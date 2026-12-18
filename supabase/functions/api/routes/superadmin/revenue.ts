import { Hono } from 'hono';
import { db } from '../../lib/db.ts';
import { tenants, bookings } from '@repo/db/schema';
import { eq, sql } from 'drizzle-orm';

export const superadminRevenueRouter = new Hono();

superadminRevenueRouter.get('/', async (c) => {
  const rows = await db
    .select({
      id: tenants.id,
      name: tenants.name,
      slug: tenants.slug,
      platformFeePct: tenants.platformFeePct,
      status: tenants.status,
      bookingCount: sql<number>`coalesce(count(*) filter (where ${bookings.status} = 'confirmed'), 0)`,
      totalRevenue: sql<string>`coalesce(sum(${bookings.total}) filter (where ${bookings.status} = 'confirmed'), 0)`,
      platformFees: sql<string>`coalesce(sum(${bookings.platformFee}) filter (where ${bookings.status} = 'confirmed'), 0)`,
    })
    .from(tenants)
    .leftJoin(bookings, eq(bookings.tenantId, tenants.id))
    .groupBy(tenants.id)
    .orderBy(tenants.name);

  return c.json(rows);
});
