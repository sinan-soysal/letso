---
title: Scripts and commands
description: Every pnpm script and CLI command used to develop, test, migrate and deploy letso.
sidebar:
  order: 3
---

## Root scripts

| Command                 | Does                                                                            |
| ----------------------- | ------------------------------------------------------------------------------- |
| `pnpm install`          | Install all workspace dependencies                                              |
| `pnpm dev`              | Run every workspace's `dev` through Turborepo (web app on :3000, docs on :4321) |
| `pnpm build`            | Build every workspace                                                           |
| `pnpm lint`             | Type-check and lint every workspace                                             |
| `pnpm format`           | Prettier on all `ts`, `tsx`, `json` and `md` files                              |
| `pnpm stack:up`         | Start local Supabase, migrate, write `.env.local` files, serve functions        |
| `pnpm stack:down`       | Stop local Supabase                                                             |
| `pnpm e2e`              | Playwright suite (starts `next dev` if needed)                                  |
| `pnpm e2e:screenshots`  | Playwright suite, refreshing `docs/screenshots`                                 |
| `pnpm db:generate`      | Shortcut for `pnpm --filter @repo/db generate`                                  |
| `pnpm db:studio`        | Shortcut for `pnpm --filter @repo/db studio`                                    |
| `pnpm deploy:functions` | Deploy `api`, `stripe-webhook`, `booking-reminders`, `ical-sync`                |
| `pnpm deploy:webhook`   | Deploy `stripe-webhook` only                                                    |

`pnpm db:push` exists but don't use it: see [Database and migrations](/develop/database/).

## Per package

| Command                           | Does                                       |
| --------------------------------- | ------------------------------------------ |
| `pnpm --filter @repo/db generate` | Migration from schema changes              |
| `pnpm --filter @repo/db migrate`  | Apply pending migrations to `DATABASE_URL` |
| `pnpm --filter @repo/db seed`     | Create or refresh the sample tenant        |
| `pnpm --filter @repo/db studio`   | Drizzle Studio                             |
| `pnpm --filter @repo/web dev`     | Next.js dev server only                    |
| `pnpm --filter @repo/web build`   | Production build of the web app            |
| `pnpm --filter @repo/docs dev`    | This docs site with hot reload             |
| `pnpm --filter @repo/docs build`  | Build the docs site to `apps/docs/dist`    |

## Tests

```bash
pnpm vitest run                                                   # all unit tests
pnpm vitest run --config supabase/functions/vitest.config.ts      # Edge Functions only
pnpm vitest run packages/shared-types                             # one package
pnpm e2e --grep @smoke                                            # read-only e2e subset
BASE_URL=https://your-deployment.example.com pnpm e2e --grep @smoke   # against a deployment
```

## Shell scripts

| Script                       | Does                                                                                                                               |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `scripts/stack-up.sh`        | Behind `pnpm stack:up`                                                                                                             |
| `scripts/stack-env.sh`       | Prints `export` lines for the running local stack; use with `eval`                                                                 |
| `scripts/seed-superadmin.sh` | Create a local super admin: `./scripts/seed-superadmin.sh [email]` (default `admin@letso.local`), prompts for a password           |
| `scripts/deploy.sh`          | Older interactive deploy helper. Prefer the steps in [Deployment](/deploy/overview/): its cron examples don't send `x-cron-secret` |

## Supabase CLI

The CLI is a dev dependency: run it as `pnpm exec supabase …`.

| Command                                                  | Does                            |
| -------------------------------------------------------- | ------------------------------- |
| `pnpm exec supabase start` / `stop`                      | Local stack                     |
| `pnpm exec supabase status`                              | Local URLs and keys             |
| `pnpm exec supabase functions serve --env-file …`        | Serve functions with hot reload |
| `pnpm exec supabase link --project-ref <ref>`            | Link to a hosted project        |
| `pnpm exec supabase secrets set KEY=value`               | Set function secrets            |
| `pnpm exec supabase functions deploy <name> [--use-api]` | Deploy one function             |

## Stripe CLI

| Command                                                                         | Does                     |
| ------------------------------------------------------------------------------- | ------------------------ |
| `stripe listen --forward-to http://localhost:54321/functions/v1/stripe-webhook` | Forward webhooks locally |
| `stripe listen --print-secret`                                                  | The local webhook secret |
| `stripe trigger payment_intent.succeeded`                                       | Send a test event        |
