#!/usr/bin/env sh
# Deterministic verification for the OpenSpec-native harness.
#
# Suites run concurrently. Every suite builds its own fixture under `mktemp -d`
# and touches nothing in this repository, so nothing orders them — running them
# one at a time spent most of the wall clock with the machine idle.
#
# Mutation suites inject faults only into private source fixtures. They can run
# in the shared pool without exposing another suite—or the checkout—to a mutant.
#
# Output is buffered per suite and replayed in table order, so a parallel run
# reads exactly like a serial one and stays diffable. `FOUNDATION_TEST_JOBS`
# overrides the pool size; 1 restores fully serial execution.

set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"

# Mirror CI, which puts the pinned workflow tools (openspec, c8) on PATH; the
# suites otherwise depend on whatever the calling shell happens to export.
if [ -d "$ROOT/node_modules/.bin" ]; then
  PATH="$ROOT/node_modules/.bin:$PATH"
  export PATH
fi

# Host adapters export the interactive session's identity, project, host,
# and guardrail mode into agent shells (Claude's session hook, the Pi
# extension). Suites inherit them, and the runtime and hooks then act on the
# caller's project and policy instead of their fixtures. Deterministic suites
# must never see them; only the runner's own controls survive.
for _host_var in $(env | sed -n 's/^\(FOUNDATION_[A-Z0-9_]*\)=.*/\1/p'); do
  case "$_host_var" in
    # RUN_ALL_TIER survives each --suite child; QUALITY_CHANGED_FILES feeds --affected below;
    # COVERAGE_SPLIT (CI) hands the coverage suite to the parallel coverage jobs.
    FOUNDATION_TEST_JOBS|FOUNDATION_SUITE_TIMEOUT_SECONDS|FOUNDATION_TIMEOUT_RETRY|FOUNDATION_CHANGED_FILES|FOUNDATION_TEST_BASE|FOUNDATION_RUN_ALL_TIER|FOUNDATION_QUALITY_CHANGED_FILES|FOUNDATION_COVERAGE_SPLIT) ;;
    *) unset "$_host_var" ;;
  esac
done
# PI_SESSION_FILE names the live Pi session, which telemetry sync would import.
unset CLAUDE_FOUNDATION_PROJECT CLAUDE_PROJECT_DIR PI_SESSION_FILE _host_var
# Read-only `git status` in the suites (the residue check, fixture snapshots)
# otherwise takes the checkout's index.lock to refresh it, and a commit made
# while the gate runs failed with "index.lock: File exists".
GIT_OPTIONAL_LOCKS=0
export GIT_OPTIONAL_LOCKS

# Selection has two deterministic tiers. No flag runs the fast local gate:
# every row except SLOW, exclusive, and RELEASE_ONLY rows (`--quick` is the
# same gate under its older name). `--full` runs every row except RELEASE_ONLY
# and is what CI runs on every push and pull request; `--release` adds the
# RELEASE_ONLY rows, and `--release-only` runs just those (a release whose
# commit already has a green `--full` CI run). `--affected` runs what the
# selector picks for changed files, slow rows included.
selection_mode="fast"
list_mode=0
skip_mutation=0
mutation_commands=0
shard=""
while [ "$#" -gt 0 ]; do
  case "$1" in
    --shard)
      shard="${2:-}"; shift; [ "$#" -gt 0 ] && shift
      case "$shard" in
        [1-9]/[1-9]|[1-9]/[1-9][0-9]|[1-9][0-9]/[1-9][0-9]) ;;
        *) echo "--shard requires K/N (for example 2/4)" >&2; exit 2 ;;
      esac
      [ "${shard%/*}" -le "${shard#*/}" ] || { echo "--shard K/N needs K <= N" >&2; exit 2; }
      ;;
    --affected) selection_mode="affected"; shift ;;
    --quick) selection_mode="fast"; shift ;;
    --full) selection_mode="full"; shift ;;
    --release) selection_mode="release"; shift ;;
    --release-only) selection_mode="release-only"; shift ;;
    --list) list_mode=1; shift ;;
    # The repository's test lane: the selected tier without the MUTATION rows,
    # which the automated-mutation lane runs (scripts/quality/repository-mutation.mjs).
    --skip-mutation) skip_mutation=1; shift ;;
    --mutation-commands) mutation_commands=1; shift ;;
    # Prove's affected run: a cross-cutting edit selects its wiring suites and
    # what names it, not every suite; the full suite runs once before Land.
    --defer-cross-cutting) FOUNDATION_DEFER_CROSS_CUTTING=1; export FOUNDATION_DEFER_CROSS_CUTTING; shift ;;
    *) break ;;
  esac
done

# --affected selects from a harness lane's change paths (git sees nothing in a
# fresh change workspace); the full gate's promotion keeps reading git.
[ "$selection_mode" = "affected" ] && [ -z "${FOUNDATION_CHANGED_FILES+set}" ] && [ -n "${FOUNDATION_QUALITY_CHANGED_FILES:-}" ] &&
  export FOUNDATION_CHANGED_FILES="$FOUNDATION_QUALITY_CHANGED_FILES"
unset FOUNDATION_QUALITY_CHANGED_FILES

# The slow tier: real-Git end-to-end, mutation, installer, and topology suites,
# each over a minute (several over five) on a loaded machine, roughly slowest
# first. The default gate leaves them out so it stays within about three
# minutes; `--full` (CI) and `--release` run them, and `--affected` still
# selects one when its owned files change. When they run, the pool starts them
# first so none stretches the tail of the run.
SLOW='harness contracts (topology planning)
harness contracts (topology siblings)
concurrent repositories seam
installer smoke
apply conflict
proof loop end to end
pull request delivery
land carry and undo
agent evals
upgrade compatibility
upgrade from 3.7.0
upgrade from 3.7.0 (legacy review)
target drift mutation
landed carry sync seam
harness reliability gaps
evidence binding mutation
concurrent changes seam
change loop seams
review overlap seam
feedback review
harness contracts (change policy)
rapid fast path seam
polyglot lifecycle seam
harness contracts (sandbox land)
command registry
installed repository recovery
base-move rebind
archive telemetry
target drift
feedback isolation
benchmark workload oracles
harness coverage ratchet'

# The longest suites of the default tier (about a minute each on a loaded
# machine), slowest first. They stay in the default gate; the pool only starts
# them right after any SLOW rows so none begins late and sets the wall time.
EARLY='risk-tiered review contract
harness contracts (evidence lifecycle)
architecture boundaries
sandbox data-loss guards
lifecycle safety mutation
spec sync land gate
context budgets
advance lifecycle outcomes
harness time seam
run-all process control
run-all suite selection
land surface mutation
Pi host adapter
harness contracts (evidence recovery)
harness contracts (evidence execution)
repository delivery saga
phase mutation guard
semantic acceptance seam
large change packets
openspec benchmark matrix
harness contracts (evidence telemetry)
harness contracts (evidence review)
root sandbox repository projection
change phase target edits
quality tooling
consumer quality runtime
workspace surface
stale recovery hints
harness contracts (topology setup)
branch warning
lint ratchet
lint rules'

# Release-only suites: the default and `--full` gates leave them out and `--release`
# adds them. The sentinel reruns the whole frozen workload suite alone after the
# pool (about six minutes), and only benchmark edits can change its result, so
# `--affected` still selects it for those edits and the release workflow and CI
# run `--release`.
RELEASE_ONLY='openspec native sentinel'

# Semantic mutation suites of the default tier. `--skip-mutation` leaves them
# out and `--mutation-commands` prints their rows for the repository's
# automated-mutation quality lane. `phase mutation guard` tests a hook, not
# mutants, so it is not one of them.
MUTATION='land surface mutation
lifecycle safety mutation
shipping boundary mutation
risk-tiered review mutation'

