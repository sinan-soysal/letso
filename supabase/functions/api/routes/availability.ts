import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { AvailabilityQuerySchema } from '@repo/shared-types';
import { db } from '../lib/db.ts';
import { availability, bookings, units } from '@repo/db/schema';
import { and, gte, lte, eq, inArray, sql } from 'drizzle-orm';

export const availabilityRouter = new Hono();

function expandDateRange(checkIn: string, checkOut: string, from: string, to: string): string[] {
  const dates: string[] = [];
  const start = new Date(Math.max(new Date(checkIn).getTime(), new Date(from).getTime()));
  const end = new Date(Math.min(new Date(checkOut).getTime(), new Date(to).getTime()));
  for (let d = new Date(start); d < end; d.setDate(d.getDate() + 1)) {
    dates.push(d.toISOString().slice(0, 10));
  }
  return dates;
}

availabilityRouter.get('/', zValidator('query', AvailabilityQuerySchema), async (c) => {
  const { unitId, propertyId, from, to } = c.req.valid('query');

  // Resolve unit IDs
  const unitIds: string[] = [];
  if (propertyId) {
    const propertyUnits = await db.query.units.findMany({
      where: eq(units.propertyId, propertyId),
      columns: { id: true },
    });
    unitIds.push(...propertyUnits.map((u) => u.id));
  } else {
    unitIds.push(unitId!);
  }

  if (unitIds.length === 0) {
    return c.json([]);
  }

  // Fetch availability table rows
  const availRows = await db.query.availability.findMany({
    where: and(
      inArray(availability.unitId, unitIds),
      gte(availability.date, from),
      lte(availability.date, to),
    ),
  });

  // Fetch pending/confirmed bookings not yet written to availability table
  const pendingBookings = await db.query.bookings.findMany({
    where: and(
      inArray(bookings.unitId, unitIds),
      sql`${bookings.checkIn} < ${to}`,
      sql`${bookings.checkOut} > ${from}`,
      inArray(bookings.status, ['pending', 'confirmed']),
    ),
  });

  // Merge: availability rows are source of truth; pending bookings fill gaps
  const mergedMap = new Map<string, (typeof availRows)[0]>();
  for (const row of availRows) {
    mergedMap.set(`${row.unitId}:${row.date}`, row);
  }
  for (const b of pendingBookings) {
    const dates = expandDateRange(b.checkIn, b.checkOut, from, to);
    for (const date of dates) {
      const key = `${b.unitId}:${date}`;
      const existing = mergedMap.get(key);
      if (!existing || existing.status === 'available') {
        mergedMap.set(key, {
          unitId: b.unitId,
          date,
          status: 'booked',
          bookingId: b.id,
          icalSource: null,
        });
      }
    }
  }

  return c.json(Array.from(mergedMap.values()));
});
