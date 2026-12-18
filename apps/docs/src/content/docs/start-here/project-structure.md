---
title: Project structure
description: A map of the letso monorepo — apps, Edge Functions, shared packages, tests and scripts.
sidebar:
  order: 4
---

letso is a pnpm workspace driven by Turborepo. Workspaces are `apps/*`, `packages/*` and `e2e`.

```
letso/
├── apps/
│   ├── web/                    Next.js 14 app: guest site, /admin, /superadmin
│   └── docs/                   This documentation site (Astro Starlight)
├── supabase/
│   ├── config.toml             Local Supabase stack configuration
│   ├── functions/
│   │   ├── api/                Hono gateway: every /api/* route
│   │   ├── stripe-webhook/     Confirms bookings, records payments and refunds
│   │   ├── ical-sync/          Imports external iCal feeds (pg_cron, every 15 min)
│   │   ├── booking-reminders/  Emails guests about upcoming stays
│   │   └── .env.example        Function secrets template
├── packages/
│   ├── db/                     Drizzle schema, migrations, sample seed
│   ├── shared-types/           Zod schemas shared by the API and the web app
│   └── email-templates/        React Email templates
├── e2e/                        Playwright suite; also produces docs/screenshots
├── scripts/                    stack-up.sh, seed-superadmin.sh, deploy.sh
├── brand/                      Logo files (not MIT licensed)
└── docs/screenshots/           App screenshots used by the README and this site
```

## Packages and how they're imported

| Package                    | Name                    | Imported as                          |
| -------------------------- | ----------------------- | ------------------------------------ |
| `apps/web`                 | `@repo/web`             | —                                    |
| `apps/docs`                | `@repo/docs`            | —                                    |
| `packages/db`              | `@repo/db`              | `@repo/db/schema`, `@repo/db/sample` |
| `packages/shared-types`    | `@repo/shared-types`    | `@repo/shared-types`                 |
| `packages/email-templates` | `@repo/email-templates` | `@repo/email-templates`              |
| `e2e`                      | `@repo/e2e`             | —                                    |

The Edge Functions are Deno, not part of the pnpm workspace. They reach the shared packages through the import map in `supabase/functions/api/deno.json`, which points `@repo/db/schema`, `@repo/shared-types` and `@repo/email-templates` at the TypeScript sources. The Supabase CLI bundles them on deploy.

## Inside the web app

```
apps/web/
├── app/
│   ├── [domain]/        Guest site for one tenant: /<slug>, /<slug>/book, /review, /privacy
│   ├── admin/           Host admin panel
│   └── superadmin/      Platform admin: tenants and users
├── components/          UI, booking, address and admin components
├── lib/
│   ├── api-client.ts    The only way the frontend talks to the API
│   └── api/             One module per API domain (bookings, units, …)
├── providers/           AuthProvider (session, login, logout)
└── middleware.ts        Maps custom domains to tenant slugs
```

## Inside the API

```
supabase/functions/api/
├── index.ts             Hono app: CORS, middleware order, route mounting
├── middleware/          tenant, auth, super-admin, rate-limit, monitoring
├── routes/              Public routes
├── routes/admin/        Host routes (authMiddleware)
├── routes/superadmin/   Platform routes (superAdminMiddleware)
├── lib/                 db, stripe, redis, email, logger, cron-auth, uploads
└── __tests__/           Vitest tests, mirroring the source tree
```

See [The API](/develop/api/) for how these fit together.
