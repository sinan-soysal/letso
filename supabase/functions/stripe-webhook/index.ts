import type Stripe from 'stripe';
import { stripe } from '../api/lib/stripe.ts';
import { db } from '../api/lib/db.ts';
import {
  bookings,
  payments,
  availability,
  tenants,
  guests,
  units,
  properties,
} from '@repo/db/schema';
import { eq, and, sql } from 'drizzle-orm';
import {
  sendBookingConfirmation,
  sendBookingFailed,
  sendArrivalGuideEmail,
} from '../api/lib/email.ts';
import { logger } from '../api/lib/logger.ts';

Deno.serve(async (req) => {
  const sig = req.headers.get('stripe-signature');
  if (!sig) {
    logger.warn('Webhook missing signature');
    return new Response('Missing signature', { status: 400 });
  }

  const body = await req.text();
  let event: Stripe.Event;

  try {
    event = await stripe.webhooks.constructEventAsync(
      body,
      sig,
      Deno.env.get('STRIPE_WEBHOOK_SECRET')!,
    );
  } catch (err) {
    logger.warn('Webhook invalid signature', {
      error: err instanceof Error ? err.message : String(err),
    });
    return new Response('Invalid signature', { status: 400 });
  }

  logger.info('Webhook event received', { type: event.type, id: event.id });

  switch (event.type) {
    case 'payment_intent.succeeded': {
      const pi = event.data.object as Stripe.PaymentIntent;
      const bookingId = pi.metadata.bookingId;
      if (!bookingId) break;

      // Idempotency: skip if payment already recorded
      const existingPayment = await db.query.payments.findFirst({
        where: eq(payments.stripePaymentIntentId, pi.id),
      });
      if (existingPayment) break;

      let bookingRecord: typeof bookings.$inferSelect | null = null;

      await db.transaction(async (tx) => {
        const [booking] = await tx
          .update(bookings)
          .set({ status: 'confirmed' })
          .where(eq(bookings.id, bookingId))
          .returning();

        if (booking) {
          bookingRecord = booking;

          const dates: { unitId: string; date: string; status: string; bookingId: string }[] = [];
          const start = new Date(booking.checkIn);
          const end = new Date(booking.checkOut);
          for (let d = new Date(start); d < end; d.setDate(d.getDate() + 1)) {
            dates.push({
              unitId: booking.unitId,
              date: d.toISOString().slice(0, 10),
              status: 'booked',
              bookingId: booking.id,
            });
          }
          if (dates.length > 0) {
            await tx
              .insert(availability)
              .values(dates)
              .onConflictDoUpdate({
                target: [availability.unitId, availability.date],
                set: { status: 'booked', bookingId: booking.id },
                where: sql`${availability.status} != 'booked'`,
              });
          }
        }

        await tx.insert(payments).values({
          bookingId,
          stripePaymentIntentId: pi.id,
          stripeChargeId: pi.latest_charge?.toString() ?? null,
          amount: pi.amount / 100,
          currency: pi.currency.toUpperCase(),
          status: 'succeeded',
        });
      });

      if (bookingRecord) {
        try {
          const [full] = await db
            .select()
            .from(bookings)
            .where(eq(bookings.id, bookingId))
            .innerJoin(guests, eq(bookings.guestId, guests.id))
            .innerJoin(units, eq(bookings.unitId, units.id))
            .innerJoin(properties, eq(units.propertyId, properties.id))
            .innerJoin(tenants, eq(bookings.tenantId, tenants.id))
            .limit(1);

          if (full) {
            await sendBookingConfirmation(full.guests.email, {
              guestName: `${full.guests.firstName} ${full.guests.lastName}`,
              propertyName: full.properties.name,
              checkIn: full.bookings.checkIn,
              checkOut: full.bookings.checkOut,
              confirmationCode: full.bookings.confirmationCode,
              total: Number(full.bookings.total),
              currency: full.bookings.currency,
              tenantName: full.tenants.name,
            });

            const hasArrivalGuide =
              full.units.arrivalGuide &&
              typeof full.units.arrivalGuide === 'object' &&
              Object.keys(full.units.arrivalGuide).length > 0;
            if (hasArrivalGuide) {
              const publicAppUrl = Deno.env.get('PUBLIC_APP_URL') ?? '';
              const viewGuideUrl = `${publicAppUrl}/${full.tenants.slug}/book?bookingId=${bookingId}`;
              await sendArrivalGuideEmail(full.guests.email, {
                guestName: `${full.guests.firstName} ${full.guests.lastName}`,
                propertyName: full.properties.name,
                unitName: full.units.name,
                checkIn: full.bookings.checkIn,
                checkOut: full.bookings.checkOut,
                confirmationCode: full.bookings.confirmationCode,
                viewGuideUrl,
                tenantName: full.tenants.name,
              });
            }
          }
        } catch (err) {
          logger.error('Failed to send confirmation email', {
            bookingId,
            error: err instanceof Error ? err.message : String(err),
          });
        }
      }
      break;
    }

    case 'payment_intent.payment_failed': {
      const pi = event.data.object as Stripe.PaymentIntent;
      const bookingId = pi.metadata.bookingId;
      if (bookingId) {
        // Idempotency: skip if already processed
        const existingPayment = await db.query.payments.findFirst({
          where: eq(payments.stripePaymentIntentId, pi.id),
        });
        if (existingPayment) break;
        await db.update(bookings).set({ status: 'cancelled' }).where(eq(bookings.id, bookingId));

        // Send failure notification
        try {
          const [full] = await db
            .select()
            .from(bookings)
            .where(eq(bookings.id, bookingId))
            .innerJoin(guests, eq(bookings.guestId, guests.id))
            .innerJoin(units, eq(bookings.unitId, units.id))
            .innerJoin(properties, eq(units.propertyId, properties.id))
            .innerJoin(tenants, eq(bookings.tenantId, tenants.id))
            .limit(1);

          if (full) {
            await sendBookingFailed(full.guests.email, {
              guestName: `${full.guests.firstName} ${full.guests.lastName}`,
              propertyName: full.properties.name,
              tenantName: full.tenants.name,
            });
          }
        } catch (err) {
          logger.error('Failed to send failure email', {
            bookingId,
            error: err instanceof Error ? err.message : String(err),
          });
        }
      }
      break;
    }

    case 'charge.refunded': {
      const charge = event.data.object as Stripe.Charge;
      const payment = await db.query.payments.findFirst({
        where: eq(payments.stripeChargeId, charge.id),
      });
      if (payment) {
        const isFullRefund = charge.amount_refunded >= charge.amount;
        await db
          .update(payments)
          .set({
            status: isFullRefund ? 'refunded' : 'partially_refunded',
            refundAmount: charge.amount_refunded / 100,
            stripeRefundId: charge.refunds.data[0]?.id ?? null,
          })
          .where(eq(payments.id, payment.id));

        // Only cancel booking on full refund – partial refund leaves the booking active
        if (isFullRefund) {
          await db
            .update(bookings)
            .set({ status: 'cancelled' })
            .where(eq(bookings.id, payment.bookingId));
        }
      }
      break;
    }

    case 'account.updated': {
      const account = event.data.object as Stripe.Account;
      const [tenant] = await db
        .select()
        .from(tenants)
        .where(eq(tenants.stripeAccountId, account.id))
        .limit(1);
      if (tenant) {
        await db
          .update(tenants)
          .set({
            settings: {
              ...(tenant.settings as Record<string, unknown>),
              stripeAccountStatus: {
                chargesEnabled: account.charges_enabled,
                payoutsEnabled: account.payouts_enabled,
                detailsSubmitted: account.details_submitted,
                updatedAt: new Date().toISOString(),
              },
            },
          })
          .where(eq(tenants.id, tenant.id));
      }
      break;
    }
  }

  return new Response('ok', { status: 200 });
});
