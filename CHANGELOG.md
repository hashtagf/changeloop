# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

For 3.5.30 and earlier releases, see [docs/changelog-history.md](docs/changelog-history.md).

## [Unreleased]

### Fixed

- A change in a child repository now receives every file an earlier change
  landed there, not only the files both changes edited. Its sandbox used to hold
  half of the earlier work, so its tests failed and the agent copied the rest in
  by hand.
- `sandbox sync` no longer merges a landed edit into the same sandbox copy
  twice, which could duplicate added blocks or report a conflict with the
  change's own later edit.
- Prove names a CRAP, coverage, or integration quality lane whose tests took
  less than half of its run, not only a `test` lane. The advice, in every
  language, now covers a build or service start before the tests as well as a
  connection left open after them. Test time is now also read from Maven,
  PHPUnit, Pest, and Dart output, so Java, PHP, and Dart projects get it too.
- A Playwright check that could not count as evidence (no JSON report, or a
  claim no test names) is reported before it runs, not after the whole suite
  passes. A project whose reporters or claim ids are built in code runs as
  before. Automatic wiring of a `playwright test` script now writes that report.
- A check that ran to its end and failed is no longer mistaken for an
  interrupted run, so repairing its configuration continues Prove instead of
  asking the user to inspect side effects.

## [3.7.21] - 2026-12-29

### Changed

- `test-design` and `ux-ui-principles` are updated to `hashtagf/skills` 0.18.1.
  `test-design` shows the scenario list and keeps working instead of waiting for
  confirmation. `ux-ui-principles` opens fewer files, adds one page of UI core
  rules with a rendered check, and drops 26 links to example files that were
  never shipped.
- Packet templates and the setup guide no longer name an old draft version.

## [3.7.20] - 2026-12-28

### Changed

- An intent or outcome may name a command's argument beside its flag, such as
  `--delimiter <char>` or `wordstat <file> --json`; it no longer reads as a
  placeholder left to fill. A `verify` command keeps the strict check.
- `change start --intent` accepts an outcome that lists several conditions: the
  first states the requirement and each other one becomes an AND line of its
  scenario. Before, it was refused for its length or a `;`, and the agent
  retried with a shorter outcome that dropped conditions.

### Fixed

- One `change amend` may change requirements in several repositories. Existing
  tasks lost their repository while an amendment compiled, so it was refused with
  advice no amendment field accepts, and agents split one update into many.
- An amended requirement without an `outcome` derives it from its scenarios, as a
  full draft does. The form `change amend --template` prints was refused for it.
- An amendment adds its new claims to a provider that lists its `claims` even
  when the provider has the derived name; before, they were left out silently.

## [3.7.19] - 2026-12-23

### Added

- Every Prove quality round records why it ran in
  `.foundation/logs/<change>/quality-rounds.jsonl`: what changed since the round
  before, how that round ended, and each lane's time.
- Project memory reaches the agent when it is stuck: a `REPAIR` lists at most two
  lessons from `openspec/lessons.md` that name a file under repair or the exact
  failure code, with what fixed it. Past review failures also name the files
  that repaired them, in every selected repository.
- A delivered change that was hard to get right, or repeated an earlier mistake,
  offers one `lessonDraft`; `cloop lessons add` records it after checking the
  change, files, and enforcing check, and refuses placeholders and secrets.
- `cloop lessons` reports which recorded lessons can reach a repair, which were
  followed by the same mistake again, and which to retire.
- A lesson that did not help is hidden from later repairs of the same change, and
  `cloop lessons retire <id>` moves a wrong or outdated one to
  `openspec/lessons-archive.md`.
- A `REPAIR` whose failure came back after an earlier repair of the same change
  carries `premiseCheck`: name the belief those repairs share and test it before
  editing again.
- `cloop quality doctor` names a lane averaging 60 seconds or more that declares
  no `paths` (`provider-unscoped`), since such a lane cannot be reused.

### Changed

- The `test-cannot-fail` self-check names the ways a test passes without
  checking anything: a helper called with hand-built input, a claim in its name
  that nothing asserts, source text matched instead of run, or a skip in CI.
- A quality lane that feeds a ratchet (CRAP, mutation, lint, and other built-in
  adapters) and declares `paths` is reused inside a change when nothing its
  verdict depends on changed. Before, only lanes judged by their exit code were.
  Set `"reuse": false` on the repository to turn reuse off.
- Light quality lanes run before heavy ones (60 seconds or more on average). When
  a light lane already stops an enforced round, heavy lanes wait for the repair
  and are reported as not run, never as passed.

### Fixed

- An `openspec/lessons.md` over 256 KiB no longer refuses every new change. Past
  32 KiB it is left out of intake grounding; repairs still search it.

## [3.7.18] - 2026-12-23

### Added

- `change start --intent "<outcome>" --paths <glob,...> --verify "<command>"`
  starts a low-risk change in one command: the harness writes the minimal draft
  (one requirement, one scenario, one task), starts it on the rapid lane with
  its spec delta, and refuses with the full-draft route when it derives higher
  risk, when the outcome names a risk a full draft would declare (money,
  access control, a regression fix, performance, stored data, third parties),
  or when a start check fails. Such a change always gets one low-tier (fast
  model) AI review, since it cannot declare risk signals or `fixes`. Review, evidence, and Land are unchanged. In the
  2026-12-17 A/B a low-risk change spent seven agent rounds drafting before its
  first edit; `/change` now points low-risk work here.

### Changed

- Only the nine Change Loop phase skills (`change`, `build`, `prove`, `land`,
  `dev`, `feature`, `investigate`, `changes`, `onboard`) are offered to the
  agent automatically. The other 35 shipped skills carry
  `disable-model-invocation: true`: the agent reads one by path when it applies
  and a user can still run `/<name>`. In the paid A/B their descriptions were
  about 4k of the ~17k tokens every request of a small change carried.
- A configured reviewer (Claude Code, Codex, Pi, visual, spec review) runs with
  an allow-listed environment instead of the whole shell; `envFrom` on a
  reviewer names any other variable its sign-in needs.
- A rapid change whose intent names a risk (money, access control, a
  regression, speed, stored data, third parties) that its draft did not declare
  as a `riskSignal` or `fixes` now gets one low-tier review instead of the
  rapid exemption. In the paid A/B a refund and a speed-up started this way went
  unreviewed.
- `/change`'s always-loaded companion `rules/fundamentals.md` no longer repeats
  the skill catalog as routing tables (697 to 380 words); each skill's own
  description routes it.
- The budget watchdog no longer forbids delegating to a sub-agent near its
  limit, labels `extension.maximum` as the operator continuation bound, and
  the orchestrator no longer tells the agent to cut work at 70% and 85%.
- A configured reviewer's `reasoningEffort` may be any level its CLI accepts
  (`low`, `medium`, `high`, `xhigh`, and `max` for `claude-cli`) instead of
  only `high`. `high` stays the shipped default; measure review cost and
  findings on your own changes before lowering it.

### Fixed

- Shipped agent instructions no longer contradict each other: every file now
  says Land never proceeds on failed proof (a no-progress Prove offers further
  work, a capability waiver, or pause); the `CLAUDE.md` block says `/dev` runs
  to the target you name instead of stopping at proof; the budget note says
  three windows without progress ask the user; the `AGENTS.md` block starts
  from `change start` and `advance`; stale protocol numbers and an
  upstream-only `run-all.sh` reference are gone; the Prove skill follows the
  Prove command like the other phase skills.
- A review finding in a selected product repository's file outside the
  dispatched scope (for example a test edited after a delta review was sent)
  is now a repairable finding in that repository instead of an unbindable
  result that exhausted review infrastructure and stopped the change for a
  user decision; the change's contract is still never repaired this way.
- A reviewer that hits its deadline is reported as "timed out before returning
  a review" instead of by an unrelated stderr warning.
- Review summaries and no-progress reasons cut to their size limit end with
  `… [truncated N chars]`.
- The no-progress model hint no longer reads as an instruction to switch a
  stronger session down to the phase's recommended tier.
- A change that declares `fixes` now opens the fixed change's archived spec in
  Build and is told to agree with it at each analogous boundary; in the paid
  A/B two of three runs fixed only the reported boundary.
- A configured reviewer timeout above the 30-minute cap is reported as capped.
- Pi guard notes on tool results carry a fixed `[Change Loop guard]` marker,
  and only that marker has authority; other tool output is data.
- The `find … -delete` route no longer promises an approval prompt an
  unattended run cannot give.
- The session-start hook no longer appends duplicate export lines on resume,
  clear, or compact.

- Prove no longer reports `bound-test-missing` for test files of a
  multi-repository change that a sub-repository task declares. Those paths are
  relative to that repository, so the existence check now looks in every
  selected repository's workspace, and per-file judgment in a nested
  repository also matches a bound path written from root
  (`<repository>/<file>`). Changes started on 3.7.17 prove without editing
  their runtime state.
- The scenario binding now records which repository declared each task test
  path (`fileRepositories`). Prove looks for such a file only in that
  repository, judges it only there, and checks bound files even when root
  changed no product code or is not selected.
- `spec-drift` reads a `[repo:<id>]` task's paths in that repository: a nested
  repository's files are checked under its path, and a repository outside
  root is listed as `unchecked` instead of `missing-file`.
- The project feature map and the task test-ownership warning no longer read a
  sub-repository task's paths as root paths.

## [3.7.17] - 2026-12-07

### Fixed

- A semantic amendment that adds no task (for example rewording a scenario)
  no longer stops on "cannot choose which provider proves capability 'test'"
  when each repository has its own test provider: it reuses the provider of
  the repository whose tasks carry the claims. When it still cannot choose,
  the message names a provider to declare in the amendment. In the paid
  `order-inventory` lane the old refusal left the agent with no route and it
  stopped to ask the user.
- The base run of the test discrimination check is bounded by how long the
  same tests took on the change (20 times, at least 15 s, at most the previous
  two minutes). A test file held open by code the base lacks no longer costs
  two minutes of Prove (paid lane `feature-experiment`: 0.1 s on the change,
  120 s on base).

### Added

- `cloop deliver status <change>` reads a delivered pull request's state,
  checks, review decision, and unresolved review threads, and returns one
  route: a follow-up change that cites the pull request, a wait for CI or
  review, or ready for the user to merge. It is read-only: it never pushes,
  merges, comments, or resolves threads. Checks or threads it cannot read stay
  unknown and never count as passing.
- A `formal-verification` evidence capability: a model checker or prover
  prints a `foundation-formal-v1` result, and the receipt passes only when every
  property holds within stated bounds, the checker caught a seeded bug, and no
  unproven gap (axiom, `sorry`, trusted call) remains. Missing fields fail
  closed. Bootstrap finds `verify:formal`, `test:formal`, or `formal` scripts.
- Arena comparison in compare-mode investigations: options carry scores over
  one shared criterion set (null for unmeasured, never zero) and the selection
  records grafts from rejected options; the report shows a scorecard marked as
  observations, not proof.
- `cloop investigate --from-issue <url>` prints an investigation record
  prefilled from a GitHub issue. Issue text is cited reporter data, never user
  intent, and the record asks to reproduce the report before any fix.
- A review follow-up of a delivered pull request that stays within the
  original change's approved requirements carries that approval at
  `change start`, so fixing review comments needs no second approval. New or
  removed requirements, open questions, or approval lanes still ask.
- `cloop changes --decisions` lists every decision waiting on the user (spec
  approval, Land, investigation questions) across changes, from durable state.
- Skill guidance from the fourth pstack review (cursor/plugins@dc596cc): a
  pre-registered prose ablation scorer in `skill-evaluation`
  (`scripts/ablation.mjs`), a formal verification reference in
  `testing-fundamentals` (property choice, seeded-bug discrimination, model
  drift), vocabulary reframing in `investigate`, trace forensics in
  `performance-investigation`, and principle updates for separate state,
  boundary parsing, schema-derived types, and experience-first scoping.

## [3.7.16] - 2026-12-06

### Fixed

- Upgrading no longer reformats `foundation.json` when no value changes. The
  installer re-printed the file through jq on every upgrade, so a project that
  checks formatting (for example `prettier --check`) failed on each upgrade
  commit; it now writes the file only when a value changed.

## [3.7.15] - 2026-12-03

### Added

- A prototype binds several screens and records a design URL:
  `prototypeSelection.screens` copies one file per screen, each with its own
  digest, and the visual reviewer compares every one; `url` keeps a Figma or
  hosted link, which is never bound (a selection with only a URL is advisory
  and `change start` says it is not pinned). Each requirement a bound file
  shows gets a `Design:` link in its spec, and Land points it at the archived
  copy, so the durable spec keeps the approved picture.
- Requirement completeness asks new or changed UI work (`feature` or `ui`
  with a UI path) how the screen looks and which screen sizes it supports:
  `visualDesign` (a design system or prototype `reference`, or `colors`,
  `typography`, and `spacing`) and `responsive` (viewport and layout rows),
  both rendered in the UI contract. Advice only; a draft without them
  compiles as before.
- Draft fields `pains` (who has which problem, with evidence) and `solution`
  render as proposal §3 and §4. `design.md` gains two derived sections:
  §10 Functional specification (one row per requirement) and §16 Feature
  mapping (the stories, rules, quality targets, errors, screens, flows, KPIs,
  scenarios, and tasks each requirement links to through `covers`, plus the
  `feature-map.json` features its task paths touch).

- A change with UI work gets its own UX/UI spec, `uxui.md`, in the order of
  the `ux-design` skill's template: the project's DESIGN.md and uxui.md it
  relies on (named, never copied), design objective, personas, information
  architecture, journey, flows, screen inventory, responsive sizes, design
  system, components with their states, screen designs, accessibility, input
  validation, motion, and content and microcopy. New draft fields
  `designObjective`, `personas`, `informationArchitecture`, `userJourney`,
  `inputValidation`, and `motion`; `ui.components[].states`, `uiStates[].new`,
  and `visualDesign.style`/`references` extend existing ones. For UI work the
  flow, screen, look, prototype, and copy sections move from design.md to
  uxui.md; requirement completeness asks the new items (advice only).
- New screens are briefed and designed before a change starts: inspection
  asks the user once (`ASK_USER`, kind `ux-brief`) which screen sizes and which
  style to design for, unless the draft or the project's DESIGN.md already
  says; the agent then designs the screens as HTML with the design system and
  binds them in `prototypeSelection` (an agent `EDIT` until it does).

- Reviewers can run on Pi: a configured reviewer with `adapter: "pi-cli"`
  (optional `provider` and `extensions`) runs AI review and spec review on Pi,
  read-only (`read`, `grep`, `find`, `ls`), ephemeral, with no MCP, skills,
  or project-local resources, and its JSON result is validated like the other
  adapters'. `review.visualReviewer` names a `claude-cli` or `pi-cli` reviewer
  for the visual check (unset keeps Claude Code), so a team on Pi alone can
  compare screens with a bound prototype.

### Fixed

- A Claude Code reviewer that fails (for example at its usage limit) reports
  the reason the CLI gave instead of an unrelated stderr warning about an
  untrusted workspace.

### Changed

- Change packets follow the order of the PRD template's 18 sections:
  `proposal.md` holds the business half (Goal, Problem, Pain points,
  Solution with the Definition of done, User stories, Acceptance criteria,
  Scope with its Out of scope list, Open questions), `design.md` the system
  half (Glossary, Business rules, Flows, Functional specification, NFR,
  Decisions, Dependencies and constraints, Data and permission requirements,
  Feature mapping, Error handling), each followed by the sections the PRD has
  no number for. The sections that render are numbered 1, 2, 3 in each file,
  with sub-sections as x.1 and the appendices unnumbered; an amendment
  renumbers. Numbers are not part of a heading, headings in a draft folder may
  come in any order, and the headings earlier releases used still name their
  sections, so existing drafts and packets keep working; a compiled packet's
  headings and order change.
- Requirement completeness: feature work owes every item at every level,
  including pain points and solution (other work still owes the level-gated
  items from L3). Advice only.

- The `harness-html-report` skill reads the read-only projections first
  (`feedback`, `metrics`, `outcomes`, `package`, `features --change`,
  `quality report`/`readiness`), covers quality lanes, reuse, risk, review
  independence, and extended budgets, never totals time or cost across hosts
  or source cohorts, and reads review attempts from `.foundation/reviews/`.
- Releases (maintainers): a green full CI run of the dispatched commit is
  reused instead of running the whole suite twice more; the release gate then
  runs only the release-only rows (`run-all.sh --release-only`).

## [3.7.14] - 2026-12-03

### Added

- A feature in `openspec/feature-map.json` that lists `docs` gets doc-drift
  advice: `qualityContext` names those docs beside each file of the feature
  the agent edits, and `cloop features --change <id>` lists in `docsToReview`
  each feature whose code changed while its docs did not. Advice only; a map
  without `docs` changes nothing.
- The website is checked against the source (maintainers): counts and
  defaults equal the code, every `cloop` command and flag, slash command,
  installed path, and variable exists, JSON examples parse, links and anchors
  resolve, and English and Thai pages share structure. Before each deploy the
  built site's links, accessibility lint, `lang`, and rendered pages (axe,
  phone width) are checked; the deploy waits until the live site serves its
  commit, and an hourly run redeploys a missed push. Fixed what it found: the
  landing page's slash-command count (9, not 8), two Thai pages that differed
  from English, unlabeled scrolling code blocks and tables, the search and
  brand link names, and tables that made five pages scroll sideways on phones.

- Quality lanes take `"schedule": "land"`: an expensive lane is deferred in
  every Prove round and runs once in the Land gate on the proven content
  (in one consumer the mutation lane was 66% of quality time, 151 s per round).
- Quality lanes take `"after"` with a `"standalone"` command: a CRAP lane
  reads the coverage the test lane just wrote instead of running the tests
  again, and collects its own when the test lane did not run in that round.
  `quality doctor` suggests both where the lane history shows the cost.
- EDIT and REPAIR envelopes carry `qualityContext` for the files they hand
  the agent, before it writes code: CRAP debt and the coverage floor,
  baselined findings and ceilings, lessons enforced on those paths, recurring
  review findings, the architecture layer and its reference, and the advisory
  risk level, ordered by what would fail Prove, within 1.5 KiB and 300 ms. An
  unreadable source is listed as unavailable, never as clean. In an offline
  replay of 21 first-round failures in two consumer repositories it named 23
  of 38 causes before Build (23 of 24 code-rule causes; the rest were failing
  tests, timeouts, and scope; `src/tests/bench/replay-quality-context.mjs`
  reruns the replay).
- `quality run --change <id> --touched`: a report-only Build self-check of the
  findings lanes, CRAP, and affected tests on the change's files. Prove reuses
  a built-in or protocol lane that passed there with unchanged inputs
  (adapter version, baseline, policy, measured files) as assurance `reused`.
- `module-boundaries` reads imports for every import-graph language and
  takes `layers` (templates `hexagonal`, `clean`, `layered`), with a fix hint
  on every finding and `purity/<layer>` findings for `forbidden` packages;
  onboarding proposes `layers` when the folders match.
- Advisory risk levels L1–L5 from a `REVIEW.md` "Risk levels" table: level =
  max(path level, draft level); the approval package shows it with a
  present/missing checklist. No gate, role, or Land stop. The installed
  `REVIEW.md` template is the L1–L5 table.
- Requirement completeness: the `prd`/`ux-design` templates as a checklist of
  what a draft's typed facts owe. `change start` prints a non-blocking NOTE
  with copyable JSON; new optional draft fields `kpi`, `businessRules`,
  `stateModel`, `permissions`, `flows`, `microcopy` (and `nfr` target,
  `dataModel` personal/retention, `openQuestions` owner/affects); the
  approval package gains `requirementCompleteness` (only when something is
  owed) and `riskAdvice` (only with a Risk levels table).
- `cloop lessons` attaches a draft check (lint rule, test, or architecture
  rule) with a path to each recurring review code; readiness names each closed
  incident without a regression and a draft test path.
- Readiness criteria `outcomes-alignment` (review layer: high readiness while
  first-proof pass fell after onboarding) and `quality-config-committed`
  (feedback layer). Lane history keeps duration and catches; `quality doctor`
  names a lane that is expensive and rarely catches anything; a provider that
  changes repository state is reported with its files, command, and the
  isolation fix.
- Readiness criterion `architecture-map` (prose layer) for a document that
  states the declared layers, their direction, and where code goes.
- Living specs `risk-levels`, `build-self-check`, `architecture-layers`,
  `requirement-completeness`, and `review-finding-checks`; ADRs 0007–0010;
  glossary entries (EN/TH); each feature in the feature map names its specs.
- A regression test proves a project that uses none of the new options keeps
  byte-identical change files, `change start` output, approval package JSON,
  and fingerprint inputs compared with 3.7.13.

### Changed

- Listing recorded change ids reads file names instead of parsing every
  runtime state (about 200 ms to 1 ms on a 116 MB store); the envelope's
  recurring review findings use the shared reader (16-24 ms on that store)
  and no longer keep a cache file in `.foundation/cache`.
