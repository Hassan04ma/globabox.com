#!/usr/bin/env bash
# End-to-end customer reviews test: Wrangler dev with a fresh LOCAL D1, including a legacy (pre-moderation) review.
set -euo pipefail
PORT=8797; PERSIST=".tmp/globabox-test-reviews"
rm -rf "$PERSIST" && mkdir -p "$PERSIST"
npx wrangler d1 migrations apply DB --config wrangler.staging.jsonc --local --persist-to "$PERSIST" >/dev/null
# Table as it exists in production today (no moderation columns) with one already-public review.
npx wrangler d1 execute DB --config wrangler.staging.jsonc --local --persist-to "$PERSIST" --command "CREATE TABLE IF NOT EXISTS product_reviews (id TEXT PRIMARY KEY, product_id TEXT NOT NULL, name TEXT NOT NULL DEFAULT '', rating INTEGER NOT NULL, comment TEXT NOT NULL, verified INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP); INSERT INTO product_reviews (id,product_id,name,rating,comment,verified) VALUES ('rev_legacy','review-test-bag','Amina Saidi',4,'Avis publié avant la modération.',0);" >/dev/null
ffmpeg -loglevel error -y -f lavfi -i color=c=0xB89455:s=300x300 -frames:v 1 .tmp/review-photo.png
npx wrangler dev --config wrangler.staging.jsonc --local --ip 127.0.0.1 --port "$PORT" --persist-to "$PERSIST" --var STORE_DEMO_CATALOG:false --var STORE_ACCEPTING_ORDERS:true --var ADMIN_USERNAME:ci_test_admin --var ADMIN_PASSWORD:CI_Only_Not_A_Real_Password_2026 --var ADMIN_SESSION_SECRET:ci_test_secret_not_for_production_2026_abcdefghijklmnopqrstuvwxyz > .tmp/globabox-reviews-test.log 2>&1 &
PID=$!
trap 'kill "$PID" 2>/dev/null || true; pkill -f "socket-addr=entry=127.0.0.1:$PORT" 2>/dev/null || true; pkill -f "port $PORT --persist-to" 2>/dev/null || true' EXIT
for i in $(seq 1 60); do
  if curl --silent --fail "http://127.0.0.1:$PORT/api/products" >/dev/null; then break; fi
  if ! kill -0 "$PID" 2>/dev/null; then cat .tmp/globabox-reviews-test.log; exit 1; fi
  sleep 1
done
GB_TEST_BASE_URL="http://127.0.0.1:$PORT" GB_TEST_PNG=.tmp/review-photo.png npx tsx tests/localReviews.http.test.ts
