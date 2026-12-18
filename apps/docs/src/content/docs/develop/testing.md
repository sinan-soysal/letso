---
title: Testing
description: Run the vitest unit tests and the Playwright end-to-end suite, locally and in CI.
sidebar:
  order: 8
---

## Unit tests (vitest)

```bash
pnpm vitest run                                                   # everything
pnpm vitest run --config supabase/functions/vitest.config.ts      # API only
pnpm vitest run packages/db                                       # one package
```

API routes are tested with Hono's `app.request()` and a mocked `lib/db.ts`, no server needed. Tests live next to the code they cover in `__tests__/`, mirroring the source tree. Every route needs a success case, a validation error and a dependency failure. See [Writing API tests](#writing-api-tests) below.

## End-to-end (Playwright)

```bash
pnpm stack:up
pnpm e2e                    # starts Next dev if it isn't running
pnpm e2e:screenshots        # same, and refreshes docs/screenshots/*.png
```

Before the run, `e2e/global-setup.ts` reseeds the sample tenant (dates relative to today) and creates or resets the sample admin.

| Spec                       | Covers                                                           |
| -------------------------- | ---------------------------------------------------------------- |
| `guest/browse.spec.ts`     | Property list, property page, mobile layout                      |
| `guest/booking.spec.ts`    | Date selection → guest details; paid flow with Stripe            |
| `admin/login.spec.ts`      | Bad password, sample admin login                                 |
| `admin/pages.spec.ts`      | Dashboard, units, bookings, calendar, pricing, reviews, branding |
| `admin/properties.spec.ts` | Create and rename a property                                     |

The paid booking test is skipped unless `STRIPE_SECRET_KEY` and `SAMPLE_STRIPE_ACCOUNT_ID` (a test Connect account) are set, with `stripe listen` running.

Specs tagged `@smoke` are read-only and safe against a live deployment:

```bash
BASE_URL=https://your-deployment.example.com pnpm e2e --grep @smoke
```

## CI

`.github/workflows/ci.yml` runs lint and unit tests, then the e2e suite against a fresh local stack. Add `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY` and `SAMPLE_STRIPE_ACCOUNT_ID` repo secrets to include the paid flow. On failure, the Playwright report is uploaded as an artifact.

## Writing API tests

API tests live in `supabase/functions/api/__tests__/`, mirroring the source tree: the tests for `routes/admin/units.ts` are in `__tests__/routes/admin/units.test.ts`. They call the router with Hono's `app.request()`, so there's no server and no database.

The shared helpers (`createMockDb`, `makeTenant`, …) live in `supabase/functions/__tests__/helpers/`. Mock `lib/db.ts` at module scope, then import the router lazily so the mock is in place first:

```ts
import { Hono } from 'hono';
import { describe, it, expect, vi, beforeEach } from 'vitest';

import { createMockDb } from '../../../../__tests__/helpers/mock-db.ts';

const mocks = { db: createMockDb() };

vi.mock('../../../lib/db.ts', () => ({
  supabase: {},
  db: {
    query: mocks.db.query,
    select: mocks.db.select,
    insert: mocks.db.insert,
    update: mocks.db.update,
    delete: mocks.db.delete,
    transaction: mocks.db.transaction,
  },
}));

async function createApp() {
  const { adminUnitsRouter } = await import('../../../routes/admin/units.ts');
  const app = new Hono();
  app.use('*', async (c, next) => {
    c.set('user', { id: 'u1', email: 'host@example.com', role: 'host', tenantId: 't1' });
    await next();
  });
  app.route('/', adminUnitsRouter);
  return app;
}

describe('GET /', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns the units', async () => {
    const app = await createApp();
    const res = await app.request('/');
    expect(res.status).toBe(200);
  });
});
```

Rules of thumb:

- One `describe` per method and path (`GET /`, `POST /`, `PUT /:id`, `DELETE /:id`).
- Always cover the success path, an empty or missing result, a 400 from validation and a failing dependency (a rejected Drizzle or Supabase call).
- Routes behind `authMiddleware` need a fake middleware that sets `user` (and `tenant` if the route reads it), as above.
- For routes that use `supabase.auth.admin`, mock `supabase` with just the methods the route calls (`listUsers`, `createUser`, …).
- Name files `*.test.ts`.
