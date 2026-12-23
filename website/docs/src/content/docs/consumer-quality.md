---
title: Consumer quality gates
description: Add changed-code CRAP, mutation testing, language profiles, baselines, and quality debt to one or many repositories.
---

<!-- docs-audience: project-maintainers -->
**Audience:** project maintainers and authorized agents configuring an installation. For the everyday workflow, start with [Quickstart](/docs/quickstart/).

## Why turn it on

Passing tests do not tell you whether the code a change touched is hard to
maintain or whether the tests would notice a real bug. Quality gates add two
checks on changed code only: **complexity against coverage**, and **mutation
testing**, which asks whether the tests fail when the code is deliberately
broken. Without them, a change can be "proven" with weak tests.

**Enable it when** your project has a working test suite, you are about to
approve higher-risk changes (security, data, shared logic), or you want
a reviewable record of quality debt. Skip it for throwaway prototypes.

**What you will see:** nothing blocks you at first. The feature is opt-in and
starts in **report-only** mode: the agent runs the checks and each
[receipt](/docs/glossary/) records the result and any reduced assurance. You
decide when to approve a baseline and when to enforce.

Change Loop orchestrates project-owned quality tools without pretending one
metric fits every language. You need to decide only two things: whether to turn
it on, and when to move from report to enforcement.

```text
discover → preview config → diagnose tools → pilot reports → approve baseline → enforce
```

Quality findings are evidence, not permission to edit. A high score outside the approved Change becomes debt; it does not expand task or repository scope.

## For agents and integrators: the checks and commands

The rest of this page documents what the gates measure and the commands that
run them. Which Changes require quality evidence is set by `quality.changeGate`
in [`foundation.json`](/docs/foundation-config/); how each repository produces
it is set in `quality/foundation-quality.json`.

## What the gates measure

**CRAP Score** combines cyclomatic complexity with function coverage:

```text
CRAP = complexity² × (1 − coverage/100)³ + complexity
```

Change Loop recomputes the score rather than trusting a provider-supplied value. By default, changed unit code needs 80% coverage, changed integration code 70%, and a critical journey 50%. A new function fails at CRAP 30 or above; an existing function fails when it regresses from a compatible baseline. Changed complexity above 30 also fails.

Inside a Change, the coverage floor and the complexity ceiling apply to the functions whose lines the Change edited and to new functions. An untouched function in an edited file that is already below a floor, and did not get worse, is listed by `cloop quality debt` instead of failing the Change, so an agent is not sent to write tests for legacy code it never touched. A function that got worse still fails even when untouched (for example, after a test was deleted). `--full`, a copy sandbox, or a diff that cannot be read checks every function of an edited file.

A regression is a rise of more than `max(1 point, 10% of the baseline)`, or any rise that crosses `policy.crap.warning` (20). Small coverage noise such as 1 → 1.02 does not fail. Set `policy.crap.regressionTolerance` (`{ "points": 1, "percent": 10 }`) to tune it. Functions named by their line (`anonymous@83`) or repeated in a file (`map()`) are matched to the baseline by order in the file, so moving code does not create false regressions. A failing CRAP lane names each function, its line, and the reason.

**Check during Build, not only in Prove.** `cloop quality run --change <id> --touched` runs the findings lanes, CRAP, and the affected tests on the change's files and records the result. When nothing those lanes read has changed, Prove reuses the pass (assurance `reused`, 0 ms) instead of running it again. Failures come back as one list in dependency order, so the agent fixes the cause first.

**Expensive lanes once, not every round.** Give a slow lane (mutation, a long integration run) `"schedule": "land"` and Prove defers it; the Land gate runs it once on the proven content before anything is applied. Give a CRAP lane `"after": "test"` with a `"standalone"` command and it reads the coverage the test lane just wrote instead of running the tests again; when the test lane did not run in that round, the standalone command collects coverage itself. `cloop quality doctor` suggests both from the lanes' recorded times.

**Repair rounds skip what cannot change.** Inside a change, a lane that declares `paths` is reused (assurance `reused`) while the files it reads, its baseline, and the policy stay the same, so list every file the lane reads. Lanes that average 60 seconds or more run last: when a faster lane already stops the round, they wait for the repair and are reported as not run, never as passed. `cloop quality doctor` names a slow lane without `paths`.