# label|command — `!` prefixes a label that must run with the repository to
# itself. Commands are expanded by the child with $HERE and $ROOT in scope.
#
# The pool starts the suites named in SLOW, then EARLY, before the rest, so a slow
# suite never starts late and leaves a long tail. Replay order below follows
# this table, so the printed report order is unaffected.
suites() {
  cat <<'TABLE'
evidence binding mutation|sh "$HERE/harness/run-evidence-binding-mutation.sh"
target drift mutation|sh "$HERE/harness/run-target-drift-mutation.sh"
land surface mutation|sh "$HERE/harness/run-land-surface-mutation.sh"
lifecycle safety mutation|node "$HERE/harness/run-lifecycle-safety-mutation.mjs"
shipping boundary mutation|node "$ROOT/scripts/quality/run-shipping-semantic-mutation.mjs"
harness contracts (evidence recovery)|sh "$HERE/harness/run-harness-tests.sh" evidence-proof-a2-recovery
harness contracts (evidence telemetry)|sh "$HERE/harness/run-harness-tests.sh" evidence-proof-c-telemetry
harness contracts (evidence execution)|sh "$HERE/harness/run-harness-tests.sh" evidence-proof-b-execution
harness contracts (evidence lifecycle)|sh "$HERE/harness/run-harness-tests.sh" evidence-proof-a1-core
harness contracts (evidence review)|sh "$HERE/harness/run-harness-tests.sh" evidence-proof-a2-review
harness contracts (evidence binding)|sh "$HERE/harness/run-harness-tests.sh" evidence-proof-b-binding
harness contracts (evidence CI)|sh "$HERE/harness/run-harness-tests.sh" evidence-proof-a1-ci
harness contracts (evidence browser)|sh "$HERE/harness/run-harness-tests.sh" evidence-proof-c-browser
harness contracts (evidence cache)|sh "$HERE/harness/run-harness-tests.sh" evidence-proof-a2-cache
harness contracts (evidence waiver)|sh "$HERE/harness/run-harness-tests.sh" evidence-proof-c-waive
harness contracts (evidence service)|sh "$HERE/harness/run-harness-tests.sh" evidence-proof-b-service
change loop seams|sh "$HERE/harness/run-changeloop-seam-tests.sh"
feedback review|sh "$HERE/harness/run-feedback-review-tests.sh"
installer smoke|sh "$HERE/harness/run-installer-tests.sh" && sh "$HERE/harness/run-installer-host-tests.sh"
cli root resolution|node --test "$HERE/harness/run-cli-root-resolution-tests.mjs"
runtime root pin|node --test "$ROOT/src/harness/tests/project-root-pin.test.mjs"
host instruction contract|FOUNDATION_UPDATE_CHECK=0 node --test "$HERE/harness/run-host-instruction-tests.mjs"
Pi host adapter|FOUNDATION_UPDATE_CHECK=0 node --test "$ROOT/src/harness/tests/pi-extension.test.mjs" "$ROOT/src/harness/tests/pi-shared.test.mjs"
update advisory contract|sh "$HERE/harness/run-update-advisory-tests.sh"
harness contracts (sandbox land)|sh "$HERE/harness/run-harness-tests.sh" sandbox-land
harness contracts (change policy)|sh "$HERE/harness/run-harness-tests.sh" change-policy
harness contracts (topology planning)|sh "$HERE/harness/run-harness-tests.sh" multi-repository-profile planning-diagnostics
harness contracts (topology setup)|sh "$HERE/harness/run-harness-tests.sh" multi-repository-setup multi-repository-copy
harness contracts (topology siblings)|sh "$HERE/harness/run-harness-tests.sh" multi-repository-sibling
feedback isolation|sh "$HERE/harness/run-feedback-isolation-tests.sh"
spec sync land gate|sh "$HERE/harness/run-specsync-gate-tests.sh"
apply conflict|node --test "$HERE/harness/run-apply-conflict-tests.mjs"
land carry and undo|node --test "$HERE/harness/run-land-carry-undo-tests.mjs"
archive telemetry|node --test "$HERE/harness/run-archive-telemetry-tests.mjs"
proof loop end to end|sh "$HERE/harness/run-proof-loop-tests.sh"
installed repository recovery|sh "$HERE/harness/run-installed-recovery-tests.sh"
proof service lifecycle|node "$HERE/harness/run-service-session-tests.mjs"
stale recovery hints|node --test "$HERE/harness/run-stale-recovery-tests.mjs"
blocking policy|node --test "$HERE/harness/run-blocking-policy-tests.mjs"
workspace surface|node "$HERE/harness/run-workspace-surface-tests.mjs"
target drift|sh "$HERE/harness/run-target-drift-tests.sh"
base-move rebind|sh "$HERE/harness/run-base-move-rebind-tests.sh"
base-move attempt reset|node --test "$ROOT/src/harness/tests/base-move-attempt-reset.test.mjs"
sandbox diff identity|node --test "$ROOT/src/harness/tests/sandbox-diff-identity.test.mjs"
post-land dependency install|node --test "$ROOT/src/harness/tests/post-land-install.test.mjs"
land ergonomics|node --test "$ROOT/src/harness/tests/landed-union-merge.test.mjs" "$ROOT/src/harness/tests/change-id-from-draft.test.mjs" "$ROOT/src/harness/tests/change-start-intent.test.mjs"
child-only Land ledger|node --test "$ROOT/src/harness/tests/child-only-ledger.test.mjs"
legacy Land saga refusal|node --test "$ROOT/src/harness/tests/legacy-land-saga.test.mjs"
authority request operation|node --test "$ROOT/src/harness/tests/authority-request-operation.test.mjs"
proof request summary|node --test "$ROOT/src/harness/tests/proof-request-summary.test.mjs"
proof execution boundaries|node --test "$ROOT/src/harness/tests/proof-execution-boundaries.test.mjs" "$ROOT/src/harness/tests/failure-digest.test.mjs"
durable decision metadata|node --test "$ROOT/src/harness/tests/durable-decision-metadata.test.mjs"
outline contract|node --test "$ROOT/src/harness/tests/outline-contract.test.mjs" "$ROOT/src/harness/tests/requirement-completeness.test.mjs" "$ROOT/src/harness/tests/uxui-intake.test.mjs"
required sections|node --test "$ROOT/src/harness/tests/required-sections.test.mjs"
new evidence capabilities|node --test "$ROOT/src/harness/tests/new-capabilities.test.mjs"
architecture fields|node --test "$ROOT/src/harness/tests/architecture-fields.test.mjs"
contract fields|node --test "$ROOT/src/harness/tests/contract-fields.test.mjs"
quality fields|node --test "$ROOT/src/harness/tests/quality-fields.test.mjs"
delivery fields|node --test "$ROOT/src/harness/tests/delivery-fields.test.mjs"
work type fields|node --test "$ROOT/src/harness/tests/work-type-fields.test.mjs"
process fields|node --test "$ROOT/src/harness/tests/process-fields.test.mjs"
archive appendices|node --test "$ROOT/src/harness/tests/archive-appendices.test.mjs" "$ROOT/src/harness/tests/archive-verification-record.test.mjs"
design render|node --test "$ROOT/src/harness/tests/design-render.test.mjs"
draft folder|node --test "$ROOT/src/harness/tests/draft-folder.test.mjs"
draft execution wiring|node --test "$ROOT/src/harness/tests/draft-execution-wiring.test.mjs"
carried unchanged|node --test "$ROOT/src/harness/tests/carried-unchanged.test.mjs"
reviewer config|node --test "$ROOT/src/harness/tests/reviewer-config.test.mjs"
claude review operation|node --test "$ROOT/src/harness/tests/claude-review-operation.test.mjs" "$ROOT/src/harness/tests/pi-reviewer.test.mjs"
review closure helpers|node --test "$ROOT/src/harness/tests/review-closure-helpers.test.mjs" "$ROOT/src/harness/tests/review-scenario-checklist.test.mjs" "$ROOT/src/harness/tests/review-scenario-escalation.test.mjs"
review dispatch helpers|node --test "$ROOT/src/harness/tests/review-dispatch-helpers.test.mjs"
review history recovery|node --test "$ROOT/src/harness/tests/review-history-recovery.test.mjs"
agent repository conflicts|node --test "$ROOT/src/harness/tests/agent-repository-conflicts.test.mjs"
lease acquisition helpers|node --test "$ROOT/src/harness/tests/lease-acquisition-helpers.test.mjs" "$ROOT/src/harness/tests/parallel-shared-workspace.test.mjs"
required providers|node --test "$ROOT/src/harness/tests/required-providers.test.mjs"
instruction recorder|node --test "$ROOT/src/harness/tests/instruction-recorder.test.mjs"
land journal recovery helpers|node --test "$ROOT/src/harness/tests/land-journal-recovery-helpers.test.mjs"
land grant|node --test "$ROOT/src/harness/tests/land-grant.test.mjs"
pull request delivery|node --test "$ROOT/src/harness/tests/pull-request-runtime.test.mjs" "$ROOT/src/harness/tests/pull-request-runtime-2.test.mjs"
delivery after-care status|node --test "$ROOT/src/harness/tests/delivery-status.test.mjs"
issue intake and pending decisions|node --test "$ROOT/src/harness/tests/investigation-issue.test.mjs" "$ROOT/src/harness/tests/pending-decisions.test.mjs" "$ROOT/src/harness/tests/review-follow-up-approval.test.mjs"
repository head|node --test "$ROOT/src/harness/tests/repository-head.test.mjs"
proof readiness value|node --test "$ROOT/src/harness/tests/proof-readiness-value.test.mjs"
provider claim scope|node --test "$ROOT/src/harness/tests/provider-claim-scope.test.mjs"
task check evidence|node --test "$ROOT/src/harness/tests/task-check-evidence.test.mjs"
composition wiring|node --test "$ROOT/src/harness/tests/composition-wiring.test.mjs"
test discrimination|node --test "$ROOT/src/harness/tests/test-discrimination.test.mjs" "$ROOT/src/harness/tests/test-discrimination-verdict.test.mjs"
benchmark evidence|node --test "$ROOT/src/harness/tests/benchmark-evidence.test.mjs"
outcomes and lessons|node --test "$ROOT/src/harness/tests/outcomes-lessons.test.mjs" "$ROOT/src/harness/tests/lesson-memory.test.mjs" "$ROOT/src/harness/tests/review-finding-checks.test.mjs" "$ROOT/src/harness/tests/outcomes-comparison.test.mjs" "$ROOT/src/harness/tests/improvement-proposals.test.mjs" "$ROOT/src/harness/tests/model-tiers.test.mjs" "$ROOT/src/harness/tests/context-query.test.mjs" "$ROOT/src/harness/tests/ttvo-breakdown.test.mjs"
scratch router|node --test "$ROOT/src/harness/tests/scratch-router.test.mjs"
approval package|node --test "$ROOT/src/harness/tests/approval-package.test.mjs"
spec review|node --test "$ROOT/src/harness/tests/spec-review.test.mjs"
spec review command|node --test "$ROOT/src/harness/tests/spec-review-command.test.mjs"
spec drift|node --test "$ROOT/src/harness/tests/spec-drift.test.mjs" "$ROOT/src/harness/tests/spec-drift-command.test.mjs"
change phase target edits|node --test "$ROOT/src/harness/tests/change-phase-target-edits.test.mjs"
node test force exit|node --test "$ROOT/src/harness/tests/node-test-force-exit.test.mjs"
provider timeout rerun|node --test "$ROOT/src/harness/tests/provider-timeout-rerun.test.mjs"
browser evidence precheck|node --test "$ROOT/src/harness/tests/browser-evidence-precheck.test.mjs"
toolchain packs|node --test "$ROOT/src/harness/tests/toolchain-packs.test.mjs"
quality module lanes|node --test "$ROOT/src/harness/tests/quality-module-lanes.test.mjs"
test gap discovery|node --test "$ROOT/src/harness/tests/test-gap-discovery.test.mjs"
scratch draft fields|node --test "$ROOT/src/harness/tests/scratch-draft-fields.test.mjs"
prototype checklist|node --test "$ROOT/src/harness/tests/prototype-checklist.test.mjs"
prototype sync|node --test "$ROOT/src/harness/tests/prototype-sync.test.mjs"
prototype binding|node --test "$ROOT/src/harness/tests/prototype-binding.test.mjs"
visual check|node --test "$ROOT/src/harness/tests/visual-review.test.mjs" "$ROOT/src/harness/tests/visual-repair.test.mjs" "$ROOT/src/harness/tests/visual-drift-decision.test.mjs" "$ROOT/src/harness/tests/visual-advisory.test.mjs" "$ROOT/src/harness/tests/visual-advisory-report.test.mjs" "$ROOT/src/harness/tests/visual-binding-record.test.mjs" "$ROOT/src/harness/tests/visual-binding-claims.test.mjs" "$ROOT/src/harness/tests/visual-binding-drift.test.mjs"
scratch nudges|node --test "$ROOT/src/harness/tests/scratch-nudges.test.mjs"
preview runtime|node --test "$ROOT/src/harness/tests/preview-runtime.test.mjs"
preview evidence|node --test "$ROOT/src/harness/tests/preview-evidence.test.mjs"
preview-only providers|node --test "$ROOT/src/harness/tests/preview-only-provider.test.mjs"
product handoff coverage|node --test "$ROOT/src/harness/tests/product-handoff.test.mjs"
product progress view|node --test "$ROOT/src/harness/tests/product-progress.test.mjs"
pm and ux skills|node --test "$ROOT/src/tests/docs/pm-ux-skills.test.mjs"
source references|node --test "$ROOT/src/tests/harness/source-references.test.mjs"
operation state|node --test "$ROOT/src/harness/tests/operation-state.test.mjs"
built-in accessibility check|node --test "$ROOT/src/harness/tests/accessibility-check.test.mjs"
built-in running-app check|node --test "$ROOT/src/harness/tests/app-smoke.test.mjs"
approval lanes|node --test "$ROOT/src/harness/tests/approval-lanes.test.mjs"
skill routing|node --test "$ROOT/src/harness/tests/skill-routing.test.mjs"
harness reliability gaps|sh "$HERE/harness/run-reliability-gap-tests.sh"
branch warning|node --test "$HERE/harness/run-branch-warning-tests.mjs"
packet scaling|sh "$HERE/harness/run-packet-scaling-tests.sh"
large change packets|sh "$HERE/harness/run-large-change-packet-tests.sh"
packet value|node "$ROOT/src/harness/tests/packet-value.test.mjs"
upgrade compatibility|sh "$HERE/harness/run-upgrade-compat-tests.sh"
upgrade from 3.7.0|sh "$HERE/harness/run-upgrade-from-3.7-tests.sh" default
upgrade from 3.7.0 (legacy review)|sh "$HERE/harness/run-upgrade-from-3.7-tests.sh" legacy
dashboard contracts|npm --prefix "$ROOT/dashboard" test
quality tooling|node --test "$ROOT"/scripts/quality/test/*.test.mjs
release lane results|node --test "$ROOT/scripts/release/test/lane-results.test.mjs" "$ROOT/scripts/release/test/ci-reuse.test.mjs" "$ROOT/scripts/release/test/preflight.test.mjs"
consumer quality protocols|node --test "$HERE/harness/run-quality-protocol-tests.mjs"
consumer quality policy|node --test "$HERE/harness/run-quality-policy-tests.mjs"
consumer quality discovery|node --test "$HERE/harness/run-quality-discovery-tests.mjs"
consumer quality runtime|node --test "$ROOT/src/harness/tests/quality-runtime.test.mjs" "$ROOT/src/harness/tests/quality-source-sandbox.test.mjs" "$ROOT/src/harness/tests/quality-preflight.test.mjs" "$ROOT/src/harness/tests/land-gate-prewarm.test.mjs" "$ROOT/src/harness/tests/affected-prove-full-land.test.mjs" "$ROOT/src/harness/tests/quality-baseline.test.mjs" "$ROOT/src/harness/tests/declared-paths.test.mjs" "$ROOT/src/harness/tests/flaky-lanes.test.mjs" "$ROOT/src/harness/tests/lane-reuse.test.mjs" "$ROOT/src/harness/tests/quality-outcome-cost.test.mjs" "$ROOT/src/harness/tests/lane-schedule.test.mjs"
consumer quality adapters|node --test "$ROOT/src/harness/tests/quality-adapters.test.mjs"
consumer findings ratchet|node --test "$ROOT/src/harness/tests/findings-ratchet.test.mjs"
pyramid readiness|node --test "$ROOT/src/harness/tests/pyramid-readiness.test.mjs" "$ROOT/src/harness/tests/readiness-truth.test.mjs"
codebase layer|node --test "$ROOT/src/harness/tests/codebase-floors.test.mjs" "$ROOT/src/harness/tests/codebase-golden.test.mjs" "$ROOT/src/harness/tests/invariant-properties.test.mjs" "$ROOT/src/harness/tests/codebase-discovery.test.mjs" "$ROOT/src/harness/tests/data-domains.test.mjs" "$ROOT/src/harness/tests/domain-declarations.test.mjs" "$ROOT/src/harness/tests/import-graph.test.mjs" "$ROOT/src/harness/tests/shared-sdk.test.mjs" "$ROOT/src/harness/tests/feature-ownership.test.mjs" "$ROOT/src/harness/tests/dead-code.test.mjs" "$ROOT/src/harness/tests/reference-implementations.test.mjs" "$ROOT/src/harness/tests/function-metrics.test.mjs" "$ROOT/src/harness/tests/type2-duplication.test.mjs" "$ROOT/src/harness/tests/code-health-findings.test.mjs"
prose layer|node --test "$ROOT/src/harness/tests/prose-readiness.test.mjs"
review layer|node --test "$ROOT/src/harness/tests/review-readiness.test.mjs" "$ROOT/src/harness/tests/risk-level.test.mjs" "$ROOT/src/harness/tests/optin-byte-identity.test.mjs"
feedback layer|node --test "$ROOT/src/harness/tests/feedback-readiness.test.mjs"
consumer quality reference|node --test "$ROOT/src/harness/tests/consumer-quality-reference.test.mjs"
lesson loop|node --test "$ROOT/src/harness/tests/review-finding-codes.test.mjs" "$ROOT/src/harness/tests/draft-intake-contract.test.mjs"
verification layer|node --test "$ROOT/src/harness/tests/verification-readiness.test.mjs" "$ROOT/src/harness/tests/verification-properties.test.mjs" "$ROOT/src/harness/tests/invariant-gaps.test.mjs"
static layer|node --test "$ROOT/src/harness/tests/secret-scan.test.mjs" "$ROOT/src/harness/tests/static-adapters.test.mjs" "$ROOT/src/harness/tests/static-readiness.test.mjs"
consumer onboarding path|node --test "$ROOT/src/harness/tests/consumer-onboarding-path.test.mjs"
repository onboarding|node --test "$ROOT/src/harness/tests/repository-onboarding.test.mjs"
no wasted waits|node --test "$ROOT/src/harness/tests/no-wasted-waits.test.mjs"
checks outside the change|node --test "$ROOT/src/harness/tests/checks-outside-the-change.test.mjs"
project feature map|node --test "$ROOT/src/harness/tests/project-feature-map.test.mjs"
setup readiness|node --test "$ROOT/src/harness/tests/setup-readiness.test.mjs"
runtime syntax|node --check "$ROOT/src/harness/foundation.mjs"
runtime environment policy|node --test "$HERE/harness/run-runtime-environment-policy-tests.mjs"
release preflight|node --test "$HERE/harness/release-preflight.test.mjs"
release rehearsal evidence|node --test "$HERE/harness/rehearsal-evidence.test.mjs"
release main integration|node --test "$HERE/harness/release-integration.test.mjs"
release bottle block|node --test "$HERE/harness/replace-bottle-block.test.mjs"
release upgrade matrix contract|node --test "$HERE/harness/upgrade-matrix.test.mjs"
local release rehearsal contract|node --test "$HERE/harness/local-release-rehearsal.test.mjs"
rollout report contract|node --test "$HERE/bench/tests/rollout-report.test.mjs"
state runtime helpers|node --test "$ROOT/src/harness/tests/state-runtime-helpers.test.mjs"
receipt runtime|node --test "$HERE/harness/run-receipt-runtime-tests.mjs"
artifact store|node --test "$ROOT/src/harness/tests/artifact-store.test.mjs"
apply inputs|node --test "$ROOT/src/harness/tests/apply-inputs.test.mjs"
evidence contract|node --test "$HERE/harness/run-evidence-contract-tests.mjs"
evidence contract values|node --test "$ROOT/src/harness/tests/evidence-contract-values.test.mjs"
environment descriptor|node --test "$ROOT/src/harness/tests/environment-descriptor.test.mjs"
execution preparation|node --test "$ROOT/src/harness/tests/tool-preparation.test.mjs"
review policy|node --test "$ROOT/src/harness/tests/review-policy.test.mjs"
rapid fast path seam|node --test "$ROOT/src/harness/tests/rapid-fast-path-seam.test.mjs"
polyglot lifecycle seam|node --test "$ROOT/src/harness/tests/polyglot-lifecycle-seam.test.mjs"
review overlap seam|node --test "$ROOT/src/harness/tests/review-overlap-seam.test.mjs"
concurrent changes seam|node --test "$ROOT/src/harness/tests/concurrent-different-files.test.mjs" "$ROOT/src/harness/tests/concurrent-same-file.test.mjs" "$ROOT/src/harness/tests/concurrent-same-lines.test.mjs" "$ROOT/src/harness/tests/concurrent-user-edit.test.mjs"
landed carry sync seam|node --test "$ROOT/src/harness/tests/landed-carry-sync.test.mjs"
concurrent repositories seam|node --test "$ROOT/src/harness/tests/concurrent-repositories.test.mjs" "$ROOT/src/harness/tests/concurrent-repositories-landed-edits.test.mjs" "$ROOT/src/harness/tests/concurrent-repositories-stops.test.mjs" "$ROOT/src/harness/tests/concurrent-repositories-resolution.test.mjs" "$ROOT/src/harness/tests/concurrent-repositories-no-replay.test.mjs"
harness time primitives|node --test "$ROOT/src/harness/tests/harness-time-primitives.test.mjs"
harness time seam|node --test "$ROOT/src/harness/tests/harness-time-seam.test.mjs"
traceability|node --test "$ROOT/src/harness/tests/traceability.test.mjs"
telemetry record event|node --test "$ROOT/src/harness/tests/telemetry-record-event.test.mjs"
host execution contract|node --test "$ROOT/src/harness/tests/host-execution-contract.test.mjs"
openspec benchmark matrix|node --test "$ROOT/src/tests/bench/tests/openspec-native-matrix.test.mjs"
scenario placement|node --test "$ROOT/src/harness/tests/scenario-placement.test.mjs"
plain-language proposals|node --test "$ROOT/src/harness/tests/plain-language.test.mjs"
completeness checklist|node --test "$ROOT/src/harness/tests/completeness-checklist.test.mjs"
ten-repository platform lanes|node --test "$ROOT/src/tests/bench/tests/openspec-native-platform-workloads.test.mjs"
benchmark workload oracles|node --test "$ROOT/src/tests/bench/tests/openspec-native-workloads.test.mjs" "$ROOT/src/tests/bench/tests/openspec-native-workloads-2.test.mjs" "$ROOT/src/tests/bench/tests/openspec-native-shop-ops.test.mjs"
agent eval tooling|node --test "$HERE/evals/evals.test.mjs"
agent evals|node "$HERE/evals/run-evals.mjs"
!openspec native benchmark|node --test --test-concurrency=1 "$ROOT/src/tests/bench/tests/openspec-native-scorecard.test.mjs" "$ROOT/src/tests/bench/tests/openspec-native-runner.test.mjs" "$ROOT/src/tests/bench/tests/openspec-native-runner-2.test.mjs" "$ROOT/src/tests/bench/tests/openspec-native-lab.test.mjs" "$ROOT/src/tests/bench/tests/openspec-native-lifecycle.test.mjs" "$ROOT/src/tests/bench/tests/openspec-native-aggregate.test.mjs" "$ROOT/src/tests/bench/tests/openspec-native-release-report.test.mjs" "$ROOT/src/tests/bench/tests/openspec-native-cost.test.mjs" "$ROOT/src/tests/bench/tests/openspec-native-time-gate.test.mjs" "$ROOT/src/tests/bench/tests/openspec-native-pi-host.test.mjs"
!openspec native sentinel|node --test "$ROOT/src/tests/bench/tests/openspec-native-sentinel.test.mjs"
signed CI|node --test "$ROOT/src/harness/tests/signed-ci.test.mjs"
adapter fingerprint|node --test "$ROOT/src/harness/tests/adapter-fingerprint.test.mjs"
provider workspace hash|node --test "$ROOT/src/harness/tests/provider-workspace-hash.test.mjs"
agent plan view|node --test "$ROOT/src/harness/tests/agent-plan-view.test.mjs"
agent dispatch|node --test "$ROOT/src/harness/tests/agent-dispatch.test.mjs"
process lock|node --test "$ROOT/src/harness/tests/process-lock.test.mjs"
process lock interleaving|node --test "$ROOT/src/harness/tests/process-lock-interleaving.test.mjs"
lease interleaving|node --test "$ROOT/src/harness/tests/lease-interleaving.test.mjs"
lifecycle user projection golden|node --test "$ROOT/src/harness/tests/lifecycle-user-projection-golden.test.mjs"
runtime primitives|node --test "$ROOT/src/harness/tests/runtime-primitives.test.mjs"
budget continuation|node --test "$ROOT/src/harness/tests/budget-continuation.test.mjs"
budget runtime|node --test "$ROOT/src/harness/tests/budget-runtime.test.mjs"
repository topology|node --test "$ROOT/src/harness/tests/repository-topology.test.mjs" "$ROOT/src/harness/tests/submodule-repository-workspace.test.mjs"
evidence bootstrap|node --test "$ROOT/src/harness/tests/evidence-bootstrap.test.mjs" "$ROOT/src/harness/tests/evidence-input-coverage.test.mjs"
command registry|node --test "$ROOT/src/harness/tests/command-registry.test.mjs" "$ROOT/src/harness/tests/public-command-golden.test.mjs"
process runtime|node --test "$ROOT/src/harness/tests/process-runtime.test.mjs"
observed exec runtime|node --test "$ROOT/src/harness/tests/exec-runtime.test.mjs"
permission allowlist|node --test "$ROOT/src/harness/tests/permission-allowlist.test.mjs"
change policy surface|node --test "$ROOT/src/harness/tests/change-policy-surface.test.mjs"
sandbox replay preparation|node --test "$ROOT/src/harness/tests/sandbox-replay-preparation.test.mjs"
evidence results|node --test "$ROOT/src/harness/tests/evidence-results.test.mjs"
telemetry append|node --test "$ROOT/src/harness/tests/telemetry-append.test.mjs"
operation profiling|node --test "$ROOT/src/harness/tests/operation-profile.test.mjs" "$ROOT/src/harness/tests/host-tool-profile.test.mjs"
verification planning|node --test "$ROOT/src/harness/tests/verification-plan.test.mjs"
change draft materialization|node --test "$ROOT/src/harness/tests/change-draft-materialization.test.mjs" "$ROOT/src/harness/tests/derived-coverage.test.mjs" "$ROOT/src/harness/tests/evidence-small-units.test.mjs" "$ROOT/src/harness/tests/investigation-bind-by-id.test.mjs" "$ROOT/src/harness/tests/semantic-draft.test.mjs" "$ROOT/src/harness/tests/semantic-draft-2.test.mjs" "$ROOT/src/harness/tests/semantic-draft-3.test.mjs" "$ROOT/src/harness/tests/semantic-draft-4.test.mjs" "$ROOT/src/harness/tests/design-blueprints.test.mjs" "$ROOT/src/harness/tests/reader-guide.test.mjs" "$ROOT/src/harness/tests/semantic-intake.test.mjs" "$ROOT/src/harness/tests/semantic-intake-state.test.mjs" "$ROOT/src/harness/tests/semantic-source-inventory.test.mjs" "$ROOT/src/harness/tests/semantic-intake-intelligence.test.mjs" "$ROOT/src/harness/tests/repository-intelligence.test.mjs" "$ROOT/src/harness/tests/investigation-runtime.test.mjs" "$ROOT/src/harness/tests/investigation-intake-equivalence.test.mjs" "$ROOT/src/harness/tests/amendment-invalidation.test.mjs" "$ROOT/src/harness/tests/amendment-record.test.mjs" "$ROOT/src/harness/tests/selective-proof-plan.test.mjs" "$ROOT/src/harness/tests/verify-shape.test.mjs" "$ROOT/src/harness/tests/scenario-test-binding.test.mjs"
reference governance|node --test "$HERE/harness/reference-governance.test.mjs"
atomic change start|node --test "$ROOT/src/harness/tests/change-atomic-start.test.mjs" "$ROOT/src/harness/tests/change-atomic-start-2.test.mjs"
pre-build change revision|node --test "$ROOT/src/harness/tests/change-revise.test.mjs" "$ROOT/src/harness/tests/change-revise-folder.test.mjs"
telemetry phase context|node --test "$ROOT/src/harness/tests/telemetry-phase-context.test.mjs"
adapter runtime|node --test "$HERE/harness/run-adapter-runtime-tests.mjs"
run provider|node --test "$ROOT/src/harness/tests/run-provider.test.mjs"
grounding policy|node "$ROOT/src/harness/tests/grounding-policy.test.mjs"
receipt validity|node "$ROOT/src/harness/tests/receipt-validity.test.mjs"
attestation validity|node "$ROOT/src/harness/tests/attestation-validity.test.mjs"
security boundary|node --test "$ROOT/src/harness/tests/security-boundary.test.mjs"
abandon runtime|node "$ROOT/src/harness/tests/abandon-runtime.test.mjs"
repository delivery saga|node --test "$ROOT/src/harness/tests/repository-delivery-saga.test.mjs"
repository snapshot|node --test "$ROOT/src/harness/tests/repository-snapshot.test.mjs"
task node proof|node "$ROOT/src/harness/tests/task-node-proof.test.mjs"
proof finalize|node "$ROOT/src/harness/tests/proof-finalize.test.mjs"
proof advance runtime|node "$ROOT/src/harness/tests/proof-advance.test.mjs" && node "$ROOT/src/harness/tests/proof-advance-2.test.mjs"
advance lifecycle outcomes|node --test "$ROOT/src/harness/tests/advance-runtime.test.mjs" "$ROOT/src/harness/tests/advance-runtime-2.test.mjs" "$ROOT/src/harness/tests/related-files.test.mjs" "$ROOT/src/harness/tests/quality-context.test.mjs" "$ROOT/src/harness/tests/repair-memory.test.mjs" "$ROOT/src/harness/tests/delivery-convergence.test.mjs" "$ROOT/src/harness/tests/user-decisions.test.mjs" "$ROOT/src/harness/tests/target-edits.test.mjs" "$ROOT/src/harness/tests/session-lease.test.mjs" "$ROOT/src/harness/tests/task-change.test.mjs"
advance recovery decisions|node --test "$ROOT/src/harness/tests/advance-recovery.test.mjs" "$ROOT/src/harness/tests/advance-recovery-2.test.mjs"
convergent gate controller|node "$ROOT/src/harness/tests/convergent-gate.test.mjs"
canonical JSON digests|node --test "$ROOT/src/harness/tests/canonical-json-digests.test.mjs"
authority preflight|node --test "$ROOT/src/harness/tests/authority-preflight.test.mjs"
execution contract compiler|node --test "$ROOT/src/harness/tests/execution-contract.test.mjs"
lifecycle reducer|node --test "$ROOT/src/harness/tests/lifecycle-reducer.test.mjs" "$ROOT/src/harness/tests/state-projections.test.mjs"
host capability matrix|node --test "$ROOT/src/harness/tests/host-capability-matrix.test.mjs" "$ROOT/src/harness/tests/host-security-scenarios.test.mjs"
semantic acceptance|node --test "$ROOT/src/harness/tests/semantic-acceptance.test.mjs"
semantic acceptance seam|node --test "$ROOT/src/harness/tests/semantic-acceptance-seam.test.mjs" "$ROOT/src/harness/tests/semantic-acceptance-portfolio.test.mjs"
npm lockfile auto seam|node --test "$ROOT/src/harness/tests/npm-lockfile-check.test.mjs" "$ROOT/src/harness/tests/npm-lockfile-auto-seam.test.mjs"
installer transaction|node --test "$ROOT/src/tests/harness/installer-transaction.test.mjs"
external evidence recovery|node --test "$ROOT/src/harness/tests/external-evidence-recovery.test.mjs"
repository infrastructure issues|node --test "$ROOT/src/harness/tests/repository-infrastructure-issues.test.mjs"
proof preflight|node --test "$ROOT/src/harness/tests/proof-preflight.test.mjs"
telemetry import and sync|node --test "$ROOT/src/harness/tests/telemetry-import-sync.test.mjs" "$ROOT/src/harness/tests/pi-telemetry.test.mjs"
land journal apply entry|node --test "$ROOT/src/harness/tests/land-journal-apply-entry.test.mjs"
verified CI recording|node --test "$ROOT/src/harness/tests/verified-ci-recording.test.mjs"
authority response validation|node --test "$ROOT/src/harness/tests/authority-response-validation.test.mjs" "$ROOT/src/harness/tests/review-delta-scope.test.mjs"
proof topology issues|node --test "$ROOT/src/harness/tests/proof-topology-issues.test.mjs"
subject provenance|node --test "$ROOT/src/harness/tests/subject-provenance.test.mjs"
handoff operation normalization|node --test "$ROOT/src/harness/tests/handoff-operation-normalization.test.mjs"
relocated sandbox rebind|node --test "$ROOT/src/harness/tests/relocated-sandbox-rebind.test.mjs"
provider input identity|node --test "$ROOT/src/harness/tests/provider-input-identity.test.mjs"
telemetry source cursor|node --test "$ROOT/src/harness/tests/telemetry-source-cursor.test.mjs"
proof audit|node "$ROOT/src/harness/tests/proof-audit.test.mjs"
change draft loading|node "$ROOT/src/harness/tests/change-draft-loading.test.mjs"
change creation|node --test "$ROOT/src/harness/tests/change-creation.test.mjs"
change lifecycle surface|node --test "$ROOT/src/harness/tests/change-lifecycle-surface.test.mjs"
change resolution|node "$ROOT/src/harness/tests/change-resolution.test.mjs"
diagnostics runtime|node "$ROOT/src/harness/tests/diagnostics-runtime.test.mjs"
diagnostics changes|node --test "$ROOT/src/harness/tests/diagnostics-changes.test.mjs"
authority workflow policy|node --test "$ROOT/src/harness/tests/workflow-policy.test.mjs"
apply archive runtime|node --test "$ROOT/src/harness/tests/apply-runtime-archive.test.mjs"
apply sandbox operation|node --test "$ROOT/src/harness/tests/apply-sandbox-operation.test.mjs"
recover pending apply|node --test "$ROOT/src/harness/tests/recover-pending-apply.test.mjs"
sandbox sync runtime|node --test "$ROOT/src/harness/tests/sandbox-runtime-sync.test.mjs"
sandbox cleanup|node --test "$ROOT/src/harness/tests/sandbox-cleanup.test.mjs"
sandbox data-loss guards|node --test "$ROOT/src/harness/tests/sandbox-data-loss.test.mjs"
root sandbox repository projection|node --test "$ROOT/src/harness/tests/submodule-root-projection.test.mjs"
git-ignored surface|node --test "$ROOT/src/harness/tests/git-ignore.test.mjs"
git read memo|node --test "$ROOT/src/harness/tests/git-read-memo.test.mjs"
workspace inspection|node --test "$ROOT/src/harness/tests/workspace-inspection.test.mjs"
sandbox create phases|node --test "$ROOT/src/harness/tests/sandbox-create-phases.test.mjs" "$ROOT/src/harness/tests/sandbox-create-phases-2.test.mjs"
polyglot sandbox setup|node --test "$ROOT/src/harness/tests/sandbox-polyglot-setup.test.mjs"
non-Git root sandbox scope|node --test "$ROOT/src/harness/tests/non-git-root-sandbox.test.mjs"
change validation phases|node --test "$ROOT/src/harness/tests/change-validation-phases.test.mjs"
semantic invariant validation|node --test "$ROOT/src/harness/tests/semantic-invariant-issues.test.mjs"
waive gate|node --test "$ROOT/src/harness/tests/waive-gate.test.mjs"
land check phases|node --test "$ROOT/src/harness/tests/land-check-phases.test.mjs"
land repository plan|node --test "$ROOT/src/harness/tests/land-repository-plan.test.mjs"
run-all process control|sh "$HERE/harness/run-run-all-control-tests.sh"
run-all suite selection|sh "$HERE/harness/run-run-all-selection-tests.sh"
run-all watchdog|node --test "$ROOT/src/harness/tests/run-all-timeout.test.mjs"
affected test selection|node --test "$HERE/harness/affected-suite-selector.test.mjs"
openspec native ab verdict|node --test "$ROOT/src/tests/bench/tests/openspec-native-ab.test.mjs"
composition-root wiring|sh "$HERE/harness/run-wiring-tests.sh"
architecture boundaries|node "$HERE/harness/run-architecture-tests.mjs"
repository hygiene|node --test "$HERE/harness/repository-hygiene.test.mjs"
lint ratchet|node "$ROOT/scripts/lint/ratchet.mjs"
harness coverage ratchet|node "$ROOT/scripts/quality/coverage-ratchet.mjs"
lint rules|node --test "$ROOT/scripts/lint/test/rules.test.mjs" "$ROOT/scripts/lint/test/ratchet.test.mjs"
ui rendered check|node --test "$ROOT/scripts/ui/test/rendered-check.test.mjs"
ui accessibility lint|node --test "$ROOT/scripts/lint/test/ui-a11y.test.mjs" "$ROOT/scripts/lint/test/ui-scale.test.mjs"
website built-site check|node --test "$HERE/docs/built-site-check.test.mjs"
skill contracts|node --test "$ROOT/scripts/lint/test/skill-contracts.test.mjs" "$ROOT/scripts/lint/test/lifecycle-contracts.test.mjs"
single-source tables|node "$HERE/harness/run-single-source-tests.mjs"
context budgets|sh "$HERE/harness/run-context-budget-tests.sh"
agent contracts|sh "$HERE/harness/run-agent-contract-tests.sh"
human interaction contracts|sh "$HERE/interview/run-interview-tests.sh"
workflow documentation contracts|sh "$HERE/docs/run-doc-consistency.sh" && node --test "$HERE/docs/advisory-guards-docs.test.mjs"
user guidance contracts|sh "$HERE/harness/run-user-guidance-tests.sh"
telemetry concurrency|sh "$HERE/harness/run-telemetry-concurrency-tests.sh"
telemetry truth|node --test "$HERE/harness/run-telemetry-truth-tests.mjs"
context rollup drain|node --test "$HERE/harness/run-context-rollup-drain-tests.mjs"
actionable validation and telemetry|sh "$HERE/harness/run-actionable-validation-telemetry-tests.sh"
v3.3 review policy|node "$HERE/harness/run-v33-policy-tests.mjs"
risk-tiered review contract|node "$HERE/harness/run-risk-tiered-review-tests.mjs"
risk-tiered review tier|node --test "$HERE/harness/risk-tiered-review-tier.test.mjs"
maintainer gate rule|node --test "$HERE/docs/maintainer-gate.test.mjs"
risk-tiered review protocol|node --test "$HERE/harness/run-review-protocol-tests.mjs"
risk-tiered review mutation|node "$HERE/harness/run-risk-tiered-review-mutation.mjs"
configured reviewer adapters|node "$ROOT/src/harness/tests/configured-reviewer.test.mjs"
external operation handoff|node "$ROOT/src/harness/tests/handoff-policy.test.mjs"
bounded review repair closure|node "$ROOT/src/harness/tests/review-repair-closure.test.mjs"
authority outside the contract fingerprint|node --test "$ROOT/src/harness/tests/authority-fingerprint.test.mjs"
amendment survives approval|node --test "$ROOT/src/harness/tests/amendment-approval-survival.test.mjs"
authority continuity across bookkeeping|node --test "$ROOT/src/harness/tests/authority-continuity.test.mjs"
review repair attempt store|node --test "$ROOT/src/harness/tests/review-repair-attempt.test.mjs"
review guard reconciliation|node "$HERE/harness/run-review-guard-fix-tests.mjs"
current hook contracts|sh "$HERE/hooks/run-hook-tests.sh"
phase mutation guard|sh "$HERE/hooks/run-phase-mutation-guard-tests.sh"
shell heredoc data|node --test "$ROOT/src/harness/tests/shell-heredoc-data.test.mjs"
standalone contracts|node --test "$ROOT/src/harness/tests/implied-change.test.mjs" "$ROOT/src/harness/tests/security-policy.test.mjs" "$ROOT/src/harness/tests/authority-lock-process.test.mjs" "$ROOT/src/harness/tests/opencode-plugin-session.test.mjs" "$ROOT/src/tests/hooks/dev-terminal-guard.test.mjs" "$ROOT/src/tests/e2e/consumer-crap-provider.test.mjs" "$HERE/harness/test-registration.test.mjs" "$HERE/harness/test-readme-coverage.test.mjs"
instruction contracts|sh "$HERE/harness/run-instruction-contract-tests.sh"
instruction provenance and host execution|sh "$HERE/harness/run-provenance-contract-tests.sh"
blocked decision contracts|node "$HERE/harness/run-blocked-decision-tests.mjs"
next-step contracts|node "$HERE/harness/run-next-step-tests.mjs"
land surface|node --test "$HERE/harness/run-land-surface-tests.mjs"
polyglot evidence|node --test "$ROOT/src/harness/tests/runner-summaries.test.mjs" "$ROOT/src/harness/tests/polyglot-path-kinds.test.mjs"
dag cycle diagnostics|node --test "$HERE/harness/run-dag-cycle-tests.mjs"
proof fixit recovery|node --test "$HERE/harness/run-proof-fixit-tests.mjs"
critical case readiness|node --test "$HERE/harness/run-critical-case-readiness-tests.mjs"
openspec version policy|node "$HERE/harness/run-openspec-version-tests.mjs"
model tier drift|node "$HERE/harness/run-model-drift-tests.mjs"
model task routing|node --test "$ROOT/src/harness/tests/model-for-task.test.mjs"
model tier drift join|node "$HERE/harness/run-model-drift-join-tests.mjs"
model drift land gate|node "$HERE/harness/run-drift-gate-tests.mjs"
spec sync verification|node "$HERE/harness/run-spec-sync-verify-tests.mjs"
TABLE
}

nth() { suites | sed -n "${1}p"; }
label_of() { _l="${1%%|*}"; printf '%s' "${_l#!}"; }
exclusive() { case "$1" in !*) return 0 ;; *) return 1 ;; esac; }
# Exact-line membership without a grep per call (listing forked ~1000 times).
NL='
'; named_in() { case "$NL$1$NL" in *"$NL$2$NL"*) return 0 ;; *) return 1 ;; esac; }
skipped_mutation() { [ "$skip_mutation" -eq 1 ] && named_in "$MUTATION" "$1"; }

# Slow suites a changed file promotes into the default gate (selector PROMOTED).
PROMOTED_LABELS=""
# Internal re-entries (one suite, its status, the repository check) never
# select suites, so only the top-level run asks the selector.
case "${1:-}" in --suite|--suite-failed|--assert-repository-unchanged) internal_entry=1 ;; *) internal_entry=0 ;; esac
if [ "$selection_mode" = "fast" ] && [ "$internal_entry" -eq 0 ]; then
  PROMOTED_LABELS="$(FOUNDATION_SUITE_LABELS="$(suites | while IFS='|' read -r label _command; do label_of "$label"; printf '\n'; done)" \
    node "$HERE/affected-suite-selector.mjs" "$ROOT" --promoted 2>/dev/null || true)"
  [ -z "$PROMOTED_LABELS" ] || printf 'default gate: also running %s for the changed files it alone checks\n' \
    "$(printf '%s' "$PROMOTED_LABELS" | tr '\n' ',' | sed 's/,/, /g')" >&2
fi

# Whether a table line runs in a fixed (non-affected) selection mode: `fast`
# drops exclusive, SLOW, and RELEASE_ONLY suites, `full` drops RELEASE_ONLY
# suites, and `release` runs every row.
in_mode() {
  _mode_label="$(label_of "$2")"
  skipped_mutation "$_mode_label" && return 1
  case "$1" in
    fast) ! exclusive "$2" && ! named_in "$RELEASE_ONLY" "$_mode_label" &&
      { ! named_in "$SLOW" "$_mode_label" || named_in "$PROMOTED_LABELS" "$_mode_label"; } ;;
    full) ! named_in "$RELEASE_ONLY" "$_mode_label" ;;
    release-only) named_in "$RELEASE_ONLY" "$_mode_label" ;;
    *) return 0 ;;
  esac
}

# Orders the selected suites longest first from suite-durations.tsv
# (seconds<TAB>label, refreshed from CI by scripts/quality/suite-durations.mjs).
# A suite without a recorded time falls back to SLOW (60s), EARLY (30s), or 1s;
# every suite counts at least 1s. Prints "seconds<TAB>index". Order only.
SUITE_ORDER_AWK='
BEGIN {
  n = split(ENVIRON["WANTED"], ids, /[ \n]+/); for (i = 1; i <= n; i++) if (ids[i] != "") want[ids[i]] = 1
  m = split(ENVIRON["EARLY"], names, "\n"); for (i = 1; i <= m; i++) fallback[names[i]] = 30
  m = split(ENVIRON["SLOW"], names, "\n"); for (i = 1; i <= m; i++) fallback[names[i]] = 60
  file = ENVIRON["DURATIONS"]
  while (file != "" && (getline row < file) > 0) { split(row, field, "\t"); if (field[2] != "") seconds[field[2]] = field[1] < 1 ? 1 : field[1] + 0 }
}
{
  label = $0; sub(/\|.*/, "", label); sub(/^!/, "", label)
  if (NR in want) printf "%d\t%d\n", (label in seconds) ? seconds[label] : (label in fallback) ? fallback[label] : 1, NR
}'
# Suites longest first by recorded CI time. `--shard K/N`
# deals that order to the slice with the least recorded work so far
# (longest-processing-time-first); the union of the slices is the selection.
suite_order() {
  suites | WANTED="$1" SLOW="$SLOW" EARLY="$EARLY" DURATIONS="$HERE/suite-durations.tsv" \
    awk "$SUITE_ORDER_AWK" | sort -t "$(printf '\t')" -k1,1nr -k2,2n
}
shard_indexes() {
  [ -n "$shard" ] || { cat; return; }
  suite_order "$(cat)" | awk -v k="${shard%/*}" -v n="${shard#*/}" '{
    best = 1; for (s = 2; s <= n; s++) if (load[s] < load[best]) best = s
    load[best] += $1; if (best == k) print $2 }' | sort -n
}

