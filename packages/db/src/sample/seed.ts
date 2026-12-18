import * as schema from '../schema/index.ts';
import { clearSampleTenant } from './clear.ts';
import {
  SAMPLE_BRANDING,
  SAMPLE_SETTINGS,
  SAMPLE_TENANT_NAME,
  SAMPLE_TENANT_SLUG,
} from './constants.ts';
import {
  buildSampleBookings,
  buildSampleProperties,
  SAMPLE_GUESTS,
  type SampleBooking,
} from './data.ts';
import { type SampleDb, type SampleTx } from './types.ts';

export interface SeedSampleOptions {
  today: Date;
  photoBaseUrl: string;
  stripeAccountId?: string;
  customDomain?: string;
  slug?: string;
}

const DAY = 86_400_000;

function shiftDate(date: string, days: number): string {
  return new Date(new Date(`${date}T00:00:00Z`).getTime() + days * DAY).toISOString().slice(0, 10);
}

function stayDates(booking: SampleBooking): string[] {
  return Array.from({ length: booking.nights }, (_, i) => shiftDate(booking.checkIn, i));
}

async function upsertTenant(
  tx: SampleTx,
  {
    stripeAccountId,
    customDomain,
    slug,
  }: Pick<SeedSampleOptions, 'stripeAccountId' | 'customDomain' | 'slug'>,
): Promise<string> {
  const values = {
    slug: slug ?? SAMPLE_TENANT_SLUG,
    name: SAMPLE_TENANT_NAME,
    branding: SAMPLE_BRANDING,
    settings: SAMPLE_SETTINGS,
    customDomain: customDomain ?? null,
    status: 'active',
    ...(stripeAccountId ? { stripeAccountId } : {}),
  };
  const [tenant] = await tx
    .insert(schema.tenants)
    .values(values)
    .onConflictDoUpdate({ target: schema.tenants.slug, set: values })
    .returning({ id: schema.tenants.id });
  return tenant.id;
}

async function insertCatalogue(tx: SampleTx, tenantId: string, photoBaseUrl: string) {
  const units = new Map<string, typeof schema.units.$inferSelect>();
  for (const { units: sampleUnits, key: _key, ...property } of buildSampleProperties(
    photoBaseUrl,
  )) {
    const [row] = await tx
      .insert(schema.properties)
      .values({ ...property, tenantId, rentWholeProperty: false, status: 'active' })
      .returning({ id: schema.properties.id });
    for (const { key, ...unit } of sampleUnits) {
      const [unitRow] = await tx
        .insert(schema.units)
        .values({ ...unit, propertyId: row.id, status: 'active' })
        .returning();
      units.set(key, unitRow);
    }
  }
  return units;
}

async function insertPricing(
  tx: SampleTx,
  units: Map<string, typeof schema.units.$inferSelect>,
  today: string,
) {
  const rules = [...units.values()].flatMap((unit) => {
    const base = Number(unit.basePricePerNight);
    return [
      {
        unitId: unit.id,
        name: 'High season',
        startDate: shiftDate(today, 30),
        endDate: shiftDate(today, 90),
        pricePerNight: (base * 1.3).toFixed(2),
        priority: 1,
      },
      {
        unitId: unit.id,
        name: 'Holiday week',
        startDate: shiftDate(today, 60),
        endDate: shiftDate(today, 67),
        pricePerNight: (base * 1.5).toFixed(2),
        minStayNights: 4,
        priority: 0,
      },
    ];
  });
  await tx.insert(schema.pricingRules).values(rules);
}

async function insertBookings(
  tx: SampleTx,
  tenantId: string,
  units: Map<string, typeof schema.units.$inferSelect>,
  today: Date,
) {
  const guests = await tx
    .insert(schema.guests)
    .values(SAMPLE_GUESTS.map((g) => ({ ...g, tenantId, gdprConsentAt: today })))
    .returning({ id: schema.guests.id });

  for (const booking of buildSampleBookings(today, [...units.keys()])) {
    const unit = units.get(booking.unitKey)!;
    const subtotal = Number(unit.basePricePerNight) * booking.nights;
    const total = subtotal + Number(unit.cleaningFee);
    const [row] = await tx
      .insert(schema.bookings)
      .values({
        tenantId,
        unitId: unit.id,
        guestId: guests[booking.guestIndex].id,
        checkIn: booking.checkIn,
        checkOut: booking.checkOut,
        nights: booking.nights,
        guestCount: booking.guestCount,
        subtotal: subtotal.toFixed(2),
        cleaningFee: unit.cleaningFee,
        total: total.toFixed(2),
        currency: SAMPLE_SETTINGS.currency,
        status: booking.status,
        confirmationCode: booking.confirmationCode,
        createdAt: new Date(`${booking.bookedOn}T10:00:00Z`),
        specialRequests: booking.specialRequests ?? null,
        cancelledAt: booking.status === 'cancelled' ? today : null,
        cancellationReason: booking.status === 'cancelled' ? 'Change of travel plans' : null,
      })
      .returning({ id: schema.bookings.id });

    if (booking.status !== 'confirmed') continue;

    await tx.insert(schema.availability).values(
      stayDates(booking).map((date) => ({
        unitId: unit.id,
        date,
        status: 'booked',
        bookingId: row.id,
      })),
    );
    await tx.insert(schema.payments).values({
      bookingId: row.id,
      stripePaymentIntentId: `pi_sample_${booking.confirmationCode}`,
      amount: total.toFixed(2),
      currency: SAMPLE_SETTINGS.currency,
      status: 'succeeded',
      createdAt: new Date(`${booking.bookedOn}T10:05:00Z`),
    });

    if (!booking.review) continue;
    const { hostReply, ...ratings } = booking.review;
    const published = new Date(`${shiftDate(booking.checkOut, 1)}T12:00:00Z`);
    await tx.insert(schema.reviews).values({
      ...ratings,
      bookingId: row.id,
      tenantId,
      unitId: unit.id,
      publishedAt: published,
      hostReply: hostReply ?? null,
      hostRepliedAt: hostReply ? new Date(published.getTime() + DAY) : null,
    });
  }
}

export async function seedSample(
  db: SampleDb,
  opts: SeedSampleOptions,
): Promise<{ tenantId: string }> {
  return db.transaction(async (tx) => {
    const tenantId = await upsertTenant(tx, opts);
    await clearSampleTenant(tx, tenantId);
    const units = await insertCatalogue(tx, tenantId, opts.photoBaseUrl);
    await insertPricing(tx, units, opts.today.toISOString().slice(0, 10));
    await insertBookings(tx, tenantId, units, opts.today);
    return { tenantId };
  });
}
