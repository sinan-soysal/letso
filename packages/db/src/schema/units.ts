import {
  pgTable,
  uuid,
  varchar,
  text,
  jsonb,
  decimal,
  integer,
  timestamp,
  time,
} from 'drizzle-orm/pg-core';
import { properties } from './properties.ts';

export const units = pgTable('units', {
  id: uuid('id').primaryKey().defaultRandom(),
  propertyId: uuid('property_id')
    .notNull()
    .references(() => properties.id),
  name: varchar('name').notNull(),
  description: text('description'),
  capacity: integer('capacity').notNull().default(2),
  bedrooms: integer('bedrooms').notNull().default(1),
  bathrooms: decimal('bathrooms', { precision: 3, scale: 1 }).notNull().default('1'),
  photos: jsonb('photos').notNull().default([]),
  basePricePerNight: decimal('base_price_per_night', { precision: 10, scale: 2 }).notNull(),
  cleaningFee: decimal('cleaning_fee', { precision: 10, scale: 2 }).notNull().default('0'),
  minStayNights: integer('min_stay_nights').notNull().default(1),
  maxStayNights: integer('max_stay_nights'),
  status: text('status').notNull().default('active'),
  extraGuestThreshold: integer('extra_guest_threshold'),
  extraGuestFee: decimal('extra_guest_fee', { precision: 10, scale: 2 }),
  petFee: decimal('pet_fee', { precision: 10, scale: 2 }),
  maxPets: integer('max_pets'),
  checkInTime: time('check_in_time').notNull().default('15:00'),
  checkOutTime: time('check_out_time').notNull().default('11:00'),
  arrivalGuide: jsonb('arrival_guide').default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export type Unit = typeof units.$inferSelect;
export type NewUnit = typeof units.$inferInsert;
