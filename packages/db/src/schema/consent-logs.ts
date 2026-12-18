import { pgTable, uuid, varchar, timestamp } from 'drizzle-orm/pg-core';
import { tenants } from './tenants.ts';
import { guests } from './guests.ts';
import { bookings } from './bookings.ts';

export const consentLogs = pgTable('consent_logs', {
  id: uuid('id').primaryKey().defaultRandom(),
  tenantId: uuid('tenant_id')
    .notNull()
    .references(() => tenants.id),
  guestId: uuid('guest_id')
    .notNull()
    .references(() => guests.id),
  bookingId: uuid('booking_id').references(() => bookings.id),
  action: varchar('action', { length: 20 }).notNull(),
  ipAddress: varchar('ip_address'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export type ConsentLog = typeof consentLogs.$inferSelect;
export type NewConsentLog = typeof consentLogs.$inferInsert;
