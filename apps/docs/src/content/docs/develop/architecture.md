---
title: Architecture
description: How the Next.js app, the Hono API on Supabase Edge Functions, Postgres and Stripe fit together.
sidebar:
  order: 1
---

A pnpm + Turborepo monorepo. One Next.js app, one Hono API on Supabase Edge Functions, one Postgres.

```mermaid
flowchart LR
  guest[Guest browser] --> web[Next.js app<br/>apps/web]
  host[Host / admin] --> web
  web -->|apiClient| api[Hono API<br/>functions/api]
  api --> pg[(Postgres)]
  api --> storage[(Storage)]
  api --> stripe[Stripe Connect]
  stripe -->|webhooks| hook[functions/stripe-webhook]
  hook --> pg
  cron[pg_cron] --> ical[functions/ical-sync]
  ical --> pg
```

## Layout

| Path                                   | What                                                          |
| -------------------------------------- | ------------------------------------------------------------- |
| `apps/web`                             | Next.js 14: guest site (`/[domain]`), `/admin`, `/superadmin` |
| `supabase/functions/api`               | Hono gateway, every `/api/*` route                            |
| `supabase/functions/stripe-webhook`    | Confirms bookings, records payments and refunds               |
| `supabase/functions/ical-sync`         | Pulls external iCal feeds every 15 minutes                    |
| `supabase/functions/booking-reminders` | Sends reminder emails for upcoming stays                      |
| `packages/db`                          | Drizzle schema, migrations, sample seed                       |
| `packages/shared-types`                | Zod schemas shared by API and web                             |
| `packages/email-templates`             | React Email templates                                         |
| `e2e`                                  | Playwright suite, also produces `docs/screenshots`            |

## Multi-tenancy

Every tenant is a row in `tenants`; all data hangs off `tenant_id`.

- **Guest site:** `/<slug>` (e.g. `/sample`), or a custom domain. `apps/web/middleware.ts` looks up the host via `/api/domain/lookup` and rewrites to `/<slug>`.
- **Public API calls** pass `?tenant_slug=<slug>`; `tenantMiddleware` resolves it. The `Host` header is useless on Supabase (always `edge-runtime.supabase.com`).
- **Admin API calls** resolve the tenant from the user's `app_metadata.tenant_id` in `authMiddleware`.
- **Roles:** `host` (one tenant) and `super_admin` (all tenants, platform fees, users).

## Booking lifecycle

1. Guest picks dates → `POST /api/bookings` checks availability, takes a Redis lock (if Upstash is configured), creates a `pending` booking and a Stripe PaymentIntent.
2. Guest pays with Stripe Elements.
3. `payment_intent.succeeded` → webhook marks the booking `confirmed`, writes `availability` rows, records the payment, sends the confirmation email.

## Optional services

| Service | Used for                   | When missing                |
| ------- | -------------------------- | --------------------------- |
| Upstash | Rate limits, booking locks | Both disabled               |
| Resend  | Transactional email        | Emails are logged, not sent |
| Stripe  | Payments, Connect payouts  | Site works, checkout fails  |
