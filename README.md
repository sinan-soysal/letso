<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/letso-light-text.svg">
    <img alt="letso" src="brand/letso-dark-text.svg" height="72">
  </picture>
</p>

<p align="center">
  <strong>Open-source, white-label booking site for holiday rentals — with an admin panel, Stripe payments and iCal sync.</strong>
</p>

<p align="center">
  <a href="https://github.com/sinan-soysal/letso/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/sinan-soysal/letso/actions/workflows/ci.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-FA8112"></a>
  <img alt="Next.js 14" src="https://img.shields.io/badge/Next.js-14-141414?logo=nextdotjs">
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-Edge%20Functions-3FCF8E?logo=supabase&logoColor=white">
  <img alt="Stripe Connect" src="https://img.shields.io/badge/Stripe-Connect-635BFF?logo=stripe&logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white">
  <a href="https://buymeacoffee.com/ssoysal"><img alt="Buy Me a Coffee" src="https://img.shields.io/badge/Buy%20me%20a%20coffee-FFDD00?logo=buymeacoffee&logoColor=black"></a>
</p>

<p align="center">
  <a href="https://letso-docs.soysal.co/start-here/introduction/"><strong>Docs</strong></a> ·
  <a href="https://letso.soysal.co">Website</a>
</p>

![Guest booking site](docs/screenshots/guest-home.png)

## Features

- **Multi-tenant, white-label** — each host gets their own branded site on a slug or custom domain
- **Properties and units** — villas, flats, chalets; rent the whole place or room by room
- **Real-time availability** with double-booking protection
- **Seasonal pricing**, minimum stays, cleaning, extra-guest and pet fees
- **Stripe Connect** — guests pay by card, hosts get payouts, the platform takes a fee
- **iCal import/export** to sync with Airbnb, Vrbo and Booking.com
- **Admin dashboard** — revenue, occupancy, bookings, calendar, reviews
- **Guest reviews** with host replies
- **Emails** for confirmations, reminders and arrival guides
- **GDPR tools** — consent logging, data export, anonymisation

## Screenshots

|                                                       |                                                             |
| ----------------------------------------------------- | ----------------------------------------------------------- |
| ![Property page](docs/screenshots/guest-property.png) | ![Choosing dates](docs/screenshots/guest-booking-dates.png) |
| ![Dashboard](docs/screenshots/admin-dashboard.png)    | ![Calendar](docs/screenshots/admin-calendar.png)            |
| ![Bookings](docs/screenshots/admin-bookings.png)      | ![Pricing](docs/screenshots/admin-pricing.png)              |

## Tech stack

Next.js 14 · React 18 · Tailwind CSS · Hono on Supabase Edge Functions (Deno) · Postgres + Drizzle ORM · Supabase Auth & Storage · Stripe Connect · Resend · Upstash Redis · Turborepo · Vitest · Playwright

## Quick start

Needs Node 22, pnpm 10 and Docker.

```bash
git clone https://github.com/sinan-soysal/letso.git && cd letso
pnpm install
pnpm stack:up                  # local Supabase, migrations, Edge Functions
eval "$(bash scripts/stack-env.sh)"
pnpm --filter @repo/db seed    # sample data
pnpm dev                       # http://localhost:3000/sample
```

## Docs

Full documentation lives at **[letso-docs.soysal.co](https://letso-docs.soysal.co/start-here/introduction/)**:

- [Quick start](https://letso-docs.soysal.co/start-here/quick-start/)
- [Architecture](https://letso-docs.soysal.co/develop/architecture/)
- [Deployment](https://letso-docs.soysal.co/deploy/overview/)
- [Stripe Connect and webhooks](https://letso-docs.soysal.co/deploy/stripe/)
- [Tenant guide](https://letso-docs.soysal.co/hosts/tenant-guide/)
- [Testing](https://letso-docs.soysal.co/develop/testing/)
- [Environment variables](https://letso-docs.soysal.co/reference/environment-variables/)
- [API endpoints](https://letso-docs.soysal.co/reference/api-endpoints/)

The source is in [`apps/docs`](apps/docs).

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

The code is [MIT](LICENSE). The letso logo and the so mark in [`brand/`](brand/LICENSE.md) are not: they're © Sinan Can Soysal, all rights reserved. Replace them in your fork.

## Support

If letso saves you time, you can [buy me a coffee](https://buymeacoffee.com/ssoysal).

<a href="https://buymeacoffee.com/ssoysal"><img src="https://img.buymeacoffee.com/button-api/?text=Buy%20me%20a%20coffee&emoji=&slug=ssoysal&button_colour=FA8112&font_colour=ffffff&font_family=Inter&outline_colour=141414&coffee_colour=FFDD00" alt="Buy me a coffee" height="44"></a>
