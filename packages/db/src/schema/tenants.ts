import { pgTable, uuid, varchar, jsonb, decimal, text, timestamp } from 'drizzle-orm/pg-core';

export const tenants = pgTable('tenants', {
  id: uuid('id').primaryKey().defaultRandom(),
  slug: varchar('slug').unique().notNull(),
  customDomain: varchar('custom_domain').unique(),
  name: varchar('name').notNull(),
  branding: jsonb('branding').notNull().default({}),
  stripeAccountId: varchar('stripe_account_id'),
  platformFeePct: decimal('platform_fee_pct', { precision: 5, scale: 2 }).notNull().default('0'),
  settings: jsonb('settings').notNull().default({}),
  status: text('status').notNull().default('active'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export type Tenant = typeof tenants.$inferSelect;
export type NewTenant = typeof tenants.$inferInsert;
