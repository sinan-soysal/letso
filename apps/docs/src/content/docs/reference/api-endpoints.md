---
title: API endpoints
description: Every HTTP endpoint of the letso API with its method, path, authentication and purpose.
sidebar:
  order: 2
---

Base URL: `https://<ref>.supabase.co/functions/v1/api` (locally `http://127.0.0.1:54321/functions/v1/api`). All paths below are relative to it. Bodies are JSON unless noted. Errors are `{"error": "message"}` with a 4xx or 5xx status.

**Auth** column:

- **Tenant** — public, but needs `?tenant_slug=<slug>` to pick the tenant.
- **None** — public, no tenant needed.
- **Host** — `Authorization: Bearer <accessToken>`; acts on the user's tenant. Super admins may add `?tenant_slug=`.
- **Super admin** — bearer token of a user with `role = super_admin`.

See [The API](/develop/api/) for how this is enforced.

## Auth

| Method | Path            | Auth | Purpose                                                                  |
| ------ | --------------- | ---- | ------------------------------------------------------------------------ |
| POST   | `/auth/login`   | None | Email and password → `accessToken`, `refreshToken`, `user`. Rate-limited |
| POST   | `/auth/refresh` | None | Refresh token → new session. Rate-limited                                |
| GET    | `/auth/me`      | Host | The signed-in user                                                       |
| POST   | `/auth/logout`  | Host | Sign out                                                                 |

## Public: guest site

| Method | Path                                           | Auth   | Purpose                                                                                                         |
| ------ | ---------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------- |
| GET    | `/health`                                      | None   | `status`, `db` and `redis` checks                                                                               |
| GET    | `/domain/lookup?host=`                         | None   | Which tenant slug serves a host (used by the middleware)                                                        |
| GET    | `/branding`                                    | Tenant | The tenant's name, logo, colours and font                                                                       |
| GET    | `/properties`                                  | Tenant | Active properties                                                                                               |
| GET    | `/properties/:id`                              | Tenant | One property with its units                                                                                     |
| GET    | `/units?propertyId=`                           | Tenant | Units, optionally for one property                                                                              |
| GET    | `/availability?from=&to=&unitId=\|propertyId=` | Tenant | Booked and blocked dates in a range (`YYYY-MM-DD`)                                                              |
| POST   | `/bookings`                                    | Tenant | Create a `pending` booking and a Stripe PaymentIntent → `clientSecret`. Rate-limited, locked per unit and dates |
| GET    | `/bookings/:id/checkout-state`                 | Tenant | The `clientSecret` to resume paying for a pending booking                                                       |
| GET    | `/bookings/:id/public`                         | Tenant | Guest-safe booking details for the confirmation page                                                            |
| GET    | `/calendar/:unitId/ics`                        | None   | iCal export of a unit's booked dates                                                                            |
| GET    | `/photos/:path`                                | None   | Serve a stored photo                                                                                            |
| GET    | `/reviews`                                     | Tenant | Published reviews                                                                                               |
| POST   | `/reviews`                                     | Tenant | Submit a review for a booking                                                                                   |
| GET    | `/reviews/property/:propertyId/stats`          | Tenant | Average ratings and count                                                                                       |
| GET    | `/address/search?postcode=`                    | Host   | UK postcode lookup for the property form                                                                        |

## Admin: properties and units

| Method | Path                    | Purpose                                           |
| ------ | ----------------------- | ------------------------------------------------- |
| GET    | `/admin/properties`     | List properties                                   |
| POST   | `/admin/properties`     | Create a property (and its unit, if rented whole) |
| PUT    | `/admin/properties/:id` | Update a property                                 |
| DELETE | `/admin/properties/:id` | Delete a property                                 |
| GET    | `/admin/units`          | List units                                        |
| POST   | `/admin/units`          | Create a unit                                     |
| PUT    | `/admin/units/:id`      | Update a unit                                     |
| DELETE | `/admin/units/:id`      | Delete a unit                                     |
| POST   | `/admin/photos/upload`  | Upload a photo (multipart form) → `path`, `url`   |
| GET    | `/admin/pricing`        | List pricing rules                                |
| POST   | `/admin/pricing`        | Create a pricing rule                             |
| PUT    | `/admin/pricing/:id`    | Update a pricing rule                             |
| DELETE | `/admin/pricing/:id`    | Delete a pricing rule                             |

All require **Host**.

## Admin: bookings and calendar

