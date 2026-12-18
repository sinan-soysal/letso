import { pgTable, uuid, varchar, text, timestamp } from 'drizzle-orm/pg-core';
import { units } from './units.ts';

export const icalFeeds = pgTable('ical_feeds', {
  id: uuid('id').primaryKey().defaultRandom(),
  unitId: uuid('unit_id')
    .notNull()
    .references(() => units.id),
  sourceName: varchar('source_name').notNull(),
  feedUrl: text('feed_url').notNull(),
  lastSyncedAt: timestamp('last_synced_at', { withTimezone: true }),
  syncStatus: text('sync_status').notNull().default('ok'),
  lastError: text('last_error'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export type IcalFeed = typeof icalFeeds.$inferSelect;
export type NewIcalFeed = typeof icalFeeds.$inferInsert;
