# Harness HTML report — procedure

## Scope

Default to the active change (`cloop current`; ask when several are active).
"Latest change" with none active = the newest `archivedAt` in `cloop outcomes`;
its packet is at `openspec/changes/archive/<date>-<id>/`. A repo-wide report
covers every change `cloop outcomes` lists plus the active ones. The default
shape is a **round summary**: the newest finished change told as a complete
story, with the active change appended as "next round" status. Name the report
after the work it covers (a short product-like name), never "harness report".

## Read the harness projections first

These commands only read; they already join records, attribute time, and mark
what is unavailable. Run them with `--help` when a field is unclear.

| Need | Command | Fields to use |
|---|---|---|
| State, next action | `cloop changes`, `cloop feedback <id>` | `readiness`, `nextAction`, `guards` |
| Time | `cloop feedback <id>`, `cloop metrics <id>` | `timing` (`wallTimeMs`, `activeTimeMs`, `reviewerExecutionMs`, `repairMs`, `humanWaitMs`, `unattributedMs`); `phases`, `stages`, `ttvo`, `humanWaitSpans` |
| Usage, cost, budget | `cloop metrics <id>` | `requests`, token fields, `cost`, `byModel`, `byTask`, `byRepository`, `usageAvailability`, `budget` (`lifetime`, `window`), `modelDrift` |
| Source cohort | `cloop metrics <id>` | `sourceCohort` (`runtimeVersion`, `protocolBundle`, `contentDigest`) |
| Reuse, rework | `cloop metrics <id>` | `evidenceReuse`, `rework`, `blockers` |
| Approval data | `cloop package <id>` | `risk` (level, reasons), `domains`, `roles`, `features`, `openQuestions`, `failures`, `approvalPage`; `riskAdvice` and `requirementCompleteness` when present |
| Features, doc drift | `cloop features --change <id>` | `touched`, `docsToReview` when present |
| Traceability | `cloop change audit <id> --json` | scenario → claim → task → provider gaps |
| Across changes | `cloop outcomes` | per change `proofRuns`, `reviewRepairRounds`, `firstProofPass`, `firstProofCauses`, `userDecisions`, `leadTimeHours`, `cost`, `escapedDefects`; `cohorts`, `onboarding` |
| Quality | `cloop quality report`, `cloop quality readiness` | `lanes`, `summary`; per layer `met`/`measured`/`total`, `next` |
| Recurring findings | `cloop lessons` | codes recurring across changes |
| External work | `cloop handoff status <id>`, `cloop product status` | open operations; PRD/UX item progress |
| Many changes at once | `cloop dashboard snapshot --json` | versioned projection of every change |

Never run a command that writes or advances state (`advance`, `quality
run|baseline|init|debt`, `authority`, `evidence record`, `change` subcommands
that start or amend). For debt read `.foundation/quality/results/debt.json`
and show its `generatedAt`: it is as fresh as the last `quality debt` run.

## Raw records (detail the projections omit)

