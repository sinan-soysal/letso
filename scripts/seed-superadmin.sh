#!/usr/bin/env bash
# Seed a default super admin user in the local Supabase instance.
# Usage: ./scripts/seed-superadmin.sh [email]
#   email defaults to admin@letso.local

set -euo pipefail

EMAIL="${1:-admin@letso.local}"
SUPABASE_URL="http://127.0.0.1:54321"
CONTAINER="supabase_edge_runtime_letso"

if ! curl -sf "$SUPABASE_URL/functions/v1/api/health" > /dev/null 2>&1; then
  echo "Error: Supabase local stack is not running. Run 'supabase start' first."
  exit 1
fi

SERVICE_ROLE_KEY=$(docker inspect "$CONTAINER" 2>/dev/null \
  | python3 -c "
import sys, json
data = json.load(sys.stdin)
env = data[0]['Config']['Env']
for e in env:
  if e.startswith('SUPABASE_SERVICE_ROLE_KEY='):
    print(e.split('=', 1)[1])
    break
" 2>/dev/null)

if [ -z "$SERVICE_ROLE_KEY" ]; then
  echo "Error: Could not extract service role key from Docker."
  exit 1
fi

read -rsp "Password for $EMAIL: " PASSWORD
echo
if [ -z "$PASSWORD" ]; then
  echo "Error: Password cannot be empty."
  exit 1
fi

RESPONSE=$(curl -s -w "\n%{http_code}" -X POST "$SUPABASE_URL/auth/v1/admin/users" \
  -H "apikey: $SERVICE_ROLE_KEY" \
  -H "Authorization: Bearer $SERVICE_ROLE_KEY" \
  -H "Content-Type: application/json" \
  -d "$(python3 -c "
import json
print(json.dumps({
    'email': '$EMAIL',
    'password': '$PASSWORD',
    'email_confirm': True,
    'app_metadata': {'role': 'super_admin'}
}))
")")

HTTP_CODE=$(echo "$RESPONSE" | tail -1)
BODY=$(echo "$RESPONSE" | sed '$d')

if [ "$HTTP_CODE" = "200" ]; then
  echo "Super admin user created: $EMAIL"
elif echo "$BODY" | grep -q "email_exists"; then
  echo "User $EMAIL already exists."
else
  echo "Error creating user (HTTP $HTTP_CODE):"
  echo "$BODY"
  exit 1
fi
