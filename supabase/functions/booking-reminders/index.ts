import { db } from '../api/lib/db.ts';
import { bookings, guests, units, properties, tenants } from '@repo/db/schema';
import { and, eq, gte, lte } from 'drizzle-orm';
import { sendBookingReminder } from '../api/lib/email.ts';
import { requireCronSecret } from '../api/lib/cron-auth.ts';

Deno.serve(
  requireCronSecret(async () => {
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const upcoming = await db
      .select()
      .from(bookings)
      .where(
        and(
          eq(bookings.status, 'confirmed'),
          gte(bookings.checkIn, today.toISOString().slice(0, 10)),
          lte(bookings.checkIn, tomorrow.toISOString().slice(0, 10)),
        ),
      )
      .innerJoin(guests, eq(bookings.guestId, guests.id))
      .innerJoin(units, eq(bookings.unitId, units.id))
      .innerJoin(properties, eq(units.propertyId, properties.id))
      .innerJoin(tenants, eq(bookings.tenantId, tenants.id));

    for (const row of upcoming) {
      try {
        await sendBookingReminder(row.guests.email, {
          guestName: `${row.guests.firstName} ${row.guests.lastName}`,
          propertyName: row.properties.name,
          checkIn: row.bookings.checkIn,
          checkOut: row.bookings.checkOut,
          confirmationCode: row.bookings.confirmationCode,
          tenantName: row.tenants.name,
        });
      } catch (err) {
        console.error(`Failed to send reminder for booking ${row.bookings.id}:`, err);
      }
    }

    return new Response('ok');
  }),
);
