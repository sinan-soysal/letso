#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

status=$(pnpm exec supabase status -o env 2>/dev/null)

value() {
  printf '%s\n' "$status" | grep "^$1=" | head -n1 | cut -d= -f2- | tr -d '"'
}

echo "export SUPABASE_URL=$(value API_URL)"
echo "export SERVICE_ROLE_KEY=$(value SERVICE_ROLE_KEY)"
echo "export ANON_KEY=$(value ANON_KEY)"
echo "export DATABASE_URL=$(value DB_URL)"
