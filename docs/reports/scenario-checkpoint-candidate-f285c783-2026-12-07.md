# Scenario checkpoint: v3.7.17 candidate `f285c783` — 2026-12-07

[ภาษาไทย](scenario-checkpoint-candidate-f285c783-2026-12-07.th.md)

**Status:** all 37 paid lanes ran once on Claude Code with `claude-sonnet-5-5`,
the same host and model as the [v3.6.11 checkpoint](scenario-checkpoint-candidate-ca200a3-2026-11-09.md).
36 passed on the first run. `order-inventory` stopped with no route and passed
on its rerun. **Against v3.6.11 on the 31 shared lanes:** 30/31 pass in both,
measured cost **−32%** (US$21.52 → US$14.55) and host wall time **−45%**
(8,628 s → 4,786 s). n=1 per lane, so this is a smoke check, not a stable speed
or cost claim.

## Scope and conditions

| Item | Value |
|---|---|
| Candidate | `f285c78319e58995af0ad7630c2751c9cac3423c`, clean worktree, CI green ([run 47820487569](https://github.com/hashtagf/changeloop/actions/runs/47820487569)) |
| Lanes | Every paid row of `openspec-native-matrix.json` (37), in sequence, one disposable consumer each |
| Host / model | Claude Code 2.1.332, `ANTHROPIC_MODEL=claude-sonnet-5-5`, every lane reported it. v3.6.11 ran on Claude Code 2.1.319 |
| Toolchain | Node v26.11.1, macOS arm64 |
| Authority | The owner asked for every paid lane and a comparison with the latest 3.6; driver stop threshold US$55 |
| Zero-cost gates | Default gate 304/304 suites; `bench:openspec-native:sentinel` pass |
| Spend | US$17.25 for the 37 first runs plus US$0.99 for the `order-inventory` rerun: **US$18.24** measured. The configured AI reviewer runs as a separate process and is not included |
| Raw evidence | Outside Git: `src/tests/bench/results/e2e-cc-all-f285c783-2026-12-07/` |
| Lane records | [`benchmarks/3.7.17.json`](benchmarks/3.7.17.json) |

## Results

Cells are pass, measured host cost, scorecard `wallMs` (host only), and oracle
score, matching the v3.6.11 report.

| lane | v3.6.11 (sonnet) | v3.7.17 candidate (sonnet) |
|---|---|---|
| add-metrics | ✓ $0.44 55s | ✓ $0.26 55s 8/8 |
| bare-node-boundary | ✓ $0.42 102s | ✓ $0.27 49s 6/6 |
| cart-coupons | ✓ $0.62 137s | ✓ $0.38 82s 11/11 |
| client-version-gate | ✓ $0.49 100s | ✓ $0.34 175s 9/9 |
| config-flag | ✓ $0.50 110s | ✓ $0.30 53s 11/11 |
| database-migration-rollback | ✓ $0.50 125s | ✓ $0.34 72s 6/6 |
| dependency-upgrade | ✓ $0.52 125s | ✓ $0.32 65s 8/8 |
| deprecate-option | ✓ $0.53 101s | ✓ $0.34 79s 8/8 |
| feature-experiment | ✓ $0.42 67s | ✓ $0.29 166s 8/8 |
| idempotent-refund | ✓ $0.57 190s | ✓ $0.52 283s 12/12 |
| infra-config | ✓ $0.42 51s | ✓ $0.27 54s 9/9 |
| interactive-ui-states | — | ✓ $0.36 91s 10/10 |
| library-cli-flag | ✓ $0.40 78s | ✓ $0.24 35s 8/8 |
| ml-eval-threshold | ✓ $0.45 65s | ✓ $0.27 50s 9/9 |
| multi-service-event-flow | ✓ $0.43 104s | ✓ $0.26 58s 6/6 |
| notes-api | ✓ $0.64 221s | ✓ $0.44 148s 13/13 |
| order-inventory | ✓ $1.41 586s | ✓ $0.99 472s 19/19 (rerun; first run stopped, see finding 2) |
| order-inventory-lifecycle | ✓ $4.84 2432s | ✓ $2.85 1437s 27/27 |
| owner-only-delete | ✓ $0.44 102s | ✓ $0.27 77s 9/9 |
| platform-migration | ✓ $0.55 110s | ✓ $0.27 48s 10/10 |
| platform-refund-slice | — | ✓ $0.44 203s 12/12 |
| platform-tenant-contract | — | ✓ $0.80 322s 15/15 |
| privacy-erasure | ✓ $0.47 72s | ✓ $0.26 64s 9/9 |
| product-handoff | — | ✓ $0.47 115s 10/10 |
| project-tracker-api | ✗ $1.88 2695s (32/33, `CASE_TESTS_EXIST`) | ✓ $0.64 266s 33/33 |
| python-api-validation | ✓ $0.38 76s | ✓ $0.28 58s 5/5 |
| refactor-no-reproduction | ✓ $0.44 65s | ✓ $0.22 31s 6/6 |
| regression-fix-with-fixes | ✓ $0.53 135s | ✓ $0.26 55s 10/10 |
| security-hotfix | ✓ $0.43 80s | ✓ $0.27 61s 9/9 |
| shop-ops-modules | — | ✓ $0.34 97s 11/11 |
| shop-ops-modules-parallel | — | ✓ $0.29 56s 11/11 |
| speed-up-search | ✓ $0.49 110s | ✓ $0.27 51s 11/11 |
| tiny-feature | ✓ $0.35 90s | ✓ $0.29 49s 8/8 |
| typescript-react-state | ✓ $0.43 90s | ✓ $0.23 33s 6/6 |
| visual-prototype-drift | ✓ $0.51 103s | ✓ $0.32 68s 8/8 |
| visual-prototype-match | ✓ $0.50 81s | ✓ $0.38 104s 7/7 |
| webhook-integration | ✓ $0.52 170s | ✓ $0.36 152s 13/13 |

| | v3.6.11 | v3.7.17 candidate |
|---|---|---|
| 31 shared lanes | 30/31, US$21.52, 8,628 s | 30/31, US$14.55, 4,786 s (first runs) |
| All lanes | 31 | 37/37 after one rerun, US$15.68 recorded |

On the shared lanes the candidate passes `project-tracker-api` (33/33 in 266 s;
v3.6.11 failed `CASE_TESTS_EXIST` after 2,695 s) and failed `order-inventory`
on its first run (finding 2). Every passing lane reached `archived` with a full
oracle score.

## Findings

1. **Cheaper on every shared lane, faster on most.** All 31 shared lanes cost
   less; 25 also take less time. The long lanes moved most: `order-inventory-lifecycle`
   2,432 s → 1,437 s and US$4.84 → US$2.85, `project-tracker-api` 2,695 s →
   266 s. Request counts are low (8–11 on small lanes). Part of the gain may come
   from the newer Claude Code host; this run does not separate the two.
2. **`order-inventory` stopped with no route (fixed after the candidate).** The
   AI reviewer asked for SDK tests against the real backend. Cross-repository
   imports are refused, so the agent tried a semantic amendment that rewords the
   scenario. The amendment added no task, so its derived `test` provider named no
   repository, and three repository providers serve `test`; the harness refused
   with "cannot choose which provider" and pointed at execution providers the
   agent cannot edit. After 20 tool errors the agent stopped and asked the user.
   The rerun passed (19/19, US$0.99, 472 s) because its review did not raise that
   finding. Fix: an amendment reuses the provider of the repository whose tasks
   carry the claims, and the remaining refusal names a provider to declare; the
   regression test fails on the candidate code.
3. **Three lanes slower, all inside Prove.** `feature-experiment` (67 → 166 s)
   spent 120 s in the test discrimination base run: the new test file stayed
   open on the base tree until the two-minute bound, while the same test took
   0.1 s on the change. Fix: the base run is bounded by 20 times the head run
   (at least 15 s). `client-version-gate` (100 → 175 s) and `idempotent-refund`
   (190 → 283 s) spent 92 s and 73 s in the configured AI review and its repair,
   which found and closed a real defect in `client-version-gate`.
4. **Six lanes have no 3.6 baseline** (`shop-ops-modules`,
   `shop-ops-modules-parallel`, `interactive-ui-states`, `product-handoff`,
   `platform-tenant-contract`, `platform-refund-slice`); all pass.

## Fix confirmation on `5b7c15ba`

The release commit `5b7c15ba` (CI green, [run 47846905283](https://github.com/hashtagf/changeloop/actions/runs/47846905283))
reran the two lanes the fixes touch, same host and model:

| lane | `f285c783` | `5b7c15ba` |
|---|---|---|
| feature-experiment | ✓ $0.29 166 s, harness 125 s | ✓ $0.26 49 s, harness 5 s |
| order-inventory | ✗ first run stopped; ✓ $0.99 472 s on rerun | ✓ $1.28 579 s, 19/19 |

The base run no longer holds Prove for two minutes. `order-inventory` passed
without stopping; its review did not raise the cross-repository finding, so
this run does not exercise the amendment path, which the regression test
covers. `benchmarks/3.7.17.json` keeps these two runs for the lanes. Spend
US$1.55, total US$19.79.

## Pi smoke (separate host)

Before the full matrix, `interactive-ui-states` ran once on Pi 1.7.0
(`claude-sonnet-5-5`, subscription provider): archived, 10/10, US$0.34, 158 s,
21 requests. v3.7.16 on the same host: US$0.20, 7 requests. One run each; not
included in the comparison above. Its first attempt failed before any model
call because the lab passed a named-account provider Pi does not register.

## Not covered

- Repeated runs: n=1 per lane, so the size of the gain is not established.
- The two fixes land after `f285c783`; the lanes they touch are rerun on the
  release commit below.
