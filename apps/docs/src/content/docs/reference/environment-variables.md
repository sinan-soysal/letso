---
title: Environment variables
description: Every environment variable letso reads — Edge Function secrets, frontend variables, seed and test settings — with defaults and where each is used.
sidebar:
  order: 1
---

## Edge Functions

Set locally in `supabase/functions/.env.local` (created by `pnpm stack:up` from `.env.example`), in production with `supabase secrets set`.

| Variable                    | Required | Default / local value                                  | Used by                          | Purpose                                           |
| --------------------------- | -------- | ------------------------------------------------------ | -------------------------------- | ------------------------------------------------- |
| `SUPABASE_URL`              | auto     | Injected by Supabase                                   | all                              | Supabase API for Auth and Storage                 |
| `SUPABASE_SERVICE_ROLE_KEY` | auto     | Injected by Supabase                                   | all                              | Service-role access (bypasses RLS)                |
| `DATABASE_URL`              | yes      | `postgresql://postgres:postgres@db:5432/postgres`      | all                              | Postgres connection; session pooler in production |
| `STRIPE_SECRET_KEY`         | yes      | `sk_test_placeholder`                                  | `api`, `stripe-webhook`          | Stripe API                                        |
| `STRIPE_WEBHOOK_SECRET`     | yes      | —                                                      | `stripe-webhook`                 | Verifies webhook signatures                       |
| `ALLOWED_ORIGINS`           | yes      | `http://localhost:3000,http://127.0.0.1:3000`          | `api`                            | CORS allow-list; empty allows any origin          |
| `PUBLIC_APP_URL`            | yes      | `http://localhost:3000`                                | `stripe-webhook`, `api`          | Links in arrival-guide emails and password resets |
| `CRON_SECRET`               | yes      | `local-cron-secret`                                    | `ical-sync`, `booking-reminders` | Must match the `cron_secret` Vault secret         |
| `STORAGE_URL`               | no       | `http://127.0.0.1:54321`; falls back to `SUPABASE_URL` | `api`                            | Browser-reachable base URL for photos             |
| `RESEND_API_KEY`            | no       | —                                                      | all senders                      | Sends email; without it, emails are logged        |
| `RESEND_DOMAIN`             | no       | `localhost`                                            | all senders                      | Sender domain: `noreply@<domain>`                 |
| `UPSTASH_REDIS_URL`         | no       | —                                                      | `api`                            | Redis REST URL                                    |
| `UPSTASH_REDIS_TOKEN`       | no       | —                                                      | `api`                            | Redis REST token                                  |

## Frontend (`apps/web`)

Set locally in `apps/web/.env.local`, in production in the host's dashboard. All are read at build time.

| Variable                             | Required     | Default                                           | Purpose                       |
| ------------------------------------ | ------------ | ------------------------------------------------- | ----------------------------- |
| `NEXT_PUBLIC_API_URL`                | yes          | `http://127.0.0.1:54321/functions/v1/api` locally | API base URL                  |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | for payments | —                                                 | Stripe Elements               |
| `NEXT_PUBLIC_PLATFORM_NAME`          | no           | `letso`                                           | Name in the privacy policy    |
| `NEXT_PUBLIC_SUPPORT_EMAIL`          | no           | —                                                 | Contact in the privacy policy |

## Database package (`packages/db`)

Read by `generate`, `migrate`, `studio` and `seed`. Locally, export them with `eval "$(bash scripts/stack-env.sh)"`.

| Variable                   | Purpose                                             |
| -------------------------- | --------------------------------------------------- |
| `DATABASE_URL`             | Target database                                     |
| `SAMPLE_PHOTO_BASE_URL`    | Seed: photo base URL (default `/sample`)            |
| `SAMPLE_STRIPE_ACCOUNT_ID` | Seed: Connect account attached to the sample tenant |

## Local stack and tests

| Variable                                                               | Read by               | Purpose                                                        |
| ---------------------------------------------------------------------- | --------------------- | -------------------------------------------------------------- |
| `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET` | `scripts/stack-up.sh` | Copied into the `.env.local` files if they're empty            |
| `BASE_URL`                                                             | Playwright            | Run e2e against a deployed site instead of starting `next dev` |
| `SCREENSHOTS`                                                          | Playwright            | `1` refreshes `docs/screenshots/*.png`                         |
| `STRIPE_SECRET_KEY`, `SAMPLE_STRIPE_ACCOUNT_ID`                        | Playwright            | Enable the paid-booking test                                   |
| `CI`                                                                   | Playwright            | Retries and the GitHub reporter                                |
