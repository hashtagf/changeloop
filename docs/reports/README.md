# Reports and operational plans

**Audience:** maintainers and reviewers of Change Loop's development and release
evidence. These repository reports are not installed system instructions or
the agreement for a consumer project's change.

Use this index to distinguish current operating documents from historical
investigation records. Historical reports preserve what was observed at that
time; they are not updated to describe the current release.

<a id="start-here"></a>

## Choose a report

This directory is an evidence archive, not the product manual. For everyday
use, start with the [README](../../README.md); for development, use
[CONTRIBUTING.md](../../CONTRIBUTING.md).

| Question | Read |
|---|---|
| What is the current release status? | [User scenario release status](user-scenario-release-status.md) |
| Which scenarios are required? | [User scenario test plan](user-scenario-test-plan.md) |
| How do I release? | [RELEASING.md](../../RELEASING.md) |
| What happened in a particular experiment? | The dated record below; its result applies to its recorded source and environment |

## Recent evidence and operating documents

| Need | Document | Status |
|---|---|---|
| Review the all-lane paid checkpoint of the v3.7.21 candidate against v3.7.20 | [2026-12-29 checkpoint](scenario-checkpoint-candidate-e6c70d98-2026-12-29.md) / [ภาษาไทย](scenario-checkpoint-candidate-e6c70d98-2026-12-29.th.md) | `e6c70d98`, Sonnet 5.6 on Claude Code, n=1, all 37 paid lanes: 37/37 on the first run; two on-demand skills and documentation changed, no runtime code; wall +7% (+4% without the multi-repository amendment lane), not attributed because no lane opened a changed skill; US$23.01 |
| Review the all-lane paid checkpoint of the v3.7.20 candidate against v3.7.19 | [2026-12-28 checkpoint](scenario-checkpoint-candidate-a81fc063-2026-12-28.md) / [ภาษาไทย](scenario-checkpoint-candidate-a81fc063-2026-12-28.th.md) | `a81fc063`, Sonnet 5.6 on Claude Code, n=1, all 37 paid lanes: 37/37 on the first run; wall −5%, all from the multi-repository amendment lane (+1% without it); `change amend` refusals 23 → 1 and `--intent` form refusals 10 → 2; US$21.98 |
| Review the all-lane paid checkpoint of the v3.7.19 candidate, the first on Sonnet 5.6 | [2026-12-23 checkpoint](scenario-checkpoint-candidate-93e047d2-2026-12-23.md) / [ภาษาไทย](scenario-checkpoint-candidate-93e047d2-2026-12-23.th.md) | `93e047d2`, Sonnet 5.6 on Claude Code, n=1, all 37 paid lanes: 37/37 on the first run; model and host changed since v3.7.18, so no speed or cost claim; memory features did not trigger; at least US$22.56 |
| Review the all-lane paid checkpoint of the v3.7.18 candidate against v3.7.17 | [2026-12-22 checkpoint](scenario-checkpoint-candidate-982bcb79-2026-12-22.md) / [ภาษาไทย](scenario-checkpoint-candidate-982bcb79-2026-12-22.th.md) | `5a15d237` + `982bcb79`, Sonnet 5.5 on Claude Code, n=1, all 37 paid lanes: 34/37 first run, 37/37 after a review-scope fix and three reruns; host cost +8%, wall +25% (one lane; −10% and +6% without it); configured reviewer US$10.54 now measured; US$35.91 |
| Decide what Change Loop keeps as a foundation and what it cuts, from a paid comparison against no harness and read-only harness and prompt audits | [2026-12-17 foundation mode plan](foundation-mode-plan-2026-12-17.md) | Plan (Thai), no code changed; `8b93df86`, Sonnet 5.5 on Claude Code, five lanes × three arms, n=1: 15/15 oracle pass; Change Loop 4.18× cost (2.35× without the independent reviewer the scorecard omits) and 2.72× time versus no harness; the reviewer is 87% of harness time; US$4.17 of a US$20 authorization |
| Plan the work that makes every pyramid layer help consumer agents (risk levels L1–L5, quality context in envelopes, Build self-check with reuse, layer-aware architecture, cost-aware lanes, review findings to checks, PRD/UX/OpenSpec gaps) as parallel workstreams for an agent team | [2026-12-02 pyramid plan](pyramid-agent-speed-plan-2026-12-02.md) | Plan (Thai) from measured evidence of three consumer repositories and this one; waves A and B on `main` (`0bbf8ced`), measurement (WS10) open |
| Review the one-lane paid smoke of the v3.7.16 candidate | [2026-12-06 smoke](scenario-smoke-candidate-ff603d9a-2026-12-06.md) / [ภาษาไทย](scenario-smoke-candidate-ff603d9a-2026-12-06.th.md) | `ff603d9a`, Pi: `interactive-ui-states` archived with oracle 10/10; against 3.7.15 on the same host: wall +7%, cost −29%, requests −42% from a different review route (one run each, not a claim); the installer fix is covered by the installer suite; US$0.196 at Pi list price |
| Review the thirteen-lane paid smoke of the v3.7.15 candidate | [2026-12-03 smoke](scenario-smoke-candidate-894eca1e-2026-12-03.md) / [ภาษาไทย](scenario-smoke-candidate-894eca1e-2026-12-03.th.md) | `894eca1e` (+ visual lanes on `1827d7f4`), Pi: 13/13 archived with oracle pass; ten lanes against 3.7.14 on the same host: wall −1%, cost +2%, requests −4% (one run each, not a claim); US$3.56 at Pi list price |
| Review the eleven-lane paid smoke of the v3.7.14 candidate | [2026-12-03 smoke](scenario-smoke-candidate-d3b4131b-2026-12-03.md) / [ภาษาไทย](scenario-smoke-candidate-d3b4131b-2026-12-03.th.md) | `d3b4131b`, Pi (Claude Code at its weekly limit): 11/11 archived with oracle pass; time and cost not comparable with 3.7.13 (another host; the AI review runs in the main Pi session); US$2.63 at Pi list price |
| Review the eleven-lane paid smoke of the v3.7.13 candidate | [2026-12-01 smoke](scenario-smoke-candidate-4f376297-2026-12-01.md) / [ภาษาไทย](scenario-smoke-candidate-4f376297-2026-12-01.th.md) | `4f376297`, Claude Code, the eleven lanes recorded for v3.7.12: 11/11 archived with oracle pass; +1% time, −11% cost, +7% model requests versus 3.7.12 (within the noise the same-day A/B measured); about US$16.3 with the A/B |
| Review the eleven-lane paid smoke of the v3.7.12 candidate | [2026-11-30 smoke](scenario-smoke-candidate-fed92466-2026-11-30.md) / [ภาษาไทย](scenario-smoke-candidate-fed92466-2026-11-30.th.md) | `fed92466`, Sonnet 5.5 on Claude Code, n=1, the ten lanes recorded for v3.7.11 plus `shop-ops-modules`: 11/11 archived with oracle pass; +10% time, +5% cost, +11% model requests versus 3.7.11 on the ten shared lanes (within the noise the TTVO A/B measured); US$4.35 |
| Review the all-lane paid checkpoint of the v3.7.17 candidate against v3.6.11 | [2026-12-07 checkpoint](scenario-checkpoint-candidate-f285c783-2026-12-07.md) / [ภาษาไทย](scenario-checkpoint-candidate-f285c783-2026-12-07.th.md) | `f285c783`, Sonnet 5.5 on Claude Code, n=1, all 37 paid lanes: 36/37 first run, 37/37 after one rerun; on the 31 lanes shared with v3.6.11 −32% cost and −45% host wall time; two harness fixes found (amendment provider deadlock, slow test-discrimination base run); US$18.24 |
| Review the paid A/B of the TTVO work | [2026-11-30 A/B](ab-ttvo-7991a26c-145a2e28-2026-11-30.md) | `7991a26c` vs `145a2e28`, Sonnet 5.5 on Claude Code, 10 lanes × 4 rounds × 2 arms, 80/80 archived with oracle pass; wall 0.98, tokens 0.90, cost 0.97 new/old, all inconclusive at 95%; US$30.43 of a US$100 authorization |
| Find where Change Loop time actually goes and plan speed and stability fixes made directly, without a change | [2026-12-01 speed and stability plan](harness-speed-stability-plan-2026-12-01.md) | Plan (Thai) with measured baseline from 40 Pi sessions, harness operation logs and 156 archived changes; no fixes applied yet |
| Whether the 2026-12-01 speed and stability work made paid lanes faster | [2026-12-01 paid A/B](ab-speed-736d4286-0c5adc29-2026-12-01.md) | Measurement (48 runs, US$15.47): inconclusive on wall time, tokens, and cost; draft repair rounds drove the spread |
| Plan the changes that cut Time to Verified Outcome (measurement, faster verification, context, routing, learning) | [2026-11-30 agent speed and accuracy plan](agent-speed-accuracy-plan-2026-11-30.md) | Plan and progress record (Thai); 12 of 12 changes archived plus one failure-digest fix (uncommitted; change 5 restarted at medium impact as `lane-input-reuse`; change 10 measures only); paid A/B run (inconclusive, see below); targets are experiment goals, not measurements |
| Review the ten-lane paid smoke of the v3.7.11 candidate | [2026-11-29 smoke](scenario-smoke-candidate-aedda2df-2026-11-29.md) / [ภาษาไทย](scenario-smoke-candidate-aedda2df-2026-11-29.th.md) | `aedda2df`, Sonnet 5.5 on Claude Code, n=1, the ten lanes recorded for v3.7.10: 10/10 archived with oracle pass; −7% time, −1% cost, −3% model requests versus 3.7.10 (within noise); about US$3.8 |
| Review the ten-lane paid smoke of the v3.7.10 candidate | [2026-11-28 smoke](scenario-smoke-candidate-ee09e1c0-2026-11-28.md) / [ภาษาไทย](scenario-smoke-candidate-ee09e1c0-2026-11-28.th.md) | `ee09e1c0`, Sonnet 5.5 on Claude Code, n=1, the ten lanes recorded for v3.7.9: 10/10 archived with oracle pass; +4% time, −2% cost, −11% model requests versus 3.7.9 (within noise); about US$3.8 |
| Review the ten-lane paid smoke of the v3.7.9 candidate | [2026-11-27 smoke](scenario-smoke-candidate-845ce476-2026-11-27.md) / [ภาษาไทย](scenario-smoke-candidate-845ce476-2026-11-27.th.md) | `845ce476`, Sonnet 5.5 on Claude Code, n=1, the ten lanes recorded for v3.7.8: 10/10 archived with oracle pass; −4% time, +2% cost, +9% model requests versus 3.7.8 (within noise); about US$3.9 |
| Follow the principles for making the harness safe for agents to change | [2026-11-17 agent-friendly harness principles](agent-friendly-harness-principles-2026-11-17.md) | Principles and implementation record (Thai); merged in PRs #4, #5, #11–#17, not yet released; type findings are 0; `foundation.mjs` split and nesting are open |
| Review the all-lane paid checkpoint of the v3.7.0 candidate | [2026-11-10 checkpoint](scenario-checkpoint-candidate-88f28fe-2026-11-10.md) | `88f28fe`, Sonnet 5.5, n=1 plus one rerun, all 31 paid lanes: 30/31 strict green; `order-inventory-lifecycle` fails twice on a stacked-change sync/resolve disagreement ([incident](../../openspec/incidents/2026-11-10-stacked-sync-resolve-disagrees.md)), published as an explicit exception because the runtime equals v3.6.11; `project-tracker-api` passes 33/33 once; US$25.45 of a US$60 authorization |
| Follow the move to `hashtagf/changeloop`, `changeloop.ai`, and the `cloop` command | [2026-11-09 move plan](2026-11-09-move-to-changeloop-and-cloop.md) | Decisions recorded; repository, site, DNS, redirects, and Search Console done; next release and clean-machine Homebrew check pending |
| See the AI-native SDLC plan for developing Change Loop and what was delivered | [2026-11-09 AI-native SDLC playbook](ai-native-sdlc-playbook-2026-11-09.md) | Plan and progress record (Thai); phases 0–2B and the incident 2 fix delivered as PRs #50–#53; phase 3 and paid evals not started |
| Review the all-lane paid checkpoint of the v3.6.11 candidate | [2026-11-09 checkpoint](scenario-checkpoint-candidate-ca200a3-2026-11-09.md) | `ca200a3`, Sonnet 5.5, n=1, all 31 paid lanes: 30/31 strict green; `project-tracker-api` fails `CASE_TESTS_EXIST` as in v3.6.8/v3.6.9 (published as an explicit exception); +14% measured cost on the 29 shared lanes vs v3.6.9; an earlier 11-lane run on the Opus host default is reference only; US$34.16 of a US$60 authorization; a long `advance` exceeding the host Bash limit is a known issue for the next release |
| Review the paid E2E of v3.6.8, v3.6.9, and a no-harness review arm across all 29 paid lanes | [2026-11-02 paid E2E](scenario-paid-e2e-v3.6.8-v3.6.9-baseline-review-2026-11-02.md) / [ภาษาไทย](scenario-paid-e2e-v3.6.8-v3.6.9-baseline-review-2026-11-02.th.md) | Tags `v3.6.8` and `v3.6.9` vs `baseline-review`, n=1, 28 lanes in all arms (oracle 27/28, 26/28, 27/28; median US$0.45, US$0.45, US$0.29; median 99 s, 96 s, 79 s) plus the lifecycle lane on v3.6.9 only (pass); v3.6.9 within noise of v3.6.8; `project-tracker-api` fails identically in both harness versions, `infra-config` stopped at spec approval on v3.6.9 once, not repeated; tool-call errors partly from lab permissions and the host RTK hook; Claude Code only; US$42.60 of a US$150 cap |
| Review the eight-lane smoke of the authority-continuity fixes after v3.6.8 | [2026-10-30 smoke](scenario-smoke-candidate-8913c2da9-2026-10-30.md) / [ภาษาไทย](scenario-smoke-candidate-8913c2da9-2026-10-30.th.md) | Clean `8913c2da9`, seven small lanes strict green (68/68 oracle; +5.2% cost, −11.8% time versus retained v3.6.8-era rows at n=1; 2.03× cost versus retained no-harness rows); the lifecycle lane stopped three times at user gates the headless lane cannot answer (spec approval of a second amendment; exhausted AI review after an oracle repair, twice) and is a recorded gap; explicit exception to the all-lane checkpoint; Claude Code only; US$11.68 |
| Compare skill trigger rates before and after the catalog simplification | [2026-10-27 skill catalog trigger evaluation](2026-10-27-skill-catalog-trigger-evaluation.md) | Baseline `281caac1b` and candidate arms, 32 skills × positive/negative × 2 reps each, Claude Code `claude -p` with Sonnet; raw transcripts outside Git; see the report's Regression section for the verdict |
| Review the first paid runs of the lifecycle lane (amendment, SIGKILL in Build and Land, stacked Land) | [2026-10-26 lifecycle](scenario-order-inventory-lifecycle-2026-10-26.md) / [ภาษาไทย](scenario-order-inventory-lifecycle-2026-10-26.th.md) | Eleven paid runs, none strict green (the latest, on the pushed repository replay/resolution change, stops before Land because the review counts merged landed edits as the later change's; open); harness resumed after both crashes and amended; B's Land refused after A landed in every run that reached it; cause found (child repositories lack the root's carried-edit and recorded-resolution handling), the exact-carry half fixed with a deterministic test but not enough for overlapping edits; Prove's reviewer stalled before Land in 3 of 4 later runs (unexplained); five open findings; US$23.7 measured, total unknown |
| Review the repeated `order-inventory` paid runs (multi-repo, concurrency) | [2026-10-26 repeat](scenario-order-inventory-repeat-2026-10-26.md) / [ภาษาไทย](scenario-order-inventory-repeat-2026-10-26.th.md) | `52c3e50c9`, four runs, all archived with oracle 19/19; `repeated-green` for this lane only (runs 2–4, one patch digest); median US$1.022 and 407.6 s; missing-section count was a scorecard artifact, fixed; three minor review findings open at Land in run 1; one of 28 lanes; ≈US$4.68 of a US$1000 cap |
| Review the per-task five-scenario smoke of the decision-first approval page and the new work types | [2026-10-22 smoke](scenario-smoke-candidate-497ab55fb-2026-10-22.md) / [ภาษาไทย](scenario-smoke-candidate-497ab55fb-2026-10-22.th.md) | Clean `497ab55fb` vs v3.6.7 vs no harness, five rows, n=1; 15/15 oracle passes and strict delivery; +5.2% cost, +6.2% time versus v3.6.7 (within noise, per-task rows move both ways); 1.93× cost versus no harness; the new undo rule appeared in the two high-risk rows; new work types not exercised; Claude Code only; US$5.6888 of a US$40 cap |
| Review the five-scenario smoke of the non-Claude-host fixes | [2026-10-21 smoke](scenario-smoke-candidate-2af6788-2026-10-21.md) / [ภาษาไทย](scenario-smoke-candidate-2af6788-2026-10-21.th.md) | Clean `2af6788` vs v3.6.6 vs no harness, five rows, n=1; 15/15 oracle passes; −3.3% cost, −10.2% time versus v3.6.6 (within noise); 1.94× cost versus no harness; Claude Code only; US$5.41 |
| Review repeated rapid-tier runs after the overhead fixes | [2026-10-19 rapid repeat](scenario-repeat-rapid-2026-10-19.md) / [ภาษาไทย](scenario-repeat-rapid-2026-10-19.th.md) | Clean `0660d1329`, `3fdea70b6`, `0131bc704`; five rows, three paired rounds each; rapid median ratio 2.01× (target 1.5×, recorded, not blocking); regression-fix 109.6 → 70.5 s after the unnamed-modified fix; one config-flag oracle failure on `0660d1329`; US$13.5001 |
| Review the candidate checkpoint after v3.6.5 | [2026-10-19 `9f1c09bf2` checkpoint](scenario-checkpoint-candidate-9f1c09bf2-2026-10-19.md) / [ภาษาไทย](scenario-checkpoint-candidate-9f1c09bf2-2026-10-19.th.md) | Clean `9f1c09bf2`, all 28 paid scenarios in Change Loop and no-harness arms, n=1; strict 28/28 after the `e1518a1` dependency-refresh fix and a clean `f3ad30df0` dependency-upgrade rerun; +0.5% time, +0.9% cost versus retained v3.6.5; no-harness ratio rapid 2.03× (fail) / standard 1.69×; US$21.7435 |
| Review the v3.6.5 candidate checkpoint | [2026-10-18 v3.6.5 checkpoint](scenario-checkpoint-v3.6.5-2026-10-18.md) / [ภาษาไทย](scenario-checkpoint-v3.6.5-2026-10-18.th.md) | Clean `078e10ba8` + `90cd46364` (regression-fix rerun), all 28 paid scenarios, n=1; strict 28/28; −18% time, −12% cost versus v3.6.4; +9% / +6% versus v3.6.3 on ten shared rows; US$14.5801 |
| Review the release candidate checkpoint after v3.6.3 | [2026-10-18 checkpoint](scenario-checkpoint-candidate-2026-10-18.md) / [ภาษาไทย](scenario-checkpoint-candidate-2026-10-18.th.md) | Clean `8410d517c`, all 28 paid scenarios, n=1; strict 28/28 after the `dde4a619e` ledger fix and a two-row rerun; Tracker 33/33; +44% time, +27% cost versus v3.6.3 on ten shared rows; US$21.8885 |
| Review paid E2E after the evidence-gate and cross-change rollup change | [2026-10-15 pstack gates](scenario-pstack-gates-2026-10-15.md) / [ภาษาไทย](scenario-pstack-gates-2026-10-15.th.md) | Dirty source, n=1, two rounds; Sonnet delivery 10/11 (Tracker 33/33 once); order/inventory ledger still incomplete; US$16.9995 |
| Review the full paid portfolio and real multi-session Investigate | [2026-10-15 paid E2E](continuity-paid-e2e-2026-10-15.md) / [ภาษาไทย](continuity-paid-e2e-2026-10-15.th.md) | Delivery 9/10; Tracker still fails 32/33; history retained but independent timeout/cross-key probe fails after-generated design; US$16.7394936 |
| Compare requirement continuity before and after | [2026-10-15 differential scenario](investigation-continuity-differential-2026-10-15.md) / [ภาษาไทย](investigation-continuity-differential-2026-10-15.th.md) | New-contract guards 5/19 before, 19/19 after; deterministic runtime/compiler seam, not paid E2E |
| Review Investigate → Change development smoke | [2026-10-15 smoke](investigation-continuity-smoke-2026-10-15.md) / [ภาษาไทย](investigation-continuity-smoke-2026-10-15.th.md) | `notes-api` archived, oracle 13/13, clean install pass; US$0.5192617; one dirty-source run |
| Review the larger order/inventory paid workload | [2026-10-12 audit](scenario-order-inventory-2026-10-12.md) / [ภาษาไทย](scenario-order-inventory-2026-10-12.th.md) | Product oracle 19/19 and clean install pass; archived task ledger retains three unchecked tasks; strict outcome incomplete; US$2.0839467 including reviewer |
| Review the v3.6.3 candidate checkpoint | [2026-10-11 checkpoint](scenario-checkpoint-v3.6.3-2026-10-11.md) / [ภาษาไทย](scenario-checkpoint-v3.6.3-2026-10-11.th.md) | Historical checkpoint 9/10; tracker 32/33 at proven; publication later explicitly authorized as an exception in current status |
| Review omitted legacy and three-repository workloads | [2026-10-09 supplement](remaining-scenarios-no-harness-v3.6.2-2026-10-09.md) / [ภาษาไทย](remaining-scenarios-no-harness-v3.6.2-2026-10-09.th.md) | 15 workloads × two arms, n=1; acceptance, quality and retained-state gaps; exploratory, not release-green |
| Distinguish current source from recorded release evidence | [User scenario release status](user-scenario-release-status.md) | v3.6.3 published under an explicit exception; artifact/install/live-doc checks 20/20 and prior-version upgrades 4/4; tracker and production assurance remain open |
| Compare the retained release scenario baseline | [2026-10-08 comparison](scenario-benchmark-v3.6.0-v3.6.2-2026-10-08.md) / [ภาษาไทย](scenario-benchmark-v3.6.0-v3.6.2-2026-10-08.th.md) | Historical 30-run cohort; source pins, incomplete cost, failure and private archive checksum retained |
| Compare release delivery against direct implementation | [No-harness comparison](scenario-benchmark-no-harness-2026-10-08.md) / [ภาษาไทย](scenario-benchmark-no-harness-2026-10-08.th.md) | 40 retained runs; all four arms deliver 9/10; baseline faster/cheaper in n=1, terminal-time differences disclosed |
| See the executable scenario and acceptance matrix | [User scenario test plan](user-scenario-test-plan.md) | Current contract |
| Operate dogfood, pilot, rollback, and production observation | [Rollout operations](rollout-operations.md) | Current runbook |
| Review delivery convergence, ownership, tool preparation, permission, and uncommitted multi-repository Land | [Delivery convergence master plan](delivery-convergence-master-plan-2026-09-05.md) | v3.5.7 implementation record |
| Configure consumer CRAP and mutation gates | [Consumer quality gates](https://changeloop.ai/docs/consumer-quality/) / [ภาษาไทย](https://changeloop.ai/docs/th/consumer-quality/) | Current guide |
| Understand the agent-harness simplification design | [Agent harness simplification plan](agent-harness-simplification-plan-2026-09-03.md) | Implemented design |
| Review the repository-wide simplification audit | [Agent harness simplification implementation audit](agent-harness-simplification-implementation-audit-2026-09-03.md) | v3.5.3 implementation record |
| Review the v3.5.4 lifecycle safety remediation | [Lifecycle safety remediation plan](v3.5.4-lifecycle-safety-remediation-plan-2026-09-04.md) | v3.5.4 release acceptance record |
| Review the post-v3.5.4 multi-repository binding remediation | [Multi-repository runtime binding remediation](multi-repository-runtime-binding-remediation-2026-09-04.md) | v3.5.5 release verification record |

Release mechanics live in the repository [RELEASING.md](../../RELEASING.md).
Detailed runtime semantics live in [WORKFLOW.md](../../WORKFLOW.md). Do not copy
those contracts into a report; link to them instead.

## Historical material

- [Product roadmap](roadmap.md) — planning sequence after the backend
  simplification; a plan, not a release claim.

- [Workflow optimization summary](workflow-optimization-summary-2026-07-30.md) —
  2026-07-30 `/dev` speed, context, cost, and quality optimization record.

- [Project review and fix plan](project-review-fix-plan-2026-09-17.md) —
  2026-09-17 repository-wide inventory, deterministic checks, and reproduced
  evidence, installation, delivery, and dashboard defects on source
  `63f2ce1c4b73034bed2cbdb70b924928529e3fde`. Proposed fixes only; includes the
  full-suite timeout and verification limits.

- [Maintainer task log](maintainer-task-log-2026-09-17.md) —
  2026-09-16 to 2026-09-17 root-level implementation ledger for the project
  review fixes and Deliver release review; all items complete at v3.5.19.

- [Weekly Review feedback remediation plan](weekly-review-feedback-remediation-plan-2026-09-11.md) —
  2026-09-11 full artifact review and current-source comparison covering intent
  continuity, guards, leases, toolchains, evidence coverage, and telemetry.
  Includes approved upstream implementation, verification, and limits;
  consumer logs and version-cohort replay are still needed.

- [Concurrent change review efficiency plan](concurrent-change-review-efficiency-plan-2026-09-08.md) —
  2026-09-08 source-read proposal for review reuse across copy/worktree sync,
  selective invalidation, diagnostics, and conditional impact review. Planning
  only; no tests or implementation were performed for this report.

- [Harness behavior plan](harness-behavior-plan-2026-09-05.md) —
  2026-09-05 proposed boundary, completion, recovery, and projection changes;
  includes a reproduced target-completion projection mismatch. Not implemented.

- [Development roadmap](development-roadmap-2026-09-05.md) —
  2026-09-05 proposed development sequence based on the related-projects
  research and source inspection; implementation has not started.

- [Related projects research](related-projects-research-2026-09-05.md) —
  2026-09-05 ecosystem comparison and proposed investigations; not benchmark
  evidence or an approved implementation plan.

Files with a date in their name are point-in-time evidence or investigations.
Plans and audits such as `bug-audit-*`, `*-plan.md`, and `changeloop-review-*`
record the reasoning that led to later implementation. Older plans and reports
that no current document linked were removed on 2026-12-02; Git history keeps them.
Generated `harness-report-*.html` files are preserved renderings.

Use historical material to reproduce an old finding, not to decide whether the
current source is ready. Current readiness comes from the source-cohorted
release report and is summarized only in
[User scenario release status](user-scenario-release-status.md).

## Maintenance rule

- Update the two user-scenario documents when the matrix, behavior, or release
  evidence changes.
- Update the rollout runbook only when rollout policy or commands change.
- Add a dated report for a new investigation; never rewrite an old observation
  as though it happened on the current source.
- Keep implementation details in code and canonical references. Reports should
  state decisions, evidence, gaps, and exact continuation commands.
