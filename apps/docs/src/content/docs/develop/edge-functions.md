---
title: Edge Functions
description: The five Supabase Edge Functions in letso, what triggers each one, and how to run, debug and test them locally.
sidebar:
  order: 4
---

All server code runs as [Supabase Edge Functions](https://supabase.com/docs/guides/functions) on Deno. Each folder under `supabase/functions/` is one function.

| Function            | Triggered by                  | Does                                                                                               |
| ------------------- | ----------------------------- | -------------------------------------------------------------------------------------------------- |
| `api`               | The web app (HTTP)            | Every `/api/*` route. See [The API](/develop/api/)                                                 |
| `stripe-webhook`    | Stripe                        | Confirms or cancels bookings, records payments and refunds, refreshes Connect status, sends emails |
| `ical-sync`         | `pg_cron`, every 15 minutes   | Downloads each iCal feed and replaces its blocked dates                                            |
| `booking-reminders` | `pg_cron`, if you schedule it | Emails guests whose check-in is today or tomorrow                                                  |

All functions are deployed with `verify_jwt = false` (see `supabase/config.toml`): `api` checks tokens itself, Stripe signs its webhooks, and the cron functions check a shared secret.

## Shared code

The other functions import from `api/lib/` (`db.ts`, `stripe.ts`, `email.ts`, `logger.ts`, `cron-auth.ts`), and everything imports the shared packages through the import map in each function's `deno.json`:

```json
"@repo/db/schema": "../../../packages/db/src/schema/index.ts",
"@repo/shared-types": "../../../packages/shared-types/src/index.ts",
"@repo/email-templates": "../../../packages/email-templates/src/index.ts"
```

npm packages use `npm:` specifiers (`"hono": "npm:hono"`); Supabase's client uses `jsr:@supabase/supabase-js@2`.

## Running locally

`pnpm stack:up` serves all functions in the background with `supabase/functions/.env.local`. To watch logs or restart after changing secrets:

```bash
kill $(cat .stack/functions.pid)
pnpm exec supabase functions serve --env-file supabase/functions/.env.local
```

Functions hot-reload on file changes. They're reachable at `http://127.0.0.1:54321/functions/v1/<name>`.

Inside Docker the database host is `db`, not `localhost`, which is why the local `DATABASE_URL` is `postgresql://postgres:postgres@db:5432/postgres`. Likewise `SUPABASE_URL` is `http://kong:8000`, which the browser can't reach, so set `STORAGE_URL=http://127.0.0.1:54321` for photo URLs.

## Cron-triggered functions

`ical-sync` and `booking-reminders` reject requests without an `x-cron-secret` header matching `CRON_SECRET` (`api/lib/cron-auth.ts`). The `pg_cron` job reads the secret and the functions URL from Vault. To trigger one by hand:

```bash
curl -X POST -H "x-cron-secret: local-cron-secret" \
  http://127.0.0.1:54321/functions/v1/ical-sync
```

`local-cron-secret` is the default `stack:up` writes. See [Scheduled jobs](/deploy/scheduled-jobs/) for production.

## The Stripe webhook

`stripe-webhook` verifies the `Stripe-Signature` header with `STRIPE_WEBHOOK_SECRET`, then switches on the event type. Locally, forward events with the Stripe CLI:

```bash
stripe listen --forward-to http://localhost:54321/functions/v1/stripe-webhook
```

The secret it prints (`stripe listen --print-secret`) goes into `STRIPE_WEBHOOK_SECRET` in `supabase/functions/.env.local`. See [Payments in development](/develop/payments/).

## Testing

Each function has a `__tests__/` folder run by Vitest with `supabase/functions/vitest.config.ts`:

```bash
pnpm vitest run --config supabase/functions/vitest.config.ts
```

Tests import the handler, mock `api/lib/db.ts` and call it with a `Request`. See [Testing](/develop/testing/).

## Deploying

```bash
pnpm deploy:functions        # api, stripe-webhook, booking-reminders, ical-sync
```

See [Deploying Edge Functions](/deploy/functions/).