| Record | Path and fields |
|---|---|
| Agreement | `openspec/changes/<id>/` `proposal.md`, `design.md`, `tasks.md`, spec deltas; `openspec/investigations/` |
| Runtime state | `.foundation/runtime/<id>.json`: `status`, `revision`/`contractRevision`/`executionRevision`, `impact`, `riskSignals`, `size`, `specApproval`, `acceptance`, `reviewHistory`, `amendments`, `land`, `archivedAt`, `deliveryIntegrity`, `budget` (quote `measures` and `measurement` verbatim) |
| Receipts | `.foundation/receipts/<id>/`: always `discovery`, `test`, `proof`, `review`; lanes and profiles add others (`static-analysis` carries the quality-lane summary in `observed`, `accessibility`, `browser`, `compatibility`, `mutation`). Use `status`, `claims`, `observed`, `durationMs` |
| Review | receipt `review.reviewer` against `review.subjects`, `round`; attempts in `.foundation/reviews/<id>/` (`status`, `findings`, `specGaps`); requests and responses in `.foundation/authority/<id>/` |
| Logs | `.foundation/logs/<id>/`: `operations.jsonl` (`operation`, `phase`, `durationMs`, `status`, `stageSpans`), `events.jsonl` (per-request model and tokens), `phase-context.jsonl`, `user-transitions.jsonl`, `reuse.jsonl`, `quality-preflight.json`, `land-full-gate.json`, `check-results.json`, `test-discrimination/` |
| Quality lanes | `.foundation/quality/results/<repo>/<lane>.status.json` (`status`, `assurance`, `durationMs`, `history`), `summary.json`, `debt.json` |
| Other stores | `amendments/`, `agreement-drift/<id>/`, `deliveries/<id>/`, `packages/<id>.html`, `attestations/`, `transactions/`; the full list is [runtime state](../../../harness/README.md#runtime-state) |
| Configuration | `foundation.json`, `openspec/config.yaml`, `openspec/repositories.yaml`, `quality/foundation-quality.json`, `quality/baselines/`, `REVIEW.md`, `openspec/feature-map.json`, `openspec/lessons.md` |
| Code volume | the change's retained Land projection or bounded sandbox diff against its recorded baseline; separate product, tests/fixtures, and docs |

Missing data may be not-run, unavailable, or not retained, and older installs
lack newer fields. Establish the reason before labeling it; never turn absence
into zero, pass, or a guessed lifecycle state.
Land preserves HEAD/index and creates no commit; existing commits count only
when verified to belong to this change.

## Derived figures (compute, do not store)

- **Comparability.** Show the source cohort (runtime, protocol bundle,
  digest) and the host (`budget.measurement`, e.g. `host-events:pi`, and the
  reviewer identity). Label a comparison across cohorts as cross-cohort;
  never total time, cost, or requests across hosts. On Pi the main session
  reviews, so review time counts as agent time there.
- **Span** = first `startedAt` → last `finishedAt`, including human wait;
  **busy** = sum of `durationMs`, as % of span. Phase attribution is
  non-overlapping: prefer `metrics.phases`; otherwise give each wall-clock
  span to the phase of the latest command so phases sum to the span, and name
  the longest unattributed interval and the command before it.
- **Name a gap from evidence.** Prefer the `feedback` classification. Repair
  needs a failed review or check, then a changed workspace and resumed proof;
  otherwise write "ยังระบุสาเหตุไม่ได้", never idle or agent delay.
- **Prove.** Rounds = `prove.execute` spans (or `proofRuns`); first-proof
  pass from `outcomes`. Report reviewer execution, evidenced repair, human
  wait, and unattributed time apart; compare Prove with Build only after
  separating repair.
- **Reuse.** Checks reused (`reuse.jsonl` reasons, lane `assurance: reused`)
  are saved work, not new passes.
- **Quality lanes.** Lanes run/failed/unavailable/reduced and the slowest; a
  lane `deferred` in Prove (`schedule: land`) runs once in the Land gate
  (`land-full-gate.json`). Reduced or deferred assurance is not a Prove pass.
- **Risk.** Package `risk.level` and the advisory L1–L5 `riskAdvice` are
  advice, never gates; show the missing checklist items.
- **Interventions.** `blocked` operations grouped by what the guard prevented
  (same operation, adjacent timestamps = one story): count, timestamps, the
  risk in plain language, what it took to pass.
- **Budget.** Used against target requests and tokens; lifetime against the
  current window when the budget was extended.
- **Cost.** A `null` cost shows the `measurement` note verbatim. An estimate
  from per-request tokens is marked "ประมาณการ" with its per-MTok rates inline.

## Report structure

Write prose in Thai; keep identifiers, paths, and verdicts verbatim with a Thai
gloss. Paraphrase jargon on first use (sandbox → พื้นที่แยก, receipt →
ใบรับรอง, land → ปิดงาน) and keep that term. Every claim traces to a source
above; never summarize a failure into a pass.

1. **Header**: eyebrow `Change Loop · รายงานรอบงาน`, report name, a 2–3 line
   lede (what the round built or fixed, how it ended), and chips: verdict,
   change id, profile, risk level, host and model, archive date, next round
   and its task progress, report date, runtime version, short digest.
2. **KPI scorecard** (Thai + English keyword, evidence in each subline):
   Quality (gates and claims), Bug (found → fixed/open), Time (span), Speed
   (busy and % of span, slowest command), Prove (rounds, first-proof pass),
   Reuse, Token, Cost, Harness (blocked/total), Code (+/−, prod vs test),
   Docs, Risk (advisory), Well (overall verdict with its evidence).
3. **Timeline**: per-phase bars with the attribution rule, then a table of
   commands, blocked, busy, requests, tokens, cost, with totals.
4. **Harness interventions**: the grouped table, then up to three cards: the
   clearest win, what the harness did **not** catch (name the missing or
   disabled policy), and the price paid.
5. **What took time**: slowest commands and the cause-aware timing, each with
   phase, duration, outcome, cause, and evidence basis.
6. **Quality lanes**: lane table (status, assurance, duration), readiness per
   layer, CRAP debt, lanes deferred to Land, and features in `docsToReview`.
7. **Code volume**: added/removed, prod, tests; per-file table from the same
   bounded projection, docs separate. A live worktree diff may hold unrelated
   work; do not attribute it.
8. **Gates**: every receipt with status tag, claims, duration, `observed`
   verbatim + Thai gloss; the reviewer and whether it is independent of the
   author session.
9. **Tasks**: done/total for the finished and the active round; unfinished
   scope in prose.
10. **Bugs**: review findings and failed claims, found/fixed/open, each with
    its measured downstream effect.
11. **Risks and waivers**: waived or non-independent review, reduced
    assurance, unavailable measurements, owed requirement fields, open
    handoffs, attestations; each cites its field verbatim.
12. **Improvement candidates**: numbered observation, proposal, source row.
13. **Footer**: the read-only statement and one totals line.

A repo-wide report replaces 3–10 with `outcomes` per change and cohort
(first-proof pass, lead time, decisions, cost, escaped defects, before/after
onboarding) and states each cohort's n. Drop sections without data, never fake
them, and renumber.

## Render and presentation

Write the self-contained HTML only in an allowed artifact path: the returned
Build scope for an active change, or the host-provided report scope for a
standalone request. Share a local artifact by default; an available Artifact
tool does not grant upload/publication authority. Preserve an existing
authorized artifact identity when updating it.

Fully self-contained (inline CSS, no external requests), light/dark aware,
wide tables scroll in their own container, under 16 MB. A scanned
dashboard-document: status reads from tags and tone (pass/warn/stop), numbers
are tabular, KPI cards and chips carry the summary before any table. Prose
style: [writing](../../init-project-docs/references/writing.md).