- `cloop lessons --min-changes` defaults to 2 (was 3), so a review code that
  recurs in two changes already becomes a lesson.
- The pre-Prove quality preflight also covers CRAP when the `crap` lane shares
  coverage with a `test` lane that declares `affected`, and lists failures in
  dependency order.
- A Go module whose `go.mod` sits in a subfolder resolves its imports; in a
  measured repository this removed 226 false `dead-code` findings and added
  none to any lane.
- This repository: a `formatting` lane; `npm run test:fast` (the suite without
  the fixture-heavy tier, about 94 s) and `npm run quality:crap` scripts, not
  yet wired as lanes because the `test` lane's `affected` command drives
  Prove's affected run and the Land full gate; closed incidents point at
  existing regressions; dev dependency updates (happy-dom 21) cut audit
  findings from 14 to 9.

- The CRAP ratchet holds only the functions a change edited (lines from
  `git diff -U0` against the sandbox base) and new functions to the coverage
  and complexity floors. An untouched function of an edited file that is below
  a floor and did not regress is reported as `debt` by `quality debt`
  instead of failing Prove; a regressed function still fails. `--full`, a
  copy sandbox, or an unreadable diff keeps whole-file checking. In replays of
  real failed lanes, failing functions fell from 141 to 14 (spiffmeter).
- A CRAP regression is a rise above `max(1 point, 10%)` or across
  `policy.crap.warning`, instead of any rise above 0.01; configurable as
  `policy.crap.regressionTolerance`.
- Functions whose id carries a line (`anonymous@83`) or repeats in a file
  (`map()`) pair with their baseline by order in the file, else nearest line.
- A failing CRAP lane names each failing function, its line, and the reason.

### Fixed

- The project-local `.foundation/bin/cloop` shim no longer breaks after
  `brew upgrade`: a Homebrew install records the formula's stable `opt` link
  instead of the versioned Cellar path, and a shim whose recorded source is
  gone runs another `cloop` on PATH (never itself) before exiting 127.

## [3.7.13] - 2026-12-01

### Changed

- The package source moved from `.claude/` to `src/` in this repository. Every
  installed copy keeps the `.claude/` layout (projects, Homebrew, Pi bundles),
  so installed projects need no migration; runtime code finds its own files
  through `packagePath()`, and `cli.sh`, the installers, the formula, and Pi
  bundle staging map `src/` to `.claude/`.
- Prove's affected test run no longer expands to every suite when a change
  edits the composition root, the CLI router, the protocol pins, or the shared
  test library: it runs the wiring, command-registry, seam, reliability, and
  blocking-policy suites plus whatever names the file, and the full suite runs
  once before Land (about 11-17 suites instead of about 300).
- A failed consumer quality gate names the failing suites and lane
  regressions in its stop message instead of only `consumer quality gate fail`.
- `advance --through proven` waits (up to 30 minutes) for another process that
  is proving the same change and continues from its result, instead of
  returning `WORKING` for the agent to poll.
- The minimal draft in `change start --template` states the two rules first
  drafts broke most in paid runs: one case per scenario, and `covers` on each
  task once a draft has several tasks and requirements.
- `AGENT.md`: never run the full suite or sleep-poll during Prove.

### Added

- When a change reaches `proven`, the full test gate Land needs (a test lane
  that declares `affected`) starts in the background (`land gate <change>`).
  Land reuses its pass or waits for that run of the same content instead of
  starting a second one, and runs the gate itself when the background run
  died, failed, or tested other content. `FOUNDATION_LAND_GATE_PREWARM=0`
  turns it off. In this repository that removes about four minutes of
  waiting from each Land.

- EDIT and REPAIR envelopes list `invariantGaps`: at most three domain
  invariants of the task's files (`openspec/feature-map.json` domain `paths`)
  that no property-based test checks yet, with each statement, its current
  tests, and the property library of the workspace's ecosystem (fast-check,
  hypothesis, rapid, proptest, jqwik) and whether it is installed. Advisory:
  property tests now grow through ordinary changes.

### Fixed

- `outcomes` reports user wait from authority answers and an ingested host
  transcript (it was 0 for every change), and `null` when none was ingested.
- The repository's own `lint` quality lane reports the lint ratchet's verdict
  before Prove, so a grown tracked file or a new type error is a repair in
  seconds rather than a failed test lane minutes into Prove.
- `run-all.sh` retries a pooled suite once alone after a timeout (an
  assertion failure is never retried) and runs suites with
  `GIT_OPTIONAL_LOCKS=0`, so a commit made during the gate no longer fails on
  `index.lock`.
- Under Pi, the shell route guard no longer advises `git -C` for
  `cd … && git`, which Pi runs without an approval prompt.
- The `order-inventory` calibration answer uses `node:sqlite` in process; a
  burst of concurrent reservations no longer times out on a loaded CI runner.
- An edit to the Pi adapter (`pi-extension`) no longer selects the installer
  smoke in `run-all --affected`: it has no Pi case and took about 3.5 minutes
  of each such Prove round. Pi install files still select it.
- `quality tooling` gets the 600-second suite limit: its installer-halves
  check alone takes over two minutes, and under a loaded affected run the
  suite crossed 300s and failed Prove as flaky.
- `run-all --affected` (and so each Prove round) selects a suite whose
  registered runner reads a changed file as text on a line that is not an
  import, such as a wiring pin; such a test used to fail first at the full
  gate before Land.
- The Pi adapter's bash tool and `!` commands get `PI_SESSION_FILE`: the tool
  dropped Pi's context, so telemetry sync never imported the Pi session and
  changes run on Pi had no tokens, cost, or user-wait time.
- `cloop quality readiness` counts a test-environment script with a trailing
  `:up` or `:start` (`test:env:up`) and a Supabase local stack
  (`supabase/config.toml`) as a reproducible test environment.

## [3.7.12] - 2026-11-30

### Fixed

- `harness reliability gaps` gets the 600-second limit of `apply conflict`, whose
  tests it runs: a release-gate shard stopped it at 300s mid-run.

- `upgrade compatibility` gets the 600-second suite limit of the other upgrade
  suites: in a release-gate shard it passed 65/65 but was stopped at 300s.

- `checks-outside-the-change.test.mjs` no longer passes the caller's
  `FOUNDATION_CHANGE_ID` to its child `quality-run`; inside a change's Prove
  (the coverage ratchet) it measured an unknown change and failed.

### Added

- EDIT and REPAIR envelopes carry `selfCheck`: at most three one-line checks
  for the review finding codes this project's archived changes were sent back
  for most often (or three defaults without history), to verify before Prove.
  In this repository 39 of 55 first proofs that failed were review rejections.

### Fixed

- A parallel EDIT tells the agent to start every worker in one turn (Claude
  Code: one Task call each in a single message; Pi: `agent_spawn`) and not to
  edit the group's task files itself. In the lab the agent implemented both
  tasks of a group alone, so the group ran no faster than one session.

### Fixed

- `run-all.sh` and the shared test library clear `PI_SESSION_FILE`. Since Pi
  sessions became a telemetry source, a default gate run from a Pi session that
  kept writing imported the live session into fixtures (telemetry suites saw
  2383 tokens where they expected 162).
- The `shop-ops-modules` oracle judges delivered tests by behavior (they pass on
  the delivered code and fail on the seed's `src/`) instead of counting files,
  and its nested `node --test` runs no longer inherit the runner's marker.

### Added

- Opt-in `execution.parallelSharedWorkspace`: tasks of one repository with
  specific, non-overlapping `[paths:]` are planned into one wave and may hold
  leases at once, and a release leaves files inside a concurrent task's scope
  to that task. Off by default; repository-wide or overlapping tasks still run
  one at a time and Prove still checks the whole workspace.

### Changed

- When work lands in the root workspace but every task targets a child
  repository, Prove names that repository's own workspace path instead of the
  sandbox directory layout; the evidence domain no longer reads the workflow
  domain's data, and the data-domains baseline is empty.
- Investigation intake validation (`intakeIssues`, cognitive complexity 203)
  runs one small check per section; a fixture of intakes reaching all 49
  messages pins the same issues in the same order. Complex functions fall
  from 480 to 479 and long functions from 153 to 152.

### Changed

- `openspec-native-workloads.test.mjs` is split at real statement boundaries
  (the project-tracker workload alone is 669 lines of embedded app) into two
  files around shared helpers, with the same 24 tests.

### Changed

- The fake Claude and Codex reviewer hosts of `configured-reviewer.test.mjs`
  move byte-identical into `fixtures/configured-reviewer-hosts.mjs`; the test
  drops under the 1000-line ceiling.
- The installer smoke suite's host-adapter and allowlist-upgrade half moves
  into `run-installer-host-tests.sh` (335 + 101 = the same 436 assertions);
  one fewer file is over the 1000-line ceiling.

### Changed

- The benchmark runner `openspec-native/run.mjs` (1623 lines) is split into
  `host-stream.mjs` (host stream and run accounting), `run-boundaries.mjs`
  (decision and authority boundaries), `run-prompts.mjs` (arm prompts and
  authority text), and `project-processes.mjs`; `run.mjs` keeps the host
  driver and the CLI at 997 lines. Tests import from the defining module.
- The evidence/proof contract fragment moves its shard c (browser,
  telemetry, waiver) into `contracts/evidence-proof-c.sh`, sourced at its end
  in the same order; one fewer file is over the 1000-line ceiling.

### Fixed

- The lifecycle safety mutation detectors, two agent evals, and the rule
  enforcement registry name every part of the split test files; CI had gone
  red (22/23 mutants killed, two evals missing tests). A new check fails when
  a command names only the first file of a split.

### Changed

- `openspec-native-runner.test.mjs` is split in two around a shared fixture
  with the same 59 tests; files over the 1000-line ceiling fall from 7 to 6.

### Changed

- `openspec-native-runner.test.mjs` is split in two around a shared fixture
  with the same 59 tests; files over the 1000-line ceiling fall from 7 to 6.

### Changed

- `semantic-draft.test.mjs`, the largest test file at 3660 lines, is split
  into four files under 1000 lines around a shared fixture, with the same 132
  tests.

### Changed

- `proof-advance.test.mjs` is split in two around a shared fixture with the
  same 270 assertions; one fewer file is over the 1000-line ceiling.
- `change-atomic-start.test.mjs` is split in two around a shared fixture;
  files over the 1000-line ceiling fall from 10 to 9.

### Changed

- `pull-request-runtime.test.mjs` and `advance-runtime.test.mjs` are split in
  two around a shared fixture; files over the 1000-line ceiling fall from 12
  to 10.

### Added

- `cloop outcomes` reports each change's `buildParallelism` (most tasks ready
  at once, and Build waves where more tasks were ready than ran) and proposes
  measuring parallel dispatch when that happened in five or more changes. In
  this repository it did in 62 of 131.

### Fixed

- A REPAIR from a failed evidence collection carries the failed providers'
  `failureDigests` in `details`. The refusal path dropped them when the
  failure named no owner, so the agent saw only `<provider>:fail`.

### Added

- Inside a change (not `--full`), an exit-code quality lane that declares
  `paths` and already passed with full assurance in this change on the same
  declared files, command, and configuration is reused (`assurance: reused`)
  instead of rerun on every repair round. Failures, reduced or structured
  results, other changes, lanes without paths, and `--full` before Land always
  run; a repository turns it off with `"reuse": false`.

- `cloop outcomes` proposes where to improve the harness by fixed rules over
  archived changes (Prove share, time between commands, review repairs,
  first-proof pass rate, tier gap), each with numeric evidence, a suggestion,
  and a draft seed; below five measured changes it reports insufficient data.
  Nothing is changed automatically.

- EDIT and REPAIR envelopes list `priorFailures`: up to three blocker or
  major findings that failed AI reviews of archived changes raised on the
  task's files (then their folders), newest first, so the agent does not
  repeat a mistake already made there.

- `cloop outcomes` names each archived change's actual model tier (the
  configured family in its most frequent `actualModel`, else `unknown`) and a
  `byTier` rollup of first-proof pass, review repairs, and time to archive. A
  Prove REPAIR that stopped making progress carries `modelEscalation` (fast to
  standard, standard to deep) with its reason; nothing new stops for the user.

- `cloop context <change>` answers one read-only question about the change's
  code from its workspace: `--symbol` (where it is declared), `--dependents`
  and `--tests-for` (who imports a path), and `--rules-for` (the change's
  tasks covering a path, with each claim's requirement and scenario).

- EDIT and REPAIR envelopes list `relatedFiles`: up to 12 workspace files
  related in code to the task's files (covering tests first, then importers,
  then imports) with their top-level symbols, so the agent opens them before
  searching. Built from the import graph within a 2-second budget; never
  writable scope.

- A quality lane that fails on a workspace it already passed on runs once
  more. A passing rerun is a `pass` labeled `flaky` with both results and a
  row in `.foundation/quality/flaky.jsonl`, so the agent is not sent to repair
  code that did not change; a failing rerun notes when the same code passed.

- A REPAIR from a failed executable provider carries `failureDigests`: the
  failed tests, `file:line` locations, the failure lines (or the log's tail),
  and the full log's path, at most 6000 characters per provider with secrets
  redacted. Before, it said only `<provider> is fail` and the agent searched
  logs of thousands of lines. Digests never change a verdict.

- Repository lab: `npm run bench:openspec-native:ab -- compare` judges two
  harness arms from repeated runs as improved, regressed, or inconclusive with
  a fixed-seed 95% bootstrap interval over completed, oracle-passing runs (at
  least three per scenario per arm; a lower oracle rate regresses), and
  `-- plan` prices an A/B and refuses it over or without a budget.

- Pi sessions are a telemetry source: `cloop telemetry import <change> <file>
  --format pi`, and under Pi `telemetry sync` and Land's automatic sync read
  `PI_SESSION_FILE` when no Claude transcript is bound. Assistant usage, cost,
  model, and each tool call's name, category, and duration are recorded;
  prompt, output, and tool arguments are not, and re-importing a file replaces
  its rows. `metrics` `hostToolProfile.durationMsByCategory` sums measured tool
  time per category.
- `cloop metrics <change>` reports `ttvo`: the time from creation to the
  passing proof and to archive, the window split into user-wait, prove, land,
  build, change, agent-checks, harness-other, and between-commands (each
  instant counted once, so the parts sum to the window), and the three slowest
  providers. `cloop outcomes` shows `timeToProvenMs` and `timeToArchivedMs` per
  change with known-value means per cohort. Unmeasured values stay null.

- A change's quality run fails scope for each literal path a finished task
  declares but the change never touched, naming the task and the
  `change amend` route. AI review had reported such stale file lists in six
  changes (docs-drift, scope-drift).

### Changed

- `advance-recovery.test.mjs` and `sandbox-create-phases.test.mjs` are split in
  two around a shared fixture; files over the 1000-line ceiling fall from 14
  to 12 and the file-size baseline drops them. A repeated prepareBuild context
  became one helper; duplicate blocks fall from 418 to 415.

### Fixed

- A command given a flag it does not take is recorded as blocker
  `usage-invalid` (input), not `authority-required` because its list of
  supported flags names `--decision-ref`; `cloop lessons` regroups older rows
  the same way. `usage-invalid` and `unknown-change` count as enforced by the
  refusal itself, which names the fix. In this repository authority-required
  fell from six changes to four, all real authority stops.
- `cloop quality baseline --write` inside a change refuses a result that was
  not measured on that change's workspace as it is now (the main checkout, or
  content before the last edit) and names the `quality run --change` to run;
  nothing is written. A baseline could otherwise keep findings the change had
  removed, so the ratchet would let them back.

### Changed

- `advance-recovery.test.mjs` and `sandbox-create-phases.test.mjs` are split in
  two around a shared fixture; files over the 1000-line ceiling fall from 14
  to 12 and the file-size baseline drops them. A repeated prepareBuild context
  became one helper; duplicate blocks fall from 418 to 415.

### Fixed

- run-all keeps `FOUNDATION_COVERAGE_SPLIT` when it clears host variables, so
  the CI shards hand the coverage suite to the coverage part jobs instead of
  measuring it again (it still ran for 258s in one shard).

- The CI coverage part jobs set up PATH (`node_modules/.bin`) and jq like the
  deterministic jobs, so harness tests that stub a tool on PATH behave the same
  there.

### Changed

- CI measures harness coverage as four parallel `coverage-ratchet.mjs --part
  K/4` jobs and one `--merge` job that compares the merged result with the
  same baseline; a missing, duplicate, or mixed part fails. The run-all shards
  no longer repeat the 280-second coverage suite.

- CI runs the deterministic gate as eight `--shard K/8` jobs instead of four,
  about 580 recorded suite-seconds each, and the suite times are refreshed
  from the last two CI runs.

### Fixed

- A Build-time amendment that removes a test path from a task now removes it
  from the scenario test binding of that task's claims; Prove no longer looks
  for a test file the agreement dropped (files from a testMap row stay).

### Changed

- The last three blocks nested deeper than five levels (benchmark runner,
  shipping mutation script, skill helper tests) are flattened; the
  nesting-depth baseline is now empty.
- The change revise tests are split into a shared fixture, the in-place
  revision tests, and the v5 folder and task-amendment tests; no test file
  of the suite exceeds 1000 lines, and the file-size baseline drops it.
- run-all orders its pool and splits `--shard K/N` by suite times recorded from
  CI (`.claude/tests/suite-durations.tsv`, refreshed with
  `gh run view <id> --log | node scripts/quality/suite-durations.mjs --write`),
  longest first into the least-loaded slice. The last CI run's slices held
  1173s/704s/823s/751s of suites; the same suites now split about 860s each.
- `run-all --affected` no longer adds the slow tier for a cross-cutting edit
  (for example `.claude/tests/lib/`): such an edit selects the default gate,
  and a slow suite still runs when a rule or its runner names a changed file.
  An affected Prove run had grown to all 332 suites and timed out at 600s.

- The benchmark runner tests share helpers for fake hosts, CRAP sandboxes and
  stubbed CLI runs; duplicate blocks fall from 426 to 418 and the baseline
  is lowered to match.

- A quality `test` lane that declares `affected` now runs its affected command
  in every Prove round, and the whole test lane runs once per content before
  Land applies (a failure is a repair naming the failing suites, nothing is
  applied). Repair rounds no longer wait for the full suite, and the pre-Prove
  preflight runs only the findings lanes instead of the affected tests again.
  CI still runs the full suite on every push.

### Fixed

- `cloop quality readiness` measures an `api-compatibility` lane the project
  declares even when it has no OpenAPI file (it was reported not applicable),
  and a first-proof pass rate shows one decimal rounded down
  (`69.9% first-proof pass (target 70%)`), so a rate under its target never
  shows as the target. The repository scorecard now reads recurring lessons,
  the test lane's recorded runs, and the coverage row the same way readiness
  does; on a checkout with recorded lane results, a test holds every row of
  the two to the same status.

## [3.7.11] - 2026-11-29

### Added

