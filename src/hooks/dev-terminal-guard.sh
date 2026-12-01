#!/usr/bin/env sh
set -eu
node "$(cd "$(dirname "$0")" && pwd)/dev-terminal-guard.mjs"
