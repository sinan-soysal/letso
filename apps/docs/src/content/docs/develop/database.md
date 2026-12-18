---
title: Database and migrations
description: The letso Postgres schema, how to change it with Drizzle migrations, infrastructure SQL, RLS and seeding.
sidebar:
  order: 3
---

The schema lives in `packages/db/src/schema/`, one file per table, written with [Drizzle ORM](https://orm.drizzle.team). Migrations are SQL files in `packages/db/migrations/`, tracked by `meta/_journal.json`.

## Tables

```mermaid
erDiagram
  tenants ||--o{ properties : owns
  properties ||--o{ units : contains
  units ||--o{ pricing_rules : "priced by"
  units ||--o{ availability : "per day"
  units ||--o{ ical_feeds : imports
  tenants ||--o{ guests : has
  tenants ||--o{ bookings : has
  units ||--o{ bookings : "booked as"
  guests ||--o{ bookings : makes
  bookings ||--o{ payments : "paid by"
  bookings ||--o| reviews : "reviewed in"
  guests ||--o{ consent_logs : gives
```

| Table           | What it holds                                                                                                                               |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `tenants`       | One row per host business: `slug`, `custom_domain`, `branding` (JSON), `stripe_account_id`, `platform_fee_pct`, `settings` (JSON), `status` |
| `properties`    | A place: name, description, address (JSON), photo, amenities, house rules, type, `rent_whole_property`, `status`                            |
| `units`         | What guests book: capacity, rooms, photos, `base_price_per_night`, fees, min/max stay, check-in/out times, `arrival_guide`                  |
| `pricing_rules` | Date-range nightly price per unit, optional `min_stay_nights`, `priority` (lowest wins)                                                     |
| `availability`  | One row per unit per date with a `status` (`booked`, `blocked`), the `booking_id` or `ical_source`                                          |
| `guests`        | Guest contact details and `gdpr_consent_at`, scoped to a tenant                                                                             |
| `bookings`      | Dates, guest count, money breakdown (`subtotal`, `cleaning_fee`, `platform_fee`, `total`), `status`, `confirmation_code`                    |
| `payments`      | Stripe PaymentIntent and charge ids, amount, `status`, refund details                                                                       |
| `ical_feeds`    | External calendar URLs per unit with last sync status and error                                                                             |
| `reviews`       | Ratings, comment, host reply and publish time                                                                                               |
| `consent_logs`  | Every consent action with IP address, for GDPR                                                                                              |

Money columns are `decimal`. Dates of stay are `date` columns (`check_in`, `check_out`); `nights` is stored.

Each schema file exports its table and row types: `export type Booking = typeof bookings.$inferSelect` and `NewBooking = typeof bookings.$inferInsert`.

## Changing the schema

1. Edit the table in `packages/db/src/schema/`.
2. Generate a migration:

   ```bash
   pnpm --filter @repo/db generate
   ```

   This writes `migrations/NNNN_<name>.sql`, a snapshot in `migrations/meta/` and a journal entry.

3. Read the SQL. Drizzle sometimes drops and recreates where you meant to rename.
4. Apply it:

   ```bash
   eval "$(bash scripts/stack-env.sh)"       # local: exports DATABASE_URL
   pnpm --filter @repo/db migrate
   DATABASE_URL=<url> pnpm --filter @repo/db migrate   # any other database
   ```

5. Commit the SQL, the snapshot and `_journal.json` together.

:::caution
Never use `drizzle-kit push` (`pnpm db:push`). It changes the database without a migration file, so other environments drift.
:::

## Infrastructure migrations

Some SQL doesn't come from the schema: storage buckets, RLS policies, `pg_cron` jobs, extensions. Write these by hand:

1. Create the next numbered file, e.g. `migrations/0008_add_coupon_policies.sql`. Separate statements with `--> statement-breakpoint`.
2. Add an entry to `meta/_journal.json` with the next `idx`, the file name as `tag` and a `when` timestamp.
3. Copy the previous snapshot to `meta/0008_snapshot.json`, give it a new `id` and set `prevId` to the previous snapshot's `id`. This keeps the next `generate` clean.

Existing examples: `0004_add_infrastructure.sql` (pg_cron, the `property-photos` bucket, RLS policies) and `0007_cron_functions_url.sql` (the iCal sync job).

## Row Level Security

RLS is enabled on tenant-owned tables, with policies that isolate tenants by the `tenant_id` in the user's JWT. The API uses the **service-role** key, which bypasses RLS, so isolation in the API comes from filtering every query by the tenant from `c.get('tenant')`. RLS protects anyone who reaches the database with a user token through Supabase's own APIs.

## Seeding

```bash
pnpm --filter @repo/db seed
```

`src/seed.ts` calls `seedSample()` from `src/sample/`, which creates or refreshes the **Seaside Stays** sample tenant (slug `sample`) with properties, units, pricing rules, bookings and reviews, dated relative to today. It reads:

| Variable                   | Effect                                                                         |
| -------------------------- | ------------------------------------------------------------------------------ |
| `DATABASE_URL`             | Target database; locally, export it with `eval "$(bash scripts/stack-env.sh)"` |
| `SAMPLE_PHOTO_BASE_URL`    | Where sample photos are served from; default `/sample`                         |
| `SAMPLE_STRIPE_ACCOUNT_ID` | Attaches a Stripe Connect test account to the sample tenant                    |

The e2e global setup uses the same seed. `seedSample()` also takes `slug` and `customDomain` options for seeding from your own scripts.

## Inspecting data

```bash
pnpm --filter @repo/db studio     # Drizzle Studio
```

Or use Supabase Studio at http://127.0.0.1:54323 locally.

### Moving data between machines

```bash
pnpm exec supabase db dump --local --data-only -f dump.sql          # on the source
pnpm stack:up && pnpm exec supabase db query --local -f dump.sql    # on the target
```

Uploaded photos live in the Docker storage volume and aren't included.
