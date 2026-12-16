#!/bin/bash
# Once a minute, start anything from run/start.sh that is no longer running.
# A recorder exits when its exchange connection resets; without this it stays down.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
while :; do
  sleep 60
  bash "$ROOT/run/start.sh" 2>&1 | grep '^started:' | while read -r line; do
    echo "$(date -u +%FT%TZ) re$line" >> "$ROOT/logs/watch.log"
  done
done