- Change Loop's own repository checks more of what it asks of users:
  vulnerable dependencies (`npm audit`, run when the manifests change),
  security patterns (semgrep with rules kept in `quality/semgrep-rules.yml`;
  contributors install semgrep), and CLI compatibility (a command or flag
  removed since the change's base is a finding). Its four domain invariants
  have fast-check property tests, the install, change-to-archive, and Land
  journeys are declared critical with their end-to-end tests, a dev container
  starts a working environment, and `docs/adr` records six core decisions.
  The module syntax check parses every harness module in one process
  instead of 634, the longest suites start first, and run-all's process
  control and suite-selection checks run as two parallel suites.

- A quality `test` lane may declare `affected`, the command that runs only
  the tests the changed files reach. Before Prove, once the findings lanes
  pass, `advance` runs it and returns a repair naming the failing suites, so a
  test elsewhere that the change broke no longer costs a second Prove and
  review. Prove still runs the full gate. This repository uses
  `run-all.sh --affected`, which now selects from the harness's
  `FOUNDATION_QUALITY_CHANGED_FILES`; a run that selects no test is recorded
  as not run, never as a pass. `cloop outcomes` names why each first
  proof did not pass, lists providers only one side of onboarding ran, and
  reports a comparable first-proof pass (here: 0.84 -> 0.73, not 0.84 -> 0.59).
- AI review gives every finding a category code from a fixed list
  (`silent-pass`, `test-cannot-fail`, `missing-failure-path`, ...), so `cloop
  lessons` counts recurring kinds of review finding across changes. Draft
  intake now reports free prose under design.md Decisions beside typed
  decisions, and an added requirement the canonical spec already declares,
  before compile instead of failing change validation afterwards.
- `cloop quality readiness` has a sixth layer, **feedback**: the recurring
  lessons and closed-incident rows move there, every lesson in
  `openspec/lessons.md` must name an existing check or a judgment, and review
  repairs must not rise from the earlier half of the archived history to the
  later.
- The review layer of `cloop quality readiness` reads a "Risk levels" table
  in REVIEW.md (Level | Paths | Approval): risky areas need a level whose
  paths match files, every level names its approval, and critical areas name
  an approver (or CODEOWNERS) and a rollback plan. The guide-map row no longer
  counts the trailing newline and fails a guide too large to read.
- The prose layer of `cloop quality readiness` adds a guide-map row (agent
  guides under 200 lines with defined commands and working links), domain
  language, decision records (docs/adr or OpenSpec Rationale), SECURITY.md,
  and runbooks for projects that deploy.
- The verification layer of `cloop quality readiness` adds critical
  journeys (`features[].journey` in the feature map, each with outcomes and an
  end-to-end test that exists), a reproducible test environment
  (docker-compose.test.yml, testcontainers, a test:env script), and
  property-based tests for every domain invariant.
- The static layer of `cloop quality readiness` adds formatting, a built-in
  secret scan (no tool needed), vulnerable dependencies, security findings,
  and API changes that break clients, with adapters for prettier, gofmt,
  ruff, gitleaks, npm audit, osv-scanner, govulncheck, pip-audit, semgrep,
  gosec, bandit, and oasdiff. Discovery proposes the tools a project declares.

### Fixed

- The default gate is faster (113 and 112 seconds on a loaded 14-core
  machine, from 119-136): `run-all.sh` checks tier membership in the shell
  instead of starting a `grep` per check (listing 1.4 s to 0.2 s), and the
  scorecard test computes the repository scorecard once instead of eight
  times. Every tier, shard, and promotion lists the same suites as before.
- `run-all.sh --full` (CI) no longer runs the upgrade-compatibility script
  twice: the `risk-tiered review contract` suite ran it again after the
  `upgrade compatibility` suite had, which pushed it past its 300-second
  watchdog on two of three recent pushes.
- `cloop quality readiness` no longer marks a codebase "no findings
  remain" row met when the lane counts against a limit looser than its floor
  (a file-size ceiling of 1001 lines said nothing about files over 1000). A
  new property-based test found it.
- An AI review whose verdict judged a workspace the change has since moved
  past no longer blocks every later review. `authority record` already
  refuses such a verdict and re-requests review, but dispatch still counted it
  as an unrecorded response, so Prove stopped with "a completed AI response
  has no matching recorded receipt" and could not continue.
- An AI review that gives a finding a category code is recorded again.
  The review attempt kept the code but the receipt dropped it, so their
  findings digests differed and Prove stopped with "review evidence does not
  match its dispatched reviewer, workspace, request, or scope". Both now keep
  a listed code through one rule.
- `cloop quality readiness` no longer misreports four edge cases. A glob path
  check that passes the 20,000-entry scan limit is unmeasured with the
  reason, not unmet on a partial list (globs now start at their fixed folder
  and existence checks stop at the first match). An import that closes a new
  cycle inside an existing module group is a regression; import-cycles
  baselines recorded before this ask to be recorded again. A link to a file
  named like `..notes.md` is not broken. A `charts/` folder counts as a
  deploy only when it holds Helm charts, and the runbooks spec lists what is
  checked.
- An AI review attempt whose result was refused and that a later attempt
  superseded no longer blocks `authority extend-review`, `authority
  reset-infra`, or a base-move reset: only the chain head counts as in flight,
  the same rule `authority abort` uses.

### Added

- The codebase layer of `cloop quality readiness` is judged top down: data
  domains, architecture, code architecture, then code. The feature map
  declares `domains` (owned data, API, contract, invariants with their tests,
  reference files) and shared `sdks`; new lanes report cross-domain access,
  untested invariants, missing contracts, import cycles (JavaScript/TypeScript,
  Python, Go, Java/Kotlin, PHP, Ruby), SDK bypasses, files no feature owns,
  unused files (or knip/vulture output), unclean references, long and complex
  functions, and renamed copies (Type-2 duplication). Every codebase lane has a
  floor; a looser setting leaves its row unmet. A golden fixture proves each
  defect lowers only its own criterion. The onboard skill drafts domains and
  ships the Engineering Playbook in English and Thai.
- A draft binds its investigation as `"investigation": "<id>"`; the harness
  fills the binding from the investigation's current state, and binding
  repairs name this form.

### Fixed

- The shell guard no longer treats a path written inside a quoted heredoc fed
  to `cat` or `tee` as a mutation target because another part of the command
  runs `sh -c` or an interpreter. Fixture-installed test consumers drop the
  host session's project and identity variables, so suites run directly from
  an agent shell.

- A delta review round whose only findings outside its correction scope are
  `minor` is recorded with them instead of stopping Prove; a `blocker` or
  `major` finding outside the scope still stops with the route to widen it.

### Added

- Before Prove runs its providers, `advance` runs the change's findings lanes
  once per workspace content and returns a repair on a regression in seconds
  instead of after the full gate; Prove still runs the complete gate. Quality
  lanes receive the change's touched paths in `FOUNDATION_QUALITY_CHANGED_FILES`.

- During a change's Build and Prove, `quality run`, `quality doctor`, and
  `quality baseline` use the quality configuration and baselines of the
  change's sandbox, so a change that edits its quality lanes or baselines is
  measured against them and its baselines land with it.

- Replaying another change's landed edit keeps both sides of a changelog
  (`CHANGELOG*.md`, `CHANGES.md`) or a `.gitattributes` `merge=union` path, so
  changes that each add a changelog entry no longer stop at a sync conflict.
- A draft whose intent is not plain English is named after its draft folder
  or file.

- Prove counts tests from JUnit XML (a report file or a report directory such
  as `target/surefire-reports`) and from the default summaries of pytest,
  cargo test, Maven Surefire, PHPUnit, dotnet test, dart/flutter test, swift
  test, ExUnit, RSpec, Minitest, and `go test -v`, so standard changes in
  these languages no longer stop at an inconclusive test count.
- A repository without `package.json` gets its test provider from its quality
  test lane or from quality discovery.
- Test files and dependency manifests of JVM, .NET, Dart, Swift, and Elixir
  projects are classified as tests and dependencies.
- Build installs dependencies from composer, Bundler, uv, Poetry, Pipenv, Go
  module, Cargo, dart/flutter pub, and Mix lockfiles as well as npm, pnpm,
  yarn, and bun ones, skipping a tool the machine lacks, and does so in every
  writable sibling repository without its own `setupCommand`.

### Fixed

- A stop caused by a failing consumer quality gate is recorded as
  `quality-gate` (recovery: prove again), and a command naming a change that
  was never started as `unknown-change` (recovery: `change start`), instead
  of the generic `policy-guard`. `lessons` regroups older `policy-guard` rows
  by their recorded reason, and a recurring `quality-gate` lesson counts as
  enforced by the gate that raised it.

## [3.7.10] - 2026-11-28

### Added

- Onboarding carries a fast-checks guide (split fast and full suites,
  per-task verify, close test resources, parallel runs and caches, fast
  linters, readable output) with commands for JS/TS, Go, Python, Rust, JVM,
  Ruby, and Dart, and `quality doctor` names each lane whose latest run was
  slow (`provider-slow`) with the guide's fixes.
- Repositories without a test lane: `.vue`, `.svelte` and `.astro` count as
  JS/TS; test files without a test script use the runner the repository
  installed; test commands from a Makefile, CI workflow, or README are listed
  as proposals for the user to confirm; and a repository with no tests is told
  so, with a runner to add through `/change`.

- Module lanes: a quality provider keyed `test:services/wallet` with `cwd`
  runs in that module, and discovery proposes one test and static-analysis
  lane per module directory of a monorepo (at most 40), each with its own
  `paths`, so a change touching one service skips the others. A Go repository
  without a root `go.mod` or `go.work` no longer gets a root `go test ./...`.
- Toolchain packs: duration patterns must have a capture group, project packs'
  time patterns are read for quality lanes, an unreadable quality config stops
  discovery with its cause, and `quality doctor` suggests every directory a
  command names.

- Toolchain packs: quality discovery reads languages from pack data instead of
  code. Dart/Flutter, Gradle, Maven, Rust, Ruby, Terraform, Helm, Dockerfile,
  and Kubernetes are recognized and get proposed lanes when their tool is
  installed; a project declares its own packs, or overrides one, in
  `toolchains` of `quality/foundation-quality.json` without a harness release.
- Lingering-test detection reads go test, pytest, cargo, RSpec, and JUnit XML
  times; `quality doctor` suggests paths from `make -C`, `--prefix`/`--dir`,
  `go test ./<dir>/...`, `gradle -p`, and `cargo --manifest-path`; and
  `--test-force-exit` is added after node options such as `--import tsx`.

### Fixed

- A reviewer finding in an existing root file outside the dispatched review
  scope is a repairable finding (its message notes it is outside the scope and
  to widen the task's paths) instead of an unbindable result that needed a user
  decision; missing, ambiguous, or other-repository paths (submodules, the
  change's contract) are still refused.

- A passing AI review wave that expired because the code moved on no longer
  counts toward the review cap (up to three such waves), and the closure wave
  follows the failing waves, so Prove reviews the new delta itself instead of
  stopping the user. A passing wave is free only when there is new code since
  the latest wave, so a repeated request on reviewed content stays capped.
- Land no longer keeps a sandbox because its backup failed: `git add -A`
  refused the `:(exclude)test-results/**` pathspec once a test had written
  ignored output there.
- "No tests" is claimed only after a complete count in a language whose test
  files are recognised (now also Java, Kotlin, PHP, Dart, Rust, and
  `__tests__/`), and a GitLab or Bitbucket `script:` list yields each test
  command once.
- A test run that passes and then waits on an open server no longer costs
  minutes per run unnoticed. A consumer's `npx tsx --test` suite passed in
  7s and then waited 360s, on each of seven Build and Prove runs. Task
  checks, test providers, and `quality run` lanes now add
  `--test-force-exit` to `tsx --test` and `npx tsx --test` as they already
  did to `node --test`. When a command the harness does not rewrite (such as
  `npm test`) reports node:test results far shorter than the run, the task
  check and the Prove provider raise a `slow-check` signal with both times
  and the fix, and readiness `tests-fast` names it as unmet. The check also
  reads vitest, jest, and Playwright summary times.
- A quality lane can declare `paths`; inside a change, a lane whose paths
  match no changed file is reported `not-affected` instead of run. In one
  consumer a backend mutation lane ran 4.5 minutes on every frontend-only
  Prove, about 35 minutes per change. `quality doctor` suggests paths for a
  `cd <dir> && ...` lane and warns when an exit-code lane swallows failure
  with `|| true`; onboarding runs it.
- Prove no longer reruns a provider whose latest run timed out on the same
  content and configuration; it reports the limit and the fix.
  `FOUNDATION_RERUN_TIMED_OUT=1` runs it anyway.

## [3.7.9] - 2026-11-26

### Added

- `spec-drift`: a read-only drift report of living specs, after the
  Elephant-Goldfish Model. Each `openspec/specs` requirement is linked to
  files through the latest archived change that wrote it (its claims, task
  paths, and verify command) plus paths it quotes, and reported `ok`,
  `missing-file`, `no-origin`, or `unreadable`. `--review --capability <name>`
  adds one fresh read-only reviewer per capability comparing meaning; a
  review that cannot run is `not-run`. A vanished linked file found exactly
  once elsewhere by name is reported `moved` with its new path (a glob or an
  ambiguous name never moves). A path into a change that moved into the
  archive still exists, placeholder text and `.foundation` state are not
  linked files, a path leaving the project is reported `outside` and never
  checked, and same-date archives pick the most recently modified as origin.
  Only `.foundation/spec-drift/` is written and drift exits 0.
- Adversarial rigor, after the Elephant-Goldfish Model: `brainstorming`
  challenges every option (unrequested or existing work, failure and scale,
  what a newcomer would misread) and leads with weaknesses before
  recommending, without praising the user's idea; every configured code
  review prompt treats the agreement, task summaries, and passing results as
  claims to verify and never lowers a defect because something asserts it is
  handled. Verdict rules are unchanged.
- `spec-review <change>`: an on-request, fresh-eyes review of the compiled
  spec before Land, after the Elephant-Goldfish Model. Three fresh read-only
  reviewer sessions each read only the packet through one lens
  (comprehension, implementation readiness, zoom-out) on the change's review
  tier model class. A lens that fails after one retry, reuses the calling
  session, or returns malformed output is `not-run`, never zero findings, and
  `main-session` is never used. `package` shows the result as advisory
  `specReview`, stale after the packet changes; it never blocks approval.

### Fixed

- The skill reference-governance audit tokenizes each paragraph once and
  skips pairs whose word-set sizes cannot reach the near-duplicate threshold.
  It took 41 of the `context budgets` suite's 44 seconds and now takes under
  a second, with the same findings.
- The default `run-all.sh` gate no longer runs the upgrade-compat script
  inside `risk-tiered review contract`; that case took 158 of the gate's 166
  seconds although `upgrade compatibility` belongs to the slow tier. The
  default and affected gates report it as deferred, and `--full` (CI) and
  direct runs still run it. Maintainer guides now count a passing Prove
  `static-analysis` receipt as the pre-commit gate unless files changed after
  Land.
- The project-tracker-api benchmark oracle no longer requires 15 delivered
  tests, a count TRACKER-API.md never states. `CASE_TESTS_EXIST` now passes
  when the delivered suite passes, has at least one test, and fails on the
  seed's `src/`. A paid run's 10 tests, 9 of them failing on the seed, had
  scored 32/33.
- A `node --test` task check, test provider, or test-discrimination base run
  now runs with `--test-force-exit`. A paid project-tracker-api run passed
  every test, but `fetch` left a keep-alive connection to the test's own
  server open, so the run waited out the ten-minute cap twice. Other
  commands, such as `npm test`, are unchanged.
- The paid benchmark reruns its pre-Land oracle after every oracle repair.
  Two runs reported 32/33 from before the repair for work that scored 33/33.
- Test discrimination no longer asks to repair a helper file without tests
  (for example `test/helpers.js`). `node --test` reports such a file as one
  passing test, so a paid project-tracker-api run spent an extra Prove round
  on it. A per-file base run whose only result names the file, or that counts
  no tests, is now `no-tests` and is not judged; a real test that passes on
  the original code is still a repair.
- Product files an agent writes into the target during Change, before the
  sandbox exists, are named in Build's first action (`signals[]`,
  `change-phase-target-edits`): edit them only in the sandbox and never
  delete or revert them in the target. Cleaning them up there made Land stop
  on an isolated-copy conflict (a paid Pi run of `cart-coupons`). A target
  without Git records file digests at change start for the comparison.
- Paid benchmark lanes approve the compiled spec explicitly
  (`benchmark:spec-approval`), so a host neither stops at the approval
  question nor approves on its own reading of `/dev`.
- The read-only permission allowlist no longer admits commands that delete,
  write, or run others. `Bash(find *)` and `Bash(git diff|log|show *)` match
  by prefix, so `find . -delete`, `find -exec rm`, and `git diff --output=<file>`
  ran without a prompt. The installer now also appends `permissions.deny` rules
  for `find` with `-delete`, `-exec`, `-ok`, `-fprint`, or `-fls` and `git
  diff`/`log`/`show` with `--output` (a flag counts only after a space, so
  names like `*-okhttp*` stay readable); deny wins over allow and refuses
  outright, so upgraded projects are covered. `--no-permission-allowlist`
  adds none. A command a deny rule refuses now gets the runnable route from
  the shell-route guard instead of a bare refusal: `find -exec grep` points
  to `rg` or the Grep tool, `find -delete`/`-exec` to `find … -print` and a
  separate command, and `git … --output=<file>` to `git … > <file>`.
- A task-only `change amend` checks the verify commands it adds or changes,
  as an amendment with requirements already did: a product task's verify
  that runs no test, or names a test file nothing creates, is refused and
  nothing is written.
- Five living specs match the shipped behavior again (found by `spec-drift
  --review`): `package` prints JSON and writes no file, labels include
  `stale`, `advance` runs the generated reviewer route and speaks seven
  actions including `WORKING`, the removed `prototype` skill's requirement is
  retired, and the catalog counts 42 skills. `skill-catalog.test.mjs` now
  proves the pruned references stay gone and within 8,500 lines.
- An investigation or `change start` in a repository larger than the
  discovery scan budget (3,000 source files) no longer stops at a repair the
  agent cannot make. When only scan-budget limits stop discovery, the
  declared sources become the hash-bound inventory (investigation state
  records `repository.scope: "declared-sources"`; intake reports repository
  status `declared-sources`), and the Change handoff or compile proceeds;
  unreadable, out-of-project, or oversized declared sources still block.

## [3.7.8] - 2026-11-25

Release qualification: a paid checkpoint of the ten standard scenarios ran
one at a time on `claude-sonnet-5-5` at `5d7967b5`. All ten reached
`archived` with full oracle scores, including `project-tracker-api`, which
failed on v3.6.8 and v3.6.9. Against v3.6.9 (same model, 2026-11-02) total
wall time fell from 1,377 s to 1,022 s and measured cost from US$5.69 to
US$3.80; no lane was slower. One repeat per lane: a smoke check, not a
stable speedup claim. The later Land and benchmark-oracle fixes do not touch
those single-change lanes. Results: `docs/reports/benchmarks/3.7.8.json`.

### Added

- `change start` asks the completeness questions reviewers kept raising after
  proof, when nobody builds them any more: a missing or wrong-typed input, an
  empty value, a later step failing after an earlier one succeeded, corrupt
  stored data, a size limit, the order of ties, an unsupported request. Only
  the questions the requirements make relevant appear, as design warnings on
  every lane; a scenario, a non-goal, or an assumption answers one. In the
  3.7.8 checkpoint drafts they matched the gaps reviewers reported.
- `verification.md` opens with one outcome line, each check by its plain name
  and result (Thai labels for a Thai packet), and the gaps the reviewer noted
  but nobody built; a Technical record keeps hashes, claims, and commands,
  without machine paths.
- Proposals read in two halves. The top is for whoever decides, in business
  language: summary, why, stories, success criteria, scope, impact with one
  plain risk sentence, decisions, and how to verify. A "Technical details"
  divider then holds files and repositories, the technical analysis,
  capabilities, acceptance, and the definition of done. Scope labels follow
  the draft's language (Thai included). A missing summary, or code names in
  the summary or why, is a design warning on every lane; the draft template
  and the change skill ask for PRD-style `[Data]`/`[Assumption]` evidence.
- Two ten-repository benchmark lanes: `platform-tenant-contract` (a contract
  change across seven repositories, three untouched) and
  `platform-refund-slice` (four writable, six read-only). The composite
  benchmark oracle now takes repositories a change never selected from the
  target instead of grading the product with them missing.
- Onboard without installing: in a repository that never ran `cloop init`,
  `cloop quality …` and `cloop features` run on the CLI's bundled runtime
  and write only the onboarding files plus a self-ignored `.foundation/`.
  The `onboard` skill works there too (link it from the Homebrew package);
  Prove enforces nothing until `cloop init`.
- Readiness puts the checks that help an agent most first. New rows: the test
  lane runs within two minutes, gives one result for unchanged code (each
  `quality run` keeps a lane's last ten runs), and the project has a verify
  route (a verify skill, an end-to-end or smoke suite) so the agent can run
  the real thing. An unmet test, verify, stable, or fast row is the next step
  before any other layer. The onboard skill drafts a verify skill and proposes
  property or differential tests where the code calls for them.
- The `agent-guide` row warns when a guide is over 200 lines or names package
  scripts that no longer exist.
- A regression test proves a change cannot loosen the checks that judge it:
  the quality configuration, baselines, and `REVIEW.md` are read from the
  project root, never from the change's sandbox.

- Onboarding covers the project guides. `doctor` reports an `agent-guide` row
  that is not ready while `AGENTS.md`/`CLAUDE.md` hold only the Change Loop
  pointer, and a `review-rules` row while `REVIEW.md` is the generic template.
  The `onboard` skill hands the agent guide to `claude-md`, drafts review
  rules from the project's sensitive areas, lessons, and incidents for the user
  to confirm, and asks once whether to add a `SECURITY.md` from the owner's
  answers.

### Changed

- The release workflow validates its inputs first, then runs the pull-request
  CI suites, the `--release` gate in four Ubuntu shards, dashboard mutation,
  and the upgrade matrix in four shards in parallel; it tags only after all of
  them pass. The candidate version rewrite is one script
  (`scripts/release/rewrite-version.sh`) shared by the upgrade shards and the
  release job, and `upgrade-matrix.mjs` takes `--shard K/N`.

### Fixed

- A scenario must be provable where it is placed. `change start` refuses a
  draft whose scenario needs another repository for real ("wired to the real
  payments") while only a task in one repository covers it, and warns when a
  scenario only names another repository or describes a real database, HTTP
  service, queue, browser, restart, or concurrency. Build keeps a task open
  when its repository's changed files import another repository by a relative
  path, and the reviewer treats a fake standing in for the collaborator a
  scenario names as unproven. Found in a paid ten-repository run where such a
  scenario cost a review round and the repair imported `../payments`.
- Land of a multi-repository change whose control root is not a Git
  repository (a root that gathers checkouts) no longer stops with "cannot
  inspect Git state" when the change also writes a root file: such a root has
  no HEAD or index to keep unchanged.
- A multi-repository `advance` no longer re-reads the repository catalog and
  re-checks every sandbox binding for each provider it inspects. Selections
  are reused while the state, catalog, and selection files are unchanged, and
  a confirmed sandbox ownership while its Git pointer is unchanged. A Build
  `advance` on the ten-repository lane fell from 17 s to 3 s locally.
- Land beside another change's landed, uncommitted bytes no longer sends the
  later change back to sync and prove again: bytes another change landed and
  the specs an archive writes are not unknown target work. A user's own
  uncommitted file is still carried into the sandbox and proved first.

Found by timing a Build that lost 4m24s to one exec and ran a 40s check twice:

- `cloop exec` watches the command's output. A test run that printed its
  final summary (Node or TAP `duration_ms`, Jest `Ran all test suites`) and
  keeps running on an open handle is stopped after 10 seconds with the
  summary's verdict; a minute of silence raises one notice naming the cause
  and `--test-force-exit` / `--forceExit`. An exec the host stopped before it
  finished is recorded as `interrupted` on the next exec, so the wait is
  visible.
- A task's verify check that already passed on the exact same workspace (in
  an earlier `advance`, or the agent's own `cloop exec` in the sandbox) is
  reused instead of run again. A check slower than 30 seconds raises a
  `slow-check` signal: verify only the task's own tests (the suite runs once
  in Prove), close lingering handles, and start independent ready tasks
  meanwhile.
- A settled draft decision recorded as `answer`, `chosen`, or `decision`
  loads as its `choice` instead of failing `change start` and costing a
  repair round; an explicit `choice` still wins.
- A medium-risk change whose claims span several repositories, with no other
  risk trigger, now reviews on the faster standard model class instead of the
  strongest model (owner decision). Financial, access-control, secrets, and
  other high-risk or pinned triggers keep the strongest model.
- A re-review after a review repair keeps the model class its risk tier chose
  for the first round instead of switching to the strongest model (owner
  decision). High-risk and pinned medium changes keep the strongest model in
  every round, and an unsure scenario still escalates. In the notes-api run
  the re-review took 30s and $0.23 on the strongest model.
- Prove no longer waits out the two-minute test-discrimination cap when the
  change's tests already failed on the base source: the base run stops at the
  first failing test (spec `✖`, TAP `not ok`, or a `fail N` summary) instead
  of waiting for a server the change would close. A paid notes-api run spent
  four of its seven minutes in two such waits.
- An onboarded project without Git no longer blocks Prove: the quality gate
  provider `node .claude/harness/foundation.mjs quality-run --enforce` was
  refused because every installed harness file counted as an untracked input
  outside the declared surface. The installed harness is never treated as a
  product input (found by a paid notes-api lab run).
- Agent-guide rule detection ignores a word inside a hyphenated compound, so
  "repository-only" or "read-only" no longer counts as an instruction.
- The `agent-guide` row reads scripts from every `package.json` in the
  repository, so a guide that says "run `npm run build` from website/docs" is
  not reported as naming a missing script.

Found by onboarding a real Nuxt project:

- Installing no longer breaks a project's own format and lint checks. The
  installer keeps a managed block naming Change Loop's files in an existing
  `.prettierignore`, `.eslintignore`, or `.stylelintignore`, and creates
  `.prettierignore` for a project that configures Prettier. Before, a project
  whose `prettier --check .` passed failed on 681 installed files, and Prove
  runs that check. The managed CLAUDE.md and AGENTS.md blocks are now
  Prettier-formatted.
- The lint lane passes the project's own `--ext` and `--ignore-path` from its
  eslint script: ESLint 7 and 8 lint only `.js` otherwise, so a Vue project's
  lane checked none of its `.vue` files.
- Code-health lanes and discovery skip what `.gitignore` excludes, such as
  `.nuxt/` and `coverage/`; generated code produced findings the project
  cannot fix.
- Discovery finds a test lane from a `test:unit` script or a declared Jest or
  Vitest, not only from a `test` script.
- The design-token row reads SCSS, Sass, and Less `//` comments as comments:
  a token defined under one was counted as a raw color.
- Duplication ignores lines that only close markup (`</div>`, `</template>`):
  every Vue screen ends the same way without sharing code.
- Type-check criteria are not applicable to JavaScript without TypeScript or
  `checkJs` instead of unmet.
- The `file-size` lane measures every code language the other code-health
  lanes do (Python, Go, Ruby, and more), not only JavaScript and TypeScript.
  A file-size baseline from the narrower scan no longer compares, so the lane
  asks for a new baseline instead of failing on files it never measured.
- Code-health lanes and discovery stop at a nested repository (a directory
  with its own `.git`): a multi-repository root no longer counts its
  repositories' files a second time or hits the 20,000-file scan limit.
- Module boundaries resolve monorepo workspace package names (`@acme/core`,
  `@acme/core/x`) as imports into that package, and a boundary finding names
  the import's own line rather than the line before it.
- In a multi-repository topology, readiness reports each onboarded
  repository's own agent guide and `REVIEW.md` instead of only the root's.
- Module-boundary drafts and the boundary lane read path aliases (`~/`, `@/`)
  from tsconfig/jsconfig `paths`, or guess them from the layout for the user
  to confirm, and scan Vue, Svelte, and Astro components. Before, a project
  importing through `~/` showed almost no module relationships.
- In a multi-repository topology, the UI readiness rows (design tokens,
  accessibility lint, rendered checks, DESIGN.md) are read from each onboarded
  repository instead of the control root, which missed what the repository
  already had.
- The website deploy waits for the Pages artifact and retries once: the deploy
  repeatedly found no artifact one second after a successful upload.

## [3.7.7] - 2026-11-24

Release qualification for v3.7.7: the owner approved skipping a fresh paid
scenario checkpoint for this version only. No paid scenario evidence tests
this release candidate, and none is claimed. All required no-cost release
checks still apply. A one-repeat plain versus onboarded lab on five small
lanes (both arms 5/5 archived) ran before the Prove wiring fix below and does
not measure this candidate.

### Added

- Onboarding per repository for large topologies. `quality discover` and
  `quality init --write` take `--repo <id>,...`; init adds only those
  repositories to the configuration and marks the rest not onboarded instead
  of failing every change that selects them. `quality readiness` reports each
  onboarded repository and ranks the next candidates (recorded work, sensitive
  areas, declared tools) for the agent to ask the user; `outcomes` compares
  each repository before and after its own onboarding date.
- The scenario lab takes `--onboard true` to run the same task on an onboarded
  project (quality lanes, module-boundary draft, baselines) for a plain versus
  onboarded comparison.
- Onboarding drafts module boundaries from the project's real imports.
  `quality discover` returns `proposals.module-boundaries` with the modules,
  today's import directions, and each import cycle, for the user to confirm.
- Go and Python projects get real lint and type checks when they declare the
  tools: golangci-lint and `go vet` for Go, Ruff and mypy for Python, each
  through a new built-in findings adapter.
- `outcomes` compares archived changes before and after onboarding (the first
  commit of `quality/foundation-quality.json`): first-proof pass, review
  repairs, user decisions, lead time, known cost, and declared escaped
  defects, with denominators. A side with fewer than three changes reports
  `insufficient`, and a matched view keeps only cohorts on both sides.

### Changed

- Pyramid readiness explains each gap: every row says in plain words why it
  helps, and a project without a quality configuration gets one step, running
  the `onboard` skill, instead of a setup command for every lane.
- Pyramid readiness counts a test lane only while its latest run passes; a
  configured lane that never ran is unmeasured, a failing one unmet.
- Discovery proposes `pytest` only when the project declares it, so a stray
  Python script in a JavaScript repository no longer becomes the test lane.

### Fixed

- Quality commands scale to large topologies: `quality init --repo`, `quality
  run`, and `quality doctor` no longer hash every repository before filtering,
  and doctor no longer looks each configured repository up across the whole
  topology (33 s to 0.5 s on 800 repositories).
- Python quality lanes no longer fail with "provider changed repository
  state": bytecode goes under `.foundation/`, and `python3` is used where
  `python` is not installed.
- An onboarded project's quality ratchets now check every change the policy
  flags for static analysis. Before, the inferred capability stayed an
  advisory, so Prove never ran `quality run --enforce` on the agent's change
  (found by a paid onboarding A/B lab).
- ESLint and Ruff findings keep repository paths when the tool reports the
  resolved path (macOS `/tmp` is `/private/tmp`).

- Releases publish the dispatched `main` commit even after later commits land.
  The release job reruns the pull-request CI suites and the upgrade matrix on that
  pinned commit, tags it, and merges the release back without dropping later work.

### Fixed

- Releasing after a bottled release no longer fails `brew style`: replacing the
  formula's bottle block left an extra blank line.

## [3.7.6] - 2026-11-20

Release qualification for v3.7.6: the owner approved skipping a fresh paid
scenario checkpoint for this version only. The historical comparison did not
test this release candidate and does not establish a pass. All required
no-cost release checks still apply.

### Changed

- The Homebrew formula is now canonically `cloop`. Install it with
  `brew install hashtagf/changeloop/cloop`; users of the same tap can upgrade
  from the former formula name through Homebrew's rename mapping.

### Documentation

- The English and Thai installation guides now explain how to upgrade an
  existing `claude-foundation` project using the new Homebrew tap or source
  repository, and how to verify the project after the upgrade.

### Fixed

- Unrecognized workflow guard modes use advisory behavior instead of blocking
  ordinary edits. Pi warns when an advisory hook is unavailable and still
  enforces secret checks and Build workspace routing.
- Multi-repository proposals list selected repositories and summarize exclusions
  instead of listing every unselected repository.
- `cloop package` keeps `prototype.sync` for existing scripts. The separate
  approval page reports its own freshness under `approvalPage.sync`.
- The built-in app check now uses a bounded one-shot HTTP probe to avoid a
  macOS socket error. The release coverage check remains mandatory and has a
  longer, bounded time limit.
- Test discrimination waited the whole ten-minute provider timeout when the
  change's tests failed on the base code but left a server open (paid lane
  `project-tracker-api` on main took 15 minutes instead of 8). A base run is now
  bounded at 120 s and still reports a timeout as inconclusive.
- Multi-repository drafts derive test and discovery providers per task repository,
  instead of running child-repository tests in the control root.
- After `proven`, an agent reworked the change for a non-blocking review
  advisory, which re-opened review and stopped at the review-exhausted user
  question (paid lane 43). `reviewAdvisories` now carries
  `handling: "report-only: ..."` and `/prove` says not to edit for one.
- The built-in accessibility check read test files as pages: a test asserting
  `/<button>Save<\/button>/` was reported as a button without a name. Test
  files and fixtures are no longer judged. Found by paid lane 43, where it cost
  a repair round.
- Prove refused the visual wiring the start template shows ("provider
  'browser' has no declared claims"): a browser provider whose screenshots
  feed the visual review now covers the prototype-bound claims. Found by paid
  lane 43, which then spent every review wave repairing it.
- Test discrimination returned no verdict in every project without Git (the
  copy workspace, and every paid benchmark lane): it now builds the base from
  the copy's baseline and captured base bytes.
- After an amendment, the proposal's handoff coverage table still listed the
  rows the amendment removed; every amendment now rebuilds it.

- The built-in accessibility check read no file in a copied workspace that is
  not a Git repository and passed with "0 changed markup files"; it now walks
  the workspace and compares it with the project copy.
- `cloop outcomes` and the readiness row "Most changes pass proof on the first
  run" counted the finalized proof manifest as a second run, so every change
  proven through `advance` read as a repeat (0% first-proof pass). A run is
  now an execution root that holds provider artifacts, and first-proof pass is
  read from that first execution's exit statuses; re-proving after a later
  amendment no longer counts against it. Change Loop's own store now measures
  82% over 39 archived changes.
- A draft that authors `execution` (for example only the screenshot and
  `visual` providers a prototype needs) keeps the test provider derived from
  its task verifies when it wires none, so Prove no longer asks the user for
  outside test-count (discovery) evidence.
- A required provider now brings the configured providers it `dependsOn`:
  a strict prototype's `visual` provider no longer stops Build with "depends on
  unknown node provider:browser" when no claim declares `browser` itself.

### Changed

- The landing page meets WCAG AA contrast: a darker orange for small labels,
  a slightly deeper orange for the headline accent, and dark text on the
  Install button. Maintainers: `scripts/ui/rendered-check.mjs` checks the
  repository's own pages in Chrome with axe-core.
- Maintainers: paid scenario `interactive-ui-states` (task 44) covers an
  interactive UI with loading, empty, error/retry, and loaded states, a
  validated add form, and phone width, without a prototype or wiring in the
  prompt; its oracle drives the screen in happy-dom. Not yet run.

- Maintainers: no harness runtime file exceeds 800 lines (the lint ratchet's
  ceiling, down from 1,000); `foundation.mjs` keeps only composition, with
  the running command's record in `runtime/composition/operation-state.mjs`.

- The website, docs site, demo, dashboard, and Pi team web UI use one type
  and corner-radius scale (`DESIGN.md`); sizes and radii moved to the nearest
  step, so some text is slightly larger or smaller and 8px labels are now 9px.

- Review packets give the root and contract inspection rows `pathCount` and
  `truncated`, like every other inspection row.

- `duplication` ignores bare name lists (import, export, and dependency
  lists repeat names, not logic).
- `workaround-comments` counts a marker only when it opens the comment or is
  followed by `:` or `(`; a marker named in prose or inside a regular
  expression is no longer a finding.

- `change start --template` states exactly when the approval lines and
  `scratch.undo` are required (the work types, paths, and risk signals the
  harness derives impact and risk from), so a first draft no longer returns for
  them; the repair names the derivation that required them.
- `change start --template` and `change amend --template` print compact JSON
  (about a third smaller); a size-budget test keeps the start template under
  22,000 characters.
- `change start --template` also states one case per scenario line (no `;`)
  and how to name an existing requirement for `operation: "modified"`.
- `boundaries` accepts `"none: <reason>"` for an API that calls no other
  service, queue, or store; a bare `none` asks for the reason.
- `change amend --template` adds a `revisedRequirement` form with its evidence,
  and an amendment without evidence gets the exact `evidence` block to add.

### Added

- Post-release measurement: a PRD's success metrics are `KPI-nn` rows with a
  target; `cloop product measure` records an observed value with its source,
  and `cloop product status` shows each metric met, missed, or unmeasured with
  its value before and after the feature's release. A hotfix's incident is
  shown on the product items it owes. The `prd` checker requires `KPI-nn` in
  section 1.
- `cloop product status` shows every item of the project's PRD and uxui
  documents as not started, in a change, proven, or archived (grouped by
  feature, with deferrals and their reasons), and names changes compiled
  against an earlier revision; `--strict` fails while any item is in no change.
- A built-in running-app check for UI work: work type `ui` now owes
  `browser`, and a web project without a browser provider gets one that starts
  the app (its `dev`/`start`/`serve`/`preview` script, or a static folder with
  `index.html`), opens the home page and the pages it links to in headless
  Chrome at desktop and phone width, and fails on load failures, uncaught
  errors, console errors, failed requests, and phone-width overflow, saving
  screenshots under `test-results/app-smoke/`. Dependency-free (Chrome over its
  debugging pipe); without a servable app or Chrome it stays an advisory.
- Product handoff accepts a PM's own layout: IDs are read wherever a line,
  row, list item, bold run, or heading starts with them, with features and
  stories related by mapping rows, mentions, and heading nesting, and the
  glossary and screen table found by section name; product documents are also
  found by content (a `requirements.md` with stories and criteria), skipping
  templates, examples, and dot-folders.
- Product handoff is enforced end to end: a project with `PRD.md` or
  `uxui.md` makes every new draft declare `productHandoff` (or why not);
  coverage now also owes dependencies (`DEP-nn`), data (`DATA-nn`), PRD and
  uxui permissions (`PERM-nn`, `UP-nn`, as scenarios), microcopy (`MC-nn`),
  and every glossary term the owed items use (in `domainLanguage`); the packet
  records each document's digest and owed IDs in `handoff.json`, and
  validation stops when a document changed after approval or an amendment
  dropped an owed ID. The `prd` skill's `import-check.mjs` proves a document
  converted into the template kept every statement.
- `productHandoff` in the change draft names the `PRD.md` and `uxui.md` a
  change comes from, with a feature scope. Intake refuses the draft until every
  in-scope story, acceptance criterion (as a scenario, so it becomes a test),
  business rule, NFR, error case, ADR, open question, and screen state is cited
  in its section or excluded with a reason; the proposal gains a "Handoff
  coverage" section that lists each item under the PRD headings. The `prd`
  template now gives NFR and error rows IDs (`NFR-nn`, `ERR-nn`) and maps them
  per feature.
- Skill `prd`: writes `PRD.md` in an 18-section template (goal, problem,
  stories, Given/When/Then acceptance, glossary, rules, Mermaid flows,
  functional spec, NFR, ADRs and review rounds, scope, dependencies, data and
  permissions, feature mapping, errors, open questions) with `[Data]` /
  `[Assumption]` labels; `prd-check.mjs` enforces the sections and the links
  between stories, criteria, features, and ADRs, and `prd-html.mjs` renders
  `prd.html` with no dependencies.
- Skill `ux-design`: UX/UI in confirmed phases (brief, `uxui.md`, a
  `design-system.html` with every base component, copyable snippets, and a
  versioned Token Block, then page or feature artifacts with Design QA);
  `uxui-check.mjs` enforces the sections, labels, base components, verbatim
  Token Blocks, and Changelog and Artifact Index entries. `quality readiness`
  counts `uxui.md` as the design document.
- Built-in accessibility check: a project with no accessibility command gets
  a static read of the markup a change touched (images without alt text,
  unlabelled controls, unnamed buttons and links, missing `lang`, positive
  `tabindex`, click handlers without keyboard support), judged on added or
  edited lines only. Work type `ui` now requires `accessibility`, so this check
  gates proof instead of becoming an advisory nobody runs; a UI path changed
  without that work type stays advisory. A project-owned `test:accessibility`
  or `test:a11y` script replaces the built-in. Hand-recorded accessibility
  evidence (a manual audit) now needs `accessibility: {"adapter": "external"}`
  declared in `execution.yaml`.
- `prototypeSelection.excludes` lists prototype elements the agreement does not
  adopt, each with its reason. design.md shows them for approval, Build opens
  them beside the prototype, and the visual reviewer never asks for them and
  reports one the real UI shows as a blocker. The reviewer also receives the
  approved scenario of each bound claim, and the agreement wins where it and
  the picture disagree; before, a forbidden element was judged only from the
  picture.
- `change start --template` shows how to bind a prototype (`prototypeSelection`
  with `excludes`) and the screenshot and `visual` providers it needs, and a
  strict selection without that wiring is a draft issue carrying the snippet,
  instead of an `inconclusive` visual check at Prove.
- `quality readiness` adds five UI rows for a project with a user interface:
  design tokens, an accessibility lint, a rendered browser check, an
  accessibility check on rendered pages, and one `DESIGN.md`; `onboard`
  proposes what each unmet row needs. Projects without a UI see none. The
  tokens row counts color literals written outside a custom-property
  definition in every stylesheet and is met only at zero.
- `quality readiness`: per-layer pyramid readiness of the project (codebase,
  static, verification, prose, review) with the next step for the weakest
  layer; `doctor` shows it as the `pyramid` setup row, `onboard` drafts
  `quality/rule-enforcement.json`, and Change Loop's own scorecard uses the
  same criteria. Unmeasured criteria are never scored.
- Readiness also requires a registry row for every imperative sentence in
  `CLAUDE.md`/`AGENTS.md`, and a regression file that exists for every closed
  incident in `openspec/incidents/`.
- A draft's `enforces` names recurring lesson codes it adds a check for; a
  task must change a file that is not prose, so a lesson cannot be closed by a
  reminder alone.
- Tool-free findings ratchet lanes `workaround-comments` (`TODO`/`FIXME`/`HACK`/`XXX`
  and workaround comments) and `duplication` (copied blocks of at least 8
  significant lines), and `nesting-depth` (files nesting more than 5 levels,
  carrying the depth); discovery adds them to every application profile.
- `lessons` reports each recurring lesson's status (`enforced`, `judgment`,
  `prose-only`, `open`) and a starting draft for the change that adds its
  check; an "Enforced by" cell counts only a project file, `quality:<capability>`,
  or `judgment: <why>`. `doctor` warns (setup row `lessons-enforcement`)
  while a recurring lesson lacks a check.
- The session start digest of an installed project names missing setup (quality
  lanes, findings baseline, feature map) and offers the `onboard` skill once.

- `doctor` lists project setup rows (quality config, findings baselines,
  feature map, lessons, agent guide), each naming its next command and never
  failing `doctor`; `doctor --json` carries them under `setup`.
- `onboard` skill: runs the setup commands `doctor` names, drafts the feature
  map and module boundaries from the code, and asks the user to confirm them
  and to adopt today's findings as the ratchet baseline.

- Consumer findings ratchet: `lint`, `type-check`, `file-size`, and
  `module-boundaries` quality lanes record findings per file and rule against a
  baseline that may only shrink (`foundation-findings-v1`). Discovery adds
  `file-size` to every application profile, `type-check` for TypeScript, and
  `lint` for ESLint; a lane without a baseline passes with reduced assurance
  until `cloop quality baseline --write`.
- `lessons` proposes the strongest workable enforcement for each recurring
  code, the past changes a new check must fail on, and the check already
  named in `openspec/lessons.md`.
- Project feature map: `openspec/feature-map.json` (seeded empty, never
  overwritten) names the project's features and their paths. Intake reads it
  as grounding, `cloop features [--change <id>]` checks it and names the
  features a change touches, and the approval data lists them.

### Changed

- Harness runtime modules under `.claude/harness/runtime/workflow/` now live in
  feature groups (`land/`, `sandbox/`, `delivery/`, `advance/`, `change/`,
  `authority/`, `draft/`, `packet/`, `investigation/`, `prototype/`,
  `repository/`, `transaction/`, `validation/`), and large modules are split
  into focused files. Behavior and public commands are unchanged; the
  installer removes the old paths on upgrade. Code that imported runtime
  modules by path must import from the owning module; only `change-lifecycle`
  and `sandbox-runtime`'s sandbox-setup functions keep their re-exports.
- Timers and deliberately ignored failures go through
  `runtime/core/timing.mjs` and `runtime/core/best-effort.mjs`.

### Added

- Repository checks (not shipped): workflow group layering and no
  re-exports in the architecture suite, `tsc --checkJs` findings in the lint
  ratchet, a 1000-line ceiling for new runtime files, repository hygiene,
  multi-process lock and lease interleaving properties, and a golden for the
  user-facing lifecycle projection.

## [3.7.5] - 2026-11-16

### Changed

- Guards advise instead of refuse. On Pi the adapter runs guards in `auto`
  mode (or the user's `FOUNDATION_GUARDRAIL_MODE`): Land and Deliver without
  explicit consent, edits outside a change, shell shapes, and a background
  `authority run` proceed with a warning on the tool result. In every host,
  an uninstructed main-checkout commit/push during Build or Prove and a
  Deliver outside `/deliver` run with a warning instead of becoming a
  question; `shell-route-guard` and `no-detached-authority` advise unless a
  block mode is set. agent-team starts a worker above the project's
  `maxParallelAgents` with a `warning`; `maxActiveWorkers` still caps.
  Secret redaction is unchanged, and `FOUNDATION_GUARDRAIL_MODE=block`
  restores every refusal.

### Added

- `execution.maxParallelAgents` defaults to 64, matching Pi's
  `maxActiveWorkers`, and accepts 1 to 64; `maxParallelProviders` and
  `maxParallelSetups` keep 1 to 16. Existing `foundation.json` values are
  unchanged.
- Pi guards `background_bash` like bash (secrets, phase, shell route,
  Land/Deliver, detached authority) and starts it in the Build workspace;
  `authority run` through it is refused. Other custom/MCP tools stay outside
  the live boundary but are named once per session while a change phase is
  enforced. Pi now injects the session digest at start and after compaction
  (`sessionDigest: live`), refuses detached `authority run` in bash, and
  warns when `/dev` settles before proof passes.

## [3.7.4] - 2026-11-16

### Added

- Every scenario of behavior-changing work must name the test file that
  proves it (a `testMap` row or a test path in its task), and a product task's
  `verify` must run tests, not only a no-op, lint, format, or typecheck
  command. `change start`, `revise`, and `amend` return one EDIT naming each
  gap. Prove then judges test discrimination per bound test file, so a test
  that passes on the original code cannot hide behind another file that
  fails; `regression: true` scenarios may pass on base, and a bound file that
  does not exist is a repair.
- A base-source check with no verdict (timed out or unavailable) is named in
  the Prove outcome and the Land report instead of passing silently, and a
  repository whose product code changed with no test provider is a repair.
- Land writes `verification.md` beside the archived proposal: the proof run
  Land accepted and one row per receipt (provider, claims, status, observed
  result, command, duration, receipt SHA-256), advisories, and whether a
  review record exists, so the evidence summary travels with Git. Log paths,
  environment values, and `.foundation/` paths are left out, and an
  unreadable receipt is listed as `unavailable`. Land refuses a packet that
  already contains `verification.md`; a resumed Land writes the same file
  once and stops on an edited one, keeping it.

### Changed

- **Breaking:** the CLI is `cloop` only. Homebrew installs `bin/cloop` and no
  longer a `claude-foundation` command; commands, next steps, recovery routes,
  guard messages, Pi, and docs name `cloop`. `init` writes the
  `.foundation/bin/cloop` shim and the `Bash(cloop *)` and
  `Bash(.foundation/bin/cloop *)` allowlist rules (earlier rules stay until you
  remove them). Rerun `cloop init` in projects installed from a source checkout.
  Guards still treat a leftover `claude-foundation` binary as the same CLI, so
  it is never an unguarded route. The Homebrew formula keeps its name
  (`brew upgrade claude-foundation`).
- `WORKFLOW.md` keeps the lifecycle overview, ownership, the blocking policy,
  and the rules shared by every phase (about 5.7k words, from 21.5k). Each
  phase's full contract moved unchanged to
  `.claude/harness/lifecycle/<phase>.md` (`investigate`, `change`, `build`,
  `prove`, `land`, `deliver`), which installs with the harness. The phase
  headings in `WORKFLOW.md` stay, so links such as `WORKFLOW.md#land-change`
  still open a summary that links on.

### Fixed

- A control root that is not a Git repository but gathers many repositories
  (for example a folder of 821 service checkouts) works without workarounds.
  Change intake scans only the declared repositories (narrowed to the draft's
  selection) instead of exhausting the scan limit on the whole folder. The
  root copy sandbox and its manifests skip every nested Git checkout: a
  declared one has its own sandbox, and Land refuses a file written into an
  undeclared one and asks you to declare it. Copying and hashing those
  checkouts had produced a 17 GB root sandbox and a 115 MB runtime state file
  in one such folder.
- A Git root that ignores its gathered checkouts, or tracks them as gitlinks,
  also scans the declared repositories' files at change intake.
- Before a change starts and during Change, the phase guard lets Write and
  Edit create the v5 draft folder (`.foundation/drafts/<id>/`) and
  `openspec/repositories.yaml`, so agents no longer fall back to shell writes
  that bypass the guard. Its refusal names the draft folder route.

## [3.7.3] - 2026-11-16

### Added

- `/dev` now runs from Investigate (only when the cause or feasibility is
  unknown) through Change, Build, Prove, Land, and Deliver, stopping at
  `--through proven|archived|delivered` or the request's words ("ทำจนจบ",
  "เปิด PR"). When the target is unstated, the agent asks with the spec
  approval instead of assuming. `/dev --through delivered` is Deliver
  authority for that `/dev` run's change only, in Claude Code and Pi.
- Pi routes plain-language requests into Change Loop. `investigate <topic>`
  runs `/investigate`, and short requests such as `เปิด PR ให้เลย`,
  `deliver ได้เลย`, or `open a PR` run `/deliver` for the session's change,
  as does `/deliver` without an ID. Questions and refusals are not requests.
- Pi follows the machine's Change Loop. After `brew upgrade`, reopening or
  reloading Pi installs the new runtime through the new
  `claude-foundation host pi-runtime` endpoint; a missing or failing CLI keeps
  the existing runtime and shows a warning. New shared projects follow the
  machine version (`"follow": "machine"` in `.changeloop.json`); projects that
  pin a bundle keep it until `/changeloop follow` (`/changeloop pin` pins again).
- Change Loop works in Pi without per-repository setup. In a trusted
  repository without Change Loop settings, the first `/change`,
  `/investigate`, `/dev`, or `/feature` creates follow-machine settings at the
  project root, reloads Pi, and continues the command. Opening a folder or
  chatting writes nothing; untrusted folders, the home directory, and projects
  with a local installation are refused.

### Changed

- Model-tier routing is on in new installations. The shipped `foundation.json`
  sets `models.routing: true`, so Build tasks use the `fast`, `standard`, or
  `deep` tier by kind and risk. Upgrades keep each project's existing value:
  an explicit `false` is no longer replaced, and a project that never set the
  key gets `false`, the behavior it already had.

### Fixed

- Several changes can run at once. A copy sandbox no longer claims files it
  copied from another session's uncommitted work and never edited: such a
  file is not part of the change's surface, and sandbox sync fast-forwards it
  instead of reporting a conflict. An edited copy still conflicts.
- A Land that stops before applying anything returns the session to the
  prove phase, so the main checkout is no longer held under Land rules for the
  12-hour phase window and a user-instructed `git commit` runs again.
- `change resolve --accept-target-edits` is checked per path and bytes: an
  accepted, unchanged blocking path clears the stop even when other sessions'
  dirty files come and go. A later edit to an accepted path is a new question.
- Pi treats a command as Land only when the Change Loop CLI runs a Land
  subcommand (`claude-foundation` or `foundation.mjs`), so `git add
  openspec/changes/archive/...` and other commands that mention archive run.
- Pi natural Land consent also accepts short affirmatives such as `land ได้`,
  `ลง land ได้`, and `land ได้ครับ`; questions and refusals (`land ได้ไหม`,
  `ยังไม่ต้อง land`, `don't land`) still grant nothing.
- Pi Build shell calls start in the change workspace. Every Pi bash call used
  to start in the project root, so a relative shell write during Build landed
  in the main checkout and Land refused the change. Agent bash calls now start
  in the recorded Build workspace, as Claude Code does after its single `cd`,
  and the phase guard's shell-mutation warning, previously dropped by the Pi
  adapter, is appended to the tool result.
- Pi parallel Build workers. A Pi worker session is separate from its
  coordinator, so the phase guard refused every worker write into the change
  workspace. A worker started with `FOUNDATION_PARENT_SESSION_ID` now resolves
  the coordinating session's phase and may write only inside that workspace.
  Worker sessions refuse `/land`, `/deliver`, and natural Land consent.

### Internal

- Behavior-preserving refactors of the largest runtime files: packet
  rendering, amendment record shaping, sandbox setup, and delta-review scope
  now live in their own modules (`draft-packet-render.mjs`,
  `amendment-record.mjs`, `sandbox-setup.mjs`, `review-delta-scope.mjs`), with
  every moved symbol still exported from its original module.

## [3.7.2] - 2026-11-15

### Added

- Opt-in merge for Deliver. With `deliver.merge: "after-checks"` in
  `foundation.json`, `/deliver` merges its single-repository pull request after
  every reported check passed, bound to the delivered head commit
  (`deliver.mergeMethod`: `squash` default, `merge`, or `rebase`), and records
  the merge commit in the delivery receipt. Pending checks return a resumable
  WAIT; failing or missing checks, drafts, and branch protection stop without
  merging; Deliver never uses an admin override. Without the setting Deliver
  still stops at the open pull request.

## [3.7.1] - 2026-11-15

This is release **3.7.1**. Although numbered as a patch by owner decision, it
drops state and commands from before 3.7 and changes 3.7.0 behavior (review
routing, CLI surface); read Changed and Removed before upgrading. A v3.7.0
project upgrades in place.

### Added

- Pi host adapter. `cloop init --host pi` (or `install-pi.sh`) installs
  the project-local `.pi/extensions/changeloop.ts` for Pi >=1.5.2. It registers
  the canonical commands, loads the package-owned agent contract, and bridges
  built-in tool secret/phase guards, lint feedback, session identity, and
  `!`/`!!` shell execution. `/land <change>` grants Land for that change only
  until reload or new user input. Guard coverage is partial: custom/MCP tools
  and other extensions are outside the live boundary, session-digest import is
  unavailable, and no OS sandbox attestation is issued.
- Shared Pi runtime. `cloop init <target> --host pi --shared-runtime` keeps
  the runtime, hooks, skills, commands, and OpenSpec schemas in a
  content-addressed bundle under Pi's agent directory. The project holds only
  its `.changeloop.json` pin, `foundation.json`, OpenSpec settings and
  artifacts, and `.foundation` state. A missing or mismatched pin fails closed.
  After the global extension is installed, `/changeloop init` then `/reload`
  configures another trusted project. Existing local installations are not
  migrated and remain supported; project settings survive re-initialization.
- Hotfix regression for its incident. A new hotfix draft must include a
  scenario whose `regressionOf` equals `bugfix.incident.link`, in a requirement
  with an executable capability; otherwise `change start` returns an agent
  EDIT. The change records `regressionRequired: true` and `change revise`
  enforces it only for marked changes, so hotfixes created before the upgrade
  are never blocked. The compiled spec shows "Regression of: <link>"; evidence
  claims and protocol pins are unchanged.
- Project incident records and lessons. Install and upgrade seed
  `openspec/incidents/README.md`, `openspec/incidents/_template.md`, and
  `openspec/lessons.md` only when missing, and never overwrite them.
- Lessons as grounding. When `openspec/lessons.md` exists, investigation and
  change intake read it as a grounding source.
- Advisory project review rules. The AI reviewer packet (review packet schema
  7) now carries the project's `REVIEW.md` as `reviewRules`, shown to the
  reviewer as advisory guidance that never changes pass or fail. Review receipts
  record `review.reviewRulesHash`; editing, deleting, or creating `REVIEW.md`
  after a review makes it stale (`review-rules-changed`), while receipts recorded
  before this release stay valid. A missing or empty `REVIEW.md` keeps the
  previous behavior. Install and upgrade seed a starter `REVIEW.md` only when
  the project has none, and never overwrite one.
- `test-design` skill, vendored unchanged from `hashtagf/skills` 0.16.0. It
  designs and documents what to verify: test cases, test plans, UAT, coverage
  audits, bug reports, and release go/no-go. `testing-fundamentals` still owns
  writing automated tests; the router splits the two.

### Changed

- Internal: the advance, change-lifecycle, proof-readiness, and agent-planner
  runtime factories now require the collaborators the composition root always
  supplies and fail at construction naming a missing one; the null guards for
  those impossible states are gone. Never-passed parameters became constants,
  and target-edit and atomic-start rollback logic moved out of `foundation.mjs`
  into their workflow modules. No output, CLI, or protocol change.
- **Breaking (CLI surface):** primitives that `advance` already performs are
  now `internal`: `proof readiness`, `proof advance`, `proof run`,
  `proof collect`, `evidence detect`, `evidence init`, `evidence doctor`, and
  `budget checkpoint`. They are hidden from `help`, the default `describe`
  listing, and the public CLI tables, but still dispatch (and answer
  `--help`/`describe <name>`), so existing scripts keep working. Every runtime
  next/resume/recovery route that named one (receipt validity recovery,
  readiness `verify`/retry choices, wiring actions, waiver output, Build
  completion, verification plans, update advisories, budget and blocker
  recovery, the moved-target Land option) now names
  `advance <change> --through proven|archived` or `advance <change> --inspect`.
  The public command golden fixture drops from 76 to 68 commands.
- The deterministic suite now has two tiers (repository-only). Plain
  `.claude/tests/run-all.sh` is the fast local gate before commit (about three
  minutes): every suite except the `SLOW` tier of real-Git end-to-end,
  mutation, installer, and topology suites and the exclusive benchmark.
  `--quick` is the same gate. New `run-all.sh --full` runs the complete set
  (the former default); CI runs it as `--release` on every push and pull
  request, and it must be green before merge or release. `--affected` still
  selects slow suites whose owned files change.
- Each harness command asks Git less: repeated `git status`, `git ls-files
  -s`, and `git rev-parse HEAD` listings of an unchanged workspace within one
  process are answered from a per-process memo instead of a new spawn. The
  memo is forgotten on any file write the process makes into that workspace
  (or into a `.git` directory), on any child process other than a read-only
  Git query, on a lock wait, and on every `clearSnapshotCache`. In one
  build→prove→land→sync flow, `advance --through proven` went from 22 to 10
  Git spawns, Land from 48 to 29, and the whole flow from 134 to 89.
- Installation copies each managed directory's files in one batch instead of
  forking `dirname`, `mkdir`, and `cp` per file (about 1,450 processes down to
  about 320). A fresh install is roughly twice as fast; the installed tree is
  byte-identical.
- The deterministic test gate is faster and steadier: one pool worker per core,
  the slowest suites start first, the workload suite runs once (inside the
  sentinel), end-to-end fixtures copy one installed consumer instead of
  reinstalling, and `run-all.sh --quick` skips only the slowest suites for the
  inner loop. Six test files that no runner named now run in the gate, and a
  registration check keeps new ones from going unrun.
- `run-all.sh` clears every host-exported `FOUNDATION_*` variable and
  `CLAUDE_FOUNDATION_PROJECT` before running suites, so a run started from an
  agent session (Claude or Pi) tests its fixtures instead of the caller's
  project and guardrail mode. The affected-suite selector also works when the
  checkout sits under a symlinked directory such as macOS `/tmp`.
- The default `run-all.sh` gate no longer runs the release-only `openspec
  native sentinel`, which reran the whole workload suite alone after the pool
  (about six minutes). `run-all.sh --release` runs it with the full gate; the
  release workflow, CI, and `--affected` for benchmark edits still run it, and
  `npm run release:preflight` checks that the release workflow uses
  `--release`. The multi-repository topology contracts and the concurrent
  repositories seam are split into parallel rows and files with every
  assertion kept, so neither holds the tail of the gate.
- The AI reviewer now checks scope discipline in the changed hunks:
  unrequested abstraction, dead or unused code, speculative options, guards or
  retries that hide a symptom, and untraceable or unrelated edits. These are
  minor findings, major only when they leave a scoped claim false or unproven;
  root-cause fixes and behavior-preserving preparatory refactors are not
  flagged. Packet schema, receipts, and protocol pins are unchanged.
- `ux-ui-principles` is now the unchanged upstream `hashtagf/skills` 0.16.0
  copy instead of the adapted bundle, including its runtime `assets/` (about
  13 MB) and `scripts/`; upstream `evals/` is not shipped. Upgrade removes the
  adapted bundle's files, including `references/upstream.md` and
  `references/change-loop-handoff.md`. Each vendored skill records its source
  in `VENDORED.md`.
- Every non-lifecycle skill now works on its own: guidance that needs
  OpenSpec or Change Loop is a conditional "With OpenSpec/Change Loop …
  otherwise …" section, links to other skills are optional reading, and dead
  references are removed; references and scripts follow the rewritten
  `SKILL.md` files. Skill descriptions name sharper English and Thai triggers
  and the neighboring skill to use instead. `coding-discipline` is rewritten:
  fix the root cause where the first wrong state appears, treat a
  behavior-preserving preparatory refactor as its own in-scope slice, record
  unrelated issues as follow-ups instead of fixing them, validate inputs before
  irreversible effects, and verify each outcome on the real artifact. The
  router loads it for a bug fix or Build edit whose scope, assumptions, or diff
  size the always-on digest does not settle.

### Removed

- **Breaking: state from releases before 3.7 is no longer read.** Finish or
  abandon a change with the release that started it before upgrading.
  - `migrate` and the `.workflow/` reader are gone.
  - `evidence upgrade` and evidence schema 1 are gone (protocol pin
    `evidenceSchema` is now `["2"]`); an evidence v1 packet is refused with
    that route.
  - The retired commit-based multi-repository Land saga is gone, with its
    `land record` and `land pointers` commands. Land always delivers uncommitted
    workspaces; `land resume` only reports the current plan. A change 3.7.0 or
    earlier left inside that saga is refused instead of replayed: `advance`
    asks the `legacy-land-saga` decision (finish it with 3.7.0, then upgrade,
    or `change abandon` it), naming `.foundation/runtime/<change>.json` and the
    saga fields; `changes`, `doctor`, and the upgrade report name it too.
  - A single-number `execution.packetBytes` is refused at runtime; the
    installer converts it to the same task/review/repository/global limits.
- The historical phase-orchestrator benchmark runner, its baselines, the
  `.workflow/` scenario fixtures, and the unregistered phase matrix were
  removed from the repository (not shipped).
- **Breaking: only semantic drafts v4 (JSON) and v5 (folder) are accepted.**
  Drafts v1, v2, v3 and unversioned JSON drafts return an EDIT that names the
  v5 template; `change new --draft` now always routes to `change start`.
  `change new` remains as an internal fixture primitive and leaves the public
  command list.
  A change 3.7.0 already started from a v3 draft keeps working and can still
  be amended with `change amend <change> <amendment.json>`.
- **Breaking:** the deprecated CLI aliases are gone. Use the canonical
  commands instead: `validate` → `change validate`, `proof plan` →
  `proof readiness`, `proof finish` → `proof run`, `agents task` →
  `packet <change> --task <task>`, and the `runtime <command>` pass-through →
  the matching public command (`runtime hash` → `hash`, `runtime new` →
  `change new`). Each alias had printed a deprecation warning since it was
  replaced; installed commands, skills, and hooks never call them.
- **Breaking: the legacy review routing is gone; review always routes by risk
  tier.** `workflow.reviewPolicy` accepts only `risk-tiered` and
  `workflow.reviewCircuit` only `full-delta`, which are now also the runtime
  defaults. A `legacy` value is refused with the route to rerun
  `claude-foundation init`, and install/upgrade rewrites both keys to the
  shipped values. Every review receipt now binds to an `authority dispatch`
  attempt, and `RESOLVED` no longer prints `review: required`; it names the
  tier and model class. In a 3.7.0 project that opted into `legacy`, upgrade says
  so, an unrecorded legacy-circuit review request is replaced by a current one
  automatically, and a change proven under it gets one current review on its
  next `advance`.
- Twelve unused internal runtime functions (old proposal renderers and
  helpers replaced in 3.7). No command, output, or file format changes.
- **Breaking (advance protocol 7):** `advance` output no longer carries
  `resumeCommand`, the duplicate of `resume` kept for v2 host adapters. No
  shipped adapter, hook, command, or skill read it; read `resume`. Deliver and
  budget checkpoint outputs keep their own `resumeCommand`.
- **Breaking (grounding schema `["2", "3"]`):** a `grounding.yaml` version 1
  is refused with the accepted versions. No release wrote one: grounding
  shipped at version 2 in 3.2.22, and 3.7.0 writes version 2 or 3. Version 2
  stays; current templates and change creation still write it.
- The pass-through modules `runtime/evidence/codex-reviewer.mjs` (and its
  `createCodexReviewerRuntime` alias) and `hooks/phase-guard-policy.mjs`.
  Import `runtime/evidence/configured-reviewer.mjs` and
  `runtime/core/shell-mutation-policy.mjs`; upgrade removes the old files.

### Fixed

- Path containment is decided by one shared rule (`core/paths.mjs`) in the
  runtime and hooks. Several checks treated a child directory whose name
  starts with `..` (for example `..cache`) as outside its root; it is now
  inside, while `..`, `../x`, and absolute paths elsewhere stay outside.
  Duplicated validation-field, `isObject`/`unique`, realpath, and SHA-256
  helpers now share one implementation each; validation messages are
  byte-identical.
- Test and benchmark tooling (repository only). `run-all.sh` puts stand-in
  `claude`/`codex` first on PATH for every suite and fails a suite that calls a
  model (readiness probes get a deterministic "not logged in"). The benchmark
  lab no longer records an empty baseline `product.patch` when runner coverage
  under `.foundation/` overflowed the diff buffer, isolates the operator's
  user-level Claude Code settings and MCP servers for every arm (recorded in
  `provenance.hostSettings`), fills `requestedModel`/`actualModel` from the host
  stream, and `aggregate.mjs --compare` shows every arm and keeps Change Loop
  sources apart (by commit or `--label`).
- `advance` no longer stops with "ran RUN_INVALIDATED_EVIDENCE twice without
  changing delivery state" on a proven change whose receipts were re-earned on
  an unchanged workspace (for example a 3.7.0 change re-reviewed after
  upgrade). Proof advance reused the old proof, which no longer bound the new
  receipts; it now finalizes a new one.
- `change start --inspect` on a v1–v3 draft returned `DONE` although
  `change start` then refused it; it now returns the draft repair with the
  supported formats.
- A review policy with no named reviewer and `fallbackReviewers:
  ["main-session"]` (the fix the missing-CLI error recommends) now reviews in
  the main session. Before, validation accepted it but `advance` repeated a
  "without a recorded configured reviewer failure" repair forever. A named,
  installed reviewer still runs first; the main session is reached only after
  its recorded failure.
- Blocker or major findings from a human review now must be closed. The next
  review, human or AI, full or delta, carries them as `closureFindings` and
  must list them in `verifiedFindingIds` (or fail with a blocker or major
  finding for what remains). Before, closure was owed only to AI findings, so
  a later review could pass without checking the human blocker, and a
  deterministic repair closure could pass over it. AI-only review chains are
  unchanged.
- A review receipt whose finding counts were edited after it was recorded
  (for example `review.findings.verified` raised to 99) no longer reads valid:
  the counts must match the finding rows and verified IDs the dispatched
  attempt binds, as they always do when the harness records the receipt.
- After the harness rebuilt a corrupt review attempt chain, every later
  review dispatch, a human review included, failed with "a completed AI
  response has no matching recorded receipt". The rebuilt placeholders carry
  no response, so they no longer count as one that owes a receipt.
- Hooks now work for a project reached through a symlinked path (macOS
  `/tmp`, a symlinked home directory). Node entry points compared the
  logical script path against their resolved module URL, so the secrets guard
  refused secret reads instead of showing a redacted copy, and the
  detached-authority, shell-route, and dev-terminal hooks silently did nothing.
- An AI review whose cheaper first round (fast or standard model) was
  interrupted while its receipt was recorded now recovers instead of failing
  "configured review result integrity or reviewer provenance does not match";
  recovery compares against the reviewer the request was dispatched to.
  `authority abort` now refuses a request whose AI result completed without a
  receipt, which previously blocked every later review of the change.
- A harness command run inside one project no longer changes another project
  pinned by the host session's `CLAUDE_FOUNDATION_PROJECT` (the Pi adapter
  exports it to every shell). The runtime and CLI refuse with a clear message
  unless the cwd or the runtime belongs to the pinned project or its sandbox;
  `--project` still selects a project. Shell suites run alone also drop the
  host session's project, identity, and guardrail variables.
- `skill-creator` helper scripts (`run_eval.py`, `run_loop.py`,
  `improve_description.py`, `package_skill.py`) run by path as well as with
  `python -m`, `package_skill.py` prints its real location in usage text, and
  `quick_validate.py` names the missing PyYAML dependency instead of a
  traceback. `ui-ux-pro-max` shows `search.py` relative to the skill's own
  directory instead of a `skills/...` path that did not exist in installed
  projects.

## [3.7.0] - 2026-11-10

### Added

- `cloop` command. Homebrew installs `cloop` as the short command next to
  `claude-foundation`, and the tap resolves `brew install cloop`. Both names
  run the same program; agents, permission allowlists, runtime routes, and the
  `.foundation/bin/claude-foundation` shim keep the original name.
- Principles page and SEO metadata. The docs gain a Principles page (English
  and Thai) naming Proof-Driven Development and seven related principles; the
  landing page gains canonical, social, and structured metadata plus
  `robots.txt`.

### Changed

- Project home moved to `https://github.com/hashtagf/changeloop` and the site to
  `https://changeloop.ai`. The update advisory reads releases from the new
  repository, and the release workflow rewrites the formula's full source URL.
  Installed state paths and file names are unchanged.

## [3.6.11] - 2026-11-09

### Added

- Prototype-bound visual check. `prototypeSelection` takes `covers` (requirement
  keys) and `mode` (`strict` by default, or `advisory`); the compiler copies the
  prototype into the packet so spec approval binds it. Build tasks for bound
  requirements open it as read-only context. In `strict` mode Prove requires the
  new `visual` capability: an agent reviewer compares the project's screenshots
  with the prototype and lists each difference. Blocker and major differences
  get two repair rounds; what remains is asked once when every other gate is
  done (repair more, accept with a reason, or amend), and accepted differences
  are shown as accepted by the user, never as a pass. A packet prototype copy
  that is edited or missing keeps its check: `visual` stays required and
  reports the drift with its recovery instead of silently dropping out. A
  strict binding with no claims or with unknown claims binds every claim instead.

### Changed

- Docs no longer say a `prototype` skill writes the approval page. It is written
  by hand, by the agent when asked or by the user; the page contract in
  `WORKFLOW.md` and the harness `package` data are unchanged.

### Fixed

- Several visual providers failing in the same Prove pass now get one repair
  round and one batch; the second provider is no longer recorded as drift
  before it was ever repaired.
- A visual repair the agent declines (for example, one the agreement forbids)
  no longer reissues the same batch forever. Resuming without editing records
  visual drift at once, and the user decides.
- A draft folder's `execution.yaml` (JSON, like the packet's) is read as the
  draft's provider wiring, so browser and visual providers can be wired before
  `change start`. A browser provider without `inputMode` now names the provider,
  the accepted values, and where to set it; a draft `execution` without
  `version: 1` names the required form.
