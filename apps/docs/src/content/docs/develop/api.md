---
title: The API
description: How the Hono API gateway on Supabase Edge Functions is structured, how requests are authenticated and resolved to a tenant, and how to add a route.
sidebar:
  order: 2
---

Every HTTP endpoint lives in one Edge Function, `supabase/functions/api`, a [Hono](https://hono.dev) app with the base path `/api`. Locally it's served at `http://127.0.0.1:54321/functions/v1/api`; in production at `https://<ref>.supabase.co/functions/v1/api`.

For the full list of endpoints, see the [API endpoint reference](/reference/api-endpoints/).

## Request pipeline

`index.ts` applies middleware in this order:

```mermaid
flowchart LR
  req[Request] --> cors[CORS] --> mon[monitoring] --> tenant[tenantMiddleware]
  tenant --> rl{rateLimit?}
  rl --> pub[Public routes]
  rl --> auth[authMiddleware] --> admin[/admin/* routes]
  rl --> sa[superAdminMiddleware] --> superadmin[/superadmin/* routes]
```

| Middleware             | Applies to                       | Does                                                                                                  |
| ---------------------- | -------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `cors`                 | all                              | Allows origins listed in `ALLOWED_ORIGINS`; any origin if it's empty                                  |
| `monitoringMiddleware` | all                              | Adds `X-Request-Id`, logs every request as JSON, turns uncaught errors into a 500                     |
| `tenantMiddleware`     | public routes                    | Resolves the tenant (below); skips `/auth`, `/admin`, `/superadmin`, `/health`, `/domain`, `/address` |
| `rateLimit`            | `POST /bookings`, `POST /auth/*` | Sliding window per IP: 20/min for bookings, 10/min for auth. No-op without Redis                      |
| `authMiddleware`       | `/admin/*`, `/address/*`         | Validates the bearer token with Supabase Auth, sets `user` and `tenant`                               |
| `superAdminMiddleware` | `/superadmin/*`                  | Requires `app_metadata.role = "super_admin"`                                                          |

## Tenant resolution

The API needs to know which tenant a request is for.

**Public routes** (`/properties`, `/availability`, `/bookings`, …): `tenantMiddleware` looks the tenant up by the `Host` header (custom domain or subdomain slug), and falls back to the `?tenant_slug=<slug>` query parameter. On Supabase the `Host` header is always `edge-runtime.supabase.com`, so in practice **public calls must pass `tenant_slug`**. Results are cached in Redis for five minutes. Suspended tenants get a 403.

**Admin routes**: `authMiddleware` reads `app_metadata.tenant_id` from the signed-in user. A super admin can pass `?tenant_slug=` to act on any tenant.

## Authentication

Hosts sign in with email and password:

1. `POST /api/auth/login` calls Supabase Auth and returns `accessToken`, `refreshToken`, `expiresAt` and the user (`id`, `email`, `role`, `tenantId`).
2. The frontend sends `Authorization: Bearer <accessToken>` on every admin call.
3. `POST /api/auth/refresh` exchanges the refresh token for a new session.

Roles live in the Supabase user's `app_metadata`:

| `role`        | `tenant_id` | Can access                                 |
| ------------- | ----------- | ------------------------------------------ |
| `host`        | required    | `/admin/*` for their own tenant            |
| `super_admin` | optional    | `/admin/*` for any tenant, `/superadmin/*` |

There is no self sign-up. Super admins create users from `/superadmin/users`.

## Conventions

- **Never throw from a handler.** Return `c.json({ error: 'message' }, status)`. Uncaught errors become a logged 500.
- **Validate input** with `zValidator('json', Schema)` from `@hono/zod-validator`. Put schemas used by the frontend too in `@repo/shared-types`.
- **Query with Drizzle.** `db` and the service-role `supabase` client come from `lib/db.ts`. Prefer `db.query.<table>.findMany/findFirst`; wrap multi-step writes in `db.transaction`.
- **Read env vars** with `Deno.env.get('KEY')`, never `process.env`.
- **Local imports end in `.ts`** (Deno requirement): `import { db } from '../lib/db.ts'`.
- **Every tenant-owned query filters by `tenantId`.** The service-role client bypasses RLS, so the API is the only thing standing between tenants.

## Adding a route

1. Create the router, e.g. `routes/admin/coupons.ts`:

   ```ts
   import { Hono } from 'hono';
   import { zValidator } from '@hono/zod-validator';
   import { CouponCreateSchema } from '@repo/shared-types';

   import { db } from '../../lib/db.ts';

   export const adminCouponsRouter = new Hono();

   adminCouponsRouter.get('/', async (c) => {
     const tenant = c.get('tenant');
     const rows = await db.query.coupons.findMany({
       where: (t, { eq }) => eq(t.tenantId, tenant.id),
     });
     return c.json(rows);
   });

   adminCouponsRouter.post('/', zValidator('json', CouponCreateSchema), async (c) => {
     // ...
   });
   ```

2. Mount it in `index.ts`: `app.route('/admin/coupons', adminCouponsRouter);`. Anything under `/admin` is already behind `authMiddleware`.
3. If the route is public and doesn't need a tenant, add its prefix to the skip list in `middleware/tenant.ts`, matching both `/api/...` and the bare path.
4. Write tests in `__tests__/routes/admin/coupons.test.ts`: a success case, a validation error and a dependency failure. See [Testing](/develop/testing/#writing-api-tests).
5. Add a client module in `apps/web/lib/api/` (see [Frontend](/develop/frontend/)).

## Health and monitoring

- `GET /api/health` reports `ok`, or `degraded` when the database is unreachable, plus a Redis check. Used by `stack:up` and uptime monitors.
- `GET /api/admin/monitoring` returns database connection and Redis cache statistics for the admin **Monitoring** page.
- Logs are JSON lines (`lib/logger.ts`). In production read them under **Edge Functions → api → Logs** in the Supabase dashboard.
