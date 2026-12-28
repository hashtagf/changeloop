# Scenario checkpoint: v3.7.20 candidate `a81fc063` — 2026-12-28

[ภาษาไทย](scenario-checkpoint-candidate-a81fc063-2026-12-28.th.md)

**Status:** all 37 paid lanes on Claude Code with `claude-sonnet-5-6`, one run each on one
clean commit: **37/37 archived with oracle pass** (391/391 cases) on the first run, no rerun.
Host, model, fixtures, and prompts match [v3.7.19](scenario-checkpoint-candidate-93e047d2-2026-12-23.md),
so the lanes are comparable. The total is 5% faster, but one lane explains all of it; the other
36 together did not get faster. n=1 per lane.

## Scope and conditions

| Item | Value |
|---|---|
| Candidate | `a81fc063d585998dd42cedc1cf943f7fe9fc07fb`, clean worktree, CI green ([run 51723330718](https://github.com/hashtagf/changeloop/actions/runs/51723330718)) |
| Lanes | Every paid row of `openspec-native-matrix.json` (37), one at a time, one disposable consumer each; matrix order with the two `order-inventory` lanes last |
| Host / model | Claude Code 2.1.357, `claude-sonnet-5-6` requested and answered in every lane; the same as v3.7.19 |
| Toolchain | Node v26.11.1, macOS arm64 |
| Authority | Owner: finish everything, then release one patch version; US$45 cap |
| Zero-cost gates | Default gate and documentation 146/146 before the commit; sentinel and `release:preflight` pass |
| Spend | **US$21.98**: host US$13.99 and configured reviewer US$7.99 (39 reviews); every lane measured |
| Delivery checks | Ordinary project command, clean install, and post-install tests pass in 37/37 lanes; quality measured in 37/37 |
| Raw evidence | Outside Git: `src/tests/bench/results/e2e-cc-all-a81fc063-2026-12-28/`; archive `e2e-cc-a81fc063-2026-12-28.tar.gz`, SHA-256 `49ec127d005df00294fea1a27d557540c31955bca620b0628cf5b8965226646b` |
| Lane records | [`benchmarks/3.7.20.json`](benchmarks/3.7.20.json) |

## Results

| | 3.7.19 | 3.7.20 | Change |
|---|---|---|---|
| Passed (archived, oracle pass) | 37/37 | 37/37 | |
| Lane wall time | 78.3 min | 74.3 min | −5% |
| Wall time without `order-inventory-lifecycle` | 59.3 min | 59.6 min | +1% |
| Host cost | at least US$14.83 | US$13.99 | not claimed: v3.7.19 lacks one lane's cost and has part of another's |
| Host cost, the 35 lanes fully measured in both | US$12.33 | US$12.19 | −1% |
| Configured reviewer cost | US$7.73 | US$7.99 | +3% |
| Model requests | 425 | 397 | −7% |

Each cell is pass, oracle, wall minutes, and host cost (configured reviewer excluded).

| Lane | 3.7.19 | 3.7.20 |
|---|---|---|
| add-metrics | ✅ 8/8 · 1.03 min · $0.232 | ✅ 8/8 · 1.01 min · $0.243 |
| bare-node-boundary | ✅ 6/6 · 0.92 min · $0.21 | ✅ 6/6 · 0.96 min · $0.222 |
| cart-coupons | ✅ 11/11 · 1.33 min · $0.286 | ✅ 11/11 · 1.46 min · $0.297 |
| client-version-gate | ✅ 9/9 · 1.54 min · $0.302 | ✅ 9/9 · 1.68 min · $0.318 |
| config-flag | ✅ 11/11 · 1.12 min · $0.234 | ✅ 11/11 · 1.01 min · $0.211 |
| database-migration-rollback | ✅ 6/6 · 1.39 min · $0.314 | ✅ 6/6 · 1.37 min · $0.368 |
| dependency-upgrade | ✅ 8/8 · 1.11 min · $0.311 | ✅ 8/8 · 1.22 min · $0.32 |
| deprecate-option | ✅ 8/8 · 1.27 min · $0.263 | ✅ 8/8 · 1.27 min · $0.289 |
| feature-experiment | ✅ 8/8 · 0.94 min · $0.268 | ✅ 8/8 · 1.01 min · $0.208 |
| idempotent-refund | ✅ 12/12 · 2.29 min · $0.406 | ✅ 12/12 · 2.79 min · $0.432 |
| infra-config | ✅ 9/9 · 0.81 min · $0.259 | ✅ 9/9 · 0.92 min · $0.229 |
| interactive-ui-states | ✅ 10/10 · 1.52 min · $0.268 | ✅ 10/10 · 2.08 min · $0.415 |
| library-cli-flag | ✅ 8/8 · 0.86 min · $0.224 | ✅ 8/8 · 0.88 min · $0.201 |
| ml-eval-threshold | ✅ 9/9 · 1.04 min · $0.249 | ✅ 9/9 · 1.06 min · $0.218 |
| multi-service-event-flow | ✅ 6/6 · 1.46 min · $0.319 | ✅ 6/6 · 1.51 min · $0.364 |
| notes-api | ✅ 13/13 · 3.33 min · $0.456 | ✅ 13/13 · 2.79 min · $0.426 |
| order-inventory | ✅ 19/19 · 5.28 min · $0.799 | ✅ 19/19 · 5.74 min · $0.929 |
| order-inventory-lifecycle | ✅ 27/27 · 19.03 min · $2.496 | ✅ 27/27 · 14.76 min · $1.44 |
| owner-only-delete | ✅ 9/9 · 1.19 min · $0.289 | ✅ 9/9 · 1.38 min · $0.289 |
| platform-migration | ✅ 10/10 · 1.07 min · $0.221 | ✅ 10/10 · 1.09 min · $0.222 |
| platform-refund-slice | ✅ 12/12 · 2.81 min · $0.761 | ✅ 12/12 · 3.11 min · $0.767 |
| platform-tenant-contract | ✅ 15/15 · 4.94 min · $1.22 | ✅ 15/15 · 4.14 min · $1.092 |
| privacy-erasure | ✅ 9/9 · 1.3 min · $0.292 | ✅ 9/9 · 1.24 min · $0.253 |
| product-handoff | ✅ 10/10 · 1.67 min · $0.408 | ✅ 10/10 · 1.58 min · $0.359 |
| project-tracker-api | ✅ 33/33 · 3.86 min · $0.609 | ✅ 33/33 · 3.2 min · $0.523 |
| python-api-validation | ✅ 5/5 · 0.61 min · $0.179 | ✅ 5/5 · 0.65 min · $0.173 |
| refactor-no-reproduction | ✅ 6/6 · 2.19 min · $0.43 | ✅ 6/6 · 1.16 min · $0.203 |
| regression-fix-with-fixes | ✅ 10/10 · 0.83 min · $0.274 | ✅ 10/10 · 1.65 min · $0.333 |
| security-hotfix | ✅ 9/9 · 1.68 min · $0.312 | ✅ 9/9 · 1.49 min · $0.309 |
| shop-ops-modules | ✅ 11/11 · 1.13 min · $0.237 | ✅ 11/11 · 1.45 min · $0.342 |
| shop-ops-modules-parallel | ✅ 11/11 · 1.18 min · cost n/a | ✅ 11/11 · 1.2 min · $0.354 |
| speed-up-search | ✅ 11/11 · 1.14 min · $0.339 | ✅ 11/11 · 1.27 min · $0.358 |
| tiny-feature | ✅ 8/8 · 0.67 min · $0.155 | ✅ 8/8 · 0.64 min · $0.151 |
| typescript-react-state | ✅ 6/6 · 0.96 min · $0.176 | ✅ 6/6 · 1.06 min · $0.164 |
| visual-prototype-drift | ✅ 8/8 · 1.35 min · $0.272 | ✅ 8/8 · 1.04 min · $0.228 |
| visual-prototype-match | ✅ 7/7 · 1.19 min · $0.322 | ✅ 7/7 · 1.34 min · $0.354 |
| webhook-integration | ✅ 13/13 · 2.27 min · $0.438 | ✅ 13/13 · 2.1 min · $0.384 |

## Findings

1. **One amendment for several repositories.** `order-inventory-lifecycle` changes requirements in
   three repositories during Build. `change amend` calls fell from 25 (20 refused) to 2 (1 refused,
   for scenarios that join cases with `;`), requests from 79 to 60, and wall time from 19.0 to
   14.8 min. This is the lane the fix targets, and n=1.
2. **`change start --intent` is refused for its form less often.** Refusals for length, `;`, or a
   placeholder fell from 10 to 2 (one statement over 60 words, one missing `productHandoff`).
   Refusals for risk stayed at 6. This did not make the other lanes faster in total: 14 lanes were
   faster, 22 slower, and one equal, within run-to-run noise.
3. **A smaller, repeated measurement exists.** Three small lanes, three runs per arm on 2026-12-24
   (`de73ccff` against `b907e33e`, US$4.54): wall ratio 0.91 (95% 0.83–0.9998), cost 0.97
   (0.82–1.04, inconclusive), oracle 9/9 on both. `b907e33e` also held a hint that was removed
   before this candidate, so that result does not describe this candidate exactly.
4. **Quality findings are not new.** The same five lanes end with functions over the CRAP limit, the
   same count per lane as v3.7.19. `platform-tenant-contract`'s maximum fell from 90 to 56.
5. **Memory was not exercised.** No lane received a lesson or a `premiseCheck`.

## Not covered

- Pi and other hosts; repeats of the full portfolio (n=1 per lane).
- Whether small changes cost less: the measurements so far are inconclusive.
