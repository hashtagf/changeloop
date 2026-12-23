# Scenario checkpoint: v3.7.18 candidate `5a15d237` + `982bcb79` — 2026-12-22

[ภาษาไทย](scenario-checkpoint-candidate-982bcb79-2026-12-22.th.md)

**Status:** all 37 paid lanes on Claude Code with `claude-sonnet-5-5`, the host and
model of the [v3.7.17 checkpoint](scenario-checkpoint-candidate-f285c783-2026-12-07.md).
34 passed on `5a15d237`. One failure was a harness bug (a review finding in a selected
repository's file outside the dispatched scope stopped the change), fixed in
`982bcb79`; the three failed lanes then passed on `982bcb79`. **37/37 archived with
oracle pass.** Against v3.7.17: host cost **+8%** (US$15.95 → US$17.21), wall **+25%**,
model requests **+48%**, almost all from one lane (`order-inventory-lifecycle`:
24 → 42 min, US$2.85 → US$5.43, 278 requests). Without that lane: host cost **−10%**,
wall **+6%**. n=1 per lane: a smoke check, not a stable speed or cost claim.

## Scope and conditions

| Item | Value |
|---|---|
| Candidate | `5a15d2377609f117553916bf077fccfce492d6bc` (34 lanes) and `982bcb79b6d38dfd79af05c93c6ab65bd09a6138` (3 reruns), clean worktree, CI green on `5a15d237` ([run 51122206599](https://github.com/hashtagf/changeloop/actions/runs/51122206599)) |
| Lanes | Every paid row of `openspec-native-matrix.json` (37), in the v3.7.17 order, one disposable consumer each |
| Host / model | Claude Code 2.1.346, `claude-sonnet-5-5`; v3.7.17 ran on 2.1.332 |
| Toolchain | Node v26.11.1, macOS arm64 |
| Authority | Owner: full checkpoint then release, US$30; raised to US$45 to fix the review-scope bug and rerun the failed lanes |
| Zero-cost gates | Default gate green on both commits; `release:preflight` releaseReady; sentinel pass |
| Spend | US$25.32 (37 lanes on `5a15d237`) + US$10.59 (3 reruns) = **US$35.91**, host and configured reviewer. The reviewer is US$10.54 of the kept runs; v3.7.17's record has no reviewer cost |
| Raw evidence | Outside Git: `src/tests/bench/results/e2e-cc-all-5a15d237-2026-12-19/`, `src/tests/bench/results/e2e-cc-rerun-2026-12-22/` |
| Lane records | [`benchmarks/3.7.18.json`](benchmarks/3.7.18.json) (latest run per lane) |

## Results

| | 3.7.17 | 3.7.18 | change |
|---|---|---|---|
| Passed (archived, oracle pass) | 37/37 | 37/37 | |
| Wall time | 88.7 min | 110.7 min | +25% |
| Host cost | US$15.95 | US$17.21 | +8% |
| Model requests | 505 | 749 | +48% |
| Without `order-inventory-lifecycle`: host cost, wall | US$13.10, 64.8 min | US$11.78, 68.5 min | −10%, +6% |

Cells are pass, oracle, wall minutes, and host cost (configured reviewer excluded, as in the v3.7.17 record).

| Lane | 3.7.17 | 3.7.18 |
|---|---|---|
| add-metrics | ✅ 8/8 · 0.91 min · $0.261 | ✅ 8/8 · 0.79 min · $0.244 |
| bare-node-boundary | ✅ 6/6 · 0.81 min · $0.269 | ✅ 6/6 · 0.72 min · $0.196 |
| cart-coupons | ✅ 11/11 · 1.37 min · $0.379 | ✅ 11/11 · 1.41 min · $0.273 |
| client-version-gate | ✅ 9/9 · 2.91 min · $0.339 | ✅ 9/9 · 0.93 min · $0.188 |
| config-flag | ✅ 11/11 · 0.89 min · $0.303 | ✅ 11/11 · 0.75 min · $0.171 |
| database-migration-rollback | ✅ 6/6 · 1.2 min · $0.34 | ✅ 6/6 · 1.24 min · $0.24 |
| dependency-upgrade | ✅ 8/8 · 1.08 min · $0.318 | ✅ 8/8 · 0.91 min · $0.19 |
| deprecate-option | ✅ 8/8 · 1.31 min · $0.344 | ✅ 8/8 · 1.55 min · $0.277 |
| feature-experiment | ✅ 8/8 · 0.82 min · $0.263 | ✅ 8/8 · 0.78 min · $0.25 |
| idempotent-refund | ✅ 12/12 · 4.71 min · $0.519 | ✅ 12/12 · 7.47 min · $0.693 |
| infra-config | ✅ 9/9 · 0.9 min · $0.271 | ✅ 9/9 · 0.76 min · $0.222 |
| interactive-ui-states | ✅ 10/10 · 1.51 min · $0.365 | ✅ 10/10 · 1.25 min · $0.26 |
| library-cli-flag | ✅ 8/8 · 0.58 min · $0.236 | ✅ 8/8 · 0.58 min · $0.188 |
| ml-eval-threshold | ✅ 9/9 · 0.83 min · $0.272 | ✅ 9/9 · 1.95 min · $0.218 |
| multi-service-event-flow | ✅ 6/6 · 0.96 min · $0.26 | ✅ 6/6 · 1.53 min · $0.272 |
| notes-api | ✅ 13/13 · 2.47 min · $0.44 | ✅ 13/13 · 2.49 min · $0.414 |
| order-inventory | ✅ 19/19 · 9.65 min · $1.284 | ✅ 19/19 · 7.86 min · $0.895 |
| order-inventory-lifecycle | ✅ 27/27 · 23.95 min · $2.846 | ✅ 27/27 · 42.14 min · $5.427 |
| owner-only-delete | ✅ 9/9 · 1.29 min · $0.269 | ✅ 9/9 · 1.24 min · $0.231 |
| platform-migration | ✅ 10/10 · 0.8 min · $0.272 | ✅ 10/10 · 0.87 min · $0.193 |
| platform-refund-slice | ✅ 12/12 · 3.39 min · $0.438 | ✅ 12/12 · 2.82 min · $0.421 |
| platform-tenant-contract | ✅ 15/15 · 5.37 min · $0.798 | ✅ 15/15 · 7.19 min · $0.975 |
| privacy-erasure | ✅ 9/9 · 1.07 min · $0.261 | ✅ 9/9 · 0.72 min · $0.204 |
| product-handoff | ✅ 10/10 · 1.91 min · $0.47 | ✅ 10/10 · 1.85 min · $0.416 |
| project-tracker-api | ✅ 33/33 · 4.43 min · $0.641 | ✅ 33/33 · 6.53 min · $0.763 |
| python-api-validation | ✅ 5/5 · 0.97 min · $0.277 | ✅ 5/5 · 0.52 min · $0.146 |
| refactor-no-reproduction | ✅ 6/6 · 0.52 min · $0.221 | ✅ 6/6 · 0.96 min · $0.193 |
| regression-fix-with-fixes | ✅ 10/10 · 0.91 min · $0.255 | ✅ 10/10 · 1.38 min · $0.273 |
| security-hotfix | ✅ 9/9 · 1.02 min · $0.265 | ✅ 9/9 · 0.68 min · $0.166 |
| shop-ops-modules | ✅ 11/11 · 1.61 min · $0.339 | ✅ 11/11 · 1.15 min · $0.294 |
| shop-ops-modules-parallel | ✅ 11/11 · 0.94 min · $0.292 | ✅ 11/11 · 1.82 min · $0.622 |
| speed-up-search | ✅ 11/11 · 0.85 min · $0.266 | ✅ 11/11 · 1.26 min · $0.328 |
| tiny-feature | ✅ 8/8 · 0.81 min · $0.29 | ✅ 8/8 · 0.57 min · $0.14 |
| typescript-react-state | ✅ 6/6 · 0.55 min · $0.228 | ✅ 6/6 · 0.72 min · $0.239 |
| visual-prototype-drift | ✅ 8/8 · 1.14 min · $0.319 | ✅ 8/8 · 1.11 min · $0.285 |
| visual-prototype-match | ✅ 7/7 · 1.74 min · $0.38 | ✅ 7/7 · 1.2 min · $0.306 |
| webhook-integration | ✅ 13/13 · 2.53 min · $0.36 | ✅ 13/13 · 2.96 min · $0.394 |

## Findings

1. **Review-scope bug (fixed in `982bcb79`).** In `order-inventory-lifecycle` on
   `5a15d237` the reviewer named `backend/orders.test.mjs`, edited after the delta was
   dispatched. Only root files were accepted outside the scope, so the result was
   unbindable, review infrastructure was exhausted, the reset decision ref could not be
   reused, and the agent stopped for a user decision. A file of any selected product
   repository now binds as a repairable outside-scope finding.
2. **`order-inventory`** failed `CASE_EXPIRY_BOUNDARY` (18/19) on `5a15d237`, an agent
   miss; it passed 19/19 on the rerun. v3.7.17 also needed a rerun for this lane.
3. **`visual-prototype-match`** stopped on `5a15d237` because both scenarios were bound to
   the strict prototype while the screenshot script captured only the default state; the
   agent asked whether to narrow the spec. It passed 7/7 on the rerun. One run each, so
   whether this recurs is unknown.
4. **`order-inventory-lifecycle` cost** on the rerun (278 requests, 42 min) carries the
   whole regression. It passed; the cause of the extra rounds is not yet attributed.
5. **Configured reviewer spend** (US$10.54) is now on every scorecard. It is close to the
   host cost and was not measured for v3.7.17, so total cost cannot be compared yet.

## Not covered

- Pi and other hosts.
- Repeats: n=1 per lane.
- A paid check that hiding the 35 non-phase skills lowers per-request tokens on these lanes.
