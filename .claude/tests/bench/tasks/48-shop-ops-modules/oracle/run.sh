#!/usr/bin/env sh
# Hidden oracle for 48-shop-ops-modules. Usage: sh run.sh <sandbox-dir>
# check.mjs copies the sandbox without harness state and prints one JSON verdict.
set -eu
dir="$(cd "$(dirname "$0")" && pwd)"
[ -d "${1:-}" ] || { echo '{"error":"usage: run.sh <sandbox-dir>"}'; exit 2; }
verdict="$(node "$dir/check.mjs" "$1" "$dir/../seed" 2>/dev/null | tail -n 1 || true)"
case "$verdict" in
  '{"results"'*) echo "$verdict" ;;
  *) echo '{"results":{"CASE_ORACLE_COMPLETED":"fail"},"score":0,"max":1,"verdict":"fail"}' ;;
esac