**Architecture layers.** `module-boundaries` reads imports in JavaScript/TypeScript, Go, Python, JVM, PHP, and Ruby. Add `layers: { template: "hexagonal" | "clean" | "layered", module: "<glob>/*" }` and only inward imports are allowed in every module (for hexagonal, domain ← port ← application ← adapter). Each finding says how to fix it, `forbidden` keeps inner layers free of named packages, and onboarding suggests the template when your folders already match.

**Risk levels L1–L5 (advisory).** A `## Risk levels` table in `REVIEW.md` (Level | ระดับ | นิยาม | Paths | Approval | Controls) gives each change a level: the higher of its paths' level and its draft's impact. The approval page shows the level and which of its controls are present or missing. Nothing blocks on it.

**Complete requirements without a PRD.** The PRD and UX/UI templates are read as a checklist. When a draft's work type, risk signals, impact, UI paths, or level say it owes KPI, business rules, a state model, a permission matrix, error messages, screen states, microcopy, or flows, `change start` lists what is missing with JSON to copy, and the approval page shows the same. It never blocks.

**Automated mutation** checks whether ordinary tests distinguish small code changes. Killed mutants count; survived, no-coverage, timeout, compile error, runtime error, and unavailable results do not. A skipped mutant is not assumed equivalent. Equivalent suppression needs an explicit reason or a narrow approved exception.

**Semantic mutation** targets domain faults—removing a tenant filter, skipping a transaction, ignoring a returned error, or breaking keyboard focus. Its kill-rate threshold is independent of aggregate automated mutation.

## Start safely

Discovery reads manifests and filenames but executes no project command:

```bash
cloop quality discover
cloop quality init
cloop quality init --write --ci github
cloop quality doctor
```

`quality init` only previews until `--write`. It creates `quality/foundation-quality.json`. With `--ci github`, it also installs:

- a reusable/manual changed-code workflow;
- a four-shard nightly inventory workflow; and
- a full enforced release workflow.

For JavaScript/TypeScript, discovery recognizes the project-owned package scripts `foundation:quality:crap` and `quality:crap`. The command must emit `foundation-crap-v1` at `.foundation/quality/crap.json`; without either script or an explicit provider, CRAP is not measured.

The reusable workflow is not a `pull_request` trigger by itself. Call it from the repository's existing PR workflow and pass the Change ID. Add each project's language setup before `quality doctor`; Change Loop does not install runtimes or quality tools.

Run a pilot against the isolated workspace for a Change:

```bash
cloop quality run --change <change-id>
cloop quality report
cloop quality run --change <change-id> --enforce
```

Once the committed quality config exists, evidence bootstrap can wire the enforced run as a `static-analysis` provider. Its receipt records the aggregate assurance and retains the per-repository report in the command log.

## Onboard without installing

A repository that never ran `cloop init` can still be onboarded. In it, `cloop quality discover|init|doctor|run|report|readiness|baseline` and `cloop features` run on the CLI's own runtime against the Git top level. They write only `quality/`, `openspec/feature-map.json`, and the guides you confirm, plus run state under `.foundation/`, which ignores itself; nothing under `.claude/` is installed and `.gitignore` is untouched. Every other command still asks for `cloop init`. Until then nothing enforces the lanes during a change: run `cloop quality run --enforce` in CI. A later `cloop init` reuses the same files. To give an agent the `onboard` skill without installing, link the one Homebrew ships: `ln -s "$(brew --prefix)/opt/cloop/libexec/.claude/skills/onboard" ~/.claude/skills/onboard`.

## How ready is the project

