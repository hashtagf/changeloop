#!/usr/bin/env sh
# run-all's suite selection: the default, quick, full, and release tiers, the
# SLOW/EARLY/MUTATION tables, changed-file promotion, the release-only
# sentinel, and CI shards. Split from run-run-all-control-tests.sh so the two
# halves of the former longest suite run in parallel in the gate.
set -eu

HERE="$(cd "$(dirname "$0")" && pwd)"
RUN_ALL="$HERE/../run-all.sh"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT HUP INT TERM

# Two tiers. The default is the fast local gate: it keeps ordinary suites and
# drops the slow tier and the exclusive benchmark; `--quick` is the same gate.
# `--full` (CI) owns every non-release row, and `--release` adds the sentinel.
# An empty change set keeps the default list independent of the working tree.
FOUNDATION_CHANGED_FILES= sh "$HERE/../run-all.sh" --list > "$WORK/default-list.out"
FOUNDATION_CHANGED_FILES= sh "$HERE/../run-all.sh" --quick --list > "$WORK/quick-list.out"
sh "$HERE/../run-all.sh" --full --list > "$WORK/full-list.out"
sh "$HERE/../run-all.sh" --release --list > "$WORK/release-list.out"
cmp -s "$WORK/default-list.out" "$WORK/quick-list.out" || {
  echo "FAIL: --quick is not the default gate"; exit 1; }
for label in 'runtime syntax' 'run-all process control' 'land surface mutation'; do
  grep -qFx "$label" "$WORK/default-list.out" || {
    echo "FAIL: the default gate dropped ordinary suite: $label"; exit 1; }
done
for label in 'installer smoke' 'harness contracts (topology planning)' \
  'pull request delivery' 'evidence binding mutation' 'openspec native benchmark'; do
  grep -qFx "$label" "$WORK/full-list.out" || {
    echo "FAIL: full list is missing: $label"; exit 1; }
  if grep -qFx "$label" "$WORK/default-list.out"; then
    echo "FAIL: the default gate kept slow suite: $label"; exit 1
  fi
done
# The default gate is exactly the full gate minus the slow tier and exclusive rows.
grep -vxF -f "$WORK/default-list.out" "$WORK/full-list.out" > "$WORK/slow-only.out" || true
[ "$(wc -l < "$WORK/default-list.out" | tr -d ' ')" -gt 200 ] || {
  echo "FAIL: the default gate lost ordinary suites"; exit 1; }
[ "$(wc -l < "$WORK/slow-only.out" | tr -d ' ')" -lt 40 ] || {
  echo "FAIL: the slow tier grew past its budget"; exit 1; }
grep -vxF -f "$WORK/full-list.out" "$WORK/default-list.out" > "$WORK/default-extra.out" || true
[ ! -s "$WORK/default-extra.out" ] || {
  echo "FAIL: the default gate runs suites the full gate does not"; exit 1; }
# Every SLOW and EARLY name is a registered row (a typo would silently move a
# slow suite into the default gate or lose its early start), and EARLY rows
# stay in the default gate.
for tier in SLOW EARLY MUTATION; do
  awk -v tier="$tier" '
    index($0, tier "=\047") == 1 { on = 1; sub(/^[A-Z_]+=\047/, "") }
    on { line = $0; done = sub(/\047$/, "", line); print line; if (done) exit }
  ' "$RUN_ALL" > "$WORK/tier-$tier.out"
  [ -s "$WORK/tier-$tier.out" ] || { echo "FAIL: could not read $tier"; exit 1; }
  while IFS= read -r label; do
    grep -qFx -- "$label" "$WORK/full-list.out" || {
      echo "FAIL: $tier names an unregistered suite: $label"; exit 1; }
  done < "$WORK/tier-$tier.out"
done
while IFS= read -r label; do
  grep -qFx -- "$label" "$WORK/default-list.out" || {
    echo "FAIL: EARLY suite is not in the default gate: $label"; exit 1; }
