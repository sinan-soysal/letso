---
title: Introduction
description: letso is an open-source, white-label booking site for holiday rentals, with an admin panel, Stripe Connect payments and iCal sync.
sidebar:
  order: 1
---

letso is an open-source booking platform for holiday rentals. One deployment serves any number of hosts (**tenants**). Each tenant gets a branded booking site where guests pick dates and pay by card, and an admin panel to manage properties, prices, calendars and payouts.

![The guest booking site](../../../../../../docs/screenshots/guest-home.png)

## Who it's for

- **Hosts and small agencies** who want direct bookings on their own domain instead of paying OTA commission.
- **Platforms** that want to offer white-label booking sites to many hosts and take a fee on each booking.
- **Developers** looking for a production-shaped Next.js + Supabase + Stripe Connect codebase to learn from or build on.

## Features

- **Multi-tenant, white-label.** Each tenant has a slug (`/seaside`), an optional custom domain, a logo, colours and a font.
- **Properties and units.** A property is a place (a villa, a building); units are what guests book inside it. Rent a whole house or room by room.
- **Real-time availability.** Booked and blocked dates are stored per unit per day. Booking attempts take a Redis lock so two guests can't pay for the same dates.
- **Pricing.** Base nightly price, seasonal pricing rules, minimum and maximum stays, cleaning, extra-guest and pet fees.
- **Stripe Connect.** Guests pay the platform; Stripe pays the host and the platform keeps its fee.
- **iCal sync.** Import Airbnb, Vrbo and Booking.com calendars every 15 minutes; export an `.ics` feed for each unit.
- **Admin dashboard.** Revenue, occupancy, bookings, a multi-unit calendar, reviews and monitoring.
- **Emails.** Booking confirmation, payment failure, arrival guide and reminders via Resend.
- **Guest data tools.** Consent logging, data export and anonymisation.

## How it's built

| Layer    | Technology                                              |
| -------- | ------------------------------------------------------- |
| Frontend | Next.js 14 (App Router), React 18, Tailwind CSS         |
| API      | Hono on Supabase Edge Functions (Deno)                  |
| Database | Postgres with Drizzle ORM, `pg_cron` for scheduled jobs |
| Auth     | Supabase Auth (email and password)                      |
| Files    | Supabase Storage                                        |
| Payments | Stripe Connect (Express accounts, destination charges)  |
| Email    | Resend with React Email templates                       |
| Cache    | Upstash Redis (optional): rate limits and booking locks |
| Tooling  | pnpm workspaces, Turborepo, Vitest, Playwright          |

## Where to next

- [Run it locally](/start-here/quick-start/) in about five minutes.
- [Understand the architecture](/develop/architecture/) before changing code.
- [Deploy to production](/deploy/overview/).

## License

The code is [MIT licensed](https://github.com/sinan-soysal/letso/blob/main/LICENSE). The letso logo and the so mark in `brand/` are not: they're © Sinan Can Soysal, all rights reserved. Replace them in your fork.
