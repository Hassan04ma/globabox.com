#!/usr/bin/env bash
# Genre Homme / Femme, adresses /fr/homme/…, classement et catégories sur une base D1 locale jetable.
set -euo pipefail
PORT=8803; PERSIST=".tmp/globabox-test-gender"
rm -rf "$PERSIST"; mkdir -p .tmp
npx wrangler d1 migrations apply DB --config wrangler.staging.jsonc --local --persist-to "$PERSIST" >/dev/null
npx wrangler dev --config wrangler.staging.jsonc --local --ip 127.0.0.1 --port "$PORT" --persist-to "$PERSIST" --var STORE_DEMO_CATALOG:false --var STORE_ACCEPTING_ORDERS:true --var ADMIN_USERNAME:ci_test_admin --var ADMIN_PASSWORD:CI_Only_Not_A_Real_Password_2026 --var ADMIN_SESSION_SECRET:ci_test_secret_not_for_production_2026_abcdefghijklmnopqrstuvwxyz > .tmp/globabox-gender-test.log 2>&1 &
PID=$!
trap 'kill "$PID" 2>/dev/null || true; pkill -f "socket-addr=entry=127.0.0.1:$PORT" 2>/dev/null || true; pkill -f "port $PORT --persist-to" 2>/dev/null || true' EXIT
for _ in $(seq 1 60); do
  if curl --silent --fail "http://127.0.0.1:$PORT/api/products" >/dev/null; then break; fi
  sleep 1
done
GB_TEST_BASE_URL="http://127.0.0.1:$PORT" GB_TEST_PERSIST="$PERSIST" npx tsx tests/localGender.http.test.ts
