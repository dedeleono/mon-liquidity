#!/bin/bash
# Run hourly.sh two minutes after every full hour (recording files close on the hour).
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
while :; do
  now=$(date +%s); next=$(( (now / 3600 + 1) * 3600 + 120 ))
  sleep $(( next - now ))
  bash "$ROOT/run/hourly.sh" >> "$ROOT/logs/hourly.log" 2>&1
done
