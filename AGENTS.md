# Agentic Coding Guide — letso

## Commands

```bash
pnpm install              # Install all workspace deps
pnpm dev                  # Turbo dev (all workspaces)
pnpm build                # Turbo build
pnpm lint                 # Turbo lint (runs tsc --noEmit + next lint across packages)
pnpm format               # Prettier write all ts/tsx/json/md

# Per-package
pnpm --filter @repo/db generate   # Drizzle: generate migration from schema change
pnpm --filter @repo/db migrate     # Drizzle: apply pending migrations in order
pnpm --filter @repo/db studio      # Drizzle: open studio UI
pnpm --filter @repo/db lint        # Type-check db package only
pnpm --filter @repo/web lint       # next lint + tsc for web app
pnpm --filter @repo/shared-types lint  # Type-check shared-types
pnpm --filter @repo/email-templates lint # Type-check email templates
pnpm --filter @repo/docs dev       # Docs site (Astro Starlight) on :4321
pnpm --filter @repo/docs build     # Build docs to apps/docs/dist; fails on broken internal links

# Supabase (local dev via Docker)
supabase start              # Start local Postgres + Edge Functions + Auth + Storage
supabase functions serve    # Serve Edge Functions with hot reload
supabase functions serve stripe-webhook --env-file supabase/functions/stripe-webhook/.env.local  # Serve the standalone Stripe webhook
supabase stop               # Stop local stack

# Stripe webhook forwarding (REQUIRED for local booking confirmation)
# Without this, bookings stay in "pending" forever — the stripe-webhook function handles
# payment_intent.succeeded which transitions bookings to "confirmed".
stripe listen --forward-to http://localhost:54321/functions/v1/stripe-webhook
# Set STRIPE_WEBHOOK_SECRET locally in supabase/functions/stripe-webhook/.env.local
# Get it from: stripe listen --print-secret
```

## Deployment

### Edge Functions (Supabase)

```bash
# Deploy all Edge Functions
pnpm deploy:functions

# Deploy individual function (use --use-api if Docker bundling fails with permission errors)
supabase functions deploy api                          # Docker-based
supabase functions deploy api --use-api                # Server-side bundling (no Docker)

# Set Edge Function secrets (one-time, per environment)
supabase secrets set SUPABASE_URL=<url>
supabase secrets set STORAGE_URL=<public-url>  # Used for browser-accessible Storage URLs (locally SUPABASE_URL is kong:8000 — not reachable from the browser)
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=<key>
supabase secrets set DATABASE_URL=<pooled-url>
supabase secrets set STRIPE_SECRET_KEY=<key>
supabase secrets set UPSTASH_REDIS_URL=<url>
supabase secrets set UPSTASH_REDIS_TOKEN=<token>
supabase secrets set RESEND_API_KEY=<key>
supabase secrets set RESEND_DOMAIN=<domain>
supabase secrets set ALLOWED_ORIGINS=<comma-separated>
supabase secrets set PUBLIC_APP_URL=<frontend-url>
```

The `api` function is the Hono gateway serving all routes (`/api/*`). The function files use `npm:` and `jsr:` import maps defined in `supabase/functions/api/deno.json`. The Supabase CLI bundles all dependencies (including local workspace packages like `@repo/db/schema` and `@repo/shared-types`) automatically during deploy.

**Note:** If `supabase functions deploy` fails with `Permission denied (os error 13)`, use `--use-api` to bundle server-side instead of via Docker.

### Frontend (Vercel / Netlify)

```bash
# Build the Next.js app
pnpm build

# Or per-package
pnpm --filter @repo/web build
```

The frontend is deployed by connecting the Git repo to **Vercel** (primary) with:

- Root directory: `apps/web`
- Build command: `next build`
- Environment variables set in the dashboard (`NEXT_PUBLIC_API_URL`, etc.)

`apps/web/netlify.toml` configures Netlify. Deploy from the repo root with `netlify deploy --prod --build --filter @repo/web`; adding `--cwd apps/web` nests the build output and silently drops the middleware edge function.

### Docs site (letso-docs.soysal.co)

`apps/docs` is the public documentation site. `.github/workflows/docs.yml` builds it and deploys `apps/docs/dist` to Netlify on pushes to `main`. The docs describe the software only: no pricing or hosting offers. When a change affects setup, deployment, env vars or API routes, update the matching page under `apps/docs/src/content/docs/`.

### Supabase Project

