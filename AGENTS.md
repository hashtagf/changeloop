# Repository instructions for coding agents

## Scope

These instructions apply to the entire repository. This repository is the
upstream source of Change Loop, an installable OpenSpec-native control
plane for AI-assisted software changes. It is not a consumer application.

The product lifecycle is:

```text
Investigate? → Change → Build → Prove → Land
```

OpenSpec owns the agreement; the coding agent owns implementation; project
tools produce evidence; the harness owns state, isolation, budgets, proof,
authority, and recoverable Land.

For new work, the agent states semantics once in draft v5 (a folder: typed
`change.json` plus authored `proposal.md`/`design.md` prose in outline order;
v4 JSON remains accepted) and `change start` compiles stable OpenSpec links,
derived sections, and conditional artifacts. After Change, the
normal model-facing runtime entrypoint is `advance --through
build|proven|archived`; primitive commands remain compatibility/diagnostic
surfaces. The compiled OpenSpec packet—not the draft or `.foundation`—is the
agreement source of truth.

## Design principles

Judge every change to Change Loop against these owner principles:

- Change Loop must never block the agent or the user. Stop only for a real
  user decision, and carry the work forward on its own everywhere else.
- Change Loop keeps every task on the project's standard workflow. Raise the
  standard with checks and evidence, never by adding waits.
- Change Loop must never slow the work down. Measure harness time from real
  logs and remove waste such as idle test runs, repeated runs, and avoidable
  user stops.
- Change Loop helps the user build software; it never does duplicate work
  without need. A check that another layer already ran on the same content is
  reused, not repeated.

## Non-negotiable invariants

- Preserve public command names and arguments unless the task explicitly
  authorizes a compatibility break.
- Build writes only inside the declared isolated workspace.
- Gates aggregate independent findings, repair one dependency-ordered batch,
  and selectively rerun invalidated checks.
- The harness owns deterministic setup, tool readiness, permissions integration,
  routing, evidence, recovery, Apply, and archive. Never ask the user to run a
  harness command that the active workflow can execute.
- The agent owns product implementation and repair. The user owns intent,
  consequential semantics, explicit Land, final diff review, and separate Git
  or external-side-effect authority.
- Product repair has no fixed retry count while progress changes.
- Live guards advise rather than refuse; only secret redaction is enforced by
  default. `FOUNDATION_GUARDRAIL_MODE=block` restores refusals.
- Before Land, stop only for a user decision; Land is the single hard gate
  ([WORKFLOW.md § Blocking policy](WORKFLOW.md#blocking-policy)). Preserve state
  and return an exact resume route.
- A delivery flow is complete only at `archived`. `proven` is not completion.
- Never fabricate evidence, convert unavailable measurements to zero/pass, edit
  machine-owned proof JSON, or infer user authority.
- Land never implies permission to commit, push, publish, or open a PR.
- Land prepares every writable repository before mutation, applies dependency
  waves as uncommitted target diffs, and must leave every Git HEAD and index
  unchanged. Read-only repositories are never Land targets.

## Read before editing

Use the smallest relevant canonical source:

- `README.md` / `README.th.md` — user entrypoints and first-change summaries.
- `WORKFLOW.md` — lifecycle overview and cross-cutting contract;
  `src/harness/lifecycle/<phase>.md` — one phase's full contract.
- `src/harness/README.md` — runtime structure and operator surface.
- `src/harness/EVIDENCE.md` — provider and receipt semantics.
- `src/harness/protocol.json` — wire-visible version pins.
- `src/tests/README.md` — suite ownership and regression placement.
- `CLAUDE.md` — maintainer workflow, shipping boundary, and source map.
- `docs/reports/README.md` — current versus historical reports.
- `docs/feature-map.md` — user-facing features and the code, tests, and docs
  that own each; use its feature names when describing work.

Do not duplicate a canonical contract into another guide. Link to it and keep
summaries short. Keep English and Thai public documentation aligned.

For documentation changes, follow [Documentation ownership](docs/documentation-ownership.md):
use the file's purpose and update trigger, keep first-run guides within their
reading budgets, and run the documentation checks. These repository maintenance
rules must not become dependencies of installed consumer files.

## Working method

1. Inspect the dirty worktree and preserve changes not created for the task.
2. Classify the edit as runtime, instruction, shipping, repository-only, or
   release work.
3. Read the nearest implementation and tests before changing code.
4. Keep edits surgical and focused on complete delivery. Reuse valid work and
   do not run unrelated Review, Prove, setup, or repository branches. Put new runtime behavior in its domain under
   `src/harness/runtime/`; keep `foundation.mjs` a composition root.
5. Add a deterministic regression at the lowest boundary that catches the bug.
6. Update command registry, protocol pins, installer ownership, and canonical
   docs only when their actual contracts change.
7. Develop Change Loop directly in this repository, never through a Change
   Loop change. Finish the whole batch of edits first, then test once: the
   default gate (plus the docs checks when docs changed) before commit.

## Shell and file rules

- Always prefix shell commands with `rtk`. In chains, prefix every segment.
- Prefer `rg`/`rg --files` for search; use `rtk grep`, `rtk find`, or
  `rtk proxy rg` as appropriate.
- Use patch-based edits. Do not overwrite files through shell redirection.
- Do not run destructive Git commands or remove user work.
- Do not commit generated `.foundation` state, benchmark results, website build
  output, caches, temporary consumers, or secrets (`repository hygiene` fails on
  tracked ignored files).
- Do not commit, push, publish, or run paid scenarios without explicit user
  authority.

## Verification

```bash
rtk test bash src/tests/run-all.sh --affected
rtk test bash src/tests/run-all.sh
rtk test bash src/tests/run-all.sh --full   # CI runs this on every push
rtk test bash src/tests/docs/run-doc-consistency.sh
rtk npm run build                         # run from website/docs
rtk npm run bench:openspec-native:sentinel
rtk npm run release:preflight
rtk git diff --check
```

The deterministic gate has two tiers. The default `src/tests/run-all.sh`
run (about two minutes) is the local gate before commit; `run-all.sh --full`
adds the slow tier, runs in CI on every push and pull request, and must pass
before release. A passing Prove `static-analysis` receipt for a landed change
runs that same gate on the landed content, so it counts as the default gate;
if files were edited after Land, run the default gate again before commit.
A changed shipped file requires the default gate locally and a
green CI full run before merge or release. Website
documentation changes require the docs build. Wire-visible changes require the
matching protocol pin and upgrade coverage.

Paid scenario evidence is a separate, explicitly authorized release activity.
Use disposable consumer labs, require `archived`, run the hidden oracle before
Land, and retain clean-install verification. There is no scheduled paid
portfolio workflow. A claim that agents got faster or cheaper compares
measured runs before and after on the same lanes, attributes time from the
host logs, and states the run count.

## Shipping ownership

`install.sh` `MANAGED` is authoritative for overwritten product files. Consumer
configuration, `CLAUDE.md`, `AGENTS.md`, OpenSpec changes, and `.foundation`
state are project-owned and must survive install/upgrade. Never make shipped
files depend on repository-only tests, reports, or release tooling;
`repository hygiene` checks every managed file.
