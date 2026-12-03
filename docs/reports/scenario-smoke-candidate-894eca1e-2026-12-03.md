# Scenario smoke: v3.7.15 candidate `894eca1e` (2026-12-03)

**Scope:** ten of the eleven lanes recorded for v3.7.14 (all but `notes-api`)
plus the three UI lanes (`interactive-ui-states`, `visual-prototype-match`,
`visual-prototype-drift`), run once each on the **Pi host**, the same host as
the v3.7.14 record. This is a smoke check of correctness, not a
repeated-assurance claim. Raw run bundles stay outside Git under
`src/tests/bench/results/e2e-pi-*-2026-12-03/`.

| Item | Value |
|---|---|
| Candidate | `894eca1ea2f180082126f82820b3d5050dccafca` (ten lanes and `interactive-ui-states`); `1827d7f42758190f626dd2d9f38fcb1f9194ec93` (the two visual lanes), each run from a clean worktree, CI green |
| Host / model | Pi 1.7.0 (`lab.mjs --host pi`), `claude-sonnet-5-5`, Claude subscription provider |
| Toolchain | Node v26.11.1, macOS arm64; headless Chrome for the visual lanes' screenshots |
| Concurrency | one run at a time |
| Budget | owner-authorized runs with a US$5 stop; US$3.56 at Pi's per-message list price, drawn from a subscription quota rather than billed |
| Lane records | [`benchmarks/3.7.15.json`](benchmarks/3.7.15.json) (each row records its commit and `host: "pi"`), next to [`benchmarks/3.7.14.json`](benchmarks/3.7.14.json) |

## Result

All thirteen lanes reached `archived` with a full pre-Land oracle score.
`lane-results.mjs compare 3.7.14 3.7.15` (ten lanes, same task and host):

| | 3.7.14 | 3.7.15 | change |
|---|---|---|---|
| Passed (archived, oracle pass) | 10/10 | 10/10 | |
| Wall time | 13.4 min | 13.3 min | −1% |
| Cost | $2.30 | $2.35 | +2% |
| Model requests | 113 | 109 | −4% |

One run per lane, so these totals are not a speed or cost claim. The largest
single difference, `bare-node-boundary` (0.69 → 1.22 min), comes from the agent
choosing an external-run and `authority run`/`record` route this time, not from
a harness change.

| UI lane | Oracle | Wall (min) | Cost (US$) | Requests |
|---|---|---|---|---|
| interactive-ui-states | 10/10 | 1.45 | 0.275 | 12 |
| visual-prototype-match | 7/7 | 1.34 | 0.248 | 17 |
| visual-prototype-drift | 8/8 | 1.20 | 0.227 | 11 |

The UI lanes compiled a `uxui.md` (flow, screen inventory, and, for the
visual lanes, the bound screen design) and a `design.md` without the UI
sections, and passed `accessibility` and `visual` evidence. No lane created a
new page, so the `ux-brief` question was not exercised.

## Failures kept

- 2026-12-03, `visual-prototype-match` and `visual-prototype-drift` on
  `894eca1e`: stopped at `building`. The visual reviewer is Claude Code, which
  was at its weekly limit; the reviewer reported an unrelated stderr warning
  instead of that reason (fixed in `1827d7f4`). Kept under
  `e2e-pi-ui-894eca1e-2026-12-03/`.
- The passing visual runs routed the visual reviewer to Pi through a lab-only
  `claude` stand-in on `PATH`, before the `pi-cli` reviewer adapter existed
  (`c4fbaa90`). The same stand-in received two AI-review dispatches per lane
  whose replies were not JSON; the agent then used the main-session review the
  benchmark authorizes, as in v3.7.14.

## What this candidate changes

Since v3.7.14: a prototype binds a design URL and several screens, and each
requirement links to its picture; change packets follow the PRD template's
order, numbered 1, 2, 3; a UI change has its own `uxui.md`, and new screens are
briefed and designed before start; living specs follow those changes; a failed
Claude Code reviewer reports the reason the CLI gave; reviewers can run on Pi
(`pi-cli`, `review.visualReviewer`).

## Not covered

- Commits after `1827d7f4`: `c4fbaa90` adds the opt-in `pi-cli` reviewer
  adapter, covered by unit tests and by one real Pi visual review and one real
  Pi configured review (both pass) but by no lane; the release-preparation
  commit changes only the suite schedule and reports.
- `notes-api`, Claude Code, and the `ux-brief` question for new screens.
- Pi's review in these runs is not independent of the author session.

Raw bundle archive (outside Git): `changeloop-bench-archive/smoke-3.7.15-pi-2026-12-03.tgz`, SHA-256 `d2c6d8e1f5777a59ef0c2312c47b619d5b3f573fe687b6046e92a2f0ca67822f`.