done < "$WORK/tier-EARLY.out"
# The test lane (`--skip-mutation`) is the default gate minus exactly the
# MUTATION rows, which stay in the default gate and which
# `--mutation-commands` prints for the automated-mutation lane.
FOUNDATION_CHANGED_FILES= sh "$RUN_ALL" --skip-mutation --list > "$WORK/skip-mutation-list.out"
grep -vxF -f "$WORK/skip-mutation-list.out" "$WORK/default-list.out" > "$WORK/skipped.out" || true
sort "$WORK/skipped.out" > "$WORK/skipped-sorted.out"
sort "$WORK/tier-MUTATION.out" > "$WORK/mutation-sorted.out"
cmp -s "$WORK/skipped-sorted.out" "$WORK/mutation-sorted.out" || {
  echo "FAIL: --skip-mutation did not drop exactly the MUTATION suites"; exit 1; }
grep -vxF -f "$WORK/default-list.out" "$WORK/skip-mutation-list.out" > "$WORK/skip-extra.out" || true
[ ! -s "$WORK/skip-extra.out" ] || { echo "FAIL: --skip-mutation added suites"; exit 1; }
while IFS= read -r label; do
  grep -qFx -- "$label" "$WORK/default-list.out" || {
    echo "FAIL: MUTATION suite is not in the default gate: $label"; exit 1; }
done < "$WORK/tier-MUTATION.out"
sh "$RUN_ALL" --mutation-commands | sed 's/|.*//' | sort > "$WORK/mutation-commands.out"
cmp -s "$WORK/mutation-commands.out" "$WORK/mutation-sorted.out" || {
  echo "FAIL: --mutation-commands does not print the MUTATION rows"; exit 1; }
# A suite child never asks the selector: only the top-level run reports the
# suites a changed file promotes.
mkdir "$WORK/child-work"
FOUNDATION_CHANGED_FILES='src/harness/runtime/workflow/draft/semantic-draft-templates.mjs' \
  sh "$RUN_ALL" --suite 9999 "$WORK/child-work" > /dev/null 2> "$WORK/child.err"
if grep -q 'default gate: also running' "$WORK/child.err"; then
  echo "FAIL: a suite child recomputed the promoted suites"; exit 1
fi
# A file only a slow suite checks locally promotes that suite into the default
# gate (printed CLI output and the installer smoke); other edits do not.
promoted="$(FOUNDATION_CHANGED_FILES='src/harness/runtime/workflow/draft/semantic-draft-templates.mjs' \
  sh "$RUN_ALL" --list 2>/dev/null)"
printf '%s\n' "$promoted" | grep -qFx 'installer smoke' || {
  echo "FAIL: a CLI output edit did not promote the installer smoke into the default gate"; exit 1; }
unpromoted="$(FOUNDATION_CHANGED_FILES='README.md' sh "$RUN_ALL" --list 2>/dev/null)"
if printf '%s\n' "$unpromoted" | grep -qFx 'installer smoke'; then
  echo "FAIL: an unrelated edit promoted the installer smoke"; exit 1
fi
slow_affected="$(FOUNDATION_CHANGED_FILES='src/tests/harness/run-installer-tests.sh' \
  sh "$RUN_ALL" --affected --list)"
printf '%s\n' "$slow_affected" | grep -qFx 'installer smoke' || {
  echo "FAIL: --affected did not select a slow suite for its own edit"; exit 1; }

# The sentinel reruns the whole workload suite: `--release` owns it, the full
# and default gates leave it out, and a benchmark edit still selects it.
for list in full default; do
  if grep -qFx 'openspec native sentinel' "$WORK/$list-list.out"; then
    echo "FAIL: the $list gate kept the release-only sentinel"; exit 1
  fi
done
grep -qFx 'openspec native sentinel' "$WORK/release-list.out" || {
  echo "FAIL: --release dropped the sentinel"; exit 1; }
