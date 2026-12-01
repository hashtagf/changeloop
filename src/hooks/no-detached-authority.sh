#!/usr/bin/env sh
set -eu
node "$(cd "$(dirname "$0")" && pwd)/no-detached-authority.mjs"
