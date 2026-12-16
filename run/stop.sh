#!/bin/bash
# Stop everything run/start.sh started. Recorders get a normal stop signal so they close their files.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; PIDS="$ROOT/logs/pids"
# the watcher goes first, so it cannot start anything back up
[ -f "$PIDS/watch.pid" ] && { kill "$(cat "$PIDS/watch.pid")" 2>/dev/null && echo "stopped: watch"; rm -f "$PIDS/watch.pid"; }
for f in "$PIDS"/*.pid; do
  [ -f "$f" ] || continue
  name="$(basename "$f" .pid)"; [ "$name" = nats ] && continue
  kill "$(cat "$f")" 2>/dev/null && echo "stopped: $name"; rm -f "$f"
done
# the message server goes last, so recorders can finish publishing
[ -f "$PIDS/nats.pid" ] && { kill "$(cat "$PIDS/nats.pid")" 2>/dev/null && echo "stopped: nats"; rm -f "$PIDS/nats.pid"; }
