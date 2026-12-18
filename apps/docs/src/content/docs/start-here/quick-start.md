---
title: Quick start
description: Run letso locally with Docker, the Supabase CLI and pnpm, seed sample data and take a test payment.
sidebar:
  order: 3
---

Run the whole stack on your machine: Postgres, Auth, Storage and the Edge Functions in Docker, and Next.js locally.

## Prerequisites

- Node.js 22+ and pnpm 10 (`npm i -g pnpm`)
- Docker, running
- [Stripe CLI](https://docs.stripe.com/stripe-cli), optional, only for test payments

The Supabase CLI is a dev dependency of the repo, so you don't need to install it globally.

## Run it

```bash
git clone https://github.com/sinan-soysal/letso.git
cd letso
pnpm install
pnpm stack:up                  # Supabase, migrations, Edge Functions
eval "$(bash scripts/stack-env.sh)"   # export DATABASE_URL and keys into this shell
pnpm --filter @repo/db seed    # sample tenant "Seaside Stays"
pnpm dev                       # http://localhost:3000/sample
```

`scripts/stack-env.sh` prints `DATABASE_URL`, `SUPABASE_URL`, `SERVICE_ROLE_KEY` and `ANON_KEY` for the running local stack. The database commands (`seed`, `migrate`, `generate`, `studio`) need `DATABASE_URL`, so run the `eval` line in any new terminal first.

`pnpm stack:up` (`scripts/stack-up.sh`) does the following:

1. Starts the local Supabase stack (`supabase start`).
2. Applies the Drizzle migrations.
3. Creates `supabase/functions/.env.local` from `.env.example` and `apps/web/.env.local`, filling in working local defaults. It never overwrites a value you've already set.
4. Serves the Edge Functions in the background (log in `.stack/functions.log`) and waits for `/api/health`.
5. Creates the `functions_url` and `cron_secret` Vault secrets, so the scheduled iCal sync works locally.

| What             | URL                                     |
| ---------------- | --------------------------------------- |
| Guest site       | http://localhost:3000/sample            |
| Admin panel      | http://localhost:3000/admin/login       |
| API              | http://127.0.0.1:54321/functions/v1/api |
| Supabase Studio  | http://127.0.0.1:54323                  |
| Mailpit (emails) | http://127.0.0.1:54324                  |

## Sign in

The seed creates data but no login. Either create the sample host:

```bash
pnpm e2e --grep "signs in"     # creates admin@seaside-stays.example / letso-sample
```

or a super admin, who can then create tenants and hosts from `/superadmin`:

```bash
./scripts/seed-superadmin.sh you@example.com   # prompts for a password
```

## Take a test payment

Without Stripe keys the site works but checkout fails. To pay for bookings locally you need a Stripe test account with Connect enabled, and a connected test account for the sample tenant:

```bash
export STRIPE_SECRET_KEY=sk_test_...
export STRIPE_PUBLISHABLE_KEY=pk_test_...
export STRIPE_WEBHOOK_SECRET=$(stripe listen --print-secret)
export SAMPLE_STRIPE_ACCOUNT_ID=acct_...   # a test Connect account in your sandbox
pnpm stack:up
pnpm --filter @repo/db seed             # attaches the account to the sample tenant
stripe listen --forward-to http://localhost:54321/functions/v1/stripe-webhook
```

Keep `stripe listen` running. Without it the `payment_intent.succeeded` webhook never arrives and bookings stay `pending`. See [Payments in development](/develop/payments/).

## Stop and reset

```bash
pnpm stack:down                         # stop Supabase (data is kept in Docker volumes)
pnpm exec supabase db reset             # wipe the database and re-run Supabase migrations
pnpm --filter @repo/db migrate          # then re-apply the Drizzle migrations
```

## Next steps

- [Project structure](/start-here/project-structure/) — find your way around the monorepo.
- [Architecture](/develop/architecture/) — how a request and a booking flow through the system.
- [Troubleshooting](/reference/troubleshooting/) — if something doesn't start.