if [ "$mutation_commands" -eq 1 ]; then
  suites | while IFS= read -r line; do
    named_in "$MUTATION" "$(label_of "$line")" && printf '%s\n' "$line"
  done
  exit 0
fi

if [ "$list_mode" -eq 1 ]; then
  suite_registry="$(suites)"
  if [ -n "$shard" ] && [ "$selection_mode" != "affected" ]; then
    _list_ids=""
    _list_index=1
    while IFS= read -r line; do
      in_mode "$selection_mode" "$line" && _list_ids="$_list_ids $_list_index"
      _list_index=$((_list_index + 1))
    done <<EOF_SUITES
$suite_registry
EOF_SUITES
    for _list_index in $(printf '%s\n' $_list_ids | shard_indexes); do
      label_of "$(nth "$_list_index")"
      printf '\n'
    done
  elif [ "$selection_mode" = "affected" ]; then
    suite_labels="$(printf '%s\n' "$suite_registry" | while IFS='|' read -r label _command; do label_of "$label"; printf '\n'; done)"
    FOUNDATION_SUITE_LABELS="$suite_labels" \
      FOUNDATION_SUITE_REGISTRY="$suite_registry" \
      FOUNDATION_RELEASE_ONLY_SUITES="$RELEASE_ONLY" FOUNDATION_SLOW_SUITES="$SLOW" \
      node "$HERE/affected-suite-selector.mjs" "$ROOT" | while IFS= read -r _label; do
        skipped_mutation "$_label" || printf '%s\n' "$_label"
      done
  else
    printf '%s\n' "$suite_registry" | while IFS= read -r line; do
      in_mode "$selection_mode" "$line" || continue
      label_of "$line"
      printf '\n'
    done
  fi
  exit 0