- Database migrations: `pnpm --filter @repo/db migrate` (applies `packages/db/migrations/*.sql` in order via Drizzle journal)
- `drizzle-kit push` is deprecated — always use `generate` + `migrate` workflow

---

## Tests

```bash
# Run ALL tests across all workspace projects
pnpm vitest run

# Run Edge Function tests (faster with explicit config, skips other workspaces)
pnpm vitest run --config supabase/functions/vitest.config.ts

# Run a single test file in functions
pnpm vitest run --config supabase/functions/vitest.config.ts supabase/functions/api/__tests__/routes/admin/properties.test.ts

# Run package-level tests
pnpm vitest run packages/shared-types
pnpm vitest run packages/db
pnpm vitest run packages/email-templates
```

Use `vitest` consistently across all packages.

### Testing Approach

Every new Edge Function route must include tests covering success, validation errors, and dependency failures (e.g., supabase/Drizzle errors). Tests use vitest with Hono's `app.request()` to simulate HTTP calls without a server.

**Test file location:** `supabase/functions/api/__tests__/routes/{area}/{module}.test.ts` (mirrors source tree).

**Pattern for routes using Drizzle (`db`):**

```ts
import { createMockDb, makeTenant } from '../../../__tests__/helpers/mock-db.ts';

const mocks = { db: createMockDb() };

vi.mock('../../lib/db.ts', () => ({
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
  const { someRouter } = await import('../../routes/some-route.ts');
  const app = new Hono();
  app.route('/', someRouter);
  return app;
}

describe('someRouter', () => {
  beforeEach(() => vi.clearAllMocks());
  // ... tests using app.request()
});
```

**Pattern for routes using `supabase.auth` (Supabase Auth Admin API):**

Create a mock supabase object with the specific `auth.admin.*` methods your route needs, then mock `../../lib/db.ts` with the mock supabase:

```ts
import { Hono } from 'hono';
import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockSupabase = {
  auth: {
    admin: {
      listUsers: vi.fn(),
      createUser: vi.fn(),
      updateUserById: vi.fn(),
      deleteUser: vi.fn(),
      generateLink: vi.fn(),
    },
  },
};

vi.mock('../../lib/db.ts', () => ({
  supabase: mockSupabase,
  db: {},
}));
```

**Pattern for `db.select()` chains (auth middleware, etc.):**

```ts
let selectResult: unknown[] = [];

function makeSelectChain() {
  const p = Promise.resolve(selectResult);
  return {
    from: vi.fn(() => ch),
    where: vi.fn(() => ch),
    limit: vi.fn(() => p),
  };
}

vi.mock('../../lib/db.ts', () => ({
  supabase: mockSupabase,
  db: {
    select: vi.fn(() => makeSelectChain()),
    ...
  },
}));

// In the test:
selectResult = [makeTenant({ id: 'tenant-1' })]; // or [] for no match
```

**Key rules:**

- `vi.mock()` must be called at module scope (hoisted) — before any `import` except vitest/Hono.
- `createApp()` uses lazy `await import(...)` so `vi.mock` takes effect before module code runs.
- For admin routes or any route behind `authMiddleware`, register a fake middleware before the router to inject `c.set('user', { ... })`.
- Name test files `*.test.ts` with `.ts` extension (Deno convention).
- One `describe` block per route method (`GET /`, `POST /`, `PUT /:id`, `DELETE /:id`).
- Always test: success path, empty/missing results, validation errors (400), dependency errors (500/400).
- Run tests before committing: `pnpm vitest run --config supabase/functions/vitest.config.ts`.

---

## Code Style

### Imports

- Named exports only — no `export default` anywhere.
- Package imports first, then local, separated by a blank line.
- Edge Functions: use `.ts` extension on local imports (Deno requirement). Example: `'../lib/db.ts'`.
- Next.js: no extension on local imports. Example: `'@/lib/api-client'`.
- Shared packages import from workspace names: `@repo/db/schema`, `@repo/shared-types`.
- `'use client'` directive on the first line of client components — before imports.
- Inline type imports with `import { type Foo }` syntax.

### Formatting

- Semicolons required.
- Single quotes.
- Trailing commas everywhere (all).
- Print width: 100.
- Tab width: 2 spaces.
- Tailwind classes auto-sorted via `prettier-plugin-tailwindcss`.

### Types

