import { Hono } from 'hono';
import { db } from '../../lib/db.ts';
import { stripe } from '../../lib/stripe.ts';
import { bookings, guests, payments, units, properties, availability } from '@repo/db/schema';
import { eq, and, gte, lte, inArray, sql } from 'drizzle-orm';

export const adminBookingsRouter = new Hono();

adminBookingsRouter.get('/', async (c) => {
  const user = c.get('user');
  const status = c.req.query('status');
  const unitId = c.req.query('unitId');
  const dateFrom = c.req.query('dateFrom');
  const dateTo = c.req.query('dateTo');

  const conditions = [eq(bookings.tenantId, user.tenantId)];
  if (status) conditions.push(eq(bookings.status, status));
  if (unitId) conditions.push(eq(bookings.unitId, unitId));
  if (dateFrom) conditions.push(gte(bookings.checkIn, dateFrom));
  if (dateTo) conditions.push(lte(bookings.checkOut, dateTo));

  const rows = await db
    .select({
      booking: bookings,
      guest: guests,
      unit: units,
      property: properties,
      payment: payments,
    })
    .from(bookings)
    .where(and(...conditions))
    .innerJoin(guests, eq(bookings.guestId, guests.id))
    .innerJoin(units, eq(bookings.unitId, units.id))
    .innerJoin(properties, eq(units.propertyId, properties.id))
    .leftJoin(payments, eq(bookings.id, payments.bookingId))
    .orderBy(sql`${bookings.checkIn} asc`);

  return c.json(rows);
});

adminBookingsRouter.get('/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');

  const [row] = await db
    .select({
      booking: bookings,
      guest: guests,
      unit: units,
      property: properties,
      payment: payments,
    })
    .from(bookings)
    .where(and(eq(bookings.id, id), eq(bookings.tenantId, user.tenantId)))
    .innerJoin(guests, eq(bookings.guestId, guests.id))
    .innerJoin(units, eq(bookings.unitId, units.id))
    .innerJoin(properties, eq(units.propertyId, properties.id))
    .leftJoin(payments, eq(bookings.id, payments.bookingId))
    .limit(1);

  if (!row) return c.json({ error: 'Not found' }, 404);
  return c.json(row);
});

adminBookingsRouter.post('/:id/cancel', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const reason = body.reason ?? null;

  const [existing] = await db
    .select()
    .from(bookings)
    .where(and(eq(bookings.id, id), eq(bookings.tenantId, user.tenantId)))
    .limit(1);

  if (!existing) return c.json({ error: 'Not found' }, 404);
  if (existing.status === 'cancelled') return c.json({ error: 'Already cancelled' }, 400);

  const [payment] = await db.select().from(payments).where(eq(payments.bookingId, id)).limit(1);

  await db.transaction(async (tx) => {
    if (payment && payment.status === 'succeeded' && payment.stripeChargeId) {
      const refund = await stripe.refunds.create({
        charge: payment.stripeChargeId,
      });

      const refundedAmount = refund.amount / 100;
      await tx
        .update(payments)
        .set({
          status: refundedAmount >= Number(payment.amount) ? 'refunded' : 'partially_refunded',
          refundAmount: String(refundedAmount),
          stripeRefundId: refund.id,
        })
        .where(eq(payments.id, payment.id));
    }

    await tx
      .update(bookings)
      .set({
        status: 'cancelled',
        cancellationReason: reason,
        cancelledAt: new Date(),
      })
      .where(eq(bookings.id, id));

    await tx
      .update(availability)
      .set({ status: 'available', bookingId: null })
      .where(eq(availability.bookingId, id));
  });

  return c.json({ success: true });
});