fi

# Recursively stop descendants before their parent. macOS has no `setsid`, so
# signalling only the wrapper PID leaves node/npm grandchildren running and
# can strand an in-place mutation after a timeout or interrupted run.
kill_tree() {
  kill -0 "$1" 2>/dev/null || return 0
  for _tree_child in $(pgrep -P "$1" 2>/dev/null || true); do
    kill_tree "$_tree_child"
  done
  kill -TERM "$1" 2>/dev/null || true
}

# Seconds a suite may run before the watchdog ends it. Topology shares one
# fixture across both domains, Deliver exercises dozens of real-Git publication
# and recovery cases, the proof loop validates ~90 compiled rapid packets (each
# linted by the real OpenSpec CLI, ~1.3s, when one is on PATH), and the installer
# suite installs the whole harness dozens of times: about two minutes alone, and
# over five on a loaded CI runner. All of these can exceed five minutes on the
# macOS CI runner; keep a bounded watchdog without dropping cases.
# `FOUNDATION_SUITE_TIMEOUT_SECONDS` overrides every suite.
suite_timeout_seconds() {
  case "$1" in
    # About 100s alone, but over 600s on the macOS CI runner: it made 110 of its
    # 163 assertions in 600s before being killed in two release gates.
    # Full coverage instrumentation also exceeded 600s on the release runner.
    'harness contracts (topology planning)'|'harness coverage ratchet')
      echo "${FOUNDATION_SUITE_TIMEOUT_SECONDS:-1200}" ;;
    # The sibling topology fixture walks a real change to archived on its own.
    # Each upgrade-from-3.7.0 row drives a published release and the current
    # one through every lifecycle stage on real Git. Evidence binding mutation
    # reruns the evidence suites per fault: about 115s alone, over 300s when
    # it shares the pool with the rest of the full tier (upgrade compatibility too).
    'evidence binding mutation'|'pull request delivery'|'proof loop end to end'|'apply conflict'|'concurrent repositories seam'|'installer smoke'|'harness contracts (topology siblings)'|'upgrade from 3.7.0'|'upgrade from 3.7.0 (legacy review)'|'upgrade compatibility'|'harness reliability gaps'|'quality tooling')
      echo "${FOUNDATION_SUITE_TIMEOUT_SECONDS:-600}" ;;
    *) echo "${FOUNDATION_SUITE_TIMEOUT_SECONDS:-300}" ;;
  esac
}

