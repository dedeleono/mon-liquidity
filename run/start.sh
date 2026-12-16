#!/bin/bash
# Start the message server, one monte recorder per exchange, and monte's live viewer.
# Needs the programs from the "Build monte" workflow in ./bin (see run/get-programs.sh).
# Settings come from monte's docker/docker-compose.yml and control-repo-example.
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BIN="$ROOT/bin"; DATA="$ROOT/data/market_data"; LOGS="$ROOT/logs"; PIDS="$ROOT/logs/pids"
mkdir -p "$DATA" "$LOGS" "$PIDS"
[ -x "$BIN/kuru2_recorder" ] || { echo "no programs in $BIN: run run/get-programs.sh first" >&2; exit 1; }

running() { [ -f "$PIDS/$1.pid" ] && kill -0 "$(cat "$PIDS/$1.pid")" 2>/dev/null; }
launch() { # launch <name> <command...>   (extra settings come from the caller's environment)
  local name="$1"; shift
  if running "$name"; then echo "already running: $name"; return; fi
  nohup "$@" >> "$LOGS/$name.log" 2>&1 &
  echo $! > "$PIDS/$name.pid"; echo "started: $name"
}

launch nats nats-server -a 127.0.0.1 -p 4222

export NATS_URL="nats://127.0.0.1:4222"
export MARKET_DATA_ROOT="$DATA"
export MARKET_DATA_SEGMENT_SPOOL="none"
export SEGMENT_SECONDS="900"
export RPC_URL="${RPC_URL:-https://rpc.monad.xyz}"
export RPC_WEBSOCKET_URL="${RPC_WEBSOCKET_URL:-wss://rpc.monad.xyz}"

rec() { # rec <name> <program> [SETTING=value ...]
  local name="$1" prog="$2"; shift 2
  launch "$name" env MARKET_DATA_RECORDED_INSTRUMENTS="$ROOT/run/instruments/$name.json" "$@" "$BIN/$prog"
}
rec coinbase     coinbase_recorder
rec kraken       kraken_recorder
rec binance-spot binance_recorder BINANCE_CATEGORY=spot
rec bybit-spot   bybit_recorder   BYBIT_CATEGORY=spot
rec okx-spot     okx_recorder     OKX_CATEGORY=spot
rec kuru2        kuru2_recorder   ALLOW_EMPTY_BOOK_START=true BATCH_BLOCKS=100
rec crystal      crystal_recorder FOLLOW=true BATCH_BLOCKS=100
# Uniswap MON/USDC pools on Monad (v4 0.05% and v3 0.30%), the pools monte's docs record.
# Off unless they get their own network address: on the free public one, four on-chain
# recorders from one machine are refused (HTTP 429) and Kuru and Crystal fall behind.
#   MON_POOLS_RPC_URL=https://... MON_POOLS_RPC_WEBSOCKET_URL=wss://... run/start.sh
if [ -n "${MON_POOLS_RPC_URL:-}" ]; then
  rec univ4 univ4_recorder FOLLOW=true BATCH_BLOCKS=100 RPC_URL="$MON_POOLS_RPC_URL" RPC_WEBSOCKET_URL="${MON_POOLS_RPC_WEBSOCKET_URL:-}"
  rec univ3 univ3_recorder FOLLOW=true BATCH_BLOCKS=100 RPC_URL="$MON_POOLS_RPC_URL" RPC_WEBSOCKET_URL="${MON_POOLS_RPC_WEBSOCKET_URL:-}"
fi
# MON futures (perpetuals), where a large share of MON trading happens
rec binance-perp binance_recorder BINANCE_CATEGORY=perp
rec bybit-perp   bybit_recorder   BYBIT_CATEGORY=linear
rec okx-perp     okx_recorder     OKX_CATEGORY=perp
# Hyperliquid is left out here: this network cannot look up api.hyperliquid.xyz. On a server, add:
#   rec hyperliquid  hyperliquid_recorder
rec lighter      lighter_recorder

launch live-viewer env LIVE_VIEWER_BIND=127.0.0.1:8787 \
  LIVE_VIEWER_DEFAULT_QUERY="strategies=collapsed&markets=KURU2.MONUSDC,CRYSTAL.MONUSDC,COINBASE.MONUSD,KRAKEN.MONUSD,BINANCE.MONUSDT,BYBIT.MONUSDT,OKX.MONUSDT" \
  "$BIN/live_viewer"

# refresh the hourly numbers in the database two minutes after every full hour
launch hourly-loop bash "$ROOT/run/hourly-loop.sh"

# a recorder exits when its connection drops: start it again within a minute
launch watch bash "$ROOT/run/watch.sh"

# keep the Mac from idle-sleeping while the message server runs (closing the lid still sleeps it)
running caffeinate || { nohup caffeinate -i -w "$(cat "$PIDS/nats.pid")" >/dev/null 2>&1 & echo $! > "$PIDS/caffeinate.pid"; }
echo "live order books: http://127.0.0.1:8787   logs: $LOGS"
