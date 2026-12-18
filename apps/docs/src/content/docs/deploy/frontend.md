---
title: Deploying the frontend
description: Deploy the letso Next.js app to Netlify or Vercel, with its middleware for custom domains.
sidebar:
  order: 6
---

The web app is a standard Next.js 14 app in `apps/web`. It needs Node 22 and the [frontend variables](/deploy/secrets/#frontend-variables).

## Netlify

`apps/web/netlify.toml` is included:

```toml
[build]
  command = "pnpm --filter @repo/web exec next build"
  publish = "apps/web/.next"
```

Netlify's Next.js runtime is detected automatically.

**From the dashboard:** import the repository, leave the base directory empty (the repo root), and set the environment variables.

**From the CLI**, at the repo root:

```bash
npx netlify-cli deploy --prod --build --filter @repo/web
```

:::caution
Don't add `--cwd apps/web`. The build output ends up nested, the Next.js middleware isn't uploaded, and custom domains stop resolving to tenants.
:::

## Vercel

1. Import the repository.
2. **Root directory:** `apps/web`. Vercel detects Next.js and pnpm.
3. **Build command:** `next build` (the default).
4. Add the environment variables and deploy.

## After deploying

1. Add the frontend origin to the `ALLOWED_ORIGINS` function secret, and set `PUBLIC_APP_URL` to it.
2. Open `/admin/login` and sign in.
3. Open `/<tenant-slug>` to see a tenant's guest site.

## Your own branding

The files in `brand/` and `apps/web/public/brand/` are the letso logo, which is not MIT licensed. Replace them with your own before deploying a public platform. Tenant branding (logo, colours, font) is set per tenant in the admin panel.
