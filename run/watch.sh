#!/bin/bash
# Once a minute, start anything from run/start.sh that is no longer running.
# A recorder exits when its exchange connection resets; without this it stays down.
#
# The Monad recorders (Kuru, Crystal) do not exit: after the computer sleeps they
# stay alive holding a dead connection and write nothing. Each one closes a file
# every 15 minutes when healthy, so one that has run for 20 minutes without
# writing a file is stopped here and started again below.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DATA="$ROOT/data/market_data"; PIDS="$ROOT/logs/pids"
frozen() { # frozen <name>: running for 20 minutes, no file written in the last 20
  local pid="$PIDS/$1.pid"
  [ -f "$pid" ] && kill -0 "$(cat "$pid")" 2>/dev/null || return 1
  [ -n "$(find "$pid" -mmin +20)" ] || return 1
  [ -z "$(find "$DATA/$1" -type f -name '*.avro' -mmin -20 2>/dev/null | head -1)" ]
}
while :; do
  sleep 60
  for name in kuru2 crystal; do
    if frozen "$name"; then
      kill "$(cat "$PIDS/$name.pid")" 2>/dev/null; sleep 2
      echo "$(date -u +%FT%TZ) stopped, it was frozen: $name" >> "$ROOT/logs/watch.log"
    fi
  done
  bash "$ROOT/run/start.sh" 2>&1 | grep '^started:' | while read -r line; do
    echo "$(date -u +%FT%TZ) re$line" >> "$ROOT/logs/watch.log"
  done
done
