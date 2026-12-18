import { pgTable, uuid, varchar, text, jsonb, boolean, timestamp } from 'drizzle-orm/pg-core';
import { tenants } from './tenants.ts';

export const properties = pgTable('properties', {
  id: uuid('id').primaryKey().defaultRandom(),
  tenantId: uuid('tenant_id')
    .notNull()
    .references(() => tenants.id),
  name: varchar('name').notNull(),
  description: text('description'),
  address: jsonb('address').notNull(),
  photo: jsonb('photo'),
  amenities: text('amenities').array(),
  houseRules: text('house_rules'),
  houseRulesConfig: jsonb('house_rules_config'),
  hostInteraction: text('host_interaction'),
  propertyType: text('property_type').notNull().default('cottage'),
  rentWholeProperty: boolean('rent_whole_property').notNull().default(false),
  status: text('status').notNull().default('draft'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export type Property = typeof properties.$inferSelect;
export type NewProperty = typeof properties.$inferInsert;
