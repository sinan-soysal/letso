---
title: Secrets and environment variables
description: Set every Edge Function secret and frontend variable a production letso needs.
sidebar:
  order: 3
---

## Function secrets

Set them with the Supabase CLI (or **Edge Functions → Secrets** in the dashboard). All functions share one set.

```bash
pnpm exec supabase secrets set \
  DATABASE_URL='postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres' \
  STRIPE_SECRET_KEY=sk_live_... \
  STRIPE_WEBHOOK_SECRET=whsec_... \
  ALLOWED_ORIGINS=https://book.example.com \
  PUBLIC_APP_URL=https://book.example.com \
  CRON_SECRET=<same value as the cron_secret Vault secret>
```

| Secret                                     | Required | Notes                                                                                                      |
| ------------------------------------------ | -------- | ---------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                             | yes      | Session pooler connection string (port 5432). See [Supabase project](/deploy/supabase/#connection-strings) |
| `STRIPE_SECRET_KEY`                        | yes      | `sk_live_…` or `sk_test_…`                                                                                 |
| `STRIPE_WEBHOOK_SECRET`                    | yes      | Signing secret of the webhook endpoint (`whsec_…`)                                                         |
| `ALLOWED_ORIGINS`                          | yes      | Comma-separated frontend origins for CORS. Empty allows any origin                                         |
| `PUBLIC_APP_URL`                           | yes      | Frontend URL, used in arrival-guide and password-reset links                                               |
| `CRON_SECRET`                              | yes      | Must equal the `cron_secret` Vault secret; cron functions reject calls without it                          |
| `STORAGE_URL`                              | no       | Public base URL for photos. Defaults to `SUPABASE_URL`                                                     |
| `RESEND_API_KEY`, `RESEND_DOMAIN`          | no       | Email. Without them, emails are logged instead of sent                                                     |
| `UPSTASH_REDIS_URL`, `UPSTASH_REDIS_TOKEN` | no       | Rate limits, booking locks and the tenant cache. Without them, all three are off                           |

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are injected by Supabase; don't set them.

Every variable is listed in the [environment variable reference](/reference/environment-variables/).

Functions pick up new secrets on their next cold start. To be sure, redeploy.

## Frontend variables

Set these in your frontend host's dashboard. `NEXT_PUBLIC_*` values are baked in at build time, so redeploy after changing them.

| Variable                             | Value                                         |
| ------------------------------------ | --------------------------------------------- |
| `NEXT_PUBLIC_API_URL`                | `https://<ref>.supabase.co/functions/v1/api`  |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | `pk_live_…`, matching the secret key's mode   |
| `NEXT_PUBLIC_PLATFORM_NAME`          | Shown in the privacy policy (default `letso`) |
| `NEXT_PUBLIC_SUPPORT_EMAIL`          | Optional contact in the privacy policy        |

## Keep secrets out of git

`.env`, `.env.local` and `.env.*.local` are git-ignored. Never commit a real key. If one leaks, roll it in the provider's dashboard first, then update the secret here.