# The watchdog records its limit in `<index>.timeout`. The tree is stopped child
# first, so a killed suite can still print a few failed assertions and even its
# own summary before it dies. A timeout therefore always counts as a failure and
# is reported as the cause, never left to look like an ordinary assertion failure.
suite_timed_out() {
  [ -s "$1/$2.timeout" ]
}
suite_timeout_note() {
  suite_timed_out "$1" "$2" || return 0
  printf ' (timed out after %ss)' "$(cat "$1/$2.timeout")"
}
suite_failed() {
  suite_timed_out "$1" "$2" && return 0
  [ "$(cat "$1/$2.status" 2>/dev/null || echo 1)" -ne 0 ]
}

repository_status() {
  git -C "$1" status --porcelain=v1 --untracked-files=all
}

# Real-model guard. A deterministic suite must never reach a paid model, yet a
# fixture that copies a configured reviewer silently calls the host's real
# `claude`/`codex` whenever one is on PATH. Every suite therefore runs with
# stand-ins first on PATH. Readiness probes (`claude auth status`, `codex login
# status`, `--version`, `--help`, `codex doctor`) get a deterministic
# "not available" answer so suites that plan around host reviewers keep
# working; any other invocation is logged, fails, and fails the suite. A suite
# that puts its own fake CLI earlier on PATH is unaffected.
install_model_cli_guard() {
  mkdir -p "$1/bin"
  : > "$1/calls.log"
  for _guard_cli in claude codex; do
    cat > "$1/bin/$_guard_cli" <<GUARD
#!/bin/sh
# run-all real-model guard stand-in for \`$_guard_cli\`.
case "\$*" in
  'auth status'*|'login status'*)
    [ '$_guard_cli' = claude ] && printf '{"loggedIn":false,"authMethod":"none"}\\n' || echo 'Not logged in'
    exit 1 ;;
  --version|-v|--help|-h|doctor|'exec --help')
    echo '$_guard_cli: unavailable in deterministic tests' >&2
    exit 1 ;;
