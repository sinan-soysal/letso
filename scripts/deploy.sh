#!/usr/bin/env bash
set -euo pipefail

echo "=== letso — Supabase Edge Functions Deploy ==="
echo ""

# ── Prerequisites ──────────────────────────────────────────
echo "Prerequisites:"
echo "  1. A Supabase project (create one at https://supabase.com)"
echo "  2. Run: supabase login"
echo "  3. Run: supabase link --project-ref <your-project-ref>"
echo "  4. Have your Stripe API keys ready (test or live)"
echo "  5. Have your Resend API key ready"
echo "  6. Have your Upstash Redis URL + token ready"
echo ""

read -rp "Ready to deploy? (y/N): " confirm
if [[ "$confirm" != "y" && "$confirm" != "Y" ]]; then
  echo "Aborted."
  exit 0
fi

# ── Set secrets ────────────────────────────────────────────
echo ""
echo "=== Setting secrets ==="
echo "(You can also set these manually: supabase secrets set KEY=value)"
echo ""

supabase secrets set DATABASE_URL="${DATABASE_URL:-}"
supabase secrets set STRIPE_SECRET_KEY="${STRIPE_SECRET_KEY:-}"
supabase secrets set STRIPE_WEBHOOK_SECRET="${STRIPE_WEBHOOK_SECRET:-}"
supabase secrets set UPSTASH_REDIS_URL="${UPSTASH_REDIS_URL:-}"
supabase secrets set UPSTASH_REDIS_TOKEN="${UPSTASH_REDIS_TOKEN:-}"
supabase secrets set RESEND_API_KEY="${RESEND_API_KEY:-}"
supabase secrets set RESEND_DOMAIN="${RESEND_DOMAIN:-}"
supabase secrets set ALLOWED_ORIGINS="${ALLOWED_ORIGINS:-}"

echo "Secrets set. (Empty values are ignored by the functions.)"

# ── Deploy functions ───────────────────────────────────────
echo ""
echo "=== Deploying functions ==="

echo "  → api ..."
supabase functions deploy api

echo "  → stripe-webhook ..."
supabase functions deploy stripe-webhook

echo "  → ical-sync ..."
supabase functions deploy ical-sync

echo "  → booking-reminders ..."
supabase functions deploy booking-reminders

echo ""
echo "=== All functions deployed ==="

# ── Post-deploy steps ──────────────────────────────────────
echo ""
echo "=== Post-deploy ==="
echo ""
echo "1. Stripe webhook URL:"
echo "   https://<project-ref>.supabase.co/functions/v1/stripe-webhook"
echo "   Add this in Stripe Dashboard → Developers → Webhooks"
echo "   Events to listen for:"
echo "     - payment_intent.succeeded"
echo "     - payment_intent.payment_failed"
echo "     - charge.refunded"
echo "     - account.updated"
echo ""
echo "2. Set STRIPE_WEBHOOK_SECRET from Stripe Dashboard to Supabase secrets"
echo ""
echo "3. Schedule ical-sync via pg_cron (if not already done):"
echo "   SELECT cron.schedule('ical-sync', '*/15 * * * *',"
echo "     'SELECT net.http_post(""https://<project-ref>.supabase.co/functions/v1/ical-sync"",'""'"'{}'""'"', """'{"Content-Type": ""'"'application/json""'"'}"")');"
echo ""
echo "4. Schedule booking-reminders via pg_cron (daily at 9am UTC):"
echo "   SELECT cron.schedule('booking-reminders', '0 9 * * *',"
echo "     'SELECT net.http_post(""https://<project-ref>.supabase.co/functions/v1/booking-reminders"",'""'"'{}'""'"', """'{"Content-Type": ""'"'application/json""'"'}"")');"
echo ""
echo "Done."
