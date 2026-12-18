#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
mkdir -p .stack

FUNCTIONS_ENV=supabase/functions/.env.local
WEB_ENV=apps/web/.env.local
HEALTH_URL=http://127.0.0.1:54321/functions/v1/api/health

set_default() {
  local file=$1 key=$2 value=$3
  if grep -q "^$key=." "$file" 2>/dev/null; then return; fi
  if grep -q "^$key=" "$file" 2>/dev/null; then
    sed -i "s#^$key=.*#$key=$value#" "$file"
  else
    echo "$key=$value" >> "$file"
  fi
}

echo "› Starting Supabase"
pnpm exec supabase start > .stack/supabase.log 2>&1 || { cat .stack/supabase.log; exit 1; }

eval "$(bash scripts/stack-env.sh)"

echo "› Applying migrations"
pnpm --filter @repo/db migrate > .stack/migrate.log 2>&1 || { cat .stack/migrate.log; exit 1; }

[ -f "$FUNCTIONS_ENV" ] || cp supabase/functions/.env.example "$FUNCTIONS_ENV"
set_default "$FUNCTIONS_ENV" DATABASE_URL postgresql://postgres:postgres@db:5432/postgres
set_default "$FUNCTIONS_ENV" STORAGE_URL http://127.0.0.1:54321
set_default "$FUNCTIONS_ENV" PUBLIC_APP_URL http://localhost:3000
set_default "$FUNCTIONS_ENV" ALLOWED_ORIGINS http://localhost:3000,http://127.0.0.1:3000
[ -n "${STRIPE_SECRET_KEY:-}" ] && set_default "$FUNCTIONS_ENV" STRIPE_SECRET_KEY "$STRIPE_SECRET_KEY"
set_default "$FUNCTIONS_ENV" STRIPE_SECRET_KEY sk_test_placeholder
set_default "$FUNCTIONS_ENV" CRON_SECRET local-cron-secret
[ -n "${STRIPE_WEBHOOK_SECRET:-}" ] && set_default "$FUNCTIONS_ENV" STRIPE_WEBHOOK_SECRET "$STRIPE_WEBHOOK_SECRET"

touch "$WEB_ENV"
set_default "$WEB_ENV" NEXT_PUBLIC_API_URL http://127.0.0.1:54321/functions/v1/api
[ -n "${STRIPE_PUBLISHABLE_KEY:-}" ] && set_default "$WEB_ENV" NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY "$STRIPE_PUBLISHABLE_KEY"

if ! curl -sf "$HEALTH_URL" > /dev/null 2>&1; then
  echo "› Serving Edge Functions (log: .stack/functions.log)"
  nohup pnpm exec supabase functions serve --env-file "$FUNCTIONS_ENV" > .stack/functions.log 2>&1 &
  echo $! > .stack/functions.pid
  for _ in $(seq 1 60); do
    curl -sf "$HEALTH_URL" > /dev/null 2>&1 && break
    sleep 2
  done
fi

curl -sf "$HEALTH_URL" > /dev/null || { tail -30 .stack/functions.log; echo "API did not become healthy"; exit 1; }
docker exec supabase_db_letso psql -U postgres -qtAc "select vault.create_secret('http://kong:8000/functions/v1', 'functions_url') where not exists (select 1 from vault.secrets where name = 'functions_url'); select vault.create_secret('$(grep '^CRON_SECRET=' "$FUNCTIONS_ENV" | cut -d= -f2-)', 'cron_secret') where not exists (select 1 from vault.secrets where name = 'cron_secret');" > /dev/null
echo "✓ Stack ready — API $HEALTH_URL"
echo "  Next: pnpm --filter @repo/db seed && pnpm dev"
