---
title: CI/CD
description: The GitHub Actions workflows that test letso, deploy it and publish this documentation site.
sidebar:
  order: 12
---

Three workflows live in `.github/workflows/`.

## CI (`ci.yml`)

Runs on every pull request and push to `main`:

1. **check** — `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm vitest run`.
2. **e2e** — starts a fresh local stack with `pnpm stack:up`, installs Chromium and runs `pnpm e2e`. On failure it prints the functions log and uploads the Playwright report.

Optional repo secrets `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY` and `SAMPLE_STRIPE_ACCOUNT_ID` enable the paid-booking e2e test.

## Deploy (`deploy.yml`)

On every push to `main`, deploys your instance in order:

1. **supabase** — `pnpm --filter @repo/db migrate`, then deploys `api`, `stripe-webhook`, `ical-sync`, and `booking-reminders` with `--use-api`.
2. **netlify** — `netlify-cli deploy --prod --build --filter @repo/web`.

| Setting                 | Kind     | Value                            |
| ----------------------- | -------- | -------------------------------- |
| `SUPABASE_PROJECT_REF`  | variable | Supabase project ref             |
| `NETLIFY_SITE_ID`       | variable | Netlify site id                  |
| `SUPABASE_ACCESS_TOKEN` | secret   | Personal access token            |
| `DATABASE_URL`          | secret   | Connection string for migrations |
| `NETLIFY_AUTH_TOKEN`    | secret   | Netlify personal access token    |

Each job is skipped when its variable is empty, so a fork deploys nothing until you set them.

## Docs site (`docs.yml`)

Builds `apps/docs` (this site) and deploys `apps/docs/dist` to Netlify when `apps/docs/`, `docs/screenshots/` or `brand/` change on `main`. Needs the `DOCS_NETLIFY_SITE_ID` variable and `NETLIFY_AUTH_TOKEN` secret.

## Branch protection

`main` accepts rebase merges only, keeping history linear. Pull requests need green CI.
