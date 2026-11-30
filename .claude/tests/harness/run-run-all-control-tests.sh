#!/usr/bin/env sh
set -eu

HERE="$(cd "$(dirname "$0")" && pwd)"
RUN_ALL="$HERE/../run-all.sh"
WORK="$(mktemp -d)"
parent=""

cleanup() {
  [ -n "$parent" ] && kill -KILL "$parent" 2>/dev/null || true
  rm -rf "$WORK"
}
trap cleanup EXIT HUP INT TERM

sh -c 'sleep 60 & echo "$!" > "$1"; wait' sh "$WORK/child.pid" 2>/dev/null &
parent=$!
tries=0
while [ ! -s "$WORK/child.pid" ] && [ "$tries" -lt 50 ]; do
  sleep 0.02
  tries=$((tries + 1))
done
[ -s "$WORK/child.pid" ] || { echo "FAIL: child PID was not recorded"; exit 1; }
child="$(cat "$WORK/child.pid")"

sh "$RUN_ALL" --kill-tree "$parent"
wait "$parent" 2>/dev/null || true
parent=""

# kill -0 also succeeds for a zombie, and when the TERMed parent dies before
# reaping, the dead child reparents to pid 1 — which containers often never
# reap. Only a non-Z state means kill_tree actually left it running.
child_running() {
  _state="$(ps -o state= -p "$1" 2>/dev/null | tr -d ' ')"
  [ -n "$_state" ] && [ "$_state" != "Z" ]
}
tries=0
while child_running "$child" && [ "$tries" -lt 50 ]; do
  sleep 0.02
  tries=$((tries + 1))
done
if child_running "$child"; then
  echo "FAIL: run-all left a descendant process alive"
  exit 1
fi

repository="$WORK/repository"
mkdir -p "$repository"
git -C "$repository" init -q
git -C "$repository" config user.email test@example.invalid
git -C "$repository" config user.name "Foundation Test"
printf 'tracked\n' > "$repository/tracked.txt"
git -C "$repository" add tracked.txt
git -C "$repository" commit -qm baseline
git -C "$repository" status --porcelain=v1 --untracked-files=all > "$WORK/baseline.status"

sh "$RUN_ALL" --assert-repository-unchanged "$repository" "$WORK/baseline.status"
printf 'residue\n' > "$repository/generated.txt"
if sh "$RUN_ALL" --assert-repository-unchanged \
  "$repository" "$WORK/baseline.status" > "$WORK/residue.out" 2>&1
then
  echo "FAIL: run-all accepted repository residue"
  exit 1
fi
grep -q 'repository residue detected' "$WORK/residue.out" || {
  echo "FAIL: repository residue failure was not actionable"
  exit 1
}
grep -q 'generated.txt' "$WORK/residue.out" || {
  echo "FAIL: repository residue failure did not name the leaked path"
  exit 1
}

affected_first="$(FOUNDATION_CHANGED_FILES='.claude/tests/affected-suite-selector.mjs' \
  sh "$RUN_ALL" --affected --list)"
list_first="$(FOUNDATION_CHANGED_FILES='.claude/tests/affected-suite-selector.mjs' \
  sh "$RUN_ALL" --list --affected)"
[ "$affected_first" = "$list_first" ] || {
  echo "FAIL: --affected and --list depend on argument order"
  exit 1
}
printf '%s\n' "$affected_first" | grep -qFx 'affected test selection' || {
  echo "FAIL: --affected --list did not select the changed suite"
  exit 1
}

no_changes="$(FOUNDATION_CHANGED_FILES='' sh "$RUN_ALL" --affected 2>&1)"
printf '%s\n' "$no_changes" | grep -q 'ALL SUITES PASS (0 suites,' || {
  echo "FAIL: no-change affected run did not report zero suites"
  exit 1
}

missing_dependencies="$WORK/missing-dependencies/.claude/tests"
mkdir -p "$missing_dependencies"
cp "$RUN_ALL" "$missing_dependencies/run-all.sh"
git -C "$WORK/missing-dependencies" init -q
if sh "$missing_dependencies/run-all.sh" --full > "$WORK/missing-dependencies.out" 2>&1; then
  echo "FAIL: full runner accepted missing benchmark dependencies"
  exit 1
fi
grep -q 'test setup incomplete: c8 is missing' "$WORK/missing-dependencies.out" || {
  echo "FAIL: missing dependency did not fail during setup"
  exit 1
}
if grep -q '^=== ' "$WORK/missing-dependencies.out"; then
  echo "FAIL: runner launched suites before checking dependencies"
  exit 1
fi
sh "$missing_dependencies/run-all.sh" --full --list > "$WORK/missing-dependencies-list.out"
grep -q 'openspec native benchmark' "$WORK/missing-dependencies-list.out" || {
  echo "FAIL: listing suites unexpectedly needs benchmark dependencies"
  exit 1
}