if grep -vFx 'openspec native sentinel' "$WORK/release-list.out" |
  cmp -s - "$WORK/full-list.out"; then :; else
  echo "FAIL: --release is not the full gate plus the sentinel"; exit 1
fi
# A release whose commit has a green --full CI run reruns only the rest.
[ "$(sh "$RUN_ALL" --release-only --list)" = 'openspec native sentinel' ] || {
  echo "FAIL: --release-only is not exactly the release-only rows"; exit 1; }
bench_affected="$(FOUNDATION_CHANGED_FILES='src/tests/bench/openspec-native/sentinel.mjs' \
  sh "$RUN_ALL" --affected --list)"
printf '%s\n' "$bench_affected" | grep -qFx 'openspec native sentinel' || {
  echo "FAIL: --affected did not select the sentinel for a benchmark edit"; exit 1; }

# `--shard K/N` splits a selection into N disjoint slices whose union is the
# unsliced set, so CI's parallel jobs together run exactly the --full gate.
sh "$RUN_ALL" --list --full | sort > "$WORK/full.list"
: > "$WORK/shards.list"
for k in 1 2 3 4; do
  sh "$RUN_ALL" --list --full --shard "$k/4" > "$WORK/shard-$k.list"
  [ -s "$WORK/shard-$k.list" ] || { echo "FAIL: shard $k/4 is empty"; exit 1; }
  cat "$WORK/shard-$k.list" >> "$WORK/shards.list"
done
[ -z "$(sort "$WORK/shards.list" | uniq -d)" ] || {
  echo "FAIL: a suite runs in more than one shard"; sort "$WORK/shards.list" | uniq -d; exit 1; }
sort "$WORK/shards.list" | cmp -s - "$WORK/full.list" || {
  echo "FAIL: the shards together are not the --full selection"; exit 1; }
# Longest recorded suites are dealt first, each to the least-loaded slice, so
# the four longest land in four different slices.
top4="$(head -n 4 "$HERE/../suite-durations.tsv" | cut -f2)"
for k in 1 2 3 4; do
  printf '%s\n' "$top4" | grep -c -Fx -f - "$WORK/shard-$k.list" | grep -qx 1 || {
    echo "FAIL: shard $k/4 does not hold exactly one of the four longest suites"; exit 1; }
done
# CI runs eight slices (workflow-tests.yml); they too are disjoint and complete.
: > "$WORK/shards8.list"
for k in 1 2 3 4 5 6 7 8; do sh "$RUN_ALL" --list --full --shard "$k/8" >> "$WORK/shards8.list"; done
sort "$WORK/shards8.list" | cmp -s - "$WORK/full.list" || { echo "FAIL: eight shards are not the --full selection"; exit 1; }
grep -q '\-\-shard ${{ matrix.shard }}/8' "$HERE/../../../.github/workflows/workflow-tests.yml" &&
  grep -q 'shard: \[1, 2, 3, 4, 5, 6, 7, 8\]' "$HERE/../../../.github/workflows/workflow-tests.yml" || {
  echo "FAIL: CI does not run the eight --shard K/8 slices"; exit 1; }
for bad in 0/4 5/4 x/4 4; do
  if sh "$RUN_ALL" --list --full --shard "$bad" > /dev/null 2>&1; then
    echo "FAIL: run-all accepted --shard $bad"; exit 1
  fi
done

# Tier membership is an exact-line match done in the shell (no grep per check):
# a label that only prefixes another is not a member.
eval "$(sed -n '/^NL=/{N;p;}' "$RUN_ALL")"
named_in "lint ratchet${NL}lint rules" "lint rules" || { echo "FAIL: named_in missed an exact label"; exit 1; }
if named_in "lint ratchet${NL}lint rules" "lint"; then echo "FAIL: named_in matched a label prefix"; exit 1; fi
if named_in "lint ratchet" "ratchet"; then echo "FAIL: named_in matched a label suffix"; exit 1; fi

echo "run-all suite selection: PASS"
