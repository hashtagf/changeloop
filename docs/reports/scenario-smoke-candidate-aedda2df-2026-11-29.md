# Scenario smoke: v3.7.11 candidate `aedda2df` (2026-11-29)

**Scope:** the ten paid lanes recorded for v3.7.10, run once each on the
release candidate. This is a smoke check (n=1), not a repeated-assurance or
speedup claim. Raw run bundles stay outside Git under
`.claude/tests/bench/results/egm-aedda2df-cc/`.

| Item | Value |
|---|---|
| Candidate | `aedda2df65371c6709232f053e1f3622bbf02bf7` (clean `main`, CI `--full` green, run 46252559994) |
| Host / model | Claude Code 2.1.332, `claude-sonnet-5-5` (matrix default) |
| Toolchain | Node v26.11.1, macOS arm64 |
| Concurrency | one lane at a time |
| Budget | US$10 authorized by the owner for the whole smoke; per-lane cost cap US$0.90 (US$1.50 for `project-tracker-api`) |
| Lane records | [`benchmarks/3.7.11.json`](benchmarks/3.7.11.json), compared with [`benchmarks/3.7.10.json`](benchmarks/3.7.10.json) |

## Result

All ten lanes reached `archived` with a passing pre-Land oracle.

| | 3.7.10 | 3.7.11 candidate | change |
|---|---|---|---|
| Passed (archived, oracle pass) | 10/10 | 10/10 | |
| Wall time | 17.0 min | 15.8 min | −7% |
| Cost | US$3.77 | US$3.75 | −1% |
| Model requests | 91 | 88 | −3% |

| Lane | 3.7.10 | 3.7.11 candidate |
|---|---|---|
| bare-node-boundary | 6/6 · 0.83 min · $0.288 | 6/6 · 0.70 min · $0.244 |
| cart-coupons | 11/11 · 1.34 min · $0.447 | 11/11 · 1.02 min · $0.379 |
| database-migration-rollback | 6/6 · 1.15 min · $0.312 | 6/6 · 1.38 min · $0.317 |
| multi-service-event-flow | 6/6 · 1.27 min · $0.261 | 6/6 · 1.33 min · $0.315 |
| notes-api | 13/13 · 2.61 min · $0.480 | 13/13 · 2.31 min · $0.490 |
| project-tracker-api | 33/33 · 7.44 min · $0.927 | 33/33 · 6.63 min · $0.896 |
| python-api-validation | 5/5 · 0.76 min · $0.232 | 5/5 · 0.81 min · $0.298 |
| refactor-no-reproduction | 6/6 · 0.50 min · $0.270 | 6/6 · 0.53 min · $0.269 |
| tiny-feature | 8/8 · 0.58 min · $0.280 | 8/8 · 0.51 min · $0.270 |
| typescript-react-state | 6/6 · 0.52 min · $0.273 | 6/6 · 0.57 min · $0.270 |

Time and cost differences per lane are within the noise of a single run. Wall
time is the runner's scorecard stopwatch on both sides; it excludes the lab's
install and seed setup.

## What this candidate changes

Since v3.7.10: six-layer quality readiness with codebase floors, data domains,
and a feedback layer; AI review findings carry a category code that `cloop
lessons` counts; the two causes of `contract-invalid` are caught at draft
intake; a test lane may declare `affected` tests that run before Prove;
`cloop outcomes` reports comparable before/after rates and causes; readiness
edge-case fixes; and two review-recovery fixes (a coded finding is recorded,
a verdict on a superseded workspace no longer blocks a new review). None of
the ten lanes stopped for a user decision.

## Not covered

- One run per lane; no repeated assurance.
- The ten lanes use small single-repository seeds that declare no `affected`
  test command and no review finding that reached a repair, so the affected
  preflight and finding codes have deterministic coverage only.
- No production or dogfood evidence.