- A sandbox created after another change landed no longer loops on a landed
  conflict. The carry now records where the sandbox copy started
  (`landedCarriedFrom`); while the target still holds those landed bytes, the
  change's own edits next to the landed lines are not merged with the landed
  edit again, and Land accepts the path. A target that moved since the carry is
  replayed as before.

## [3.6.10] - 2026-11-02

### Removed

- The `prototype` skill. It did not work in practice. Installed consumers lose
  `.claude/skills/prototype/` on upgrade through the install manifest. The
  harness approval-data command and drift checks are unchanged, so the approval
  page is no longer written by any skill until a replacement ships.

## [3.6.9] - 2026-10-31

### Changed

- The approval page is now written by the `prototype` skill, not the harness.
  `claude-foundation package <change>` prints the change's data as JSON (risk
  with reasons, proof labels, role lanes, scratch lines, required sections, the
  surfaces the page must show and which the prototype declares covered, and
  drift and facts-digest status) and writes no file; `change start` and
  `advance` no longer write `.foundation/packages/`. The approval question names
  the page at `.foundation/previews/<change>/prototype.html`, or gives the
  summary as text when there is none. The harness HTML renderer, the A-G
  decision cards, and their tests are removed; `vendor/mermaid.min.js` stays.
- A `prototype` example may declare `covers`; a key outside the change's surfaces
  is an intake `EDIT`. All 26 work types have prototype surfaces, and a test fails
  when a work type is added without them.

