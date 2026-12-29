# Scenario checkpoint: v3.7.21 candidate `e6c70d98` — 2026-12-29

[ภาษาไทย](scenario-checkpoint-candidate-e6c70d98-2026-12-29.th.md)

**Status:** all 37 paid lanes on Claude Code with `claude-sonnet-5-6`, one run each on one
clean commit: **37/37 archived with oracle pass** (391/391 cases) on the first run, no rerun.
Model, fixtures, and prompts match [v3.7.20](scenario-checkpoint-candidate-a81fc063-2026-12-28.md). This release changes
two on-demand skills and documentation; no runtime code changed. The total is 7% slower, and no
lane opened a changed skill, so the difference is not attributed to this release. n=1 per lane.

## Scope and conditions

| Item | Value |
|---|---|
| Candidate | `e6c70d98b70a9e40227f30d0d0a42054fd610933`, clean worktree, CI green ([run 52472603721](https://github.com/hashtagf/changeloop/actions/runs/52472603721)) |
| Changed since v3.7.20 | `test-design` and `ux-ui-principles` updated to `hashtagf/skills` 0.18.1; draft-version wording in templates and guides; the tests that pin the skill source. Nothing under `src/harness/runtime` |
| Lanes | Every paid row of `openspec-native-matrix.json` (37), one at a time, one disposable consumer each; matrix order with the two `order-inventory` lanes last |
| Host / model | Claude Code 2.1.358 (v3.7.20 ran on 2.1.357), `claude-sonnet-5-6` requested and answered in every lane |
| Toolchain | Node v26.11.1, macOS arm64 |
| Authority | Owner: release 3.7.21 with every lane; US$35 cap |
| Zero-cost gates | Default gate: one suite failed on a stale version pin; after the fix the affected suites (11), documentation 146/146, and full CI pass. Sentinel and `release:preflight` pass |
| Spend | **US$23.01**: host US$14.62 and configured reviewer US$8.39 (41 reviews); every lane measured |
| Delivery checks | Ordinary project command, clean install, and post-install tests pass in 37/37 lanes; quality measured in 37/37 |
| Raw evidence | Outside Git: `src/tests/bench/results/e2e-cc-all-e6c70d98-2026-12-29/`; archive `e2e-cc-e6c70d98-2026-12-29.tar.gz`, SHA-256 `d5ac3bbd4e91871980db72721eda7b00cb08e3b49566d7e0838e500eb7fb04e0` |
| Lane records | [`benchmarks/3.7.21.json`](benchmarks/3.7.21.json) |

## Results

| | 3.7.20 | 3.7.21 | Change |
|---|---|---|---|
| Passed (archived, oracle pass) | 37/37 | 37/37 | |
| Lane wall time | 74.3 min | 79.8 min | +7% |
| Wall time without `order-inventory-lifecycle` | 59.6 min | 62.1 min | +4% |
| Host cost | US$13.99 | US$14.62 | +5% |
| Host cost without `order-inventory-lifecycle` | US$12.55 | US$12.17 | −3% |
| Configured reviewer cost | US$7.99 | US$8.39 | +5% |
| Model requests | 397 | 375 | −6% |

Each cell is pass, oracle, wall minutes, and host cost (configured reviewer excluded).

| Lane | 3.7.20 | 3.7.21 |
|---|---|---|
| add-metrics | ✅ 8/8 · 1.01 min · $0.243 | ✅ 8/8 · 1 min · $0.192 |
| bare-node-boundary | ✅ 6/6 · 0.96 min · $0.222 | ✅ 6/6 · 1 min · $0.276 |
| cart-coupons | ✅ 11/11 · 1.46 min · $0.297 | ✅ 11/11 · 1.5 min · $0.291 |
| client-version-gate | ✅ 9/9 · 1.68 min · $0.318 | ✅ 9/9 · 0.99 min · $0.208 |
| config-flag | ✅ 11/11 · 1.01 min · $0.211 | ✅ 11/11 · 1.02 min · $0.221 |
| database-migration-rollback | ✅ 6/6 · 1.37 min · $0.368 | ✅ 6/6 · 1.55 min · $0.293 |
| dependency-upgrade | ✅ 8/8 · 1.22 min · $0.32 | ✅ 8/8 · 1.83 min · $0.337 |
| deprecate-option | ✅ 8/8 · 1.27 min · $0.289 | ✅ 8/8 · 1.24 min · $0.271 |
| feature-experiment | ✅ 8/8 · 1.01 min · $0.208 | ✅ 8/8 · 1.47 min · $0.237 |
| idempotent-refund | ✅ 12/12 · 2.79 min · $0.432 | ✅ 12/12 · 2.94 min · $0.481 |
| infra-config | ✅ 9/9 · 0.92 min · $0.229 | ✅ 9/9 · 0.94 min · $0.228 |
| interactive-ui-states | ✅ 10/10 · 2.08 min · $0.415 | ✅ 10/10 · 1.97 min · $0.377 |
| library-cli-flag | ✅ 8/8 · 0.88 min · $0.201 | ✅ 8/8 · 0.87 min · $0.197 |
| ml-eval-threshold | ✅ 9/9 · 1.06 min · $0.218 | ✅ 9/9 · 1.14 min · $0.228 |
| multi-service-event-flow | ✅ 6/6 · 1.51 min · $0.364 | ✅ 6/6 · 1.4 min · $0.298 |
| notes-api | ✅ 13/13 · 2.79 min · $0.426 | ✅ 13/13 · 2.89 min · $0.398 |
| order-inventory | ✅ 19/19 · 5.74 min · $0.929 | ✅ 19/19 · 5.48 min · $0.813 |
| order-inventory-lifecycle | ✅ 27/27 · 14.76 min · $1.44 | ✅ 27/27 · 17.77 min · $2.456 |
| owner-only-delete | ✅ 9/9 · 1.38 min · $0.289 | ✅ 9/9 · 1.31 min · $0.267 |
| platform-migration | ✅ 10/10 · 1.09 min · $0.222 | ✅ 10/10 · 1.18 min · $0.243 |
| platform-refund-slice | ✅ 12/12 · 3.11 min · $0.767 | ✅ 12/12 · 2.92 min · $0.687 |
| platform-tenant-contract | ✅ 15/15 · 4.14 min · $1.092 | ✅ 15/15 · 4.92 min · $1.238 |
| privacy-erasure | ✅ 9/9 · 1.24 min · $0.253 | ✅ 9/9 · 1.38 min · $0.276 |
| product-handoff | ✅ 10/10 · 1.58 min · $0.359 | ✅ 10/10 · 1.49 min · $0.346 |
| project-tracker-api | ✅ 33/33 · 3.2 min · $0.523 | ✅ 33/33 · 4.07 min · $0.6 |
| python-api-validation | ✅ 5/5 · 0.65 min · $0.173 | ✅ 5/5 · 0.71 min · $0.183 |
| refactor-no-reproduction | ✅ 6/6 · 1.16 min · $0.203 | ✅ 6/6 · 1.44 min · $0.265 |
| regression-fix-with-fixes | ✅ 10/10 · 1.65 min · $0.333 | ✅ 10/10 · 0.81 min · $0.183 |
| security-hotfix | ✅ 9/9 · 1.49 min · $0.309 | ✅ 9/9 · 1.84 min · $0.329 |
| shop-ops-modules | ✅ 11/11 · 1.45 min · $0.342 | ✅ 11/11 · 1.2 min · $0.234 |
| shop-ops-modules-parallel | ✅ 11/11 · 1.2 min · $0.354 | ✅ 11/11 · 1.18 min · $0.238 |
| speed-up-search | ✅ 11/11 · 1.27 min · $0.358 | ✅ 11/11 · 1.19 min · $0.337 |
| tiny-feature | ✅ 8/8 · 0.64 min · $0.151 | ✅ 8/8 · 0.69 min · $0.151 |
| typescript-react-state | ✅ 6/6 · 1.06 min · $0.164 | ✅ 6/6 · 2.05 min · $0.236 |
| visual-prototype-drift | ✅ 8/8 · 1.04 min · $0.228 | ✅ 8/8 · 1.2 min · $0.237 |
| visual-prototype-match | ✅ 7/7 · 1.34 min · $0.354 | ✅ 7/7 · 1.23 min · $0.375 |
| webhook-integration | ✅ 13/13 · 2.1 min · $0.384 | ✅ 13/13 · 2.02 min · $0.394 |

## Findings

1. **`order-inventory-lifecycle` was slower and dearer.** 14.8 to 17.8 min and US$1.44 to US$2.46.
   `change amend` was refused four times (once in v3.7.20): twice for the shape of the amendment,
   once for a task that covers an unknown requirement, and once for missing evidence capabilities.
   The amendment code is the same in both versions, so the v3.7.20 result for this lane (one
   refusal, 14.8 min) was partly a good run. The template still leaves room for these mistakes.
2. **The changed skills were not exercised.** No lane opened `test-design` or `ux-ui-principles`;
   the only skill files opened belong to `change`, in 18 lanes, as in v3.7.20. This checkpoint shows
   that the workflow still delivers. It says nothing about whether the new skill text helps.
3. **`change start --intent` was not refused for its form.** Form refusals fell from 2 to 0 and risk
   refusals from 6 to 4, on the same code: run-to-run variation.
4. **Quality.** Five lanes end with functions over the CRAP limit. `order-inventory-lifecycle` is
   new on that list (one function at 32.01) and `platform-tenant-contract` left it.
5. **Memory was not exercised.** No lane received a `premiseCheck`.

## Not covered

- Behavior of the updated skills in a live agent run.
- Pi and other hosts; repeats of the full portfolio (n=1 per lane).
