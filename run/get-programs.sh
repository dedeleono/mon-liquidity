#!/bin/bash
# Download the monte programs built by the newest successful "Build monte" run into ./bin.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; REPO="dedeleono/mon-liquidity"
id="$(gh run list -R "$REPO" -w build-monte.yml -s success -L 1 --json databaseId --jq '.[0].databaseId')"
[ -n "$id" ] && [ "$id" != null ] || { echo "no successful build yet" >&2; exit 1; }
rm -rf "$ROOT/bin.new"; gh run download "$id" -R "$REPO" -n monte-macos-arm64 -D "$ROOT/bin.new"
chmod +x "$ROOT"/bin.new/*_recorder "$ROOT"/bin.new/live_viewer "$ROOT"/bin.new/signal_sampling "$ROOT"/bin.new/feed_replay
rm -rf "$ROOT/bin"; mv "$ROOT/bin.new" "$ROOT/bin"
echo "programs from build $id, monte commit $(cat "$ROOT/bin/MONTE_COMMIT")"; ls "$ROOT/bin"
