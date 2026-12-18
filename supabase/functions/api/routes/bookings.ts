import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { BookingInitiateSchema, calculateBookingPrice } from '@repo/shared-types';
import { redis } from '../lib/redis.ts';
import { stripe } from '../lib/stripe.ts';
import { db } from '../lib/db.ts';
import { logger } from '../lib/logger.ts';
import { bookings, guests, availability, units, pricingRules, consentLogs } from '@repo/db/schema';
import { eq, and, sql, inArray } from 'drizzle-orm';

export const bookingsRouter = new Hono();

bookingsRouter.post('/', zValidator('json', BookingInitiateSchema), async (c) => {
  const tenant = c.get('tenant');
  const body = c.req.valid('json');

  const lockKey = `lock:${body.unitId}:${body.checkIn}:${body.checkOut}`;
  const bookingAttemptId = crypto.randomUUID();
  const acquired = await redis.set(lockKey, bookingAttemptId, {
    ex: 900,
    nx: true,
  });
  if (!acquired) {
    logger.warn('Booking lock contention', {
      unitId: body.unitId,
      checkIn: body.checkIn,
      checkOut: body.checkOut,
      tenant: tenant?.slug,
    });
    return c.json({ error: 'Dates are being reserved by another guest' }, 409);
  }

  try {
    const unit = await db.query.units.findFirst({
      where: eq(units.id, body.unitId),
    });
    if (!unit) return c.json({ error: 'Unit not found' }, 404);

    // Check availability table for already-booked/blocked dates
    const dateRange: string[] = [];
    for (let d = new Date(body.checkIn); d < new Date(body.checkOut); d.setDate(d.getDate() + 1)) {
      dateRange.push(d.toISOString().slice(0, 10));
    }
    const blockedDates = await db.query.availability.findMany({
      where: and(
        eq(availability.unitId, body.unitId),
        inArray(availability.date, dateRange),
        inArray(availability.status, ['booked', 'blocked']),
      ),
    });
    if (blockedDates.length > 0) {
      return c.json({ error: 'Some selected dates are not available' }, 409);
    }
    // Check for overlapping pending/confirmed bookings (not yet written to availability)
    const overlappingBooking = await db.query.bookings.findFirst({
      where: and(
        eq(bookings.unitId, body.unitId),
        sql`${bookings.checkIn} < ${body.checkOut}`,
        sql`${bookings.checkOut} > ${body.checkIn}`,
        inArray(bookings.status, ['pending', 'confirmed']),
      ),
    });
    if (overlappingBooking) {
      if (overlappingBooking.checkOut === body.checkIn) {
        if (unit.checkOutTime >= unit.checkInTime) {
          return c.json({ error: 'Selected dates are not available' }, 409);
        }
      } else {
        return c.json({ error: 'Selected dates are not available' }, 409);
      }
    }

    const checkIn = new Date(body.checkIn);
    const checkOut = new Date(body.checkOut);
    const nights = Math.round((checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24));

    // Apply pricing rules (seasonal rate overrides)
    const matchingRule = await db.query.pricingRules.findFirst({
      where: and(
        eq(pricingRules.unitId, body.unitId),
        sql`${pricingRules.startDate} < ${body.checkOut}`,
        sql`${pricingRules.endDate} > ${body.checkIn}`,
      ),
      orderBy: [pricingRules.priority],
    });
    const effectivePricePerNight = matchingRule
      ? Number(matchingRule.pricePerNight)
      : Number(unit.basePricePerNight);
    const effectiveMinStay = matchingRule?.minStayNights ?? unit.minStayNights;

    if (nights < 1) {
      return c.json({ error: 'Stay must be at least 1 night' }, 422);
    }
    if (nights < effectiveMinStay) {
      return c.json({ error: `Minimum stay is ${effectiveMinStay} nights` }, 422);
    }

    const { subtotal, cleaningFee, platformFee, total } = calculateBookingPrice({
      pricePerNight: effectivePricePerNight,
      nights,
      cleaningFee: Number(unit.cleaningFee),
      platformFeePct: Number(tenant.platformFeePct),
    });

    const confirmationCode = `BCK-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

    let bookingId!: string;

    await db.transaction(async (tx) => {
      const [g] = await tx
        .insert(guests)
        .values({
          tenantId: tenant.id,
          email: body.guest.email,
          firstName: body.guest.firstName,
          lastName: body.guest.lastName,
          phone: body.guest.phone ?? null,
          gdprConsentAt: body.consent ? new Date() : null,
        })
        .onConflictDoUpdate({
          target: [guests.tenantId, guests.email],
          set: {
            firstName: body.guest.firstName,
            lastName: body.guest.lastName,
            phone: body.guest.phone ?? null,
            gdprConsentAt: body.consent ? new Date() : null,
          },
        })
        .returning();

      const [b] = await tx
        .insert(bookings)
        .values({
          tenantId: tenant.id,
          unitId: body.unitId,
          guestId: g.id,
          checkIn: body.checkIn,
          checkOut: body.checkOut,
          nights,
          guestCount: body.guestCount,
          subtotal,
          cleaningFee,
          platformFee,
          total,
          currency: tenant.settings?.currency ?? 'USD',
          status: 'pending',
          confirmationCode,
          specialRequests: body.specialRequests ?? null,
        })
        .returning();

      bookingId = b.id;

      if (body.consent) {
        await tx.insert(consentLogs).values({
          tenantId: tenant.id,
          guestId: g.id,
          bookingId: b.id,
          action: 'granted',
          ipAddress: c.req.header('x-forwarded-for') ?? c.req.header('x-real-ip') ?? null,
        });
      }
    });

    try {
      const paymentIntent = await stripe.paymentIntents.create(
        {
          amount: Math.round(total * 100),
          currency: (tenant.settings?.currency ?? 'USD').toLowerCase(),
          transfer_data: {
            destination: tenant.stripeAccountId,
          },
          application_fee_amount: Math.round(platformFee * 100),
          metadata: { bookingId, tenantId: tenant.id },
        },
        { idempotencyKey: `pi:${bookingId}` },
      );

      return c.json({
        bookingId,
        clientSecret: paymentIntent.client_secret,
        confirmationCode,
        subtotal,
        cleaningFee,
        platformFee,
        total,
        currency: tenant.settings?.currency ?? 'USD',
      });
    } catch (err) {
      const { message, code, type } = (err ?? {}) as {
        message?: string;
        code?: string;
        type?: string;
      };
      logger.error('Payment intent creation failed', {
        bookingId,
        tenant: tenant.slug,
        stripe: { message, code, type },
      });
      await db
        .delete(consentLogs)
        .where(eq(consentLogs.bookingId, bookingId))
        .catch(() => {});
      await db
        .delete(bookings)
        .where(eq(bookings.id, bookingId))
        .catch(() => {});
      return c.json({ error: 'Payment processing failed' }, 500);
    }
  } finally {
    await redis.del(lockKey).catch(() => {});
  }
});

bookingsRouter.get('/:id/checkout-state', async (c) => {
  const id = c.req.param('id');
  const booking = await db.query.bookings.findFirst({
    where: eq(bookings.id, id),
  });
  if (!booking) return c.json(null, 404);

  const paymentIntent = await stripe.paymentIntents.search({
    query: `metadata['bookingId']:'${id}'`,
  });
  if (paymentIntent.data.length === 0) return c.json(null, 404);

  return c.json({ clientSecret: paymentIntent.data[0].client_secret });
});

bookingsRouter.get('/:id/public', async (c) => {
  const id = c.req.param('id');
  const booking = await db.query.bookings.findFirst({
    where: eq(bookings.id, id),
    columns: {
      id: true,
      confirmationCode: true,
      checkIn: true,
      checkOut: true,
      nights: true,
      total: true,
      currency: true,
      status: true,
      guestCount: true,
    },
  });
  if (!booking) return c.json({ error: 'Not found' }, 404);
  return c.json(booking);
});
