import { eq, inArray } from 'drizzle-orm';

import * as schema from '../schema/index.ts';
import { type SampleExecutor } from './types.ts';

export async function clearSampleTenant(db: SampleExecutor, tenantId: string): Promise<void> {
  const propertyRows = await db
    .select({ id: schema.properties.id })
    .from(schema.properties)
    .where(eq(schema.properties.tenantId, tenantId));
  const propertyIds = propertyRows.map((p) => p.id);

  const unitRows = propertyIds.length
    ? await db
        .select({ id: schema.units.id })
        .from(schema.units)
        .where(inArray(schema.units.propertyId, propertyIds))
    : [];
  const unitIds = unitRows.map((u) => u.id);

  const bookingRows = await db
    .select({ id: schema.bookings.id })
    .from(schema.bookings)
    .where(eq(schema.bookings.tenantId, tenantId));
  const bookingIds = bookingRows.map((b) => b.id);

  await db.delete(schema.consentLogs).where(eq(schema.consentLogs.tenantId, tenantId));
  await db.delete(schema.reviews).where(eq(schema.reviews.tenantId, tenantId));
  if (bookingIds.length) {
    await db.delete(schema.payments).where(inArray(schema.payments.bookingId, bookingIds));
  }
  if (unitIds.length) {
    await db.delete(schema.availability).where(inArray(schema.availability.unitId, unitIds));
  }
  await db.delete(schema.bookings).where(eq(schema.bookings.tenantId, tenantId));
  await db.delete(schema.guests).where(eq(schema.guests.tenantId, tenantId));
  if (unitIds.length) {
    await db.delete(schema.pricingRules).where(inArray(schema.pricingRules.unitId, unitIds));
    await db.delete(schema.icalFeeds).where(inArray(schema.icalFeeds.unitId, unitIds));
    await db.delete(schema.units).where(inArray(schema.units.id, unitIds));
  }
  await db.delete(schema.properties).where(eq(schema.properties.tenantId, tenantId));
}
