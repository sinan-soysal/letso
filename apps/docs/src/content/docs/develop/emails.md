---
title: Emails
description: Which emails letso sends, when, how they're built and how to see them locally with Mailpit or send them with Resend.
sidebar:
  order: 6
---

letso sends transactional email through [Resend](https://resend.com). The senders live in `supabase/functions/api/lib/email.ts`.

| Email                | Subject                                  | Sent by             | When                                                        |
| -------------------- | ---------------------------------------- | ------------------- | ----------------------------------------------------------- |
| Booking confirmation | `Booking Confirmed — <code>`             | `stripe-webhook`    | `payment_intent.succeeded`                                  |
| Arrival guide        | `Arrival Guide — <unit> at <property>`   | `stripe-webhook`    | Right after confirmation, if the unit has an arrival guide  |
| Payment failed       | `Payment Failed — Booking Not Confirmed` | `stripe-webhook`    | `payment_intent.payment_failed`                             |
| Reminder             | `Reminder: Upcoming Stay at <property>`  | `booking-reminders` | Each run, for confirmed stays checking in today or tomorrow |

Emails come from `<Tenant name> <noreply@RESEND_DOMAIN>`, so guests see the host's name.

## Without Resend

If `RESEND_API_KEY` is empty, nothing is sent: each email is logged as `Resend not configured — skipping … email to <address>`. This is the default locally.

## Sending for real

1. Create a Resend account and verify a sending domain (Resend → Domains). Add the DNS records it shows.
2. Create an API key.
3. Set the function secrets:

   ```bash
   RESEND_API_KEY=re_...
   RESEND_DOMAIN=mail.example.com
   ```

Locally, put them in `supabase/functions/.env.local` and restart the functions. In production, see [Email](/deploy/email/).

## Mailpit

The local Supabase stack runs Mailpit at http://127.0.0.1:54324. It catches **Supabase Auth** emails, such as password-reset links. Booking emails go through Resend's API, not SMTP, so they don't appear there.

## Templates

The HTML for each email is built by a function in `lib/email.ts` (`confirmationHtml`, `failureHtml`, `reminderHtml`, the arrival guide). To change an email, edit that function.

`packages/email-templates` holds React Email versions of the confirmation and reminder emails (`BookingConfirmationEmail`, `BookingReminderEmail`). They're mapped in the functions' import maps, but the senders don't render them yet. Moving the senders to these templates is a good first contribution.