# A suite run alone from an agent shell must not inherit the host session's
# project, identity, or guardrail mode; the shared assertion library drops
# them and keeps runner controls.
host_env="$(CLAUDE_PROJECT_DIR=/host CLAUDE_FOUNDATION_PROJECT=/host PI_SESSION_FILE=/host/session.jsonl \
  FOUNDATION_HOST=pi FOUNDATION_SESSION_ID=host FOUNDATION_GUARDRAIL_MODE=block \
  FOUNDATION_MAIN_IDENTITY=pi-main-session FOUNDATION_HOST_COMMAND=build \
  FOUNDATION_MULTI_REPOSITORY_SHARD=profile \
  sh -c '. "$1"; env' sh "$HERE/../lib/assert.sh")"
if printf '%s\n' "$host_env" | grep -E '^(CLAUDE_PROJECT_DIR|CLAUDE_FOUNDATION_PROJECT|PI_SESSION_FILE|FOUNDATION_(HOST|SESSION_ID|GUARDRAIL_MODE|MAIN_IDENTITY|HOST_COMMAND))='; then
  echo "FAIL: the shared test library kept host session variables"; exit 1
fi
printf '%s\n' "$host_env" | grep -qx 'FOUNDATION_MULTI_REPOSITORY_SHARD=profile' || {
  echo "FAIL: the shared test library dropped a runner control"; exit 1; }

# Real-model guard: a suite that calls a host model CLI fails and is named;
# readiness probes get a deterministic "not logged in"; a suite's own fake CLI
# earlier on PATH still wins. Run through a copy of run-all whose table holds
# only these rows, with real-looking `claude`/`codex` on the caller's PATH.
guarded="$WORK/model-guard"
mkdir -p "$guarded/.claude/tests" "$WORK/host-bin" "$WORK/own-bin"
awk '
  /^  cat <<.TABLE.$/ { print; print "calls claude print|claude -p hello"; print "calls codex exec|codex exec hi"; print "probes readiness|claude auth status --json | grep -q loggedIn.:false && ! codex login status >/dev/null"; print "own fake cli|PATH=\"$OWN_BIN:$PATH\" claude -p hello"; skip = 1; next }
  skip && /^TABLE$/ { skip = 0 }
  !skip { print }
' "$RUN_ALL" > "$guarded/.claude/tests/run-all.sh"
for cli in claude codex; do
  printf '#!/bin/sh\necho REAL >> "%s/real-calls"\n' "$WORK" > "$WORK/host-bin/$cli"
  chmod +x "$WORK/host-bin/$cli"
done
printf '#!/bin/sh\necho own-fake\n' > "$WORK/own-bin/claude"
chmod +x "$WORK/own-bin/claude"
git -C "$guarded" init -q
if OWN_BIN="$WORK/own-bin" PATH="$WORK/host-bin:$PATH" FOUNDATION_TEST_JOBS=2 \
  sh "$guarded/.claude/tests/run-all.sh" > "$WORK/model-guard.out" 2>&1; then
  echo "FAIL: run-all accepted a suite that called a model CLI"; exit 1
fi
[ ! -e "$WORK/real-calls" ] || {
  echo "FAIL: a suite reached the host's real model CLI"; exit 1; }
for label in 'calls claude print' 'calls codex exec'; do
  grep -qF "real-model guard: suite \"$label\" invoked a real model CLI" "$WORK/model-guard.out" || {
    echo "FAIL: the guard did not name suite: $label"; cat "$WORK/model-guard.out"; exit 1; }
  grep -qFx "  ✗ $label" "$WORK/model-guard.out" || {
    echo "FAIL: run-all did not fail suite: $label"; exit 1; }
done
grep -qF '  claude -p hello' "$WORK/model-guard.out" || {
  echo "FAIL: the guard did not show the refused invocation"; exit 1; }
for label in 'probes readiness' 'own fake cli'; do
  grep -qFx "✓ $label" "$WORK/model-guard.out" || {
    echo "FAIL: the guard failed legitimate suite: $label"; cat "$WORK/model-guard.out"; exit 1; }
done

# A suite run by run-all never sees the live Pi session (telemetry sync would
# import its newest entries into fixtures while the user keeps typing).
isolated="$WORK/pi-isolation"
mkdir -p "$isolated/.claude/tests"
awk '
  /^  cat <<.TABLE.$/ { print; print "no pi session|test -z \"${PI_SESSION_FILE:-}\""; skip = 1; next }
  skip && /^TABLE$/ { skip = 0 }
  !skip { print }
' "$RUN_ALL" > "$isolated/.claude/tests/run-all.sh"
git -C "$isolated" init -q
PI_SESSION_FILE=/host/session.jsonl sh "$isolated/.claude/tests/run-all.sh" > "$WORK/pi-isolation.out" 2>&1 || {
  echo "FAIL: a suite run by run-all saw PI_SESSION_FILE"; cat "$WORK/pi-isolation.out"; exit 1; }

# The watchdog's limits and its timeout reporting are checked as structured
# node:test cases, which is also the report Prove reads from this script.
node --test "$HERE/../../harness/tests/run-all-timeout.test.mjs"

echo "run-all process control: PASS"
