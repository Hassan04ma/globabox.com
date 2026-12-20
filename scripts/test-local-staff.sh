#!/usr/bin/env bash
# Staff, permissions and order-workflow security test: Wrangler dev with a fresh LOCAL D1.
set -euo pipefail
PORT=8795; PERSIST=".tmp/globabox-test-staff"
rm -rf "$PERSIST" && mkdir -p "$PERSIST"
npx wrangler d1 migrations apply DB --config wrangler.staging.jsonc --local --persist-to "$PERSIST" >/dev/null
npx wrangler dev --config wrangler.staging.jsonc --local --ip 127.0.0.1 --port "$PORT" --persist-to "$PERSIST" --var STORE_DEMO_CATALOG:false --var STORE_ACCEPTING_ORDERS:true --var ADMIN_USERNAME:ci_test_admin --var ADMIN_PASSWORD:CI_Only_Not_A_Real_Password_2026 --var ADMIN_SESSION_SECRET:ci_test_secret_not_for_production_2026_abcdefghijklmnopqrstuvwxyz > .tmp/globabox-staff-test.log 2>&1 &
PID=$!
trap 'kill "$PID" 2>/dev/null || true; pkill -f "socket-addr=entry=127.0.0.1:$PORT" 2>/dev/null || true; pkill -f "port $PORT --persist-to" 2>/dev/null || true' EXIT
for i in $(seq 1 60); do
  if curl --silent --fail "http://127.0.0.1:$PORT/api/products" >/dev/null; then break; fi
  if ! kill -0 "$PID" 2>/dev/null; then cat .tmp/globabox-staff-test.log; exit 1; fi
  sleep 1
done
GB_TEST_BASE_URL="http://127.0.0.1:$PORT" npx tsx tests/localStaff.http.test.ts