- Use `interface` for object shapes; `type` for unions, intersections, and inferred types.
- Drizzle row types via `typeof table.$inferSelect` and `typeof table.$inferInsert`.
- Zod input types via `z.infer<typeof Schema>`.
- Hono context augmentation via `declare module 'hono' { interface ContextVariableMap { ... } }`.
- `Record<string, T>` for dynamic key objects rather than index signatures.
- Prefer explicit return types on exported functions.

### Naming Conventions

| Context                    | Convention                  | Example                                |
| -------------------------- | --------------------------- | -------------------------------------- |
| DB columns                 | snake_case                  | `tenant_id`, `check_in`                |
| TypeScript identifiers     | camelCase                   | `tenantId`, `checkIn`                  |
| Files & directories        | kebab-case                  | `auth-provider.tsx`, `ical-sync/`      |
| Classes / React components | PascalCase                  | `ApiError`, `AuthProvider`             |
| Zod schemas                | PascalCase                  | `LoginSchema`, `BookingInitiateSchema` |
| Hono routers               | camelCase + `Router` suffix | `authRouter`, `bookingsRouter`         |
| Environment variables      | UPPER_SNAKE_CASE            | `STRIPE_SECRET_KEY`, `DATABASE_URL`    |
| SQL indexes                | `idx_{table}_{cols}`        | `idx_bookings_tenant_status`           |
| Migration files            | `NNNN_description`          | Drizzle auto-generated or manual       |

### Error Handling

- Edge Functions: return `c.json({ error: 'message' }, statusCode)` — never throw HTTP errors.
- API client: custom `ApiError` class extending `Error` with `status` and `message`.
- Early return on validation/auth failures — avoid deep nesting.
- Use `??` for nullish defaults, `!` only for env vars and values known to exist.
- Stripe webhook: `try/catch` around signature verification; `switch` on event type.
- No `throw` in Hono route handlers — always return response objects.
- Transactional operations use `db.transaction` with rollback on any error.
- `.catch(() => ...)` for promise chains where rejection is handled in-place.

### API Client (Frontend)

All frontend API calls go through `apiClient` from `@/lib/api-client`, not raw `fetch`.

- Create a dedicated module in `apps/web/lib/api/{domain}.ts` for each endpoint domain.
- The module exports the response types and a function wrapping `apiClient`.
- Default `auth: true` (sends `Authorization` header) — only pass `{ auth: false }` for truly public endpoints (e.g., availability lookup).

```ts
// apps/web/lib/api/address.ts
import { apiClient } from '@/lib/api-client';

export interface AddressSearchResponse {
  postcode: string;
  geocode: { lat: number; lng: number };
  results: Array<{ line1: string; city: string; ... }>;
}

export async function searchAddress(postcode: string) {
  // auth: true by default — backend will reject unauthenticated requests
  return apiClient<AddressSearchResponse>(
    `/address/search?postcode=${encodeURIComponent(postcode)}`,
  );
}
```

For public endpoints, pass `{ auth: false }`:

```ts
export async function getAvailability(params: AvailabilityParams) {
  return apiClient<AvailabilityRecord[]>(`/availability?${qs}`, { auth: false });
}
```

**Never use raw `fetch`** for API calls. `apiClient` handles URL resolution against `NEXT_PUBLIC_API_URL`, token refresh, error parsing, and throws typed `ApiError` on non-2xx responses.

### React Patterns

- Context + custom hook: `createContext` → provider → `useX()` hook with guard.
- `useCallback` for stable callbacks passed as props or context values.
- `useEffect` for mount-time initialisation and polling intervals.
- Client components marked with `'use client'` at the very top of the file.
- Server components stay as default — no directive needed.
- Email templates: use `@react-email/components` (Html, Head, Body, Container, Section, Text, Hr, etc.)
- Props interfaces for email components: `interface XProps { ... }` with explicit optional/required fields.

### Edge Functions (Deno)

- Entry point: `Deno.serve(app.fetch)` for Hono, `Deno.serve(handler)` for standalone.
- Middleware: `createMiddleware(async (c, next) => { ... })` from `hono/factory`.
- Validation: `zValidator('json', schema)` from `@hono/zod-validator`.
- Env vars: `Deno.env.get('KEY')!` — never use `process.env`.
- Stripe: use `Stripe.createFetchHttpClient()` for Deno fetch compatibility.
- Dependencies: use `npm:` specifier for npm packages, `jsr:` for JSR packages (e.g., `@supabase/supabase-js`).

### Drizzle ORM Patterns

