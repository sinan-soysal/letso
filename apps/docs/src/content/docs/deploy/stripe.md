---
title: Stripe Connect and webhooks
description: How letso charges guests, pays hosts through Stripe Connect and handles webhooks and refunds.
sidebar:
  order: 5
---

letso uses **Stripe Connect** with **Express accounts** and **destination charges**. The platform is the merchant of record. Each tenant connects their own Express account and Stripe pays them out.

## Money flow

```
subtotal    = price per night × nights   (pricing rules override the base price)
cleaningFee = unit.cleaningFee
platformFee = (subtotal + cleaningFee) × tenant.platformFeePct / 100   (rounded to the cent)
total       = subtotal + cleaningFee + platformFee
```

The PaymentIntent sends `total` to the tenant (`transfer_data.destination`) and keeps `platformFee` as `application_fee_amount`. The fee base includes the cleaning fee because with destination charges the platform pays Stripe's processing fee on the full total. `calculateBookingPrice` in `@repo/shared-types` does this sum for the booking API and the admin price preview. Payouts happen in Stripe; letso stores no payout records.

`platformFeePct` is set per tenant by a super admin (**Super admin → Tenants → Edit**, or `PUT /api/superadmin/tenants/:id`).

## Tenant onboarding

1. Admin → **Stripe** → Connect. The API creates an Express account and an onboarding link.
2. The host completes Stripe's form.
3. `account.updated` webhook caches `chargesEnabled` / `payoutsEnabled` in `tenant.settings.stripeAccountStatus`.

A tenant without a connected account can't take bookings.

## Webhooks

Endpoint: `https://<project>.supabase.co/functions/v1/stripe-webhook`

| Event                           | Effect                                                         |
| ------------------------------- | -------------------------------------------------------------- |
| `payment_intent.succeeded`      | Booking → `confirmed`, dates blocked, payment row, email       |
| `payment_intent.payment_failed` | Booking → `cancelled`, failure email                           |
| `charge.refunded`               | Payment → `refunded` / `partially_refunded`, booking cancelled |
| `account.updated`               | Refresh cached Connect status                                  |

Set `STRIPE_WEBHOOK_SECRET` to the endpoint's signing secret. Locally: `stripe listen --print-secret`.

## Refunds

Cancelling a paid booking in the admin panel refunds the full charge. Refunds made in the Stripe Dashboard (full or partial) arrive through `charge.refunded` and update the payment and booking.

> The refund call doesn't set `reverse_transfer` or `refund_application_fee`, so the refund comes out of the **platform** balance and the tenant keeps the transfer. Reverse the transfer in Stripe, or add those options, if tenants should bear refunds.

## Test cards

| Card                  | Result             |
| --------------------- | ------------------ |
| `4242 4242 4242 4242` | Succeeds           |
| `4000 0025 0000 3155` | Requires 3D Secure |
| `4000 0000 0000 9995` | Declined           |

Any future expiry, any CVC.
