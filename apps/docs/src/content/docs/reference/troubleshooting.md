---
title: Troubleshooting
description: Fixes for common problems running, developing and deploying letso.
sidebar:
  order: 4
---

## Local stack

| Problem                                      | Fix                                                                                          |
| -------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `pnpm stack:up` fails at "Starting Supabase" | Docker isn't running, or ports 54321–54324 are taken. Read `.stack/supabase.log`             |
| "API did not become healthy"                 | Read `.stack/functions.log`. A syntax error or a missing import in a function stops them all |
| `seed` or `migrate` can't connect            | `DATABASE_URL` isn't set in this shell: run `eval "$(bash scripts/stack-env.sh)"`            |
| Changed `.env.local` but nothing changed     | Restart the functions: `kill $(cat .stack/functions.pid)` and run `pnpm stack:up` again      |
| Photos don't load locally                    | `STORAGE_URL` must be `http://127.0.0.1:54321`, not `http://kong:8000`                       |
| Can't sign in to the admin panel             | The seed creates no user. Run `pnpm e2e --grep "signs in"` or `./scripts/seed-superadmin.sh` |
| `Unknown tenant` (404) from public routes    | Pass `?tenant_slug=<slug>`, and seed or create that tenant                                   |

## Payments

| Problem                             | Fix                                                                                                                      |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Checkout fails before the card form | No `STRIPE_SECRET_KEY`, or the tenant has no connected account                                                           |
| Bookings stay `pending`             | The webhook isn't arriving: run `stripe listen` locally, or check the endpoint and `STRIPE_WEBHOOK_SECRET` in production |
| Webhook returns 400                 | Signature mismatch. Use the secret of _this_ endpoint (or of `stripe listen`) and redeploy or restart                    |
| "Stripe not connected" for a host   | Finish onboarding under **Admin → Stripe**; check charges are enabled                                                    |

## Production

| Problem                                                                  | Fix                                                                                                                           |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `/api/health` says `degraded`                                            | The functions can't reach Postgres. Use the session pooler string (port 5432) for `DATABASE_URL`                              |
| API requests hang with no error                                          | `DATABASE_URL` points at the transaction pooler (port 6543). Switch to the session pooler                                     |
| `max clients reached in session mode`                                    | Too many function connections are open. Check `max` and `idle_timeout` in `supabase/functions/api/lib/db.ts`                  |
| CORS errors in the browser                                               | Add the exact frontend origin (scheme, host, no trailing slash) to `ALLOWED_ORIGINS`                                          |
| `supabase functions deploy` fails with `Permission denied (os error 13)` | Add `--use-api`                                                                                                               |
| Custom domain shows the platform home page                               | On Netlify, deploy from the repo root without `--cwd`, so the middleware is uploaded. Check the domain is saved on the tenant |
| Custom domain won't verify                                               | Known limitation, see [Custom domains](/deploy/custom-domains/). The domain works without verification                        |
| Emails aren't sent                                                       | Set `RESEND_API_KEY` and `RESEND_DOMAIN`, and verify the domain in Resend. Logs show `Resend not configured` otherwise        |
| Password-reset links go to the wrong place                               | Set `PUBLIC_APP_URL`, and add it to Supabase **Auth → Redirect URLs**                                                         |

## iCal sync

| Problem                                | Fix                                                                                                                                                 |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dates from Airbnb aren't blocked       | Check the feed's status under **Admin → iCal Feeds**. Sync runs every 15 minutes                                                                    |
| A feed shows `error` and never updates | Failed feeds aren't retried. Fix the URL, then delete and re-add the feed                                                                           |
| No feed syncs at all                   | The `functions_url` or `cron_secret` Vault secret is missing, or `CRON_SECRET` differs. See [Scheduled jobs](/deploy/scheduled-jobs/#checking-jobs) |

## Still stuck?

[Open an issue](https://github.com/sinan-soysal/letso/issues) with what you ran, what you expected and the relevant log lines.
