#!/bin/bash
# Run hourly.sh two minutes after every full hour (recording files close on the hour).
#
# It looks at the clock every 30 seconds instead of sleeping until the next hour:
# a long sleep does not count the time the computer itself was asleep, so after a
# night with the lid closed the run would come hours late.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
now=$(date +%s); last=$(( (now - 120) / 3600 ))   # the run for this hour is taken as done
while :; do
  sleep 30
  now=$(date +%s); hour=$(( (now - 120) / 3600 ))
  if [ "$hour" != "$last" ]; then
    last=$hour
    bash "$ROOT/run/hourly.sh" >> "$ROOT/logs/hourly.log" 2>&1
  fi
done
