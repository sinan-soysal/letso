---
title: Tenant guide
description: 'How hosts use the letso admin panel: properties, units, pricing, bookings, calendars and branding.'
sidebar:
  order: 1
---

How hosts use the admin panel. Sign in at `/admin/login`. Accounts are created by the platform's super admin; there's no self sign-up.

![Admin dashboard](../../../../../../docs/screenshots/admin-dashboard.png)

## First steps

1. **Stripe** — connect your payout account. You can't take bookings without it.
2. **Properties** — add your buildings or houses.
3. **Units** — add the rooms or apartments guests actually book.
4. **Pricing** — add seasonal prices.
5. **Branding** — set your logo and colours.
6. **Domain** — optional, serve the booking site from your own domain.

## Terms

| Term         | Meaning                                                           |
| ------------ | ----------------------------------------------------------------- |
| Property     | A place: a villa, a building, a chalet. Has an address and photo. |
| Unit         | What guests book inside a property. Has capacity, price, photos.  |
| Pricing rule | A date range with its own nightly price (and optional min stay).  |
| iCal feed    | A calendar from Airbnb, Vrbo, etc., imported to block dates.      |

## Dashboard

Month-to-date and year-to-date revenue, occupancy, monthly revenue and revenue per unit.

## Properties

![Properties](../../../../../../docs/screenshots/admin-properties.png)

**Add Property** opens the form: name, type, description, address (UK postcode lookup or manual), photo, amenities and house rules.

Choose **Rent out the whole property → Yes** to create the property and its single unit in one go. Otherwise add units on the **Units** page.

![Property form](../../../../../../docs/screenshots/admin-property-edit.png)

Status: `draft` (hidden), `active` (bookable), `archived`.

## Units

![Units](../../../../../../docs/screenshots/admin-units.png)

Capacity, bedrooms, bathrooms, base price per night, cleaning fee, min/max stay, extra-guest and pet fees, check-in/out times, photos, and an **arrival guide** emailed to guests as soon as their booking is confirmed.

## Bookings

![Bookings](../../../../../../docs/screenshots/admin-bookings.png)

Filter by status, sort by any column, open a booking for guest and payment details. **Cancel** on a paid booking refunds the guest in full.

| Status      | Meaning                      |
| ----------- | ---------------------------- |
| `pending`   | Created, waiting for payment |
| `confirmed` | Paid; dates are blocked      |
| `cancelled` | Cancelled or payment failed  |

## Calendar

![Calendar](../../../../../../docs/screenshots/admin-calendar.png)

One row per unit, one column per day. Bars are bookings; click one for details. Greyed days are blocked by iCal feeds.

## Pricing

![Pricing rules](../../../../../../docs/screenshots/admin-pricing.png)

A rule sets the nightly price for a unit between two dates and can raise the minimum stay. If a stay touches any rule, that rule's price applies to every night. When several rules overlap a stay, the one with the **lowest** priority number wins.

## iCal feeds

- **Import:** paste an Airbnb/Vrbo/Booking.com calendar URL for a unit. It syncs every 15 minutes and blocks those dates.
- **Export:** each unit has an `.ics` URL (`/api/calendar/<unitId>/ics`) to paste into those platforms, so their calendars block your letso bookings.

## Branding

![Branding](../../../../../../docs/screenshots/admin-branding.png)

Logo, primary and accent colours, and font for your guest site, with a live preview.

## Reviews

![Reviews](../../../../../../docs/screenshots/admin-reviews.png)

After their stay, guests can review at `/<your-slug>/review?bookingId=<id>`. No email sends this link yet, so share it yourself. You can reply to each review; replies are public.

## Custom domain

1. Enter your domain, e.g. `book.example.com`.
2. Add the DNS records shown: a CNAME to the platform host, and a `letso-verify` TXT record.
3. Click **Verify**. HTTPS is issued by the host once DNS resolves.

## Guest booking site

Your site lives at `/<your-slug>` or your custom domain. Guests pick a property, choose dates, see available units with prices, enter their details and pay by card. They get a confirmation email, your arrival guide if the unit has one, and, if your platform has scheduled reminders, a reminder shortly before check-in.

![Guest site](../../../../../../docs/screenshots/guest-home.png)

## Guest data (GDPR)

Guests consent at checkout; consent is logged. From a booking you can export a guest's data or anonymise them. Payment records are kept for accounting.

## Troubleshooting

| Problem                            | Fix                                                              |
| ---------------------------------- | ---------------------------------------------------------------- |
| "Stripe not connected" at checkout | Finish Stripe onboarding; check **Stripe** shows charges enabled |
| Bookings stuck in `pending`        | Webhook not reaching the API — ask your platform admin           |
| Dates not blocked from Airbnb      | Check the feed's sync status on **iCal Feeds**                   |
| Custom domain not verifying        | DNS can take up to an hour; check the CNAME target               |
