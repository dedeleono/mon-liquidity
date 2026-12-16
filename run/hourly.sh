#!/bin/bash
# Turn the recordings into hourly numbers with monte's own stats script and load
# them into the database the web page reads.
#
# Monte's script is built to run on a finished day. To run it on today:
#   - it only sees recording files that are closed (the open one is still being written),
#   - only hours that are over, and that had market updates, are loaded.
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MONTE="$ROOT/monte"; OUT="$ROOT/out"; CLOSED="$OUT/closed"
INSTRUMENTS="COINBASE.MONUSD KRAKEN.MONUSD BINANCE.MONUSDT BYBIT.MONUSDT OKX.MONUSDT KURU2.MONUSDC CRYSTAL.MONUSDC"
INSTRUMENTS="$INSTRUMENTS BINANCE.MONUSDTP BYBIT.MONUSDTP OKX.MONUSDTP LIGHTER.MONUSDCP"   # futures
# Uniswap pools on Monad: add UNIV4.143.MONUSDC_500 UNIV3.143.MONUSDC_3000 here once they are recorded (see start.sh)
mkdir -p "$OUT"

# the database address stays in web/.env.local (never printed, never committed)
MARKET_STATS_DATABASE_URL="$(python3 -I - "$ROOT/web/.env.local" <<'EOF'
import sys
for line in open(sys.argv[1]):
    k, _, v = line.strip().partition("=")
    if k == "DATABASE_URL_UNPOOLED":
        print(v.strip().strip('"'))
EOF
)"
[ -n "$MARKET_STATS_DATABASE_URL" ] || { echo "no database address in web/.env.local" >&2; exit 1; }
export MARKET_STATS_DATABASE_URL

# closed recording files only, as hard links (no extra disk)
rm -rf "$CLOSED"; mkdir -p "$CLOSED"
(cd "$ROOT/data/market_data" && find . -type f -name '*_*.avro' | while read -r f; do
  mkdir -p "$CLOSED/$(dirname "$f")"; ln "$f" "$CLOSED/$f"; done)

days="$(date -u +%Y-%m-%d)"
[ "$(date -u +%H)" = "00" ] && days="$(date -u -v-1d +%Y-%m-%d) $days"   # finish yesterday's last hour

args=(); for i in $INSTRUMENTS; do args+=(--instrument "$i"); done
cd "$MONTE" || exit 1
for day in $days; do
  raw="$OUT/stats-$day.raw.csv"; csv="$OUT/stats-$day.csv"
  # exits 1 when an hour without recordings was skipped: expected here
  PYTHONPATH=src python3 scripts/market_data/hourly_market_stats.py --date "$day" --colo poc --keep-going --jobs 2 \
    --market-data-root "$CLOSED" --signal-sampling-binary "$ROOT/bin/signal_sampling" "${args[@]}" \
    --format csv --output "$raw" >/dev/null 2>"$OUT/stats-$day.err"
  [ -s "$raw" ] || { echo "$(date -u +%FT%TZ) $day: no numbers produced"; continue; }
  rows="$(python3 -I - "$raw" "$csv" "$CLOSED" <<'EOF'
import csv, glob, sys
from datetime import datetime, timedelta, timezone
now = datetime.now(timezone.utc)
src = list(csv.DictReader(open(sys.argv[1], newline="")))
# An on-chain book with no orders changing all hour has no market updates, yet it was recorded:
# its recorder still writes a book snapshot every minute. Count the hour when those files cover it.
ONCHAIN = {"KURU2": "kuru2", "CRYSTAL": "crystal"}
def snapshots_cover(instrument, start):
    folder = ONCHAIN.get(instrument.split(".")[0])
    if not folder:
        return False
    lo, hi = int(start.timestamp()) * 10**9, int((start + timedelta(hours=1)).timestamp()) * 10**9
    names = glob.glob(f"{sys.argv[3]}/{folder}/snapshot/*/{start:%Y/%m/%d}/*_*.avro")
    starts = [int(n.rsplit("/", 1)[1].split("_")[0]) for n in names]
    return sum(lo <= t < hi for t in starts) >= 4  # all four 15-minute files
keep = []
for r in src:
    start = datetime.fromisoformat(r["date"]).replace(tzinfo=timezone.utc) + timedelta(hours=int(r["hour"]))
    if start + timedelta(hours=1) <= now and (int(r["update_count"] or 0) > 0 or snapshots_cover(r["instrument"], start)):
        keep.append(r)
if keep:
    w = csv.DictWriter(open(sys.argv[2], "w", newline=""), fieldnames=list(src[0].keys()))
    w.writeheader(); w.writerows(keep)
print(len(keep))
EOF
)"
  if [ "$rows" -gt 0 ]; then
    PYTHONPATH=src python3 scripts/market_data/hourly_market_stats_db.py upsert --csv "$csv" --table-name hourly_market_stats >/dev/null \
      && echo "$(date -u +%FT%TZ) $day: loaded $rows hourly rows" || echo "$(date -u +%FT%TZ) $day: database load FAILED"
  else
    echo "$(date -u +%FT%TZ) $day: no finished hour with data yet"; continue
  fi
  # depth within 2%, how often each size can be filled, buy and sell cost (see run/extra_stats.py)
  echo "$(date -u +%FT%TZ) extra $(python3 "$ROOT/run/extra_stats.py" --date "$day" --stats-csv "$csv" --market-data-root "$CLOSED" \
    --signal-sampling-binary "$ROOT/bin/signal_sampling" --load 2>>"$OUT/stats-$day.err" | tr '\n' ' ')"
done