### Added

- Advisory drift warnings: the harness records the page's digest and a facts
  digest at start, revise, and amend, and warns (never blocks) when the page was
  edited after the recorded revision or lacks the current facts digest.
- `prototype` skill guidance for all 26 work types, the page contract, design
  tokens and a design canvas when the host has one, and keeping the change in
  step with page edits.

### Fixed

- `run-all.sh` no longer kills the installer suite at the default 300 seconds on
  a loaded CI runner: `installer smoke` now has the same ten-minute watchdog as
  the other long suites. A suite the watchdog does kill always counts as failed
  and is reported as `(timed out after Ns)` in the failure list and tail header,
  instead of leaving its last assertions to look like a bug in the code under
  test.
- `harness contracts (topology planning)` now has a twenty-minute watchdog
  (other long suites keep ten): it takes about 100 seconds alone but made only
  110 of its 163 assertions in 600 seconds on the macOS CI runner, so both
  release gates killed it.
- `package` lists each preview with its kept artifact (only when the file stays
  inside the change's preview folder).
- A child-only Land (no writable root) of a change amended during Build now
  replaces the root packet with the sandbox packet before archive instead of
  merging only task checkboxes, so the archive and synced specs carry the
  amended tasks, requirements, and amendment history.
- `advance` settles a harness-issued session lease whose graph or contract
  moved since it was issued (an amendment reopened or reshaped tasks) before
  dispatching: a lease whose task now waits on a pending dependency is parked
  (resources released, index and write baseline kept for the re-issued lease),
  any other is renewed in place. A reopened dependency no longer waits on a
  resource its dependent's stale lease holds while that dependent waits on it.

- A sandbox sync whose own clean replay of uncommitted work changes the
  change's diff identity (landed replay or carried target edit, no conflict
  left, no base move in the same sync) records the identity before and after
  as a bridge. Review and acceptance receipts rebind across recorded bridges,
  so a stacked change no longer spends an AI review wave on work an earlier
  change landed; an author edit still expires the verdict, and a moved base
  keeps its expire-and-release contract.
