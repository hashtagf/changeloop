# Scenario smoke: v3.7.12 candidate `fed92466` (2026-11-30)

**Scope:** the ten paid lanes recorded for v3.7.11 plus the new
`shop-ops-modules` lane, run once each on the release candidate. This is a
smoke check (n=1), not a repeated-assurance or speed claim. Raw run bundles stay
outside Git under `.claude/tests/bench/results/egm-fed92466-cc/`.

| Item | Value |
|---|---|
| Candidate | `fed92466a60925a5fec9a032f0f1b023b498be38` (clean `main` worktree, CI full run 46435668807 green) |
| Host / model | Claude Code 2.1.332, `claude-sonnet-5-5` (matrix default) |
| Toolchain | Node v26.11.1, macOS arm64 |
| Concurrency | one lane at a time |
| Budget | US$100 authorized by the owner for the TTVO A/B and this release; this smoke stopped starting runs past US$15 and spent US$4.35 |
| Lane records | [`benchmarks/3.7.12.json`](benchmarks/3.7.12.json), compared with [`benchmarks/3.7.11.json`](benchmarks/3.7.11.json) |
| Local release gate | `run-all.sh --release` under machine load ~30: ten suites only timed out; each passed when rerun alone with its own command |

## Result

All eleven lanes reached `archived` with a passing pre-Land oracle.

| | 3.7.11 | 3.7.12 candidate | change |
|---|---|---|---|
| Passed (archived, oracle pass), ten shared lanes | 10/10 | 10/10 | |
| Wall time | 15.8 min | 17.4 min | +10% |
| Cost | US$3.75 | US$3.95 | +5% |
| Model requests | 88 | 98 | +11% |

| Lane | 3.7.11 | 3.7.12 candidate |
|---|---|---|
| bare-node-boundary | 6/6 · 0.70 min · $0.244 | 6/6 · 1.04 min · $0.302 |
| cart-coupons | 11/11 · 1.02 min · $0.379 | 11/11 · 1.70 min · $0.507 |
| database-migration-rollback | 6/6 · 1.38 min · $0.317 | 6/6 · 1.07 min · $0.301 |
| multi-service-event-flow | 6/6 · 1.33 min · $0.315 | 6/6 · 1.39 min · $0.312 |
| notes-api | 13/13 · 2.31 min · $0.490 | 13/13 · 2.97 min · $0.536 |
| project-tracker-api | 33/33 · 6.63 min · $0.896 | 33/33 · 6.08 min · $0.898 |
| python-api-validation | 5/5 · 0.81 min · $0.298 | 5/5 · 1.10 min · $0.243 |
| refactor-no-reproduction | 6/6 · 0.53 min · $0.269 | 6/6 · 0.81 min · $0.315 |
| tiny-feature | 8/8 · 0.51 min · $0.270 | 8/8 · 0.71 min · $0.305 |
| typescript-react-state | 6/6 · 0.57 min · $0.270 | 6/6 · 0.57 min · $0.227 |
| shop-ops-modules (new) | — | 11/11 · pass · $0.41 |

Single runs on a loaded machine. The four-round A/B of the same TTVO work
([2026-11-30 A/B](ab-ttvo-7991a26c-145a2e28-2026-11-30.md)) measured new/old
wall time 0.98 with a 95% interval of 0.91–1.07 and cost 0.97 (0.93–1.05), so
this +10%/+5% is within noise and not a regression claim.

## What this candidate changes

Since v3.7.11: Time to Verified Outcome in `metrics` and `outcomes`; Pi
session telemetry; failure digests in REPAIR; lane reuse within a change;
flaky-lane reruns; `relatedFiles`, `priorFailures`, and `selfCheck` in
EDIT/REPAIR; `cloop context`; model-tier outcomes and escalation; fixed-rule
improvement proposals and build parallelism in `outcomes`; opt-in
`execution.parallelSharedWorkspace`; the `shop-ops-modules` lab lane; test
runner isolation from a live Pi session. None of the lanes stopped for a user
decision.

## Not covered

- One run per lane; no repeated assurance.
- The lanes rarely reach a review repair, declare no lane `paths` except
  `shop-ops-modules`, and do not enable parallel tasks, so failure digests,
  lane reuse, prior failures, and parallel groups are exercised little or not
  at all.
- Claude Code only.