esac
printf '%s\\n' "$_guard_cli \$*" >> '$1/calls.log'
echo "run-all real-model guard: deterministic suites must not call '$_guard_cli \$*'" >&2
exit 1
GUARD
    chmod +x "$1/bin/$_guard_cli"
  done
}

# Appends the guard's finding to the suite output; returns 1 when the suite
# invoked a model CLI.
report_model_cli_guard() {
  [ -s "$1/calls.log" ] || return 0
  {
    printf 'real-model guard: suite "%s" invoked a real model CLI (stand-in refused it):\n' "$2"
    sed 's/^/  /' "$1/calls.log"
    echo 'Point the fixture at a fake CLI or an absent executable; deterministic suites must not depend on host model CLIs.'
  } >> "$3"
  return 1
}

assert_repository_unchanged() {
  _repository="$1"
  _before="$2"
  _after="$3"
  repository_status "$_repository" > "$_after" || return 2
  cmp -s "$_before" "$_after" && return 0
  echo "repository residue detected after foundation tests" >&2
  diff -u "$_before" "$_after" >&2 || true
  return 1
}

if [ "${1:-}" = "--kill-tree" ]; then
  [ -n "${2:-}" ] || { echo "--kill-tree requires a PID" >&2; exit 2; }
  kill_tree "$2"
  exit 0
