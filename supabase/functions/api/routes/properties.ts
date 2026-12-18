import { Hono } from 'hono';
import { db } from '../lib/db.ts';
import { properties, tenants, units, reviews } from '@repo/db/schema';
import { eq, and, or, sql } from 'drizzle-orm';

export const propertiesRouter = new Hono();

propertiesRouter.get('/', async (c) => {
  const tenant = c.get('tenant');
  const slug = c.req.query('tenant_slug');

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

  const rows = await db.query.properties.findMany({
    where: and(eq(properties.tenantId, tenantId), eq(properties.status, 'active')),
  });

  const rowsWithStats = await Promise.all(
    rows.map(async (row) => {
      const unitRows = await db.query.units.findMany({
        where: eq(units.propertyId, row.id),
        columns: { id: true, basePricePerNight: true },
      });
      if (unitRows.length === 0) {
        return {
          ...row,
          averageRating: null,
          totalReviews: 0,
          unitCount: 0,
          minPrice: null,
          maxPrice: null,
        };
      }

      const unitIds = unitRows.map((r) => r.id);
      const prices = unitRows.map((r) => Number(r.basePricePerNight));
      const minPrice = Math.min(...prices);
      const maxPrice = Math.max(...prices);

      const [stats] = await db
        .select({
          avg: sql`ROUND(AVG(${reviews.overallRating})::numeric, 1)`,
          count: sql`COUNT(*)`,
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
      return {
        ...row,
        averageRating: stats?.avg ? Number(stats.avg) : null,
        totalReviews: Number(stats?.count ?? 0),
        unitCount: unitRows.length,
        minPrice,
        maxPrice,
      };
    }),
  );

  return c.json(rowsWithStats);
});

propertiesRouter.get('/:id', async (c) => {
  const tenant = c.get('tenant');
  const id = c.req.param('id');
  const row = await db.query.properties.findFirst({
    where: (p, { and }) => and(eq(p.id, id), eq(p.tenantId, tenant.id)),
  });
  if (!row) return c.json({ error: 'Not found' }, 404);

  const unitRows = await db.query.units.findMany({
    where: eq(units.propertyId, row.id),
    columns: { id: true, basePricePerNight: true },
  });

  const unitIds = unitRows.map((r) => r.id);
  const prices = unitRows.map((r) => Number(r.basePricePerNight));
  const minPrice = unitRows.length > 0 ? Math.min(...prices) : null;
  const maxPrice = unitRows.length > 0 ? Math.max(...prices) : null;

  let averageRating: number | null = null;
  let totalReviews = 0;
  let averageCleanliness: number | null = null;
  let averageAccuracy: number | null = null;
  let averageCommunication: number | null = null;

  if (unitRows.length > 0) {
    const [stats] = await db
      .select({
        avg: sql`ROUND(AVG(${reviews.overallRating})::numeric, 1)`,
        count: sql`COUNT(*)`,
        clean: sql`ROUND(AVG(${reviews.cleanlinessRating})::numeric, 1)`,
        accurate: sql`ROUND(AVG(${reviews.accuracyRating})::numeric, 1)`,
        comm: sql`ROUND(AVG(${reviews.communicationRating})::numeric, 1)`,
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
    if (stats) {
      averageRating = stats.avg ? Number(stats.avg) : null;
      totalReviews = Number(stats.count ?? 0);
      averageCleanliness = stats.clean ? Number(stats.clean) : null;
      averageAccuracy = stats.accurate ? Number(stats.accurate) : null;
      averageCommunication = stats.comm ? Number(stats.comm) : null;
    }
  }

  return c.json({
    ...row,
    unitCount: unitRows.length,
    minPrice,
    maxPrice,
    averageRating,
    totalReviews,
    averageCleanliness,
    averageAccuracy,
    averageCommunication,
  });
});
