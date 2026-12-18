import { pgTable, uuid, integer, text, timestamp } from 'drizzle-orm/pg-core';
import { bookings } from './bookings.ts';
import { tenants } from './tenants.ts';
import { units } from './units.ts';

export const reviews = pgTable('reviews', {
  id: uuid('id').primaryKey().defaultRandom(),
  bookingId: uuid('booking_id')
    .notNull()
    .unique()
    .references(() => bookings.id),
  tenantId: uuid('tenant_id')
    .notNull()
    .references(() => tenants.id),
  unitId: uuid('unit_id')
    .notNull()
    .references(() => units.id),
  cleanlinessRating: integer('cleanliness_rating').notNull(),
  accuracyRating: integer('accuracy_rating').notNull(),
  communicationRating: integer('communication_rating').notNull(),
  overallRating: integer('overall_rating').notNull(),
  comment: text('comment'),
  hostReply: text('host_reply'),
  hostRepliedAt: timestamp('host_replied_at', { withTimezone: true }),
  publishedAt: timestamp('published_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export type Review = typeof reviews.$inferSelect;
export type NewReview = typeof reviews.$inferInsert;