`cloop quality readiness --pretty` scores the project against the testing pyramid, strongest layer first: **codebase**, judged top down in four steps: data domains (each owns its data, its invariants have tests, its API has a contract), architecture (directed module boundaries, no import cycles, no code around a shared SDK), code architecture (every file in the feature map, no unused files, no copied blocks including renamed copies, clean reference files), and code (file and function length, cognitive complexity, nesting); every codebase lane has a floor (files 1000 lines, functions 80 lines, cognitive complexity 15, nesting 5, a copy window of 8 lines, no cycles), and a lane set looser than its floor does not count. **static** (lint, types, stopgap comments, formatting, a built-in secret scan, vulnerable dependencies, security findings, and API changes that break clients; a committed secret keeps the layer below 100% until removed), **verification** (tests, every critical user journey in the feature map with an end-to-end test, a reproducible test environment, property-based tests for domain invariants, CRAP or coverage, mutation), **prose** (an agent guide under 200 lines whose commands and links work, every data domain named and explained, decision records, SECURITY.md, runbooks for a deployed system, the rules in `quality/rule-enforcement.json` have real checks, and every must/never/always sentence in `CLAUDE.md`/`AGENTS.md` has a registry row), **review** (a Risk levels table in REVIEW.md naming risky paths and the approval each level needs, with a named approver and rollback plan for critical areas; most changes pass proof the first time and few defects escape, once three changes are archived), and **feedback** (every lesson in `openspec/lessons.md` names an existing check, recurring lessons have a check, every closed incident names a regression test that exists, and review repairs get rarer across the archived history). A lane counts twice: once for stopping growth, once for clearing existing findings. Anything without a measurement is shown as unmeasured, never as zero or a pass. `cloop doctor` shows the same percentages and the next step for the weakest layer, and the `onboard` skill drafts what is missing. Every row also says in plain words why it helps the work. A project with no quality configuration gets a single step: run the `onboard` skill. The agent sets up every check and asks you only to confirm the baselines and drafts. A test lane counts only while its latest run passes, finishes within two minutes, and gives the same result for unchanged code; a project also needs a verify route (a verify skill, an end-to-end or smoke suite) so the agent can run the real thing. When one of these is missing it is the next step, before lint or other static checks. Readiness shows that the checks exist, not that the work improved: `cloop outcomes` compares archived changes before and after onboarding (first-proof pass, repair rounds, your decisions, lead time, cost, escaped defects) and reports a difference only once each side has three changes; it also names why each first proof did not pass and lists checks that only one side ran, with a pass rate that counts only checks both sides ran. A test lane that declares an `affected` command runs only the tests the changed files reach in every Prove round, and the whole suite runs once before Land, so repair rounds stay short and nothing lands without the full suite. In a topology of many repositories, onboard a few at a time: the `onboard` skill reads the ranked `candidates` from `cloop quality readiness` (repositories with recorded work first, then sensitive areas such as auth or payments, then ones whose lint or type tools are already declared), asks you which to onboard, and runs `cloop quality init --write --repo <id>,...`. Repositories not onboarded yet are reported as such instead of failing a change, readiness shows each onboarded repository's layers and its UI rows read from that repository's own files, and `cloop outcomes` compares each repository before and after its own onboarding date. Change Loop scores its own repository with the same criteria. A project with a user interface also gets five UI rows: design tokens (codebase; met only when no stylesheet writes a color outside a token), an accessibility lint (static), a rendered browser check and an accessibility check on rendered pages (verification), and one `DESIGN.md` (prose); a project without one shows none of them.

## Language profiles

| Surface | Profile | Appropriate controls |
|---|---|---|
| JavaScript / TypeScript | `application-js-ts` | tests, static checks, Istanbul + complexity, automated and semantic mutation |
| Go | `application-go` | `go test`, `go vet`, gocyclo + cover, mutation, compatibility and resilience |
| Python | `application-python` | pytest, static checks, Radon + coverage.py, mutation |
| PHP | `application-php` | Composer/PHPUnit, Clover, mutation |
| Bash | `script-bash` | tests, ShellCheck/static, state identity and semantic faults |
| SQL | `database-sql` | isolated integration, compatibility, migration, performance and semantic faults |
| MongoDB | `database-mongodb` | isolated data fixtures, schema/query/migration faults |
| HTML | `web-markup` | validation, browser and accessibility evidence |
| CSS / Sass | `web-style` | lint/build, browser, accessibility and responsive evidence |

Change Loop deliberately does **not** invent CRAP values for Bash, SQL, MongoDB, HTML, CSS, or Sass. Unsupported, unavailable, and unmapped capabilities never become zero or pass.

**Findings ratchet** covers lint, type-check, file size, module boundaries, stopgap comments, duplicated blocks, and nesting depth. Each finding is recorded per file and rule; existing findings become a baseline that may only shrink. A new finding, a tracked file that grows, or a new file longer than `policy.findings.fileSizeCeiling` (default 1000 lines) fails. Before a baseline exists the lane passes with reduced assurance and tells you to run `cloop quality baseline --write`, so turning the ratchet on never fails every existing finding at once. Module boundaries declare which folders may import which; a relative import between modules that `allow` does not list is a finding whose message says where the shared code should go:

