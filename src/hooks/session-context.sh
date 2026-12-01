#!/usr/bin/env sh

set -eu
node "$(cd "$(dirname "$0")" && pwd)/session-context.mjs"
