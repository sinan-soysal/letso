import { pgTable, uuid, varchar, decimal, text, timestamp } from 'drizzle-orm/pg-core';
import { bookings } from './bookings.ts';

export const payments = pgTable('payments', {
  id: uuid('id').primaryKey().defaultRandom(),
  bookingId: uuid('booking_id')
    .notNull()
    .references(() => bookings.id),
  stripePaymentIntentId: varchar('stripe_payment_intent_id').unique().notNull(),
  stripeChargeId: varchar('stripe_charge_id'),
  amount: decimal('amount', { precision: 10, scale: 2 }).notNull(),
  currency: varchar('currency', { length: 3 }).notNull(),
  status: text('status').notNull().default('pending'),
  refundAmount: decimal('refund_amount', { precision: 10, scale: 2 }),
  stripeRefundId: varchar('stripe_refund_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export type Payment = typeof payments.$inferSelect;
export type NewPayment = typeof payments.$inferInsert;