```json
"module-boundaries": {
  "kind": "builtin", "adapter": "module-boundaries", "isolation": "read-only",
  "modules": [
    { "name": "ui", "paths": ["src/ui/**"] },
    { "name": "data", "paths": ["src/data/**"] },
    { "name": "shared", "paths": ["src/shared/**"] }
  ],
  "allow": { "ui": ["data", "shared"], "data": ["shared"] }
}
```

`workaround-comments` records each comment line with an upper-case `TODO`, `FIXME`, `HACK`, or `XXX` (or the word workaround), and `duplication` records each block of at least 8 significant lines (`window`) copied from earlier code, and `nesting-depth` records each file whose deepest line nests more than 5 levels (`maxDepth`; a rough line scan, not a parser); none needs a project tool, and the baseline absorbs what already exists.

Discovery adds `file-size`, `workaround-comments`, `duplication`, and `nesting-depth` to every application profile, `type-check` (`tsc --noEmit`) when the project has TypeScript and `tsconfig.json`, and `lint` (`eslint -f json`) when it has ESLint. For Go it adds `type-check` through `go vet`, and `lint` (golangci-lint JSON) when a `.golangci.*` config exists. For Python it adds `pytest`, `ruff`, and `mypy` only when the project declares them in a config file or section, or as a dependency; a stray script never becomes a test lane. Python commands use `python`, or `python3` where only that is installed, and write bytecode under `.foundation/`, so a run leaves `git status` unchanged. For JavaScript and TypeScript, discovery also drafts `proposals.module-boundaries` from the project's real imports, including path aliases such as `~/` or `@/` from tsconfig `paths` (guessed from the layout for you to confirm when there is none) and Vue, Svelte, or Astro components: one module per directory under the source root (tests and hidden directories left out), every import direction the code already has allowed so the lane starts clean and fails only a new one, and each import cycle listed for you to decide. `quality init` never writes the draft; the `onboard` skill adds it after you agree. An exit code of 1 from these tools is how they report findings; the ratchet, not the exit code, decides the lane.

## Providers and built-in normalizers

The project owns every command and pinned tool version. A `command` provider emits a Change Loop protocol from stdout or a declared output file. A `builtin` provider runs a project command and normalizes native reports with one of these adapters:

- `javascript-istanbul`
- `go-complexity-cover`
- `python-radon-coverage`
- `php-clover`
- `canonical-functions`
- `generic-mutation-json`
- `eslint-json`, `tsc-text`, `ruff-json`, `mypy-text`, `golangci-json`, `go-vet-text`, `file-size`, `module-boundaries`, `workaround-comments`, `duplication`, `nesting-depth`, and `generic-findings-json` (`foundation-findings-v1`) for the findings ratchet; an input path of `-` reads the command's stdout

CRAP and mutation reports bind the repository ID, commit, workspace digest, language, tool version, adapter version, and configuration digest. A report from another workspace or incompatible tool configuration cannot silently become the baseline for the current run.

## Baselines, debt, and exceptions

Review pilot findings before creating a baseline:

```bash
cloop quality baseline
cloop quality baseline --write \
  --decision-ref ADR-42 --reason "approved pilot baseline"
```

Baselines are versioned per repository and capability. Mutation comparison scopes the baseline to the current affected paths, so a previous Change's mutant set is not compared with an unrelated Change.

Run the inventory and render debt without widening the active Change:

```bash
cloop quality run --full
cloop quality debt
```

Large inventories accept `--shard-index <zero-based>` and `--shard-count <n>`. Each lane is assigned deterministically; failed repositories are never hidden by an average.

An exception names exactly one function or mutant—never a glob—and requires an owner, approver, risk, compensating evidence, tracking issue, and expiry no more than 90 days away.

## Safety and rollout

- Mutation uses tool isolation or a Change sandbox. A `harness-sandbox` provider without `--change` is unavailable.
- Change Loop compares Git status before and after a provider; failure to restore the workspace fails the lane.
- SQL and MongoDB providers must use per-run isolated databases, never a shared or production database.
- A selected repository missing from quality config fails closed.
- Missing capabilities lower assurance and remain visible even when policy permits compensating evidence.

Keep `policy.mode` at `report` for at least three representative runs. Inspect function/path mapping and false positives, approve the initial baselines, then enable enforcement in the PR caller. Nightly owns full debt inventory; release owns the full enforced gate.
