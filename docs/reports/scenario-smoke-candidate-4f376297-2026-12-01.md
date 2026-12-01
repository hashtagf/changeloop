# Scenario smoke: v3.7.13 candidate `4f376297` (2026-12-01)

**Scope:** the eleven paid lanes recorded for v3.7.12, run on the release
candidate. Eight lanes come from the candidate arm of the
[template A/B](ab-speed-736d4286-0c5adc29-2026-12-01.md#follow-up-template-ab-ab0433a9--4f376297)
(three runs each; the record keeps the latest), three were run once. This is a
smoke check, not a repeated-assurance claim. Raw run bundles stay outside Git
under `src/tests/bench/results/ab-template-2026-12-01/`.

| Item | Value |
|---|---|
| Candidate | `4f3762972b3695d84cf70897d105cd5427d2b265` (CI full run green) |
| Host / model | Claude Code 2.1.332, matrix default model |
| Toolchain | Node v26.11.1, macOS arm64 |
| Concurrency | one run at a time |
| Budget | about US$20 authorized by the owner for the A/B and this smoke; spent about US$16.3 |
| Lane records | [`benchmarks/3.7.13.json`](benchmarks/3.7.13.json), compared with [`benchmarks/3.7.12.json`](benchmarks/3.7.12.json) |

## Result

All eleven lanes reached `archived` with a full pre-Land oracle score.

| | 3.7.12 | 3.7.13 candidate | change |
|---|---|---|---|
| Passed (archived, oracle pass) | 11/11 | 11/11 | |
| Wall time | 18.8 min | 19.0 min | +1% |
| Cost | US$4.35 | US$3.87 | −11% |
| Model requests | 106 | 113 | +7% |

| Lane | 3.7.12 | 3.7.13 candidate |
|---|---|---|
| bare-node-boundary | 6/6 · 1.04 min · $0.302 | 6/6 · 0.76 min · $0.243 |
| cart-coupons | 11/11 · 1.70 min · $0.507 | 11/11 · 1.17 min · $0.333 |
| database-migration-rollback | 6/6 · 1.07 min · $0.301 | 6/6 · 1.30 min · $0.265 |
| multi-service-event-flow | 6/6 · 1.39 min · $0.312 | 6/6 · 1.58 min · $0.379 |
| notes-api | 13/13 · 2.97 min · $0.536 | 13/13 · 2.65 min · $0.456 |
| project-tracker-api | 33/33 · 6.08 min · $0.898 | 33/33 · 7.23 min · $0.870 |
| python-api-validation | 5/5 · 1.10 min · $0.243 | 5/5 · 1.08 min · $0.308 |
| refactor-no-reproduction | 6/6 · 0.81 min · $0.315 | 6/6 · 0.71 min · $0.232 |
| shop-ops-modules | 11/11 · 1.36 min · $0.406 | 11/11 · 1.22 min · $0.331 |
| tiny-feature | 8/8 · 0.71 min · $0.305 | 8/8 · 0.58 min · $0.230 |
| typescript-react-state | 6/6 · 0.57 min · $0.227 | 6/6 · 0.67 min · $0.222 |

Single runs per lane in the record; the repeated A/B on the same work shows
these differences are within run-to-run noise.

## Failures kept

One candidate `notes-api` run (round 2 of the A/B) stopped `incomplete`: the
machine's disk filled (`ENOSPC`) while the agent rewrote its draft. Free space
returned within minutes and no product file was involved; the run was repeated
once and passed. The failed run stays in the result directory.

## What this candidate changes

Since v3.7.12: the package source moved to `src/` (installed layout unchanged);
Prove's affected run no longer expands to every suite for composition-root
edits; the Land gate prewarm; quality-gate stop messages name failing suites;
`advance` waits for a running proof of the same change; `outcomes` user wait;
`run-all` timeout retry and `GIT_OPTIONAL_LOCKS=0`; the minimal-draft
placeholders; the in-process `order-inventory` calibration answer.

## Not covered

- No lane repeats Prove, so the Land prewarm, affected-suite narrowing, and
  timeout retry are barely exercised.
- Claude Code only.

Raw bundle archive (outside Git): `changeloop-bench-archive/ab-template-2026-12-01.tgz`, SHA-256 `c621d11413dc1df8a35a675eceac1de906a2e32b6b44cdfcc1969ca40f435857`.
