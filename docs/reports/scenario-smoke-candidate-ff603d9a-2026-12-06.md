# Scenario smoke: v3.7.16 candidate `ff603d9a` (2026-12-06)

**Scope:** one lane, `interactive-ui-states`, run once on the **Pi host**, the
same host as its v3.7.15 record. This is a smoke check of correctness, not a
repeated-assurance claim. The raw run bundle stays outside Git under
`src/tests/bench/results/e2e-pi-1lane-ff603d9a-2026-12-06/`.

| Item | Value |
|---|---|
| Candidate | `ff603d9ac527c1392099ca694a4eb47496c1c08d`, run from a clean worktree, CI green |
| Host / model | Pi 1.7.0 (`lab.mjs --host pi`), `claude-sonnet-5-5`, Claude subscription provider; the independent AI reviewer ran on Claude Code (`sonnet`) |
| Toolchain | Node v26.11.1, macOS arm64 |
| Concurrency | one run |
| Budget | owner-authorized single lane; US$0.196 at Pi's per-message list price, drawn from a subscription quota rather than billed; the reviewer's US$0.152 is on the Claude Code host and is not added |
| Lane records | [`benchmarks/3.7.16.json`](benchmarks/3.7.16.json), next to [`benchmarks/3.7.15.json`](benchmarks/3.7.15.json) |

## Result

The lane reached `archived` with a full pre-Land oracle score (10/10) and
compiled a `uxui.md`. `lane-results.mjs compare 3.7.15 3.7.16` (same task and
host):

| | 3.7.15 | 3.7.16 | change |
|---|---|---|---|
| Passed (archived, oracle pass) | 1/1 | 1/1 | |
| Wall time | 1.5 min | 1.6 min | +7% |
| Cost | $0.28 | $0.20 | −29% |
| Model requests | 12 | 7 | −42% |

One run per version, so this is not a speed or cost claim. The difference is
the review route, not a harness change: in the v3.7.15 run the Claude Code
reviewer was at its weekly limit, so the agent ran the main-session review the
benchmark authorizes (more Pi requests, about 16 s of harness time); here the
independent reviewer ran (26 s of the 34 s harness time) and the agent made
fewer requests.

## What this candidate changes

Since v3.7.15: an upgrade no longer reformats `foundation.json` when no value
changes, so a project that checks formatting stops failing on its upgrade
commit. The lane installs into a fresh fixture, so it does not exercise this
upgrade path; the installer host suite does (an upgrade over a current file
leaves it byte-identical, which the v3.7.15 installer fails).

## Not covered

- The other twelve lanes recorded for v3.7.15 were not rerun: the only change
  since then is the installer upgrade path above, covered by the installer suite.
- `notes-api`, a Claude Code agent host, and the `ux-brief` question for new
  screens.

Raw bundle archive (outside Git): `changeloop-bench-archive/smoke-3.7.16-pi-2026-12-06.tgz`, SHA-256 `7e1fbd5e9e216cae955628073c4f0de4e523ab1a37d35e6371b22d2ea179cdd2`.