fi

# Hidden forms the control tests call; nothing else uses them.
if [ "${1:-}" = "--timeout-seconds" ]; then
  [ -n "${2:-}" ] || { echo "--timeout-seconds requires a suite label" >&2; exit 2; }
  suite_timeout_seconds "$2"
  exit 0
fi
if [ "${1:-}" = "--timeout-note" ]; then
  [ -n "${2:-}" ] && [ -n "${3:-}" ] || { echo "--timeout-note requires a work directory and an index" >&2; exit 2; }
  suite_timeout_note "$2" "$3"
  exit 0
fi
if [ "${1:-}" = "--suite-failed" ]; then
  [ -n "${2:-}" ] && [ -n "${3:-}" ] || { echo "--suite-failed requires a work directory and an index" >&2; exit 2; }
  if suite_failed "$2" "$3"; then echo failed; else echo passed; fi
  exit 0
fi

if [ "${1:-}" = "--assert-repository-unchanged" ]; then
  [ -n "${2:-}" ] && [ -n "${3:-}" ] || {
    echo "--assert-repository-unchanged requires a repository and baseline" >&2
    exit 2
  }
  _status_after="$(mktemp)"
  trap 'rm -f "$_status_after"' EXIT
  assert_repository_unchanged "$2" "$3" "$_status_after"
  exit $?
fi

# One suite, into its own buffer. Re-entered as a child so the pool below can be
# a plain `xargs -P`; nothing else calls this form.
if [ "${1:-}" = "--suite" ]; then
  index="$2"; work="$3"
  runner_pid_file="$work/$index.runner-pid"
  echo "$$" > "$runner_pid_file"
  trap 'rm -f "$runner_pid_file"' EXIT
  line="$(nth "$index")"
  started="$(date +%s)"
  echo "$started" > "$work/$index.started"
  guard="$work/$index.model-cli"
  install_model_cli_guard "$guard"
  PATH="$guard/bin:$PATH"
  export PATH
  if exclusive "$line"; then
    # Mutation suites own their cleanup traps. Keep them in the foreground so
    # HUP/INT/TERM reaches the mutator itself and it can restore source bytes.
    if eval "${line#*|}" > "$work/$index.out" 2>&1; then result=0; else result=1; fi
  else
    ( eval "${line#*|}" ) > "$work/$index.out" 2>&1 &
    child=$!
    timeout="$(suite_timeout_seconds "${line%%|*}")"
    (
      sleep "$timeout"
      if kill -0 "$child" 2>/dev/null; then
        printf 'suite exceeded %ss and was terminated\n' "$timeout" >> "$work/$index.out"
        echo "$timeout" > "$work/$index.timeout"
        kill_tree "$child"
      fi
    ) &
    watchdog=$!
    cleanup_suite() {
      kill_tree "$child"
      kill_tree "$watchdog"
      wait "$child" 2>/dev/null || true
      wait "$watchdog" 2>/dev/null || true
    }
    trap 'cleanup_suite; exit 130' HUP INT TERM
    if wait "$child"; then result=0; else result=1; fi
    kill_tree "$watchdog"
    wait "$watchdog" 2>/dev/null || true
  fi
  report_model_cli_guard "$guard" "$(label_of "$line")" "$work/$index.out" || result=1
  echo $(( $(date +%s) - started )) > "$work/$index.duration"
  echo "$result" > "$work/$index.status"
  exit 0
fi

pool_size() {
  [ -n "${FOUNDATION_TEST_JOBS:-}" ] && { echo "$FOUNDATION_TEST_JOBS"; return; }
  cores="$( { nproc 2>/dev/null || sysctl -n hw.logicalcpu 2>/dev/null; } | head -1 )"
  case "$cores" in "" | *[!0-9]*) cores=4 ;; esac
  # One worker per logical core. Most suites already fan out into several
  # Node/git children (and `node --test` runs files in parallel), so two
  # workers per core drove the load average to ~4x the core count and pushed
  # healthy suites past their watchdog. The cap bounds very large hosts.
  jobs=$cores
  [ "$jobs" -gt 16 ] && jobs=16
  [ "$jobs" -lt 1 ] && jobs=1
  echo "$jobs"
}

