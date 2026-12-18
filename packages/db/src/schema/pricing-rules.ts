import { pgTable, uuid, varchar, date, decimal, integer } from 'drizzle-orm/pg-core';
import { units } from './units.ts';

export const pricingRules = pgTable('pricing_rules', {
  id: uuid('id').primaryKey().defaultRandom(),
  unitId: uuid('unit_id')
    .notNull()
    .references(() => units.id),
  name: varchar('name').notNull(),
  startDate: date('start_date').notNull(),
  endDate: date('end_date').notNull(),
  pricePerNight: decimal('price_per_night', { precision: 10, scale: 2 }).notNull(),
  minStayNights: integer('min_stay_nights'),
  priority: integer('priority').notNull().default(0),
});

export type PricingRule = typeof pricingRules.$inferSelect;
export type NewPricingRule = typeof pricingRules.$inferInsert;
