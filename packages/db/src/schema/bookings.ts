import {
  pgTable,
  uuid,
  varchar,
  date,
  integer,
  decimal,
  text,
  timestamp,
  index,
} from 'drizzle-orm/pg-core';
import { tenants } from './tenants.ts';
import { units } from './units.ts';
import { guests } from './guests.ts';

export const bookings = pgTable(
  'bookings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id),
    unitId: uuid('unit_id')
      .notNull()
      .references(() => units.id),
    guestId: uuid('guest_id')
      .notNull()
      .references(() => guests.id),
    checkIn: date('check_in').notNull(),
    checkOut: date('check_out').notNull(),
    nights: integer('nights').notNull(),
    guestCount: integer('guest_count').notNull(),
    subtotal: decimal('subtotal', { precision: 10, scale: 2 }).notNull(),
    cleaningFee: decimal('cleaning_fee', { precision: 10, scale: 2 }).notNull().default('0'),
    platformFee: decimal('platform_fee', { precision: 10, scale: 2 }).notNull().default('0'),
    total: decimal('total', { precision: 10, scale: 2 }).notNull(),
    currency: varchar('currency', { length: 3 }).notNull(),
    status: text('status').notNull().default('pending'),
    cancellationReason: text('cancellation_reason'),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    specialRequests: text('special_requests'),
    confirmationCode: varchar('confirmation_code').unique().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    tenantStatusIdx: index('idx_bookings_tenant_status').on(table.tenantId, table.status),
    unitDatesIdx: index('idx_bookings_unit_dates').on(table.unitId, table.checkIn, table.checkOut),
  }),
);

export type Booking = typeof bookings.$inferSelect;
export type NewBooking = typeof bookings.$inferInsert;
