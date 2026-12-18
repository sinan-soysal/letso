---
title: Frontend
description: How the letso Next.js app is organised — guest site, admin panel, tenant routing middleware, the API client and auth.
sidebar:
  order: 5
---

`apps/web` is a Next.js 14 App Router app styled with Tailwind CSS. It has three areas:

| Route           | Who            | What                                                         |
| --------------- | -------------- | ------------------------------------------------------------ |
| `/[domain]/…`   | Guests         | One tenant's booking site: home, `book`, `review`, `privacy` |
| `/admin/…`      | Hosts          | The admin panel; `/admin/login` signs in                     |
| `/superadmin/…` | Platform staff | Tenants and users                                            |

The `[domain]` segment is a tenant **slug**: `/sample` is the guest site of the tenant with slug `sample`.

## Custom domains

`middleware.ts` runs on every request except `/admin` and static files. It calls `GET /api/domain/lookup?host=<host>`, which matches the host against `tenants.custom_domain`, or its first label against `tenants.slug` (so `sample.example.com` resolves to `sample`). If a tenant matches, the request is rewritten to `/<slug>/<path>`, so `book.example.com/book` serves `/<slug>/book`. Lookups are cached in memory for five minutes.

The middleware must be deployed as an edge function by your host. On Netlify that only happens when you deploy from the repo root (see [Deploying the frontend](/deploy/frontend/)).

## Talking to the API

Every API call goes through `apiClient` from `@/lib/api-client`. Never use raw `fetch`.

```ts
import { apiClient } from '@/lib/api-client';

const bookings = await apiClient<Booking[]>('/admin/bookings');
const units = await apiClient<Unit[]>(`/units?tenant_slug=${slug}`, { auth: false });
```

`apiClient` prefixes `NEXT_PUBLIC_API_URL`, adds `Authorization: Bearer …` unless `auth: false`, refreshes the access token before it expires, and throws an `ApiError` (`status`, `message`) on any non-2xx response.

Wrap each endpoint domain in a module under `lib/api/`, exporting the response types and a function per call:

```ts
// apps/web/lib/api/units.ts
import { apiClient } from '@/lib/api-client';

export interface UnitSummary {
  id: string;
  name: string;
  basePricePerNight: string;
}

export async function getUnits(slug: string): Promise<UnitSummary[]> {
  return apiClient<UnitSummary[]>(`/units?tenant_slug=${encodeURIComponent(slug)}`, {
    auth: false,
  });
}
```

The frontend never uses the Supabase JS SDK. Auth, data and uploads all go through the API.

## Auth

`AuthProvider` (`providers/auth-provider.tsx`) wraps `/admin` and `/superadmin`. `useAuth()` returns `user`, `isLoading`, `login` and `logout`. The access token is kept in memory and the refresh token in `sessionStorage`, so a session ends when the tab closes.

## Payments

The booking page creates a booking through `POST /api/bookings`, receives a Stripe `clientSecret`, and renders Stripe Elements (`components/booking/payment-form.tsx`) with `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`. The charge is made on the platform account and transferred to the tenant, so the frontend never needs the connected account id.

## Conventions

- Mark client components with `'use client'` on the first line.
- Named exports only, except where Next.js requires a default export (pages and layouts).
- No file extensions on local imports; use the `@/` alias.
- Contexts follow `createContext` → provider → `useX()` hook with a guard.
- Keep files under about 200 lines; extract components as they grow.

## Environment variables

| Variable                             | Required     | Used for                                      |
| ------------------------------------ | ------------ | --------------------------------------------- |
| `NEXT_PUBLIC_API_URL`                | yes          | API base URL                                  |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | for payments | Stripe Elements                               |
| `NEXT_PUBLIC_PLATFORM_NAME`          | no           | Shown in the privacy policy (default `letso`) |
| `NEXT_PUBLIC_SUPPORT_EMAIL`          | no           | Contact in the privacy policy                 |

Locally these live in `apps/web/.env.local`, which `pnpm stack:up` creates.
