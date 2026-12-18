---
title: Contributing
description: How to propose changes to letso — branches, commit messages, tests and pull requests.
sidebar:
  order: 10
---

Bug reports, fixes and small features are all welcome. For anything big, [open an issue](https://github.com/sinan-soysal/letso/issues) first so we can agree on the approach.

## Setup

Follow the [Quick start](/start-here/quick-start/), then read [Architecture](/develop/architecture/) and [Code style](/develop/code-style/).

## Workflow

1. Branch from `main`, using `<type>/<short_snake_case_title>`, or `<type>/<issue>/<title>` if there's an issue, e.g. `fix/calendar_month_overflow`. Types: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`.
2. Write commit messages as `<type>: [<scope>]: <message>`, e.g. `fix: [api]: reject zero-night stays`, or `#<issue>: <message>`. Scopes: `[api]`, `[web]`, `[admin UI]`, `[db]`, `[email]`, `[e2e]`, `[docs]`, `[repo]`.
3. Add tests. Every API route change needs a success case, a validation error and a dependency failure. User-facing flows go in `e2e/`.
4. Before opening the pull request:

   ```bash
   pnpm lint
   pnpm vitest run
   pnpm stack:up && pnpm e2e
   ```

5. Keep pull requests small. Rebase on `main`; don't merge `main` into your branch. `main` has a linear history.

## Schema changes

Use `pnpm --filter @repo/db generate` then `migrate`, and commit the SQL, snapshot and journal together. Never `drizzle-kit push`. See [Database and migrations](/develop/database/).

## Docs

This site lives in `apps/docs`. Every page has an **Edit page** link. To preview locally:

```bash
pnpm --filter @repo/docs dev      # http://localhost:4321
```

The build fails on broken internal links.

## Conduct

Be kind and assume good intent.
