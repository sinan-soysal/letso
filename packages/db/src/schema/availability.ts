import { pgTable, uuid, varchar, date, text, primaryKey, index } from 'drizzle-orm/pg-core';
import { units } from './units.ts';

export const availability = pgTable(
  'availability',
  {
    unitId: uuid('unit_id')
      .notNull()
      .references(() => units.id),
    date: date('date').notNull(),
    status: text('status').notNull().default('available'),
    bookingId: uuid('booking_id'),
    icalSource: varchar('ical_source'),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.unitId, table.date] }),
    unitDateStatusIdx: index('idx_availability_unit_date_status').on(
      table.unitId,
      table.date,
      table.status,
    ),
  }),
);

export type Availability = typeof availability.$inferSelect;
export type NewAvailability = typeof availability.$inferInsert;
