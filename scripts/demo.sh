#!/bin/bash
# Demo: upload the two made-up CSVs, show the five planted problems, fetch the dispute PDF.
# Requires the server running (pnpm dev) or set BASE_URL. Starts its own server if needed.
set -euo pipefail
BASE_URL="${BASE_URL:-http://localhost:3000}"
DIR="$(cd "$(dirname "$0")/.." && pwd)"
if ! curl -sf "$BASE_URL/health" >/dev/null 2>&1; then
  echo "Starting server on $BASE_URL ..."
  (cd "$DIR" && PORT=3000 npx tsx src/server.ts > /tmp/reconciler-demo.log 2>&1 & echo $! > /tmp/reconciler-demo.pid)
  for i in $(seq 1 30); do curl -sf "$BASE_URL/health" >/dev/null 2>&1 && break; sleep 1; done
  trap 'kill "$(cat /tmp/reconciler-demo.pid)" 2>/dev/null || true' EXIT
fi
echo "== Upload =="
RESP=$(curl -s -F payouts=@"$DIR/simulators/payouts.csv" -F bank=@"$DIR/simulators/bank.csv" -F referenceDate=2026-12-11 "$BASE_URL/v1/imports")
echo "$RESP" | python3 -m json.tool
ID=$(echo "$RESP" | python3 -c "import sys,json; print(json.load(sys.stdin)['id'])")
echo "== Exceptions (expect 5: FEE_DIFFERENCE, TIMING, MISSING_IN_BANK, DUPLICATE, AMOUNT_MISMATCH) =="
curl -s "$BASE_URL/v1/imports/$ID/exceptions?limit=100" | python3 -m json.tool
echo "== Dispute pack PDF =="
curl -s -o /tmp/dispute-pack.pdf "$BASE_URL/v1/imports/$ID/dispute-pack.pdf" -w "HTTP %{http_code} %{size_download} bytes -> /tmp/dispute-pack.pdf\n"
echo "== Weekly digest =="
curl -s "$BASE_URL/v1/digests/weekly" | python3 -m json.tool
