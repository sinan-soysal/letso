import { Hono } from 'hono';
import { db } from '../../lib/db.ts';
import { icalFeeds, units, properties } from '@repo/db/schema';
import { eq, and } from 'drizzle-orm';

export const adminIcalFeedsRouter = new Hono();

adminIcalFeedsRouter.get('/', async (c) => {
  const user = c.get('user');
  const unitId = c.req.query('unitId');

  const conditions = [eq(properties.tenantId, user.tenantId)];
  if (unitId) conditions.push(eq(icalFeeds.unitId, unitId));

  const rows = await db
    .select()
    .from(icalFeeds)
    .innerJoin(units, eq(icalFeeds.unitId, units.id))
    .innerJoin(properties, eq(units.propertyId, properties.id))
    .where(and(...conditions))
    .orderBy(icalFeeds.createdAt);

  return c.json(rows.map((r) => ({ ...r.ical_feeds, unitName: r.units.name })));
});

adminIcalFeedsRouter.post('/', async (c) => {
  const user = c.get('user');
  const body = await c.req.json();

  const [unit] = await db
    .select()
    .from(units)
    .innerJoin(properties, eq(units.propertyId, properties.id))
    .where(and(eq(units.id, body.unitId), eq(properties.tenantId, user.tenantId)))
    .limit(1);
  if (!unit) return c.json({ error: 'Unit not found' }, 404);

  try {
    const testResp = await fetch(body.feedUrl, { signal: AbortSignal.timeout(10000) });
    if (!testResp.ok) {
      return c.json({ error: `Feed URL returned status ${testResp.status}` }, 400);
    }
  } catch {
    return c.json({ error: 'Could not fetch feed URL — check that it is reachable' }, 400);
  }

  const [row] = await db.insert(icalFeeds).values(body).returning();
  return c.json(row, 201);
});

adminIcalFeedsRouter.put('/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const body = await c.req.json();

  const [existing] = await db
    .select()
    .from(icalFeeds)
    .innerJoin(units, eq(icalFeeds.unitId, units.id))
    .innerJoin(properties, eq(units.propertyId, properties.id))
    .where(and(eq(icalFeeds.id, id), eq(properties.tenantId, user.tenantId)))
    .limit(1);
  if (!existing) return c.json({ error: 'iCal feed not found' }, 404);

  if (body.feedUrl && body.feedUrl !== existing.ical_feeds.feedUrl) {
    try {
      const testResp = await fetch(body.feedUrl, { signal: AbortSignal.timeout(10000) });
      if (!testResp.ok) {
        return c.json({ error: `Feed URL returned status ${testResp.status}` }, 400);
      }
    } catch {
      return c.json({ error: 'Could not fetch feed URL — check that it is reachable' }, 400);
    }
  }

  const [row] = await db.update(icalFeeds).set(body).where(eq(icalFeeds.id, id)).returning();
  return c.json(row);
});

adminIcalFeedsRouter.delete('/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');

  const [existing] = await db
    .select()
    .from(icalFeeds)
    .innerJoin(units, eq(icalFeeds.unitId, units.id))
    .innerJoin(properties, eq(units.propertyId, properties.id))
    .where(and(eq(icalFeeds.id, id), eq(properties.tenantId, user.tenantId)))
    .limit(1);
  if (!existing) return c.json({ error: 'iCal feed not found' }, 404);

  await db.delete(icalFeeds).where(eq(icalFeeds.id, id));
  return c.json({ ok: true });
});
