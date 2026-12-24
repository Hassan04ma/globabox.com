#!/usr/bin/env bash
# ChatGPT connector (OAuth + MCP) test: Wrangler dev with a fresh LOCAL D1 and a local photo server.
set -euo pipefail
PORT=8801; FILES=8802; PERSIST=".tmp/globabox-test-mcp"
rm -rf "$PERSIST" && mkdir -p "$PERSIST"
# Seulement le schéma initial : le connecteur doit créer lui-même les tables ajoutées depuis.
npx wrangler d1 execute DB --config wrangler.staging.jsonc --local --persist-to "$PERSIST" --file cloudflare/migrations/0001_init.sql >/dev/null
npx wrangler dev --config wrangler.staging.jsonc --local --ip 127.0.0.1 --port "$PORT" --persist-to "$PERSIST" --var STORE_DEMO_CATALOG:false --var STORE_ACCEPTING_ORDERS:true --var MCP_FILE_ORIGINS:"http://127.0.0.1:$FILES" --var ADMIN_USERNAME:ci_test_admin --var ADMIN_PASSWORD:CI_Only_Not_A_Real_Password_2026 --var ADMIN_SESSION_SECRET:ci_test_secret_not_for_production_2026_abcdefghijklmnopqrstuvwxyz > .tmp/globabox-mcp-test.log 2>&1 &
PID=$!
trap 'kill "$PID" 2>/dev/null || true; pkill -f "socket-addr=entry=127.0.0.1:$PORT" 2>/dev/null || true; pkill -f "port $PORT --persist-to" 2>/dev/null || true' EXIT
for i in $(seq 1 60); do
  if curl --silent --fail "http://127.0.0.1:$PORT/api/products" >/dev/null; then break; fi
  if ! kill -0 "$PID" 2>/dev/null; then cat .tmp/globabox-mcp-test.log; exit 1; fi
  sleep 1
done
GB_TEST_BASE_URL="http://127.0.0.1:$PORT" GB_TEST_FILES_PORT="$FILES" GB_TEST_PERSIST="$PERSIST" npx tsx tests/localMcp.http.test.ts
