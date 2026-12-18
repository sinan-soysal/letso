---
title: Payments in development
description: Set up Stripe test mode, a Connect test account and webhook forwarding to take real test payments on a local letso stack.
sidebar:
  order: 7
---

letso uses Stripe Connect with destination charges: the guest pays the platform, Stripe transfers the total minus the platform fee to the tenant's connected account. For the money flow and webhook events, see [Stripe Connect and webhooks](/deploy/stripe/).

## What you need

1. A Stripe account in **test mode**, with Connect enabled (Dashboard → Connect → Get started).
2. Your test keys: `sk_test_…` and `pk_test_…`.
3. A **connected test account** for the sample tenant. Create one in Dashboard → Connect → Accounts → Create, choosing Express, and complete onboarding with Stripe's test data. Copy its `acct_…` id.
4. The [Stripe CLI](https://docs.stripe.com/stripe-cli), logged in (`stripe login`).

## Wire it up

```bash
export STRIPE_SECRET_KEY=sk_test_...
export STRIPE_PUBLISHABLE_KEY=pk_test_...
export STRIPE_WEBHOOK_SECRET=$(stripe listen --print-secret)
export SAMPLE_STRIPE_ACCOUNT_ID=acct_...
pnpm stack:up                             # writes the keys into the .env.local files
eval "$(bash scripts/stack-env.sh)"
pnpm --filter @repo/db seed               # attaches acct_... to the sample tenant
stripe listen --forward-to http://localhost:54321/functions/v1/stripe-webhook
```

`stack:up` only fills empty values. If `supabase/functions/.env.local` already has `STRIPE_SECRET_KEY=sk_test_placeholder`, edit the file instead and restart the functions.

## Make a booking

1. Open http://localhost:3000/sample, pick a property and dates.
2. Pay with `4242 4242 4242 4242`, any future expiry, any CVC.
3. Watch `stripe listen`: `payment_intent.succeeded` → `[200]`.
4. The booking shows as `confirmed` in the admin panel.

| Card                  | Result             |
| --------------------- | ------------------ |
| `4242 4242 4242 4242` | Succeeds           |
| `4000 0025 0000 3155` | Requires 3D Secure |
| `4000 0000 0000 9995` | Declined           |

## Testing Connect onboarding

With a tenant that has no `stripe_account_id`, open **Admin → Stripe → Connect**. The API creates an Express account and returns Stripe's onboarding link. Complete it with test data; `account.updated` arrives through `stripe listen` and the page shows charges and payouts enabled.

## When it doesn't work

| Symptom                             | Cause                                                                   |
| ----------------------------------- | ----------------------------------------------------------------------- |
| Checkout fails before the card form | No `STRIPE_SECRET_KEY`, or the tenant has no connected account          |
| Booking stays `pending`             | `stripe listen` isn't running, or `STRIPE_WEBHOOK_SECRET` doesn't match |
| Webhook returns 400                 | Signature mismatch: restart the functions after changing the secret     |
| Card form doesn't render            | `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` missing in `apps/web/.env.local`   |
