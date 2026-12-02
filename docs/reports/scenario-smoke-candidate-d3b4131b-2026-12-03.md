# Scenario smoke: v3.7.14 candidate `d3b4131b` (2026-12-03)

**Scope:** the eleven paid lanes recorded for v3.7.13, run once each on the
release candidate. Claude Code had reached its weekly limit, so with the
owner's decision the lanes ran on the **Pi host**; v3.7.13 ran on Claude Code.
This is a smoke check of correctness, not a repeated-assurance claim and not a
speed or cost comparison. Raw run bundles stay outside Git under
`src/tests/bench/results/smoke-3.7.14-pi-2026-12-03/`.

| Item | Value |
|---|---|
| Candidate | `d3b4131bc7c4811cd6895ab9d289bedcc3ed353e` (CI full run green), run from a clean worktree |
| Host / model | Pi 1.7.0 (`lab.mjs --host pi`), `claude-sonnet-5-5`, Claude subscription provider |
| Toolchain | Node v26.11.1, macOS arm64 |
| Concurrency | one run at a time |
| Budget | US$10 authorized by the owner; US$2.63 at Pi's per-message list price, drawn from a subscription quota rather than billed |
| Lane records | [`benchmarks/3.7.14.json`](benchmarks/3.7.14.json) (each row records `host: "pi"`), next to [`benchmarks/3.7.13.json`](benchmarks/3.7.13.json) |

## Result

All eleven lanes reached `archived` with a full pre-Land oracle score, the
same as v3.7.13.

| Lane | Oracle 3.7.13 → 3.7.14 | Harness time (s) | Wall (min) | Model requests | Cost (US$) |
|---|---|---|---|---|---|
| bare-node-boundary | 6/6 → 6/6 | 5.1 → 5.9 | 0.76 → 0.69 | 8 → 9 | 0.243 → 0.135 |
| cart-coupons | 11/11 → 11/11 | 6.4 → 5.8 | 1.17 → 1.40 | 8 → 11 | 0.333 → 0.246 |
| database-migration-rollback | 6/6 → 6/6 | 42.2 → 18.0 | 1.30 → 1.03 | 11 → 11 | 0.265 → 0.200 |
| multi-service-event-flow | 6/6 → 6/6 | 38.8 → 21.2 | 1.58 → 1.12 | 12 → 14 | 0.379 → 0.204 |
| notes-api | 13/13 → 13/13 | 40.5 → 18.3 | 2.65 → 1.80 | 11 → 13 | 0.456 → 0.324 |
| project-tracker-api | 33/33 → 33/33 | 201.0 → 31.1 | 7.23 → 5.00 | 17 → 22 | 0.870 → 0.724 |
| python-api-validation | 5/5 → 5/5 | 19.8 → 22.1 | 1.08 → 1.23 | 11 → 12 | 0.308 → 0.231 |
| refactor-no-reproduction | 6/6 → 6/6 | 8.1 → 6.9 | 0.71 → 0.62 | 9 → 8 | 0.232 → 0.119 |
| shop-ops-modules | 11/11 → 11/11 | 10.4 → 10.0 | 1.22 → 1.22 | 9 → 10 | 0.331 → 0.215 |
| tiny-feature | 8/8 → 8/8 | 6.1 → 5.6 | 0.58 → 0.59 | 8 → 8 | 0.230 → 0.120 |
| typescript-react-state | 6/6 → 6/6 | 8.0 → 5.7 | 0.67 → 0.52 | 9 → 8 | 0.222 → 0.110 |
| **Total** | **11/11 → 11/11** | **386 → 151** | **18.9 → 15.2** | **113 → 126** | **3.87 → 2.63** |

## Why the numbers are not a speedup

`lane-results.mjs compare 3.7.13 3.7.14` totals no lane: every pair ran on a
different host. The table is kept for the record; read it with two causes the
operation logs show:

- **Where the AI review runs.** On Claude Code the harness dispatched a separate
  reviewer session inside Prove (about 24 s of harness time in
  `notes-api`, `database-migration-rollback`, and `multi-service-event-flow`).
  On Pi the main session reviewed through `authority run`/`authority record`,
  so that time counts as agent time, and the reviewer is the session that
  wrote the change rather than an independent one. Project tests took under
  one second in both.
- **Repair rounds.** `project-tracker-api` needed four Prove rounds on 3.7.13
  (165 s) and two here (24 s); the number of rounds follows what the model
  wrote, not the harness version.

Cost is Pi's per-message price for a subscription account and model requests
are counted by a different host, so neither compares with Claude Code. A
speed or cost claim for this release needs the same lanes again on Claude Code.

## Failures kept

- 2026-12-02, Claude Code: all eleven lanes stopped at their first request
  (HTTP 429, weekly limit), US$0. Kept under
  `src/tests/bench/results/smoke-3.7.14-2026-12-02/`.
- 2026-12-03, Pi on the default account: `notes-api` stopped `incomplete`
  after four model requests that all returned 429 (the same weekly limit).
  The Pi shim reported this as an empty successful session; it now keeps the
  model error on the row and fails the result. The lane was repeated on
  another account and passed.

## What this candidate changes

Since v3.7.13: CRAP ratchet on edited functions only; the install shim's stable
path; advisory risk levels; `quality run --touched`; architecture layers for
every import-graph language; `qualityContext` in EDIT and REPAIR envelopes;
requirement completeness; new readiness criteria; lane `schedule`/`after`;
faster recorded-change listing; doc-drift advice for features that list docs.

## Not covered

- Claude Code. Repeat the lanes there before claiming time or cost changes.
- No lane uses `schedule: land` or `after`, so those paths are not exercised.
- Pi's review is not independent of the author session (see above).

Commits after the candidate (`f34ef276` and the report commit) change only the
website, reports, and repository-only benchmark and release tooling; no
installed file differs from `d3b4131b`.

Raw bundle archive (outside Git): `changeloop-bench-archive/smoke-3.7.14-2026-12-03.tgz`, SHA-256 `cb335e0bdc894c760425a91dab56c4e3e9d1179ce3d311b313ca4305c2c701c7`.