- Tables defined with `pgTable('name', { cols }, (table) => ({ indexes }))`.
- snake_case strings for actual column names; camelCase TS property names.
- Composite primary keys and indexes in the third argument callback.
- Upsert: `.onConflictDoUpdate({ target: [...], set: {...}, where: ... })`.
- Transactions: `db.transaction(async (tx) => { ... })`.
- Queries: prefer `db.query.table.findMany/findFirst` (relational query builder).
- Raw SQL fragments: `sql` tagged template from `drizzle-orm`.

### Migration Workflow

All database schema changes go through Drizzle migrations. Never use `drizzle-kit push`.

1. **Edit schema** in `packages/db/src/schema/` (e.g., add a column to a table).
2. **Generate** a migration: `pnpm --filter @repo/db generate` — creates `migrations/NNNN_name.sql` + updates snapshot + journal.
3. **Review** the generated SQL file to make sure it's correct.
4. **Apply** to the database: `DATABASE_URL=<url> pnpm --filter @repo/db migrate`.
5. **Commit** the migration file, snapshot, and journal change.

**Infrastructure migrations** (RLS policies, storage buckets, pg_cron, etc.) are written manually as numbered migration files and registered in `_journal.json`. They don't go through `drizzle-kit generate` since they don't correspond to schema changes.

### Shared Conventions (applies everywhere)

- Files should stay under ~200 lines. Extract helpers or route modules as they grow.
- Avoid comments in source code. Name things clearly instead.
- Keep functions small and single-purpose.
- Every schema table gets `export type X = typeof table.$inferSelect` and `export type NewX = typeof table.$inferInsert`.
- Every Zod schema in shared-types gets a matching `type XInput = z.infer<typeof XSchema>`.
- No Supabase JS SDK in the frontend — all communication through the API client.

## Supabase Edge Functions — Path & Host Behaviour

- `c.req.path` includes the `/api` prefix (e.g., `/api/auth/login`, not `/auth/login`).
- `Host` header is always `edge-runtime.supabase.com` — host-based tenant lookup never works in production.
- Tenant context for authenticated routes is resolved from the user's `app_metadata.tenant_id` in `authMiddleware`.
- Public routes must pass `?tenant_slug=<slug>` query parameter for tenant context.
- Skip patterns in `tenantMiddleware` must match both `/api/...` (production Supabase) and `...` (local dev).

---

## Contribution Guidelines

### Branching Strategy

We follow **Scaled Trunk-Based Development**. Use short-lived feature branches and integrate them into `main` as soon as possible via Merge Requests with CI checks and code review.

### Branch Naming

```
<type>/<number>/<snake-case-title>   # linked to an issue
<type>/<snake-case-title>            # no corresponding issue
```

Types: `fix`, `feat`, `refactor`, `test`, `docs`, `chore`.

Branch names use **snake-case** (e.g., `fix/12345/some-changes-here`, `feat/add-booking-calendar`).

### Agent Workflow

When a new request arrives:

1. **Classify** — Determine the type (`fix`, `feat`, `refactor`, `test`, `docs`, or `chore`).
2. **Plan** — Propose a brief plan including the classification and implementation approach.
3. **Confirm** — Wait for user approval before proceeding.
4. **Branch** — Create and switch to a branch per the naming convention above.
5. **Implement** — Write code following the Code Style guidelines. Commit early and often per commit conventions.
6. **Verify** — Run `pnpm lint` and relevant tests. Fix any failures before proceeding.
7. **Report** — Summarise what was done and ask if the user wants to create a Merge Request.

### Commit Conventions

- **With issue number:** `#<Number>: <Message>` (e.g., `#1234: add stripe webhook handler`)
- **No issue, simple:** `<Message>` (e.g., `fix typo in README`)
- **No issue, structured:** `<type>: [<scope>]: <Message>` (e.g., `feat: [api]: add webhook signature verification`)

Common types: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`.  
Common scopes: `[api]`, `[booking]`, `[admin UI]`, `[db]`, `[email]`, `[web]`.

### Merge Request Practices

- Keep commits small and atomic.
- Designate at least **two reviewers** for each MR.
- Mark as **Draft** if not ready to be merged or reviewed.
- Add a link to the corresponding issue (if one exists).
- Add a description when necessary (e.g., TODOs, change summary).

### Merge Criteria

An MR can be merged **only when** all of the following are met:

- CI pipeline is green.
- At least **2 approvals** from reviewers.
- All comments are resolved.
- Not in Draft state.
- MR branch is **rebased on `main`**.