| Method | Path                                                | Purpose                                               |
| ------ | --------------------------------------------------- | ----------------------------------------------------- |
| GET    | `/admin/bookings?status=&unitId=&dateFrom=&dateTo=` | List bookings, filtered                               |
| GET    | `/admin/bookings/:id`                               | One booking with guest and payment                    |
| POST   | `/admin/bookings/:id/cancel`                        | Cancel; refunds in full if paid                       |
| GET    | `/admin/calendar/blocked-dates`                     | Dates blocked by iCal feeds                           |
| GET    | `/admin/calendar/updates?since=`                    | Bookings changed since a timestamp (calendar polling) |
| GET    | `/admin/ical-feeds`                                 | List imported feeds and their sync status             |
| POST   | `/admin/ical-feeds`                                 | Add a feed                                            |
| PUT    | `/admin/ical-feeds/:id`                             | Update a feed                                         |
| DELETE | `/admin/ical-feeds/:id`                             | Delete a feed                                         |

All require **Host**.

## Admin: guests, reviews, revenue

| Method | Path                                | Purpose                                         |
| ------ | ----------------------------------- | ----------------------------------------------- |
| GET    | `/admin/guests/:id/export`          | Export everything stored about a guest          |
| GET    | `/admin/guests/:id/consent-history` | The guest's consent log                         |
| POST   | `/admin/guests/:id/consent`         | Record consent given or withdrawn (`consented`) |
| DELETE | `/admin/guests/:id`                 | Anonymise the guest                             |
| GET    | `/admin/reviews`                    | List reviews                                    |
| GET    | `/admin/reviews/:id`                | One review                                      |
| PUT    | `/admin/reviews/:id/reply`          | Reply publicly                                  |
| PUT    | `/admin/reviews/:id/publish`        | Publish                                         |
| DELETE | `/admin/reviews/:id`                | Delete                                          |
| GET    | `/admin/revenue/summary`            | Month- and year-to-date revenue, occupancy      |
| GET    | `/admin/revenue/monthly`            | Revenue per month                               |
| GET    | `/admin/revenue/by-unit`            | Revenue per unit                                |
| GET    | `/admin/monitoring`                 | Database connections and Redis statistics       |

All require **Host**.

## Admin: tenant settings

| Method | Path                          | Purpose                                                          |
| ------ | ----------------------------- | ---------------------------------------------------------------- |
| GET    | `/admin/tenant/branding`      | Current branding                                                 |
| PUT    | `/admin/tenant/branding`      | Update logo, colours, font                                       |
| GET    | `/admin/tenant/settings`      | Tenant settings                                                  |
| PUT    | `/admin/tenant/settings`      | Update settings                                                  |
| PUT    | `/admin/tenant/domain`        | Set the custom domain → verification record                      |
| GET    | `/admin/tenant/domain/status` | Domain and verification status                                   |
| POST   | `/admin/tenant/domain/verify` | Check the domain (see [Custom domains](/deploy/custom-domains/)) |
| GET    | `/admin/stripe`               | Connect account status                                           |
| POST   | `/admin/stripe/onboarding`    | Create an Express account if needed → onboarding URL             |

All require **Host**.

## Super admin

| Method | Path                                   | Purpose                                                                              |
| ------ | -------------------------------------- | ------------------------------------------------------------------------------------ |
| GET    | `/superadmin/tenants`                  | List tenants                                                                         |
| POST   | `/superadmin/tenants`                  | Create a tenant                                                                      |
| GET    | `/superadmin/tenants/:id`              | One tenant                                                                           |
| PUT    | `/superadmin/tenants/:id`              | Update `name`, `slug`, `status`, `platformFeePct`, `customDomain`, `stripeAccountId` |
| GET    | `/superadmin/users`                    | List users                                                                           |
| POST   | `/superadmin/users`                    | Create a user → `generatedPassword`                                                  |
| PUT    | `/superadmin/users/:id`                | Change role or tenant                                                                |
| DELETE | `/superadmin/users/:id`                | Delete a user                                                                        |
| POST   | `/superadmin/users/:id/reset-password` | Generate a password-reset link                                                       |
| GET    | `/superadmin/revenue`                  | Platform revenue                                                                     |

All require **Super admin**.

## Other functions

| Method | URL                               | Auth                      |
| ------ | --------------------------------- | ------------------------- |
| POST   | `/functions/v1/stripe-webhook`    | `Stripe-Signature` header |
| POST   | `/functions/v1/ical-sync`         | `x-cron-secret` header    |
| POST   | `/functions/v1/booking-reminders` | `x-cron-secret` header    |
