#!/usr/bin/env bash
# End-to-end product video test: Wrangler dev with LOCAL D1 + LOCAL R2 (Miniflare) and real MP4/WebM files.
set -euo pipefail
rm -rf .tmp/globabox-test-video && mkdir -p .tmp/globabox-test-video  # fresh local test storage on every run
PORT=8799
PERSIST=".tmp/globabox-test-video"
CONFIG=".tmp/wrangler.video-test.jsonc"
# Staging config + a local-only R2 binding (no Cloudflare account involved).
node -e '
const fs=require("fs");
const raw=fs.readFileSync("wrangler.staging.jsonc","utf8").replace(/^\s*\/\/.*$/gm,"");
const c=JSON.parse(raw); c.r2_buckets=[{binding:"MEDIA_BUCKET",bucket_name:"globabox-media-local-test"}];
c.main="../cloudflare/worker.ts"; c.assets.directory="../dist";
for (const d of c.d1_databases||[]) d.migrations_dir="../cloudflare/migrations";
fs.writeFileSync(process.argv[1],JSON.stringify(c,null,2));' "$CONFIG"
ffmpeg -loglevel error -y -f lavfi -i testsrc2=size=360x640:rate=25 -f lavfi -i sine=frequency=440 -t 2 -c:v libx264 -pix_fmt yuv420p -c:a aac -movflags +faststart .tmp/test-vertical.mp4
ffmpeg -loglevel error -y -f lavfi -i testsrc2=size=640x360:rate=25 -t 2 -c:v libvpx-vp9 -b:v 300k .tmp/test-horizontal.webm
npx wrangler d1 migrations apply DB --config "$CONFIG" --local --persist-to "$PERSIST" >/dev/null
npx wrangler dev --config "$CONFIG" --local --ip 127.0.0.1 --port "$PORT" --persist-to "$PERSIST" --var STORE_DEMO_CATALOG:true --var STORE_ACCEPTING_ORDERS:true --var ADMIN_USERNAME:ci_test_admin --var ADMIN_PASSWORD:CI_Only_Not_A_Real_Password_2026 --var ADMIN_SESSION_SECRET:ci_test_secret_not_for_production_2026_abcdefghijklmnopqrstuvwxyz > .tmp/globabox-video-test.log 2>&1 &
PID=$!
# Stop wrangler AND its workerd children (killing only the npx wrapper leaves them running).
trap 'kill "$PID" 2>/dev/null || true; pkill -f "wrangler dev --config $CONFIG" 2>/dev/null || true; pkill -f "socket-addr=entry=127.0.0.1:$PORT" 2>/dev/null || true' EXIT
for i in $(seq 1 60); do
  if curl --silent --fail "http://127.0.0.1:$PORT/api/products" >/dev/null; then break; fi
  if ! kill -0 "$PID" 2>/dev/null; then cat .tmp/globabox-video-test.log; exit 1; fi
  sleep 1
done
GB_TEST_BASE_URL="http://127.0.0.1:$PORT" GB_TEST_MP4=.tmp/test-vertical.mp4 GB_TEST_WEBM=.tmp/test-horizontal.webm npx tsx tests/localVideo.http.test.ts
