---
title: Deployment overview
description: Everything a production letso deployment needs, in order, as a checklist.
sidebar:
  order: 1
---

A production letso has two parts:

- **A Supabase project**: Postgres, Auth, Storage, `pg_cron` and the Edge Functions.
- **A frontend host for Next.js**: Netlify or Vercel.

Plus accounts with **Stripe** (required for payments), and optionally **Resend** (email) and **Upstash** (rate limits and booking locks).

```mermaid
flowchart LR
  subgraph Frontend host
    web[Next.js app + middleware]
  end
  subgraph Supabase project
    fn[Edge Functions] --> pg[(Postgres + pg_cron)]
    fn --> st[(Storage)]
    pg -->|cron| fn
  end
  web --> fn
  stripe[Stripe] -->|webhooks| fn
  fn --> stripe
  fn --> resend[Resend]
  fn --> redis[Upstash Redis]
```

## Checklist

1. [Create the Supabase project](/deploy/supabase/), apply the migrations and create the Vault secrets.
2. [Set the function secrets](/deploy/secrets/).
3. [Deploy the Edge Functions](/deploy/functions/).
4. [Set up Stripe Connect and the webhook](/deploy/stripe/).
5. [Deploy the frontend](/deploy/frontend/) to Netlify or Vercel.
6. Optional: [Resend for email](/deploy/email/) and [Upstash Redis](/deploy/redis/).
7. [Schedule the cron jobs](/deploy/scheduled-jobs/): iCal sync is automatic, reminders aren't.
8. Create the first super admin (below), then tenants and hosts.
9. Optional: [custom domains for tenants](/deploy/custom-domains/) and [CI/CD](/deploy/ci-cd/).

## First super admin

There's no sign-up page. Create the first user in the Supabase dashboard:

1. **Authentication → Users → Add user**, with email and password, auto-confirmed.
2. Set the user's app metadata to `{"role": "super_admin"}`. In the SQL editor:

   ```sql
   update auth.users
   set raw_app_meta_data = raw_app_meta_data || '{"role": "super_admin"}'
   where email = 'you@example.com';
   ```

3. Sign in at `https://<your-frontend>/admin/login`, then go to `/superadmin`.

From there, create tenants and host users. See the [Super admin guide](/hosts/super-admin/).

## Costs

All services have free tiers that cover a small deployment. Supabase's free plan pauses inactive projects after a week, so use a paid plan for anything guests rely on.