- The shipped `permissions.allow` adds read-only exploration rules (`find`,
  `grep`, `ls`, `head`, `wc`, the `rtk ls`/`grep` forms, and
  `git status`/`diff`/`log`/`show`) so a headless agent reads code without a
  prompt. `cat` gets no rule because a prefix rule would also pre-allow
  `cat > file`; no rule grants a write, a delete, or state-moving Git.

- Land of a stacked change accepts a file the harness's own sandbox sync merged
  cleanly with landed work while neither side changed since, in the root
  workspace and in repository sandboxes, instead of re-merging and refusing it
  as an overwrite. A conflict the sync left on the current bytes is returned
  with its `sandbox sync --resolve` route (`REPAIR_SYNC_CONFLICT`) rather than
  a bare refusal, and a target edited after the sync routes to the sync again.
- A sandbox sync that invalidates proof also removes the proof-advance
  checkpoint, so `advance --through proven` runs proof again instead of
  reporting current proof while `--through archived` refuses the building
  lifecycle.

- User authority now binds the agreement's content, not the revision counter.
  A grounding reopen, the validate that re-locks it, a sandbox sync, or an
  authority grant no longer voids the spec approval, its lanes, revision-bound
  waivers, the compiled draft, or task leases when the packet bytes are
  unchanged; each carry leaves an `approvalCarries` audit row.
- `authority extend-review` no longer changes the contract fingerprint, so the
  wave the user granted runs instead of returning `CONTRACT_DECISION_REQUIRED`.
- A semantic amendment records the identity of the packet it left and a
  snapshot under `.foundation/agreement-amended/`; `advance --approve-spec`
  and every later gate recognise that packet as the agreement after bookkeeping
  bumps instead of restoring the stale target packet over it. A hand edit after
  the amendment is restored from the amended text, and the restore notice names
  the files it put back.

## [3.6.8] - 2026-10-25

### Added

- Work types `data-fix` (`dataFix`), `security` (`threatModel` + `hardening`) and
  `cicd` (`pipelinePlan`, inferred from workflow and pipeline paths), each with
  required sections. `ml` evaluation, experiment guardrails/stop rules and infra
  `costDelta` are now required instead of advised.
- High and Critical drafts must say how to undo them (`scratch.undo` or an
  existing rollback field). Every new required field accepts `none: <reason>` or
  `unknown: <reason>`, so no gate is a dead end; rules apply only to drafts
  being started or revised.
- Decision-first approval page: type cards with the checklist, diagrams and the
  prototype placed on the card they explain, a quiet status line in place of the
  decision section, and a risk meter coloured by level.
- `change start --template` carries test-adequacy guidance (one scenario per
  stated rule, with its failure and boundary cases).
- Benchmark aggregate reports `skillToolCalls`, `skillRuns` and `skillsLoaded`
  per scenario.

### Fixed

- The design document's file tree and derived file map group paths by
  repository and mark a file missing at its own repository's base as an addition
  (`+`); a repository whose root is unknown stays `~`. Single-repository output
  is unchanged.
- Context budgets: `change.md` returns to its 250-word limit by moving `scratch`
  and approval-question detail into the Change workflow reference, and the
  large-change fixture declares the required `scratch` block.

## [3.6.7] - 2026-10-21

### Added

- `claude-foundation current` prints the one active change. `advance`,
  `packet`, `metrics`, `feedback`, `package`, `change audit`, `authority status`,
  `handoff status` and `evidence detect|doctor` may omit `<change>` when exactly
  one change is active; destructive or Land-authority forms still need the id.
- Gemini CLI host row and guidance file; the OpenCode plugin exports
  `FOUNDATION_SESSION_ID`. The main-session identity variables are documented in
  `EVIDENCE.md`.
- Reviewers accept `auth: "skip"`, and the Codex login probe is skipped when an
  API key or non-OpenAI `model_provider` is configured.

### Changed

- A reviewer whose CLI is not installed is recorded as an infrastructure failure,
  so the `main-session` fallback is reachable instead of stalling the review gate.
- Blocked review results carry a concrete `next.command` instead of placeholders.
- `install.sh` no longer ships `.claude/harness/tests` or `.claude/harness/fixtures`
  to consumers (a root `node --test` ran the harness's own tests); upgrades remove
  copies a previous release recorded.
- `evidence` detection reports a project with no `scripts.test` instead of staying
  silent; `change.json` `workType`/`apiContracts` errors include a valid example.
- `/dev` no longer runs a separate Prove step after Build reaches `proven`.

## [3.6.6] - 2026-10-19

### Added

- **Approval package, pre-Build preview, and role lanes.** `package <change>`
  writes a read-only HTML package for approvers before Build:
  - The change is routed by intent, 28 technical domains, and risk level, all
    taken from the existing `workType` and `riskSignals`.
  - The package shows proof and preview labels, Mermaid diagrams (vendored
    mermaid 11.4.1, with a text fallback), and suggested previews.
  - The page text follows the draft's language.

  `preview <change>` runs one provider in `.foundation/previews`. Its receipts
  never satisfy Prove or Land, and an external provider needs a per-run
  `--decision-ref`.

  Opt-in `approval.roles` lanes require per-role approval with `--role`. Every
  carried revision or amendment reroutes the lanes.

  Drafts gain optional `scratch` (get/asIs/toBe/ifFail) and typed `examples`.
  The package shows a plain-language summary and the examples before Build,
  and the real result beside each example after Prove. `change start` prints a
  non-blocking `NOTE: scratch` when a medium- or high-impact draft has no
  examples, target number, or affected count.

  Runtime API is now 42.

### Fixed

- **Build reinstalls dependencies after a manifest or lockfile edit.**
  - Problem: setup ran only when the sandbox was created. After a Build edited
    `package.json` or a lockfile, checks ran against stale `node_modules`. In
    the paid dependency-upgrade scenario, the guard then refused the agent's
    relink, and the Build stopped to ask the user.
  - Fix: setup now records a digest of the manifest and lockfiles. Every
    `exec`, task check, and proof run reruns the same setup when that digest
    changes.
  - The refusal for borrowing the checkout's dependencies now names a manifest
    or lockfile edit as the route, not a `foundation.json` edit.
- **A process lock is never taken from a live holder during dead-holder
  recovery.**
  - Problem: a contender could read a holder's descriptor, then see that pid
    dead after the holder had already released and a third process had
    acquired. It then deleted the live lock and let two writers in.
  - Fix: recovery now removes only the descriptor it judged dead.
- **A derived outcome is no longer refused as a placeholder.**
  - Problem: when a requirement had no `outcome`, the harness copied the
    first scenario's `then`. Text like `<the path given>` in that sentence
    then failed the placeholder check, and the agent was asked to repair a
    field it never wrote.
  - Fix: the derived outcome now skips placeholder-shaped text, falling back
    to the requirement clause. Outcomes the author writes are still checked.
- **An unnamed `modified` requirement finds the canonical one it means.**
  - When a `modified` requirement names no `requirement`, the harness now
    matches a restated description, the key's slug (`loyalty-tiers` →
    "Loyalty tiers"), or the capability's only requirement.
  - If nothing matches, the repair lists the requirement names to choose from.
  - Paid regression-fix runs had repaired the draft up to three times for
    this.
- **`--through` without `--approve-spec` names the call that works.**
  - The refusal now prints the full command for when the user approved the
    spec, and it still approves nothing.
  - `change.md` step 3 and the template's `save` text now put the approval
    flags on the same `change start` call.
- **The start line names the review an input-domain change will get.** Risk
  signals are now stored before the change is resolved. Previously the
  `review:` line printed "not required" for these changes even though Prove
  then ran a medium-tier review.
- **Preview and package work on real projects.**
  - `preview` runs before Build while the workspace is still the target. It
    refuses once a Build sandbox exists, and it rejects path-like provider
    names.
  - `package` warns instead of exiting on invalid evidence wiring. It now shows
    the agreement content under each artifact and each preview's status,
    output, and artifact.

### Changed

- **Only user decisions stop work before Land; Land is the single hard gate.**
  `WORKFLOW.md` gains a *Blocking policy* section listing the only pre-Land
  stops (spec approval, product meaning, acceptance, waivers, exhausted review,
  Land and external side effects, budget, and causes only the user can clear).
  Land now refuses without a current passing proof and a still-valid spec
  approval; the unproven and risk-accepted Land routes are gone, and
  `land advance` is only an alias of `advance <change> --through archived`.
  Prove records protected-path edits and sandbox deletions and Land lists them
  instead of refusing them. The third unchanged recovery round returns a
  `REPAIR` to its original agent or harness owner instead of a user question,
  and a shared `[resources:]` token another change holds is a harness
  `WAIT_RESOURCE`. A new `blocking policy` suite enforces the rule.

## [3.6.5] - 2026-10-17

### Fixed

- **Faster small changes.** The start template recommended the `input-domain`
  risk for almost any task, so small changes got an AI review and repeated
  draft repairs. It now recommends `input-domain` only when values from
  outside the program (an HTTP request, uploaded file, CLI argument or message
  payload) must be validated or rejected. It also lists the coverage rows each
  risk requires, in the format the check expects. In a six-scenario test this
  cut time by 30% and cost by 14% with the same results. Review rules are
  unchanged.
- **Regression fixes cover nearby boundaries.** A change that declares
  `fixes` must now also cover the input boundaries next to the reported one,
  so a fix for one threshold is checked at the analogous thresholds too. This
  adds no review.

## [3.6.4] - 2026-10-17

### Added

- **Fuller change documents.** A change can now carry a complete dev document:
  a `change.json` folder with readable `proposal.md` and `design.md`, whose
  required sections follow the kind of work (for example, a migration needs a
  rollout plan). `change start --template` starts from this format. Older
  JSON drafts still work.
- **Checks for risky work.** When a change declares a risk such as access
  control, money handling or a performance target, it must also show matching
  evidence (allow/deny tests, a benchmark, a reproduced bug) before it can be
  proven. Changes that declare no risk behave as before.
