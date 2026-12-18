---
title: Supabase project
description: Create and configure the Supabase project behind letso — database connection, migrations, Vault secrets and storage.
sidebar:
  order: 2
---

## Create the project

1. Create a project at [supabase.com](https://supabase.com/dashboard). Pick the region closest to your guests.
2. Note the **project ref** (in the URL and under **Project Settings → General**).
3. Link the repo:

   ```bash
   pnpm exec supabase login
   pnpm exec supabase link --project-ref <ref>
   ```

## Connection strings

**Project Settings → Database → Connection string** shows three. letso uses two:

| Used by                                | Use                                      | Why                                                                                                     |
| -------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Migrations (`migrate`)                 | Direct connection, or the session pooler | DDL and long transactions                                                                               |
| Edge Functions (`DATABASE_URL` secret) | **Session pooler** (port `5432`)         | Requests hang on the transaction pooler (port `6543`). The session pooler is reliable for the functions |

The session pooler allows about 15 clients. Each function instance opens at most 3 connections and closes them after 20 idle seconds (`supabase/functions/api/lib/db.ts`), so bursts of traffic don't use up the pool.

The direct connection is IPv6-only on most plans. If your machine or CI has no IPv6, run migrations through the session pooler too.

## Apply the migrations

```bash
DATABASE_URL='<connection string>' pnpm --filter @repo/db migrate
```

This creates the tables, enables `pg_cron` and `pg_net`, creates the public `property-photos` and `tenant-assets` storage buckets, adds the RLS policies and schedules the `ical-sync` job. Migrations are idempotent to re-run: Drizzle records applied ones in `drizzle.__drizzle_migrations`.

## Vault secrets for scheduled jobs

The cron jobs read the functions URL and a shared secret from Vault. Run once in the **SQL editor**:

```sql
select vault.create_secret('https://<ref>.supabase.co/functions/v1', 'functions_url');
select vault.create_secret('<random string>', 'cron_secret');
```

Use the same random string for the `CRON_SECRET` function secret (`openssl rand -hex 24` makes a good one). The `ical-sync` job does nothing until `functions_url` exists.

:::note[Upgrading an existing deployment]
Create these secrets and set `CRON_SECRET` on the functions **before** applying migration `0007`, which moves the `ical-sync` job from a hard-coded URL to Vault.
:::

## Auth settings

- **Authentication → Providers → Email**: keep email enabled. letso has no sign-up page, so you can turn off **Allow new users to sign up**; super admins create users through the API, which isn't affected.
- **Authentication → URL Configuration**: set **Site URL** to your frontend URL and add it to **Redirect URLs**. Password-reset links generated from `/superadmin/users` redirect to `PUBLIC_APP_URL`, and Supabase only allows listed URLs.

## Storage

Migration `0004` creates two public buckets:

| Bucket            | Limit | Types           |
| ----------------- | ----- | --------------- |
| `property-photos` | 10 MB | JPEG, PNG, WebP |
| `tenant-assets`   | 5 MB  | PNG, SVG, JSON  |

Uploads go through `POST /api/admin/photos/upload`. The API builds photo URLs from `STORAGE_URL`, falling back to `SUPABASE_URL`. In production you can leave `STORAGE_URL` unset; don't set it to an empty string, which disables the fallback.
