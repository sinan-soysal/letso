---
title: Code style
description: Formatting, naming, typing, error handling and import conventions used across the letso codebase.
sidebar:
  order: 9
---

Prettier formats everything (`pnpm format`). `pnpm lint` runs `tsc --noEmit`, `next lint` and `astro check` across the workspaces. The rules below are what Prettier and the linters can't enforce.

## Formatting

Semicolons, single quotes, trailing commas everywhere, print width 100, two-space indent. Tailwind classes are sorted by `prettier-plugin-tailwindcss`.

## Imports and exports

- Named exports only. The exceptions are files a framework requires to default-export (Next.js pages and layouts).
- Package imports first, then local imports, separated by a blank line.
- Edge Functions: local imports end in `.ts` (`'../lib/db.ts'`).
- Next.js: no extension, use the `@/` alias (`'@/lib/api-client'`).
- Shared code is imported by workspace name: `@repo/db/schema`, `@repo/shared-types`.
- Type-only imports inline: `import { type Tenant } from '@repo/db/schema'`.

## Naming

| Context                   | Convention            | Example                           |
| ------------------------- | --------------------- | --------------------------------- |
| DB columns                | snake_case            | `tenant_id`, `check_in`           |
| TypeScript identifiers    | camelCase             | `tenantId`, `checkIn`             |
| Files and directories     | kebab-case            | `auth-provider.tsx`, `ical-sync/` |
| Classes, React components | PascalCase            | `ApiError`, `AuthProvider`        |
| Zod schemas               | PascalCase + `Schema` | `BookingInitiateSchema`           |
| Hono routers              | camelCase + `Router`  | `adminBookingsRouter`             |
| Environment variables     | UPPER_SNAKE_CASE      | `STRIPE_SECRET_KEY`               |
| SQL indexes               | `idx_{table}_{cols}`  | `idx_bookings_tenant_status`      |

## Types

- `interface` for object shapes; `type` for unions, intersections and inferred types.
- Row types from Drizzle: `typeof table.$inferSelect` / `$inferInsert`. Every table exports `X` and `NewX`.
- Input types from Zod: `type BookingInput = z.infer<typeof BookingSchema>`. Every schema in `shared-types` has a matching type.
- `Record<string, T>` rather than index signatures.
- Explicit return types on exported functions.

## Errors

- API handlers never throw; they return `c.json({ error: 'message' }, status)`.
- Return early on validation and auth failures instead of nesting.
- `??` for defaults. `!` only for env vars and values known to exist.
- Multi-step writes run in `db.transaction`.

## Size and comments

- Keep files under about 200 lines. Split route modules and components as they grow.
- Small, single-purpose functions.
- Prefer clear names to comments. Comment only what the code can't say: a workaround, a non-obvious constraint.