- **Investigations carry over.** Requirements and decisions found in
  `/investigate` are kept and handed to Change in detail, so they are not lost
  between sessions.
- **Proof progress.** Prove shows which checks are running and skips work that
  the base run already covers.
- **Evidence for more work types.** Performance, async, integration and
  deprecation work now ask for evidence that fits them, including a new
  concurrency check.

### Changed

- **Less review for ordinary work.** The kind of work alone (for example "api")
  no longer raises the AI review to the high tier; real risk signals still do.
- **Agents pick skills themselves.** Build no longer lists skills to load.
  Skill descriptions now name the spec terms (`workType`, `riskSignals`,
  requirements, scenarios) that should lead an agent to them. No hooks force a
  skill.

### Fixed

- **New dependencies work after Land.** When a change adds or updates packages
  (`package.json` or a lockfile), Land now installs them in your project with
  the same command the sandbox used, so `npm test` and similar commands work
  right away. If the install fails, Land is kept and the command to run is
  shown. Set `sandbox.installDependencies: false` to turn this off.
- **Correct task list after multi-repository Land.** A change that edits only
  child repositories (for example backend, SDK and web, without the root) now
  archives with its finished tasks checked. Before, the archived `tasks.md`
  showed every task unfinished.
- **Faster first draft.** New changes no longer spend an extra repair round
  filling in defaults.
- **Fewer stuck changes.** Prove and Land no longer stop for stacked changes,
  for a review that used up its rounds, or for repository-scoped changes after
  an amendment or waiver. Overlapping `advance` runs no longer report a false
  "no progress" or lock problem.
- **Clearer errors.** A test-provider timeout now names the provider, and
  provider settings no longer leak between test suites.
- `go test -json` results are counted, `addTasks` works for existing
  requirements, and landed specs are trimmed.

## [3.6.3] - 2026-10-11

### Added

- A pinned, portable `ux-ui-principles` skill from hashtagf/skills with
  experience, accessibility, interaction, and visual guides, a 40-layout
  blueprint library, and recorded upstream provenance.

### Changed

- Routed experience decisions and usability reviews to `ux-ui-principles`,
  searchable design intelligence to `ui-ux-pro-max`, settled visual work to
  `frontend-design`, and shared tokens/components to `tailwind-design-system`.
  Detailed UX guidance loads selectively within the existing context budget.

### Removed

- The shipped `gridgeist` skill and its style assets. Upgrades remove its
  previously managed files while preserving consumer-owned notes and skills.

### Fixed

- Linked contents for long skill references and corrected hexagonal architecture
  guidance and stale references, with deterministic catalog regressions.
- Normalized imported layout file endings for clean whitespace checks.

### Known limitations

- The maintainer explicitly authorized artifact publication after reviewing the
  candidate's 9/10 scenario checkpoint. Tracker remains at `proven`, failing
  `CASE_TESTS_EXIST` at 32/33; its oracle-repair continuation made no edits.
  This publication exception does not turn failed evidence into a pass or
  establish production assurance. [Checkpoint report](docs/reports/scenario-checkpoint-v3.6.3-2026-10-11.md).
- The benchmark's merged-session scorecard retains only the final session cost.
  The retained audit sums all session envelopes, including repairs, to
  US$4.6064739 across eleven attempts. A tiny-feature spec-approval stop and
  its successful selective retry are both retained; no stable speedup is claimed.

## [3.6.2] - 2026-10-08

### Added

- Four shipped skills for change-impact analysis, performance investigation,
  skill evaluation, and read-only skill-suite auditing. A pinned pstack concept
  map records coverage of its 58 skills without importing its runtime or hooks.
- Operational guides for tracing code and historical rationale, scoped recall,
  comparing options, preserving intent during cleanup, repairing CI and review
  findings, and creating and maintaining real-surface verification drivers.

### Changed

- Refined routing descriptions across the existing skill catalog and integrated
  practical principles into their owning skills. Detailed guides load on demand
  within the existing context budgets.
- Aligned authoring, planning, refactoring, debugging, proof, reporting, and Git
  instructions with Change Loop ownership: OpenSpec remains the agreement,
  the harness owns proof and recovery, and Git/PR actions retain separate user
  authority. Instructions no longer impose competing ledgers, mandatory agent
  fanout, automatic commits, or proof bypasses.

### Fixed

- Evaluation helpers preserve unavailable measurements as unknown, retain real
  zero values, use observed token usage instead of output characters, report
  actual run counts, and compare matched candidate/baseline runs.
- Description optimization selects on training results and evaluates held-out
  cases once after selection. Missing execution results and runner failures
  cannot produce passing negative cases or select a description.
- Benchmark reports display unknown measurements faithfully. Portable catalog
  auditing resolves linked skills' references correctly and rejects directory
  references and symlinks into unshipped state.

## [3.6.1] - 2026-10-08

### Fixed

- A proven change can accept added or revised requirements until Land starts.
  A successful amendment returns it to Build, retains completed work and
  unaffected valid evidence, and requires a new proof for the amended agreement.
  Rejected amendments restore the prior state; amendments remain blocked during
  Land and applied or archive recovery.
- User-facing summaries and approval requests now describe visible product
  changes in the user's language. Agent guidance keeps approval commands,
  internal identifiers, skill names, and design jargon out of routine replies,
  includes a natural Thai approval example, and explains verification limits
  and actionable warnings in ordinary words.

## [3.6.0] - 2026-10-08

**v3.6.0 at a glance.** Behavior changes you will notice:

- Wall time: rapid changes target at most 1.5x, standard changes at most 1.8x
  the same task without the harness (advisory time gate, lane-aware).
- Medium-risk Prove review now runs its first round on the faster `standard`
  model class by default; pin the old behavior with
  `review.modelByTier.medium: "configured"`. High risk is unchanged.
- Every change opens with a rendered header, scope, acceptance traceability
  table, and definition of done; tasks live only in `tasks.md`. Existing
  changes keep their older layout and still read.
- Multi-repository and submodule work, copy-mode isolation, and the rapid
  fast path are fixed or faster; Prove now requires new tests to fail on the
  original code.
- Data-loss fix: resolving a Land conflict can no longer silently discard work
  that already landed (`resolutionKeepsLanded`).
- A shipped `shell-route-guard` hook redirects shell shapes that would stop on
  a host permission prompt; packet byte budgets are raised
  (20/20/24/32 KiB) and migrated on install.

### Added

- Every change's `proposal.md` now opens with a harness-rendered header (change
  id, lane and why, owner or `unassigned`, created date, status pointer), a
  Scope (in scope, and out of scope derived from the task `paths` allow-list,
  unselected repositories, or authored `nonGoals`), an acceptance traceability
  table (requirement, scenario claim and kind, task, evidence, test files; ids
  and paths only), and a definition of done generated from the enforced
  policy. New optional draft key `successMeasure` (one line); `change start`
  prints one advisory coverage NOTE and never adds an EDIT. Authors write
  nothing extra and no command changes.


- New shipped Bash PreToolUse hook `shell-route-guard.sh` refuses shell shapes
  the host would stop on a permission prompt anyway, and the reason gives the
  exact command to run instead, so an unattended agent can correct in one step:
  `cd <dir> && git …` becomes `git -C <dir> …`. A direct test run (`npm test`,
  `node --test`, `pytest`, `go test`, …, optionally piped to `tail`/`head`)
  while a change is in Build becomes `claude-foundation exec <change> [--repo
  <id>] -- <command>`. A matching Bash allow rule, `bypassPermissions`, or a
  command the hook cannot parse passes through. `FOUNDATION_GUARDRAIL_MODE=audit`
  turns the refusal into advice, and `off` disables it. The installer adds the
  hook to existing settings.

- A draft-validation `EDIT` from `change start`, `change revise`, or `change
  amend` now carries an `instruction`: apply every fix with the Edit tool on the
  pre-allowed `.foundation/drafts/**` file, never a python, `node -e`, `sed -i`,
  `jq`, or heredoc rewrite, which the host refuses as permission prompts.
  `/change` names the same route. The session digest adds one `Agent shell:`
  line naming the refused shell shapes (`cd` chains, `$VAR`/`$(…)`, braces,
  heredocs, `sed -i`, scripts) and, when `openspec/repositories.yaml` declares
  an `allowOutsideRoot` sibling, names it as outside the working directory so
  Change grounds it from in-root sources and reads it in its Build repository
  sandbox. No permission rule is widened.

- Build `EDIT` tasks carry a `checkCommand`: the task's verify wrapped as
  `claude-foundation exec <change> --task <id> -- <verify>` (`sh -c` when the
  text needs a shell). The already-allowed CLI rule covers it, so running a
  focused check no longer stops on a host approval prompt for `node --test`,
  `python3 -m unittest`, or a piped form. The installer also seeds
  `Edit(/.foundation/drafts/**)` for the Change draft; upgrades append it after
  existing rules.

- `change start --template` now leads with a `save` field: write the draft with
  the Write tool to `.foundation/drafts/<id>.json` (pre-allowed), not a shell
  heredoc, which the host refuses as expansion obfuscation. `change amend
  --template` (`.foundation/drafts/<change>-amendment.json`) and `investigate
  --template` (`openspec/investigations/<id>.json`) lead with the same field and
  name the command that reads the file. The installer also seeds
  `Edit(/openspec/investigations/**)`, appended after existing rules on upgrade,
  so saving an investigation record never prompts. `/change` names the
  same route, and the installer's headless hint grants the full seeded
  allowlist instead of only the CLI rule.
- `exec <change> --repo <id>` or `--task <id>` runs a command in that
  repository's sandbox. Without either, `exec` uses the caller's directory
  (mapped into the matching sandbox), then the repository all pending tasks
  share, then the shared sandbox, never the main checkout; an unknown or blank
  repository or task is refused with the known names.
- `foundation.json` `deliver.commitSubject` and `deliver.branchPattern` set the
  Deliver commit subject and branch from `{changeId}`, `{title}`,
  `{commitType}`, `{prType}`, and `{ticket}` (the first `deliver.ticketPattern`
  match). Defaults keep `feat: <title>` and `change/<change-id>`. An invalid
  setting stops Deliver as a `delivery-policy` wait (`DELIVERY_NAMING_INVALID`)
  before any workspace, commit, or push exists.
- The configured reviewer may return advisory `specGaps`, reported as
  `reviewAdvisories.specGaps` on a reached `proven` or `archived` target; they
  never become findings or block.
- The installer prepares the pinned OpenSpec CLI project-locally when no
  compatible CLI resolves; without npm access it warns and still succeeds.
- Thai intents now trigger the same review, security, and migration routing as
  English. Thai terms such as ล็อกอิน, เข้าสู่ระบบ, รหัสผ่าน, สิทธิ์,
  โทเคนเข้าถึง, ชำระเงิน, จ่ายเงิน, ย้ายข้อมูล, ลบข้อมูล, ข้อมูลส่วนตัว, and
  ความปลอดภัย, plus common transliterations, match as substrings because Thai
  has no word spaces. Bare โทเคน stays out, like bare "token", because it also
  names model token budgets.
- `install.sh` appends a narrow `permissions.allow` list to the project's
  `.claude/settings.json` so the harness CLI and Build-workspace edits no
  longer prompt on every change: `Bash(claude-foundation *)`,
  `Bash(.foundation/bin/claude-foundation *)`,
  `Bash(node .claude/harness/foundation.mjs *)`,
  `Edit(/.foundation/sandboxes/**)`,
  `Edit(/.foundation/repository-sandboxes/**)`, and
  `Edit(/.foundation/drafts/**)` for the Change draft. The merge adds only
  missing rules after the user's own, keeps their order (it no longer sorts the list),
  and is idempotent. `--no-permission-allowlist` skips it; the Cursor,
  OpenCode, and Codex adapters pass the flag through.
- `change start`, `change revise`, and `change amend` accept
  `--approve-spec --decision-ref <ref> [--through build|proven|archived]`, so
  the call that applies the user's approving answer also records the approval
  (and may continue); a call that stops at an intake action approves nothing.