# CI installs exactly what package-lock.json names; a local checkout (or a
# worktree sharing another checkout's node_modules) can lag behind it, and the
# suites that need the missing package then fail for a reason that is not the
# code. Stop before any suite with the command that fixes it.
if [ -f "$ROOT/package-lock.json" ] && ! (cd "$ROOT" && npm ls --depth=0 >/dev/null 2>&1); then
  echo "installed packages differ from package-lock.json; run 'npm ci' (or 'npm install') in $ROOT first:" >&2
  (cd "$ROOT" && npm ls --depth=0 2>&1 | grep -E 'missing|invalid|extraneous' | head -10) >&2
  exit 1
fi

WORK="$(mktemp -d)"
repository_status "$ROOT" > "$WORK/repository-before.status" || {
  echo "unable to capture repository status before foundation tests" >&2
  exit 1
}
# Repeated CLI assertions load the same ESM graph from one fixture path. Newer
# Node releases reuse its compiled bytecode here; older supported releases
# safely ignore the environment variable.
NODE_COMPILE_CACHE="$WORK/node-compile-cache"
export NODE_COMPILE_CACHE
# Suites that wrap a SLOW suite read the tier so they do not run it inside the
# default gate (risk-tiered review contract and upgrade compatibility).
FOUNDATION_RUN_ALL_TIER="$selection_mode"
export FOUNDATION_RUN_ALL_TIER
pool_pid=""
monitor_pid=""
cleanup() {
  [ -n "$monitor_pid" ] && kill_tree "$monitor_pid"
  [ -n "$pool_pid" ] && kill_tree "$pool_pid"
  for runner_file in "$WORK"/*.runner-pid; do
    [ -f "$runner_file" ] || continue
    kill_tree "$(cat "$runner_file")"
  done
  rm -rf "$WORK"
}
trap cleanup EXIT
trap 'exit 130' HUP INT TERM
TOTAL="$(suites | wc -l | tr -d ' ')"
JOBS="$(pool_size)"

selected_labels=""
if [ "$selection_mode" = "affected" ]; then
  suite_registry="$(suites)"
  suite_labels="$(printf '%s\n' "$suite_registry" | while IFS='|' read -r label _command; do label_of "$label"; printf '\n'; done)"
  selected_labels="$(FOUNDATION_SUITE_LABELS="$suite_labels" \
    FOUNDATION_SUITE_REGISTRY="$suite_registry" \
    FOUNDATION_RELEASE_ONLY_SUITES="$RELEASE_ONLY" FOUNDATION_SLOW_SUITES="$SLOW" \
    node "$HERE/affected-suite-selector.mjs" "$ROOT")"
fi

shared=""
alone=""
selected=""
index=1
while [ "$index" -le "$TOTAL" ]; do
  line="$(nth "$index")"
  label="$(label_of "$line")"
  if skipped_mutation "$label" || { [ "$selection_mode" = "affected" ] &&
     ! printf '%s\n' "$selected_labels" | grep -qFx -- "$label"; }; then
    index=$((index + 1))
    continue
  fi
  if [ "$selection_mode" != "affected" ] && ! in_mode "$selection_mode" "$line"; then
    index=$((index + 1))
    continue
  fi
  selected="$selected $index"
  index=$((index + 1))
done
if [ -n "$shard" ]; then
  selected="$(printf '%s\n' $selected | shard_indexes | tr '\n' ' ')"
fi
for index in $selected; do
  if exclusive "$(nth "$index")"; then alone="$alone $index"; else shared="$shared $index"; fi
done
if [ -n "$selected" ]; then
  SELECTED_TOTAL="$(printf '%s\n' $selected | wc -l | tr -d ' ')"
else
  SELECTED_TOTAL=0
fi

for index in $selected; do
  if [ "$(label_of "$(nth "$index")")" = "openspec native benchmark" ] &&
     [ ! -x "$ROOT/node_modules/.bin/c8" ]; then
    echo "test setup incomplete: c8 is missing; the agent must run npm ci --ignore-scripts in this workspace before retrying" >&2
    exit 1
  fi
done

# Full runs already schedule both detector baselines in this same gate. The
# private mutation fixture cannot affect them, so the mutation row may avoid
# repeating their work; a standalone mutation invocation still proves both.
if [ "$selection_mode" = "full" ] || [ "$selection_mode" = "release" ]; then
  FOUNDATION_PREPROVEN_SUITES="feedback-review land-surface"
  export FOUNDATION_PREPROVEN_SUITES
fi

# Longest suites start first so none of them begins late and stretches the
# tail of the run (longest-processing-time-first). Order of the replayed output
# is unaffected: it follows the table.
ordered="$(suite_order "$shared" | cut -f2)"
printf '%s\n' $ordered | xargs -P "$JOBS" -I@ sh "$0" --suite @ "$WORK" &
pool_pid=$!
(
  monitor_ticks=0
  while kill -0 "$pool_pid" 2>/dev/null; do
    sleep 1
    kill -0 "$pool_pid" 2>/dev/null || exit 0
    monitor_ticks=$((monitor_ticks + 1))
    [ "$monitor_ticks" -lt 15 ] || monitor_ticks=0
    [ "$monitor_ticks" -eq 0 ] || continue
    completed="$(find "$WORK" -name '*.status' -type f 2>/dev/null | wc -l | tr -d ' ')"
    running=""
    for started_file in "$WORK"/*.started; do
      [ -f "$started_file" ] || continue
      running_index="${started_file##*/}"
      running_index="${running_index%.started}"
      [ -f "$WORK/$running_index.status" ] ||
        running="${running}${running:+, }$(label_of "$(nth "$running_index")")"
    done
    printf '… foundation tests: %s/%s shared suites complete%s\n' \
      "$completed" "$(printf '%s\n' $shared | wc -l | tr -d ' ')" \
      "${running:+; running: $running}" >&2
  done
) &
monitor_pid=$!
wait "$pool_pid"
pool_pid=""
wait "$monitor_pid" 2>/dev/null || true
monitor_pid=""

for index in $alone; do sh "$0" --suite "$index" "$WORK"; done

# A suite the watchdog stopped while sharing a loaded pool runs once more on
# its own: a timeout on a busy machine is not a defect of the code, and making
# the change repair it sent agents to raise limits outside their scope. Only a
# timeout retries; an assertion failure stays a failure. The first run's output
# is kept above the retry's, and a pass reads as a pass after a timeout.
# FOUNDATION_TIMEOUT_RETRY=0 turns the retry off.
retried=""
if [ "${FOUNDATION_TIMEOUT_RETRY:-1}" != "0" ]; then
  for index in $shared; do
    suite_timed_out "$WORK" "$index" || continue
    first_limit="$(cat "$WORK/$index.timeout")"
    mv "$WORK/$index.out" "$WORK/$index.first.out"
    rm -f "$WORK/$index.timeout" "$WORK/$index.status"
    echo "… foundation tests: $(label_of "$(nth "$index")") timed out after ${first_limit}s in the pool; running it once alone" >&2
    sh "$0" --suite "$index" "$WORK"
    {
      printf 'first run timed out after %ss in the shared pool:\n' "$first_limit"
      cat "$WORK/$index.first.out"
      printf 'retry alone:\n'
      cat "$WORK/$index.out" 2>/dev/null || true
    } > "$WORK/$index.merged.out"
    mv "$WORK/$index.merged.out" "$WORK/$index.out"
    suite_failed "$WORK" "$index" || retried="${retried}  ↻ $(label_of "$(nth "$index")") passed alone after timing out at ${first_limit}s
"
  done
fi

# Replayed in table order: a parallel run has to read like a serial one.
failed=0
failed_labels=""
for index in $selected; do
  label="$(label_of "$(nth "$index")")"
  duration="$(cat "$WORK/$index.duration" 2>/dev/null || echo '?')"
  printf '▶ %s (%ss)\n' "$label" "$duration"
  [ -f "$WORK/$index.out" ] && cat "$WORK/$index.out"
  if ! suite_failed "$WORK" "$index"
  then printf '✓ %s\n\n' "$label"
  else
    note="$(suite_timeout_note "$WORK" "$index")"
    printf '✗ %s%s\n\n' "$label" "$note" >&2; failed=1
    failed_labels="${failed_labels}  ✗ ${label}${note}
"
    failed_indexes="${failed_indexes:-} $index"
  fi
done

if ! assert_repository_unchanged \
  "$ROOT" "$WORK/repository-before.status" "$WORK/repository-after.status"
then
  failed=1
fi

[ -z "$retried" ] || printf 'passed after a timeout retry:\n%s' "$retried" >&2
if [ "$failed" -eq 0 ]; then
  echo "foundation tests: ALL SUITES PASS ($SELECTED_TOTAL suites, ${JOBS}-way${selection_mode:+, $selection_mode}${shard:+, shard $shard})"
  exit 0
fi
# Repeat the failures last: CI log viewers often show only the tail.
for index in ${failed_indexes:-}; do
  printf '── tail of %s (%ss)%s ──\n' "$(label_of "$(nth "$index")")" \
    "$(cat "$WORK/$index.duration" 2>/dev/null || echo '?')" \
    "$(suite_timeout_note "$WORK" "$index")" >&2
  [ -f "$WORK/$index.out" ] && tail -n 40 "$WORK/$index.out" >&2
done
[ -z "$failed_labels" ] || printf 'failed suites:\n%s' "$failed_labels" >&2
echo "foundation tests: SOME SUITES FAILED" >&2
exit 1
