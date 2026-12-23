# Scenario checkpoint: v3.7.19 candidate `93e047d2` — 2026-12-23

[ภาษาไทย](scenario-checkpoint-candidate-93e047d2-2026-12-23.th.md)

**Status:** all 37 paid lanes on Claude Code with `claude-sonnet-5-6`, one run each on one
clean commit: **37/37 archived with oracle pass** (391/391 cases) on the first run, no
rerun. This is the first checkpoint on Sonnet 5.6. [v3.7.18](scenario-checkpoint-candidate-982bcb79-2026-12-22.md)
ran on Sonnet 5.5 and an older Claude Code, so time, cost, and request differences are **not**
attributed to Change Loop, and `lane-results.mjs compare` totals no lane. The new memory
features did not trigger in any lane; these runs show they do no harm, not that they help.

## Scope and conditions

| Item | Value |
|---|---|
| Candidate | `93e047d2d01dc9f72256ea1112cb5d48ae6ec628`, clean worktree, CI green ([run 51366051007](https://github.com/hashtagf/changeloop/actions/runs/51366051007)) |
| Lanes | Every paid row of `openspec-native-matrix.json` (37), in the v3.7.18 order, one at a time, one disposable consumer each |
| Host / model | Claude Code 2.1.357, `claude-sonnet-5-6` requested and answered in every lane; v3.7.18 ran on 2.1.346 with `claude-sonnet-5-5` |
| Toolchain | Node v26.11.1, macOS arm64 |
| Authority | Owner: push, paid test, then release; all 37 lanes, US$45 cap for this run |
| Zero-cost gates | Default gate 303/303 and documentation 146/146 before the commit; sentinel and `release:preflight` pass |
| Spend | At least **US$22.56**: host US$14.83 and configured reviewer US$7.73 (36 reviews). `shop-ops-modules-parallel` has no host cost (unavailable) and `order-inventory-lifecycle` only a partial one |
| Delivery checks | Ordinary project command, clean install, and post-install tests pass in 37/37 lanes; quality measured in 37/37 |
| Raw evidence | Outside Git: `src/tests/bench/results/e2e-cc-all-93e047d2-2026-12-23/`; archive `e2e-cc-93e047d2-2026-12-23.tar.gz`, SHA-256 `103c436532fb1db5f13db8c94486f9e6abe72eb86e6c354db33cfb7f39101d8a` |
| Lane records | [`benchmarks/3.7.19.json`](benchmarks/3.7.19.json), the first record that keeps the model |

## Results

Side by side only: the model and the host version both changed, so no change column is given.

| | 3.7.18 (Sonnet 5.5) | 3.7.19 (Sonnet 5.6) |
|---|---|---|
| Passed (archived, oracle pass) | 37/37, after one fix and three reruns | 37/37 on the first run |
| Lane wall time | 110.7 min | 78.3 min |
| Host cost | US$17.21 | at least US$14.83 |
| Configured reviewer cost | US$10.54 | US$7.73 |
| Model requests | 749 | 425 |

Cells are pass, oracle, wall minutes, and host cost (configured reviewer excluded).

| Lane | 3.7.18 | 3.7.19 |
|---|---|---|
| add-metrics | ✅ 8/8 · 0.79 min · $0.244 | ✅ 8/8 · 1.03 min · $0.232 |
| bare-node-boundary | ✅ 6/6 · 0.72 min · $0.196 | ✅ 6/6 · 0.92 min · $0.21 |
| cart-coupons | ✅ 11/11 · 1.41 min · $0.273 | ✅ 11/11 · 1.33 min · $0.286 |
| client-version-gate | ✅ 9/9 · 0.93 min · $0.188 | ✅ 9/9 · 1.54 min · $0.302 |
| config-flag | ✅ 11/11 · 0.75 min · $0.171 | ✅ 11/11 · 1.12 min · $0.234 |
| database-migration-rollback | ✅ 6/6 · 1.24 min · $0.24 | ✅ 6/6 · 1.39 min · $0.314 |
| dependency-upgrade | ✅ 8/8 · 0.91 min · $0.19 | ✅ 8/8 · 1.11 min · $0.311 |
| deprecate-option | ✅ 8/8 · 1.55 min · $0.277 | ✅ 8/8 · 1.27 min · $0.263 |
| feature-experiment | ✅ 8/8 · 0.78 min · $0.25 | ✅ 8/8 · 0.94 min · $0.268 |
| idempotent-refund | ✅ 12/12 · 7.47 min · $0.693 | ✅ 12/12 · 2.29 min · $0.406 |
| infra-config | ✅ 9/9 · 0.76 min · $0.222 | ✅ 9/9 · 0.81 min · $0.259 |
| interactive-ui-states | ✅ 10/10 · 1.25 min · $0.26 | ✅ 10/10 · 1.52 min · $0.268 |
| library-cli-flag | ✅ 8/8 · 0.58 min · $0.188 | ✅ 8/8 · 0.86 min · $0.224 |
| ml-eval-threshold | ✅ 9/9 · 1.95 min · $0.218 | ✅ 9/9 · 1.04 min · $0.249 |
| multi-service-event-flow | ✅ 6/6 · 1.53 min · $0.272 | ✅ 6/6 · 1.46 min · $0.319 |
| notes-api | ✅ 13/13 · 2.49 min · $0.414 | ✅ 13/13 · 3.33 min · $0.456 |
| order-inventory | ✅ 19/19 · 7.86 min · $0.895 | ✅ 19/19 · 5.28 min · $0.799 |
| order-inventory-lifecycle | ✅ 27/27 · 42.14 min · $5.427 | ✅ 27/27 · 19.03 min · $2.496 |
| owner-only-delete | ✅ 9/9 · 1.24 min · $0.231 | ✅ 9/9 · 1.19 min · $0.289 |
| platform-migration | ✅ 10/10 · 0.87 min · $0.193 | ✅ 10/10 · 1.07 min · $0.221 |
| platform-refund-slice | ✅ 12/12 · 2.82 min · $0.421 | ✅ 12/12 · 2.81 min · $0.761 |
| platform-tenant-contract | ✅ 15/15 · 7.19 min · $0.975 | ✅ 15/15 · 4.94 min · $1.22 |
| privacy-erasure | ✅ 9/9 · 0.72 min · $0.204 | ✅ 9/9 · 1.3 min · $0.292 |
| product-handoff | ✅ 10/10 · 1.85 min · $0.416 | ✅ 10/10 · 1.67 min · $0.408 |
| project-tracker-api | ✅ 33/33 · 6.53 min · $0.763 | ✅ 33/33 · 3.86 min · $0.609 |
| python-api-validation | ✅ 5/5 · 0.52 min · $0.146 | ✅ 5/5 · 0.61 min · $0.179 |
| refactor-no-reproduction | ✅ 6/6 · 0.96 min · $0.193 | ✅ 6/6 · 2.19 min · $0.43 |
| regression-fix-with-fixes | ✅ 10/10 · 1.38 min · $0.273 | ✅ 10/10 · 0.83 min · $0.274 |
| security-hotfix | ✅ 9/9 · 0.68 min · $0.166 | ✅ 9/9 · 1.68 min · $0.312 |
| shop-ops-modules | ✅ 11/11 · 1.15 min · $0.294 | ✅ 11/11 · 1.13 min · $0.237 |
| shop-ops-modules-parallel | ✅ 11/11 · 1.82 min · $0.622 | ✅ 11/11 · 1.18 min · cost n/a |
| speed-up-search | ✅ 11/11 · 1.26 min · $0.328 | ✅ 11/11 · 1.14 min · $0.339 |
| tiny-feature | ✅ 8/8 · 0.57 min · $0.14 | ✅ 8/8 · 0.67 min · $0.155 |
| typescript-react-state | ✅ 6/6 · 0.72 min · $0.239 | ✅ 6/6 · 0.96 min · $0.176 |
| visual-prototype-drift | ✅ 8/8 · 1.11 min · $0.285 | ✅ 8/8 · 1.35 min · $0.272 |
| visual-prototype-match | ✅ 7/7 · 1.2 min · $0.306 | ✅ 7/7 · 1.19 min · $0.322 |
| webhook-integration | ✅ 13/13 · 2.96 min · $0.394 | ✅ 13/13 · 2.27 min · $0.438 |

## Findings

1. **An interrupted run on the previous commit.** `c37aa558` ran 13 lanes on Sonnet 5.5 and
   Claude Code 2.1.346, the v3.7.18 setup, before the owner stopped it to add one more change:
   13/13 passed for US$9.64. Against the first v3.7.18 run of the same lanes (12/13): total cost
   US$10.02 → US$9.64, wall 36.6 → 34.5 min, requests 211 → 194. n=1 per lane and within
   run-to-run noise. The interrupted fourteenth lane has no result and its cost is unmeasured.
   None of this counts toward the 37 above.
2. **Memory was not exercised.** No retained lane file holds a `lessonDraft` or a
   `premiseCheck`. Lanes start without recorded lessons, so benefit must be measured in real
   projects.
3. **Quality findings are not new.** Five lanes (`interactive-ui-states`, both visual lanes,
   `platform-refund-slice`, `platform-tenant-contract`) end with functions over the CRAP limit,
   the same count per lane as v3.7.18. `platform-tenant-contract`'s maximum rose from 56 to 90.
4. **Unmeasured cost.** Why the host gave no cost for `shop-ops-modules-parallel` was not
   investigated; the record keeps it null.

## Not covered

- Pi and other hosts; repeats (n=1 per lane).
- Whether v3.7.19 is faster or cheaper than v3.7.18: that needs v3.7.18 on Sonnet 5.6.
- The effect of lane reuse and light-lanes-first on projects with slow quality lanes.