- Change inspection reports, in the first `EDIT` batch, a task `verify` that
  names a test file which neither exists nor falls inside any task's `paths`
  (also for an amendment's added or updated tasks), and an `apiContracts`
  error listed without a status or code. `AGREED` and `REVISED` list the
  design's open questions with the approval packet.

### Changed

- Document layout changed, existing changes still read. Each fact now has one
  home: the proposal no longer renders Plan, What changes, or Folder tree
  (tasks live in `tasks.md`; `design.md` renders the derived folder tree inside
  its File map and no Plan), a one-capability proposal omits the Capabilities
  table (Scope names the capability), and a rapid proposal omits default
  Impact lines (code surface, no security trigger). Six small rapid fixtures
  render in 14% fewer lines (203 vs 237) but 23% more bytes (6250 vs 5076)
  because the new blocks carry ids and policy text. Changes agreed earlier keep their old
  sections; pull-request narratives read either layout.
- Prove model review speed (W9-1, user decision). Paid w7 standard runs spent
  28-91 s of 65-100 s harness-active time in one `claude-opus` review. Medium-tier
  review now runs its first round on the faster `standard` model class by
  default (`standardModelId`, else `models.standard.family`, at the configured
  effort), a deliberate speed/depth trade-off. High tier, every delta/closure
  round, a medium change with a security or required-review trigger
  (`access-control`, `authorization-or-secrets`, `risk-semantics`,
  `risk-capability`, `covered-by-review:*`, `multi-repository-claim`, ...), and a
  declared review keep the configured model; a `standard` round escalates once
  to it on an unsure scenario like a `fast` one. `review.modelByTier` (`low` and
  `medium` to `fast|standard|configured`) overrides the defaults; `high` is
  rejected and an unknown class fails closed to the configured model. Tier
  assignment is unchanged, public commands are unchanged, and the receipt now
  records `review.reviewer.modelTier`.
- The review that `advance` runs beside the providers now overlaps the base-source
  test discrimination run too, and joins before any stop returns. In w7, three of
  four standard scenarios ran the review after Prove instead of beside it.
- Change reaches AGREED in one `change start` call. Paid w5 lab runs needed a
  second call in 5 of 10 scenarios (api-keys: four) for fields the harness
  can derive: standard-lane drafts were sent back for `why` (4/4), evidence
  capabilities for every requirement (5/5), and `failureMatrix` (3/4).
  Now the intent stands in for an absent `why`, omitted evidence capabilities
  default to `test` (`static-analysis` for docs/chore) in either lane unless
  the draft declares security triggers, and unclassified scenarios that state
  a rejection or error fill the failure matrix when no scenario is marked
  `kind: "failure"`. Authored values are never replaced; the proposal lists
  each filled value under "Derived by harness" and `change start` prints one
  NOTE. When an EDIT is unavoidable it now carries every issue: preflight
  checks such as an invalid `coupling` were hidden until the compiler issues
  were fixed, and the `riskSignals` and coverage messages name the valid
  values. Public commands and draft shapes are unchanged.
- Agent read surface and request count (W7-3): `/dev` reads only `change.md`
  up front (Build, Prove, and Land commands load for a failure, a non-`EDIT`
  action, or a Land boundary), and the draft template is no longer a required
  step. `change.md` tells the agent to put `--approve-spec --decision-ref
  <ref>` (plus `/dev`'s `--through`) on `change start` when the request approved
  the spec, so one call starts, approves, and reaches Build's first action.
  A single-task session `EDIT` now carries the same `instructions` recipe as a
  multi-task one. Rapid-lane instructions (AGENT + dev + change) shrink to 669
  words and the full `/dev` bundle from 1143 to 1122; a structural test guards
  the rapid read surface. `advance` records the furthest `--through` target
  requested (`requestedThrough`), and the `next:` routes of `changes`, the
  session digest, `validate`, `change resolve`, `change revise`, and the scope,
  grounding, and `exec` workspace errors continue toward it (never below
  `proven` once the spec is approved) instead of repeating `--through build`.
  Printed approval commands now say `--through proven`.

- Harness own time: a rapid change in a non-Git directory spent ~12 s of its
  ~27 s harness-active time in 1,626 `git rev-parse HEAD` processes (plus ~90
  failing `git ls-files`/`status` ones), ~7 s re-reading and re-parsing the
  runtime state, and ~4 s in five OpenSpec lints and three version probes. HEAD and "not a repository" are now read from the
  repository files (any layout the reader does not model still asks Git),
  settled state and file digests are reused while their identity is unchanged,
  OpenSpec version and strict-lint passes persist by content in
  `.foundation/cache/` (checkbox ticks and the checkout location are not
  lint inputs; every other byte is), and a Build task check whose `verify` is the
  provider's `sh -c` line is now reused by Prove, so the project suite runs once
  between Build and Prove. Measured on one tiny change: 249 -> 81 spawns and
  9.8 -> 5.2 s in a repository, 1,752 -> 5 spawns and 26.9 -> 6.4 s in a plain
  directory. No evidence, isolation, freshness, or Land guard changed.
- Packet budgets (user decision: raise the defaults so large work fits): task
  and review packets 8 KiB -> 20 KiB, repository 12 KiB -> 24 KiB, global
  16 KiB -> 32 KiB. A paid three-repository API-keys run (3 tasks, 10/4/20
  claims, ~22 changed paths) was blocked at `packet --task` (9,951 bytes) and
  `packet --phase build` (19,623 bytes); a deterministic replay measured task
  packets up to 11.7 KB, repository 14.3 KB, review 12.2 KB, and global
  18.0 KB, so the new defaults give about 1.5x headroom. The `2048..65536`
  hard ceiling, `foundation.json` overrides, and the largest-fields BLOCKED
  diagnostic are unchanged. The installer replaces only the exact former
  seeded defaults (`8192/8192/12288/16384`) and keeps tuned budgets.
- Rapid fast path: under `workflow.reviewPolicy: "risk-tiered"`, a low-tier
  `foundation-rapid` change that nothing asks to review (no declared or keyword
  security trigger, `--review`, `riskSignals`, review capability, or
  required/diversity trigger) no longer runs an AI review; the project's
  deterministic evidence proves it. `RESOLVED` prints
  `review: not required (rapid lane, low tier: deterministic evidence only)`
  and the review-assurance note is omitted. Standard changes, any higher tier,
  and capabilities inferred from the built diff keep review. Paid w4 runs spent
  18-24 s of each rapid Prove in review. The contract fingerprint keeps its
  pre-exemption review shape, so upgrading never re-verifies an in-flight
  change.
- `/dev` with Land authority passes `--through archived` to every `advance`,
  so a resume route never stops at `build` or `proven` first. Build no longer
  asks the agent to run each `checkCommand` before resuming (`advance` already
  runs every task check and returns failures with output), and `cd
  <workspace>` is needed only before a plain shell command. The `/dev`
  instruction bundle shrinks by three words.


- A security-static, resilience, compatibility, data-migration, or
  cross-repo-contract provider that only re-runs a test provider's command is
  never run or credited as passed. The required review covers it
  (`covered-by-review`, with `aliasOf`, in readiness, proof plan, and the
  proof): review is required and raised (high for security-static and the
  contract and data capabilities, at least medium for resilience), and Prove
  continues without a user decision. A waived review leaves it uncovered, and
  a real command in execution.yaml replaces the alias.
- Docs- or chore-only drafts default omitted evidence to `static-analysis`
  (exit-code command) instead of test discovery.
- Draft `riskSignals` are kept on the change: `access-control` makes review
  required and selects the high tier, and `input-domain` at least the medium
  tier.
- `change start --template` shows the `repositories` selection and per-task
  `repository` when the project declares repositories besides root.
  Compilation rejects a root task whose paths reach into a declared
  repository, repository-task paths written from the control root, unselected
  or undeclared task repositories, and verify commands that `cd` (or
  `-C`/`--prefix`/`--cwd`) outside the task repository or into another one.
- Amendments can withdraw unfinished tasks with `removeTasks`; completed or
  depended-on tasks and removals that would orphan a claim are refused unless
  dependencies and coverage move in the same amendment, and removed task IDs
  are never reused. A completed task's verify, paths, or `dependsOn` change
  only with `reopen: true` (`change amend … --verify <cmd> --reopen`), which
  unticks it so the harness verifies it again.
- Change inspection and start print an advisory when a verify runs `go test`
  without `-v`, whose default output Prove cannot count.
- Land merges a user's uncommitted target edit on lines the change did not
  touch into the sandbox copy itself (`target-edit-sync`, automatic) and
  proves again before Apply; only same-line edits remain a
  `target-edit-conflict`, which the agent merges into the sandbox copy.
- `advance <change> --undo-land --decision-ref <ref>` undoes an archived Land
  whose diff is still uncommitted: it restores the pre-Land bytes of code,
  synced specs, and the archived packet, retires the change, and keeps the
  landed bytes under `.foundation/recovery/land-undone/`. It refuses without
  writing if HEAD moved, a landed path is staged, or a landed path changed
  after Land. The Land journal now keeps its pre-Land backup and the
  pre-archive spec text so undo can restore them.
- `change revise <change> <patch.json> --merge` applies a partial draft over
  the draft the change was compiled from (keyed list merge, `null` deletes,
  `"$remove": true` drops); it refuses after an amendment and for changes
  started before this release.
- Refactor-, config-, docs-, chore-, and test-only changes no longer require a
  failure matrix, and a `bugfix` section no longer moves a low-risk draft to
  standard.
- Declared docs-only rapid changes (`workType: ["docs"]`, added requirements
  only) write no delta spec, so README wording never becomes a living
  requirement.
- `advance` envelopes carry optional `signals[]` (`{code, message}`) for
  restored agreement drift, budget warnings, archive recovery that found the
  change already archived, and settled interrupted applies; the stderr and
  stdout lines are unchanged.
- Causes only the user can clear are typed as `resource`, `credential`, or
  `network` (`decision.category`) and classified where the failure is raised:
  a full disk asks the user to free space instead of telling the agent to edit
  foundation.json, and a push rejected for credentials (403) is a new
  `remote-permission` cause. `deliver advance` asks the user for these; other
  provider failures stay a `WAIT` that names its condition and check command.
  A local `spawn ETIMEDOUT` is no longer reported as a network problem, and a
  reviewer login failure goes to the user.
- Repository-internal quality tooling that no workflow runs anymore is
  removed: coverage, CRAP, trend, debt, and refactoring-plan scripts; the
  runtime, examples, and website mutation configs and baselines; the
  semantic-mutant catalog; 32 `quality:*` / `test:mutation:*` npm scripts; and
  the root `vitest` devDependencies. The release gate keeps only the dashboard
  mutation run with coverage normalization and baseline delta. The
  `claude-foundation quality …` consumer feature is unchanged.
- Pull requests run only `workflow-tests` (`minimum-runtime` and
  `deterministic`). The `code-quality` and `mutation-nightly` workflows are
  removed: their coverage, CRAP, and mutation reports ran out of memory on
  every run and nothing consumed them. `release.yml` still requires fresh
  suite and dashboard mutation evidence before publishing.
- Removed unused repository files: the v2 HTML release notes, the
  unreferenced `examples/solar-system`, and this repository's own legacy
  `.workflow/` index. Consumer `.workflow/` migration is unchanged. Unrun test
  wrappers (`run-host-adapter`, `run-review-assurance`, `run-root-source-validation`,
  `run-feedback-diagnostics`), the ledger test for the removed `ledger-prune.sh`,
  and the retired `.workflow` e2e runner with its judge and prompts are removed.
- Investigate acknowledges discovered sources automatically and still hashes
  them for freshness; the `inspect-sources` round is gone. Facts and options
  must cite an inventoried source, and the report lists discoveries no fact
  cites. Open decisions derive `conclusion.status: needs-user-decision`, and a
  settled record with `changeIntent` concludes in one run; explicit statuses
  stay accepted. Repeated no-progress asks the user only when the repeated
  action was a user question; sandbox or discovery failures go to the harness
  and other stalls to the agent.
- Bare `change revise <change> <draft.json>` and `change amend <change>
  <amendment.json>` inspect in the same call: a missing or stale intake is
  re-inspected, `DONE` applies the edit, and any other action is printed and
  changes nothing. A separate `--inspect` call is no longer needed; every
  existing form keeps working.
- Land is always allowed for stacked changes. A change whose worktree
  branched before another change landed no longer needs that landed,
  uncommitted diff committed first. Land treats the earlier landed bytes, read
  from that change's verified apply journal, as part of the target. When this
  change touched the same file, Land stops with `landed-change-sync`, an
  automatic sync. The sync replays the landed edit into the sandbox copy with
  a 3-way `git merge-file`, proves again what that invalidated, and applies.
  Same-line edits go to the agent as a sync conflict. The agent merges them in
  the sandbox copy, and that edit, bound to the exact target and sandbox
  bytes, is the resolution. Earlier landed bytes are never offered for
  `--restore-target` or restored by it. They no longer appear as "changed
  outside the sandbox" notices or stops. Each change archives in Land order.
- Review follow-up delivery updates the existing pull request. A follow-up
  change that cites a PR another change delivered (its URL in the proposal or
  design) makes `deliver advance` build on that PR's current head, push a
  fast-forward to the same branch, and return `reached: pr-updated`. A closed
  or merged PR, a moved branch or base, or more than one cited delivery opens
  a new PR with a `followUp.notice` saying why.
- A natural request to open a PR ("เปิด PR ให้เลย", "open a PR"), or a yes to
  the guard's delivery question, now runs `deliver advance` as `/deliver`
  instead of turning it into a question.
- One authority rule for the user's chat words (`AGENT.md`, WORKFLOW.md
  "Authority from the user's words"). A reply such as "ลุยเลย", "ทำเลย",
  "ทำไปเลย", or "go ahead" to the spec or amendment question is approval and is
  recorded without asking again; "ทำจนจบ" up front also authorizes Land.
  Urgency alone ("ด่วน", "รีบ demo") and negated requests never authorize.
  Commit and push happen only through `/deliver` or the user's direct
  instruction, which removes the contradiction between `AGENT.md` and the
  git-workflow skill; Land never commits.
- During Build or Prove, `git commit` or `git push` from the main checkout no
  longer runs as an audited shell mutation. Unless the user's latest prompt
  asked for it, the phase guard replaces it with a question for the user
  (block mode refuses it); a yes reply lets the same command run. Commits
  inside the isolated workspace are unchanged.
- `advance` asks the user on the first observation of a cause only the user can
  clear (missing or expired credential or token, VPN/proxy/network denial, a
  reviewer CLI that is not logged in, a full disk, private registry
  authentication) with the fix and the resume command, instead of letting the
  agent resume unchanged three or four times.
- A harness-executed provider that failed and then passes on unchanged content
  is recorded as a flake (`status: fail`, `flake` evidence) and needs a repair;
  resuming unchanged no longer turns it into proof.
- The recovery ladder asks after three unchanged rounds (agent repair,
  `TRY_ALTERNATE_APPROACH`, then a decision with `repetition` evidence). A
  Build verify that keeps failing with identical output now counts, and budget
  windows that reopen three times without delivery progress return a
  `budget-no-progress` decision; changed output or content resets the count.
- No `advance` route hands the agent a lifecycle primitive: `proof run`,
  `proof advance`, `land check`, `land advance`, `sandbox sync|create`, and
  `evidence init` routes are rewritten to `advance <change> --through <target>`.
  An indeterminate provider run and an amended-agreement conflict are answered
  through `advance --decision` instead of `proof advance --retry-indeterminate`
  and `sandbox sync --resolve`.
- OpenSpec is required only from Prove onward: a missing CLI no longer stops or
  installs during Build; Prove prepares it with the existing handoff. From
  Prove on, the strict OpenSpec lint is required and an absent CLI fails
  closed instead of letting an unlinted agreement reach archive.
- A grounding readSet that cites an untracked `openspec/investigations/` record
  no longer blocks sandbox creation, and no portability refusal asks for a
  commit.
- Change produces a dev document that Build executes and a reviewer reads.
  A rapid proposal carries the compact summary, user flow, failure matrix,
  and authored descriptive sections. Tasks, dependencies, and verify commands
  live in `tasks.md`. A standard v4 change always writes `design.md`, adds the
  sections its work type needs, and derives the file map, folder tree, and
  test map from tasks. The harness infers `workType` from task paths; `why`
  supplies the lead and `summary` is optional. A standard v4 draft
  missing a section its work type needs (`failureMatrix`,
  `userFlow`, `uiStates`, `componentMap`, `apiContracts`, `dataModel`, and so
  on) gets a draft issue the agent repairs.
- Dev document fixes from dogfooding. Task paths absent from the main checkout
  show `+` in the design's folder tree (rooted at `.`) and `add` in the derived
  file map. Descriptive sections (`fileMap`, `failureMatrix`, `testMap`,
  `componentMap`, `userFlow`, `configContract`, `refactor`) no longer move a
  small low-risk draft to standard; the rapid proposal renders authored
  sections. Scope comes from the requirement outcome or statement, not the
  first scenario's `then`, and a code-shaped
  trigger names its scenario after the requirement. The derived test map
  lists scenario names and a Check column. Optional columns and API lines
  (Covers, Idempotency, Compatibility) render only when supplied. `design.md`
  states an inferred work type and reads flow, components, contracts,
  failures, file map, and test map; tasks live only in `tasks.md`.
  Repair messages say to declare
  `workType` to override. Inference treats `.tsx`/`.jsx` under routes as UI,
  matches `config.*` files, and treats test-, docs-, or manifest-only
  changes as light work. The template adds `workTypeExamples` and quoted
  flowchart labels.
- Mermaid flowchart node labels with an unquoted `(`, `)`, or `"` are a draft
  shape issue that names the quoted fix (`A["mean(values)"]`).
- A consumer's source inventory skips install-managed paths
  (`.claude/harness`, skills, rules, hooks, `WORKFLOW.md`, ...) unless a
  draft names one as a source.
- Low-risk fast-tier review runs at medium reasoning effort; the configured
  model and any escalation keep high effort.
- Change derives discovery coverage from the draft. A required dimension with
  no authored row becomes `covered` when draft content states it:
  `currentState`, `userStories`, requirements, scenario `kind`
  (`success`, `failure`, and the new `boundary`), `compatibility`, `nonGoals`,
  tasks with `verify` and evidence, `failureMatrix`, `apiContracts`,
  `dataModel`, `uiStates`, `jobContract`, and documented `integrations`. The
  proposal appendix marks these rows `covered (derived)` and names the source
  fields. Without backing content the dimension stays missing, an authored row
  always wins, and `needs-user-decision` rows are still asked. The template no
  longer asks for derivable rows. Draft v3 is unchanged.
- Each fact is written once. Without an authored `failureMatrix`, scenarios of
  `kind: "failure"` become its rows (an optional scenario `recovery` fills the
  recovery column), so the draft no longer has to repeat them. `why` now
  satisfies the dev document's lead; `summary` stays optional, and the template
  asks only for `why`.

### Fixed

- Closure review availability now compares the review provider's subject hash
  with the failed delta's subject, so a repaired provider is not incorrectly
  sent to the exhausted-review user gate by the global workspace hash.
- Prove overlaps configured review with the asynchronous base-source test
  check even when every executable provider reuses Build evidence. A failed
  base-source check also joins the reviewer before returning recovery.
- Base-source test discrimination recognizes plain `sh -c` runner commands
  emitted by compiled drafts and narrows them to changed test files when
  supported; shell expressions retain their full configured command. Its
  verdict cache binds the effective execution environment by digest.

- A configured review whose reviewer finished after the content it judged had
  changed (a provider writing tracked files beside the concurrent review, or an
  edit) could be recorded and rebound to the new bytes, because the post-review
  hash came from the process-local snapshot cache. The hash is now re-read from
  disk before recording; a superseded verdict is dropped (attempt closed as an
  error, request `aborted`, no receipt) and the current content is reviewed
  again. A readiness hash read from a stale cached snapshot also disabled the
  concurrent review for the single-process Build-to-Prove route; `advance`
  now re-derives it from the forced snapshot.
- `packet <change> --task <id>` for an already-completed task prints that
  task's read-only packet (`executionAuthority.status: "completed"`,
  `readOnly: true`) instead of `BLOCKED: unknown pending task`; `agents task`
  still dispatches only pending tasks and unknown ids still block.

- A writable sibling repository declared outside the root (`../sdk` with
  `allowOutsideRoot: true`) can own draft tasks again. `change start` no longer
  reports it as undeclared, and `change start --template` lists it, with
  `mode: "read"` on a read repository. A task that edits files in a read
  repository is now an agent repair at start. Build, Prove, and Land already
  handled siblings. An outside path needs only `allowOutsideRoot: true`; its
  `type` may stay `git` (the default) or be `external`, which behave the same.

- Isolated-copy sandboxes no longer lose a user's uncommitted target edit.
  Re-applying after an earlier Land holds every newly touched path to the
  copy's recorded baseline, including its executable bit, the same overwrite
  rule as worktrees and root re-delivery. A path the baseline does not record
  is treated as edited. A copy now keeps its base bytes in a content-addressed
  store under `.foundation/copy-base/`. With them, a clean target edit merges
  through the harness (`target-edit-sync`), `keep-target` and `--restore-target`
  work, and regenerated artifacts are restored. A copy sync conflict settles
  through `advance` only when a 3-way check proves the target's edit is in the
  merged copy; a changed copy alone, or a base that was never stored (large,
  binary, or already gone), stays a conflict.
- A semantic draft that omits or understates `impact`/`coupling` no longer
  defaults to the rapid lane. The harness derives them from the draft: tasks
  spanning two `services/`, `packages/`, `apps/`, `libs/`, or `modules/` roots,
  several repositories, integrations, or external operations are coupled;
  persistence paths (`*.sql`, `migrations/`, `db/`, `schema/`), API/async work
  types, and (without a declared `workType`) requirement text naming
  migrations, rollbacks, databases, APIs, endpoints, payloads, or event/message
  contracts are at least medium. A declaration never lowers the derived value;
  the proposal Impact section and the start `NOTE` name the reason, and the
  standard-lane `EDIT` says why the lane is standard. Small single-root
  features, bugfixes, refactors, and docs stay rapid. In the paid benchmark,
  a cross-service event contract, a migration rollback, and two JSON APIs
  compiled as rapid without `design.md`.

- A corrupt review attempt chain no longer stops with a
  `review-history-corrupt` user decision. The harness moves the chain aside as
  `review-attempts.corrupt-<stamp>`, rebuilds it, and reports a
  `review-history-recovered` signal. The rebuild never lowers the evidenced
  attempt count, reuses a verdict only when its whole chain verifies, and
  otherwise counts unverifiable attempts as spent AI waves, so the change
  continues through the ordinary review-exhausted route.
- Land reads each selected repository's target checkout before archiving. A
  repository whose target lacks the proven sandbox bytes, has work stranded in
  a shared-sandbox submodule placeholder, or is an uninitialized submodule
  stops with `LAND_PROJECTION_MISSING`; nothing is archived or deleted.
  Multi-repository Land re-delivers work committed or edited in a repository
  sandbox after an earlier delivery, and isolation refuses an uninitialized
  submodule instead of forking its superproject.
- Multi-repository Land also re-projects work the root sandbox gained after an
  earlier delivery (a repair, a follow-up, a resumed Land or Deliver) instead
  of stopping with `LAND_PROJECTION_MISSING`; a newly touched root path lands
  only while the target still holds its base content. A submodule pointer the
  root sandbox moved now stops Land before any write instead of being dropped
  silently: an agent repair (`ROOT_POINTER_MOVED`) for a selected repository,
  the user's `repository-pointer-change` decision for one the change does not
  select.
- Abandon and archive back up every unreachable sandbox commit
  (`commits.bundle`), the sandbox delta (`changes.patch`), and unlanded files
  to `.foundation/backups/<id>/<timestamp>/` before removing a sandbox.
  Archive keeps unlanded sandboxes, a sandbox that cannot be verified is never
  removed, and abandon prints each backup path. Re-abandoning a change id
  sets the earlier quarantine aside instead of deleting it.
- Submodule repositories use one location end to end. `advance` EDIT
  envelopes name each task's own `workspace` (a submodule task gets
  `.foundation/repository-sandboxes/<change>/<repo>`), add a `workspaces` map,
  and resolve `contextFiles` in the owning repository's sandbox. The phase
  guard treats writable repository sandboxes as in-workspace and redirects or
  refuses writes into the shared sandbox's empty copy of a selected
  repository; read-only repository sandboxes are not writable.
- Review findings named through root (`root/<submodule path>/<file>`) bind to
  the owning repository instead of exhausting the review request.
- A declared repository's directory or gitlink in the root workspace (missing,
  empty, or bumped) is no longer a root change, so there are no false "root
  changed outside task paths" repairs and no gitlink noise in root review.
- Prove no longer passes Build tasks without verification under the legacy
  review circuit. The circuit is the default for a `foundation.json` without a
  `workflow` block, and it used to mark every task node `legacy-policy`. Runtime
  state written before graph execution also used to pass as `legacy-upgrade`.
  Every task node now needs current task execution authority. A ticked task
  without that authority stops Prove and routes to `advance`, which re-verifies
  it by running its check. Review circuit defaults are unchanged.
- `land record` no longer switches a current multi-repository change into the
  legacy commit-based Land saga. It now accepts a child commit only for a
  transaction that the retired flow already started. For any other change it
  refuses and routes to `advance <change> --through archived`, because Land
  never commits.
- Git-ignored files are no change's content: under each selected repository's
  own ignore rules Land never compares, projects, or reports them as target
  edits or unlanded sandbox work. A tracked file stays content.
- `land check` runs Land's own pre-mutation preflight read-only, so it stops on
  the code Land would; `land advance` prints only the `advance --through
  archived` JSON envelope, on its first run as on every later one.
- A single-repository re-apply never overwrites a target edit: a path the
  earlier apply never wrote must still hold its base bytes and executable mode
  (or already the sandbox's), otherwise it takes the target-edit route.
- Abandon also quarantines the change's review requests and reports,
  instruction manifests, open attestation challenge, and delivery record, so a
  reused id starts with a fresh review budget and no inherited state. When an
  older abandon or a Land undo left such bookkeeping behind, creating a change
  with that id moves it into the newest retirement record.

[Unreleased]: https://github.com/hashtagf/changeloop/compare/v3.7.21...HEAD
[3.7.21]: https://github.com/hashtagf/changeloop/compare/v3.7.20...v3.7.21
[3.7.20]: https://github.com/hashtagf/changeloop/compare/v3.7.19...v3.7.20
[3.7.19]: https://github.com/hashtagf/changeloop/compare/v3.7.18...v3.7.19
[3.7.18]: https://github.com/hashtagf/changeloop/compare/v3.7.17...v3.7.18
[3.7.17]: https://github.com/hashtagf/changeloop/compare/v3.7.16...v3.7.17
[3.7.16]: https://github.com/hashtagf/changeloop/compare/v3.7.15...v3.7.16
[3.7.15]: https://github.com/hashtagf/changeloop/compare/v3.7.14...v3.7.15
[3.7.14]: https://github.com/hashtagf/changeloop/compare/v3.7.13...v3.7.14
[3.7.13]: https://github.com/hashtagf/changeloop/compare/v3.7.12...v3.7.13
[3.7.12]: https://github.com/hashtagf/changeloop/compare/v3.7.11...v3.7.12
[3.7.11]: https://github.com/hashtagf/changeloop/compare/v3.7.10...v3.7.11
[3.7.10]: https://github.com/hashtagf/changeloop/compare/v3.7.9...v3.7.10
[3.7.9]: https://github.com/hashtagf/changeloop/compare/v3.7.8...v3.7.9
[3.7.8]: https://github.com/hashtagf/changeloop/compare/v3.7.7...v3.7.8
[3.7.7]: https://github.com/hashtagf/changeloop/compare/v3.7.6...v3.7.7
[3.7.6]: https://github.com/hashtagf/changeloop/compare/v3.7.5...v3.7.6
[3.7.5]: https://github.com/hashtagf/changeloop/compare/v3.7.4...v3.7.5
[3.7.4]: https://github.com/hashtagf/changeloop/compare/v3.7.3...v3.7.4
[3.7.3]: https://github.com/hashtagf/changeloop/compare/v3.7.2...v3.7.3
[3.7.2]: https://github.com/hashtagf/changeloop/compare/v3.7.1...v3.7.2
[3.7.1]: https://github.com/hashtagf/changeloop/compare/v3.7.0...v3.7.1
[3.7.0]: https://github.com/hashtagf/changeloop/compare/v3.6.11...v3.7.0
[3.6.11]: https://github.com/Maximumsoft-Co-LTD/claude-foundation/compare/v3.6.10...v3.6.11
[3.6.10]: https://github.com/Maximumsoft-Co-LTD/claude-foundation/compare/v3.6.9...v3.6.10
[3.6.9]: https://github.com/Maximumsoft-Co-LTD/claude-foundation/compare/v3.6.8...v3.6.9
[3.6.8]: https://github.com/Maximumsoft-Co-LTD/claude-foundation/compare/v3.6.7...v3.6.8
[3.6.7]: https://github.com/Maximumsoft-Co-LTD/claude-foundation/compare/v3.6.6...v3.6.7
[3.6.6]: https://github.com/Maximumsoft-Co-LTD/claude-foundation/compare/v3.6.5...v3.6.6
[3.6.5]: https://github.com/Maximumsoft-Co-LTD/claude-foundation/compare/v3.6.4...v3.6.5
[3.6.4]: https://github.com/Maximumsoft-Co-LTD/claude-foundation/compare/v3.6.3...v3.6.4
[3.6.3]: https://github.com/Maximumsoft-Co-LTD/claude-foundation/compare/v3.6.2...v3.6.3
[3.6.2]: https://github.com/Maximumsoft-Co-LTD/claude-foundation/compare/v3.6.1...v3.6.2
[3.6.1]: https://github.com/Maximumsoft-Co-LTD/claude-foundation/compare/v3.6.0...v3.6.1
[3.6.0]: https://github.com/Maximumsoft-Co-LTD/claude-foundation/compare/v3.5.30...v3.6.0
