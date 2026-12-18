---
title: Deploying Edge Functions
description: Deploy the letso API, Stripe webhook and cron functions to Supabase, and troubleshoot bundling.
sidebar:
  order: 4
---

With the repo [linked](/deploy/supabase/#create-the-project) and [secrets set](/deploy/secrets/):

```bash
pnpm deploy:functions
```

This deploys `api`, `stripe-webhook`, `booking-reminders` and `ical-sync`.

To deploy one function:

```bash
pnpm exec supabase functions deploy api
```

The CLI bundles each function with its `deno.json` import map, including the local workspace packages (`@repo/db/schema`, `@repo/shared-types`). `verify_jwt = false` comes from `supabase/config.toml`.

## Bundling without Docker

The CLI bundles in Docker by default. If that fails with `Permission denied (os error 13)`, or Docker isn't available (as in CI), bundle on Supabase's side:

```bash
pnpm exec supabase functions deploy api --use-api
```

## Check it

```bash
curl https://<ref>.supabase.co/functions/v1/api/health
# {"status":"ok","db":"ok","redis":"ok","timestamp":"..."}
```

`degraded` means the function can't reach the database: check `DATABASE_URL`. Logs are under **Edge Functions → \<name\> → Logs**.

## Order of operations on upgrades

1. Apply new migrations first (`pnpm --filter @repo/db migrate`): the functions import the schema and expect its columns.
2. Then deploy the functions.
3. Then the frontend.

This is the order the [deploy workflow](/deploy/ci-cd/) follows.
