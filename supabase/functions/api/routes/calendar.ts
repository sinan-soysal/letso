import { Hono } from 'hono';
import { db } from '../lib/db.ts';
import { availability } from '@repo/db/schema';
import { eq, and, inArray } from 'drizzle-orm';
import icalGenerator from 'ical-generator';

export const calendarRouter = new Hono();

calendarRouter.get('/:unitId/ics', async (c) => {
  const unitId = c.req.param('unitId');
  const bookedDays = await db.query.availability.findMany({
    where: and(
      eq(availability.unitId, unitId),
      inArray(availability.status, ['booked', 'blocked']),
    ),
  });

  const cal = icalGenerator({ name: 'Booking Calendar' });
  const groups: { start: Date; end: Date; bookingId?: string }[] = [];
  if (bookedDays.length > 0) {
    const sorted = bookedDays.sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
    );
    let current = {
      start: new Date(sorted[0].date),
      end: new Date(sorted[0].date),
      bookingId: sorted[0].bookingId ?? undefined,
    };
    for (let i = 1; i < sorted.length; i++) {
      const prev = new Date(sorted[i - 1].date);
      const curr = new Date(sorted[i].date);
      if (curr.getTime() - prev.getTime() === 86400000) {
        current.end = curr;
      } else {
        groups.push(current);
        current = { start: curr, end: curr, bookingId: sorted[i].bookingId ?? undefined };
      }
    }
    groups.push(current);
  }

  for (const g of groups) {
    cal.createEvent({
      start: g.start,
      end: new Date(g.end.getTime() + 86400000),
      summary: g.bookingId ? 'Reserved' : 'Blocked',
    });
  }

  return new Response(cal.toString(), {
    headers: { 'Content-Type': 'text/calendar; charset=utf-8' },
  });
});
