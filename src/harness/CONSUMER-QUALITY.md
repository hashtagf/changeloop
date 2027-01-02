# Consumer quality runtime reference

This guide ships inside every installed Change Loop harness. Consumer quality is opt-in,
project-tool-owned, multi-repository aware, and report-only by default.

## Operator flow

```bash
cloop quality discover [--change <id>]
cloop quality init [--change <id>]
cloop quality init --write [--ci github]
cloop quality doctor [--change <id>] [--enforce]
cloop quality run --change <id> [--enforce]
cloop quality report
```

Discovery is read-only. Initialization previews unless `--write`; it refuses to
overwrite config or workflows unless `--force`. The committed configuration is
`quality/foundation-quality.json`. Generated results live under
`.foundation/quality/results/`.

A provider may declare `"paths": ["backend/**"]` (repository-relative globs).
Inside a change, without `--full`, a lane whose paths match no changed file is
not run: it reports `pass` with assurance `not-affected`, is not required, and
writes no history. It counts as compensating evidence only while the lane's
latest recorded run passed. Without a change, or with `--full`, every lane
runs.

A lane that fails on a workspace (`workspaceDigest`) its history shows it
passed on runs once more: the code is the same, so the change did not cause
the difference. A passing rerun makes the lane `pass` with `flaky`
(`firstStatus`, `firstReason`, `rerunStatus`, `passedBeforeAt`) and appends a
row to `.foundation/quality/flaky.jsonl`; the failed first run stays in the
lane's history (`flaky: true`), so readiness still reports the lane as
unstable. A failing rerun stays `fail` with
`nondeterministic.passedAt`. A failure on a workspace the lane never passed on
runs once. Nothing is quarantined automatically.

A lane with paths that the change does touch is
reused rather than rerun when its latest recorded run is a full-assurance pass
by the same change and its input digest is unchanged: every repository file
matching `paths` (tracked or untracked, not ignored) with its content, plus the
lane key, command, affected command, cwd, and the repository's quality
configuration. For a lane that feeds a ratchet (a built-in adapter or a
`protocol`) the digest also covers the adapter version, baseline, quality
policy and exceptions, the change's base commit, and its changed files. It reports `pass` with assurance `reused` and `reusedFrom` (when
it passed), counts as compensating evidence, and writes no history. A failure,
a result from another change or from outside a change, a lane without paths,
`dependency-vulnerabilities` (its database changes without the files),
`--full` (the run before Land), and an uncomputable digest always run the lane.
A lane that reads files outside its `paths` must list them, or the repository
sets `"reuse": false` to turn reuse off. `doctor` suggests paths for a lane whose command names one directory
(`cd <dir> &&`, `make -C`, `npm`/`pnpm`/`yarn --prefix|--dir|-C`,
`go test ./<dir>/...`, `gradle -p`, `cargo --manifest-path`;
`provider-paths-suggested`) and warns when a lane judged by its exit code
(kind `command`, no `protocol`) swallows failure with `|| true`, `|| :`, or
`; exit 0` (`provider-swallows-failure`), and names a lane whose latest run
took longer than 120s (test) or 60s (other lanes) with the onboard skill's
`references/fast-checks.md` fixes (`provider-slow`). A lane averaging 60s or
more without `paths` is named too (`provider-unscoped`). Hints never fail the doctor.

A `node --test`, `tsx --test`, or `npx tsx --test` provider command gains
`--test-force-exit`, also after node options such as `--import tsx`. A lane
that runs tests (`test`, `crap`, `coverage`, `integration`) and whose output
shows its tests took less than half of the run records `lingering` in its
history; Prove names the lane in a `slow-check` signal that covers both causes,
a build or service start before the tests and a connection left open after
them, and readiness `tests-fast` does so for test lanes. Test time is read from
node:test, vitest, jest, Playwright, go test, pytest, cargo, RSpec, Maven
Surefire, PHPUnit, Pest, Dart/Flutter, and JUnit XML printed to the output. Gradle
prints no test time and the .NET 8 SDK can print one far too short, so those runs are
not judged.

## Toolchain packs

Languages are data. `runtime/quality/toolchain-packs.json` ships one pack per
language or tool: `id` (the profile name), `languages`, `extensions`,
`markers` (file names), `capabilities`, optional `commands` (per capability,
candidates `{ command, requires }` tried in order) and `durations` (time
patterns). Besides JS/TS, Go, Python, PHP, Bash, SQL, MongoDB, HTML and CSS,
it covers Dart/Flutter, Gradle, Maven, Rust, Ruby, Terraform, Helm, Dockerfile,
and Kubernetes (kustomize). Discovery proposes a pack command only when the
pack roots the repository (a marker, or for an extension-only pack a matching
file, at the top level), every `requires` file exists, and the executable is
installed or is an existing `./wrapper`; the language-specific discovery of
JS/TS, Go, Python, and PHP comes first.

A project adds a language, or replaces a shipped pack by `id`, in
`"toolchains": [ ... ]` of `quality/foundation-quality.json`; its repositories
then use the pack id as a profile, and `quality discover`/`init` use it. A
malformed pack fails the config, naming the field; a duration pattern needs a
capture group for the number or clock (`01:02.5`; a second group may name the unit). A project pack
replaces a shipped pack of the same id whole, durations included; its time
patterns are read for quality lanes (Prove reads the shipped ones). A pack
without markers or extensions is a profile named by hand, never detected.
Discovery stops, naming the cause, when the quality config cannot be read.

## Repositories without a test lane

Discovery counts the test files (`*.test.*`, `*.spec.*`, `_test.go`,
`test_*.py`, `*_test.py`, `*_spec.rb`, `*.cy.*`, `*Test(s).java|kt`,
`*Test.php`, `*_test.dart`, Rust `tests/*.rs`, files under `__tests__/`) of a
repository that has no test lane and reports `testFiles`; it is `null`, never
0, when the walk stops early or no detected language has known test files. With test files and no test script, a
JS/TS repository gets the runner it installed (`node_modules/.bin`: vitest,
jest, then playwright). Test commands named in a Makefile target, a CI
workflow (`.github/workflows`, `.gitlab-ci.yml`, `bitbucket-pipelines.yml`),
or a README code block become `proposals.test-commands` (`verified: false`,
at most ten); they never enter `providers`: onboarding offers them, the user
confirms one, and `quality run --capability test` proves it. With no test
file, `proposals.test-setup` names a runner to add through `/change`, and
readiness `tests` reports "the repository has no tests". `.vue`, `.svelte`,
and `.astro` count as JS/TS.

## Module lanes

A provider key is a capability (`test`) or a capability and a name
(`test:services/wallet`); `capability` on the provider overrides the prefix.
`cwd` (relative, inside the repository, without `..`) runs the lane in that
directory; a missing directory fails the lane. Each lane files its own result,
history, and baseline (the key with characters outside `A-Za-z0-9.-` as `_`).
Lanes of one capability together cover it for profiles, compensating
evidence, readiness, and `--capability`.

Discovery proposes `test:<dir>` and `static-analysis:<dir>` (with `cwd` and
`paths: ["<dir>/**"]`) for each directory below the root holding a language
marker, unless the root already has that lane from a marker of the same
language. A module inside another of the same language joins it; another
git repository is left out; at most 40 modules are proposed
(`modulesTruncated` counts the rest). `go test ./...` is proposed at the root
only with a root `go.mod` or `go.work`.

For JavaScript/TypeScript, discovery recognizes the canonical project-owned
`foundation:quality:crap` package script and the existing `quality:crap` alias.
The command must emit `foundation-crap-v1` at
`.foundation/quality/crap.json`. Without either script or an explicit provider,
CRAP remains unsupported and must be reported as not measured.

`--ci github` installs three templates under `.github/workflows/`: a
reusable/manual changed-code workflow, a four-shard nightly inventory, and a
full enforced release workflow. The consumer must add language setup and call
the reusable workflow from its own PR trigger.

## Protocols and identity

The installed schemas are:

- `runtime/contracts/quality-capabilities.schema.json`
- `runtime/contracts/crap-report.schema.json`
- `runtime/contracts/automated-mutation-report.schema.json`
- `runtime/contracts/consumer-quality-config.schema.json`

CRAP and automated-mutation reports bind repository ID, commit, workspace
digest, language, tool version, adapter version, and config digest. Baselines
with incompatible identity fail rather than being silently reused.

CRAP uses `complexity² × (1 − coverage/100)³ + complexity`. Change Loop owns the
calculation. Missing coverage must be `unmapped`; providers cannot supply a fake
score. New CRAP at or above 30 and baseline regression fail. Inside a change,
the coverage floor of its class and the complexity ceiling of 30 hold the
functions whose lines the change edited (`git diff -U0` against the sandbox
base) and new functions; an untouched function of an edited file below a floor
that did not regress is reported as `debt` (`cloop quality debt`) and does not
fail. `--full`, a copy sandbox, or an unreadable diff holds every function of
an edited file. A regression is a rise above
`max(policy.crap.regressionTolerance.points, percent of the baseline)`
(default 1 point, 10%) or any rise across `policy.crap.warning`. A function
whose id carries its line (`anonymous@83`) or repeats in a file (`map()`) is
paired with its baseline by order in the file, else by nearest line.

Mutation scoring counts only killed mutants as kills. Skipped, timeout, compile
error, runtime error, no coverage, and unavailable remain non-kills. Equivalent
mutants require an explicit reason or an approved narrow exception. Baseline
score comparisons are scoped to the current affected paths.

## Adapters and profiles

A provider is either `command` (the project command emits
`foundation-crap-v1` or `foundation-automated-mutation-v1` JSON on stdout or at
its `output` path) or `builtin` (a project command whose native reports a
normalizer converts). Report paths are repository-relative. Mutation declares
`tool` or `harness-sandbox` isolation.

Built-in normalizers: `javascript-istanbul`, `go-complexity-cover`,
`python-radon-coverage`, `php-clover`, `canonical-functions`, and
`generic-mutation-json`.

Profiles cover JavaScript/TypeScript, Go, Python, PHP, Bash, SQL, MongoDB, HTML,
CSS, and Sass. CRAP applies only where function complexity and coverage have a
meaningful mapping. Other surfaces use semantic, integration, migration,
browser, accessibility, compatibility, performance, resilience, or
state-identity controls.

## Findings ratchet

The `lint`, `type-check`, `file-size`, `module-boundaries`,
`workaround-comments`, `duplication`, and `nesting-depth` capabilities, the
codebase lanes (`data-domains`, `domain-invariants`, `api-contracts`,
`import-cycles`, `shared-sdk`, `feature-ownership`, `dead-code`,
`reference-implementations`, `function-size`, `cognitive-complexity`), and the
static lanes (`formatting`, `secret-scan`, `dependency-vulnerabilities`,
`security-scan`, `api-compatibility`) use `foundation-findings-v1`: findings keyed by file and rule (`file-size` carries
the line count). Existing findings are the baseline under
`quality/baselines/<repository>/<capability>-v1.json`; a new finding, a grown
tracked file, or a new file over `policy.findings.fileSizeCeiling` (default
1000) fails. Without a compatible baseline the lane passes with
`reduced` assurance and names `cloop quality baseline --write`; a changed
tool or configuration digest is never compared against the old baseline.

During a change's Build and Prove (`--change`, or `FOUNDATION_CHANGE_ID` as
`cloop exec` and Prove set it), `quality run`, `quality doctor`, and
`quality baseline` use the `quality/foundation-quality.json` and
`quality/baselines` of the change's sandbox, so a change that adds a lane or
moves a baseline is proven with it and its baselines land with it. Without a
change, once the sandbox is applied, or when the sandbox has no configuration,
they use the project root. Lane results stay under the root's `.foundation`.

Before the agent edits, each EDIT and REPAIR envelope carries
`qualityContext` for the files it hands over: the lanes this project
configures (CRAP debt and coverage floor, baselined findings and ceilings),
lessons enforced on those paths, recurring review findings, the architecture
layer, the declared `docs` of the features the file belongs to, and the
advisory risk level, cut to 1.5 KiB and 300 ms. A file the task
creates gets only the project's limits; a source that cannot be read is listed
as `unavailable`.

During Build, `quality run --change <id> --touched` is a report-only
self-check: it runs the findings lanes, CRAP, and the affected tests on the
change's files and records each lane's status. Prove reuses a lane that passed
with full assurance there when its inputs are unchanged (adapter version,
baseline, policy, and the files it measures): the lane shows assurance
`reused` and 0 ms. Before Prove, `advance` runs only the findings lanes of the change (seconds),
plus CRAP when the repository's `crap` lane shares coverage with a `test`
lane that declares `affected`, and returns one repair listing failures in
dependency order (types, lint, boundaries, size, nesting, copies, stopgaps,
tests, CRAP, mutation); the full gate still runs in Prove. Each
lane receives the paths the change touched in its repository, one per line,
in `FOUNDATION_QUALITY_CHANGED_FILES` (empty without a change), so a project
test script can choose the tests those paths affect. A `test` lane may
declare `affected`, the command (argv) that runs only those tests. Inside a
change (every Prove round, and `quality run --change` without `--full`) that
lane runs its `affected` command, so a repair round does not wait for the
whole suite. Before Land applies, `advance` runs the whole test lane once per
content and returns a repair naming the failing suites without applying
anything (`.foundation/logs/<change>/land-full-gate.json` records it); CI
still runs the full suite on every push. The affected result is filed under
its own lane key (`test:affected`), never as the full test lane's status or
history. A project that declares no `affected` keeps the full suite in every
Prove and has no extra gate.

A lane with `"schedule": "land"` (an expensive mutation or integration run)
is not run in Prove rounds: inside a change it reports assurance `deferred`,
and the same Land gate runs it once on the proven content, with the change's
scope, before anything is applied. Its failure, or a lane that could not run,
is a repair before Land. Without a change and with `--full` it runs as usual.

Light lanes run before heavy ones. A lane is heavy when its recorded runs
average 60s or more; a test lane never is, an unmeasured lane is not, and a
lane that reads a heavy lane's output waits with it. When an enforced run of
the whole change is already stopped by a light lane or its scope, heavy lanes
are not run on content the repair will change: they report `unavailable` with
assurance `postponed`, the stop names them, and they run once the light lanes
pass. Report mode, `--full`, a single lane, the Land gate, and a run without a
change never postpone.

Each such run appends one row to
`.foundation/logs/<change>/quality-rounds.jsonl`: the round number, its
`cause` (`first`, `base-moved`, `quality-config-changed`, `files-changed`,
`other-files-changed`, or `same-content`), the files that changed since the
round before, how that round ended, and each lane's time. It is local
telemetry and decides nothing.

A lane with `"after": "<lane>"` and `"standalone": [argv]` reads what that
lane produced in the same run (a CRAP lane reading the coverage the test lane
just wrote) and runs its own `command`; when that lane did not run its full
command in this run and pass (reused, skipped, deferred, its affected
variant, or failed), the `standalone` command produces the input instead, so
an old artifact is never read. `quality doctor` suggests `schedule: land` for
a lane that is costly and rarely catches anything, and `after` for a CRAP
lane that takes at least half as long as the test lane.

Built-in adapters: `eslint-json`, `tsc-text`, `ruff-json` (`ruff check
--output-format json`), `mypy-text`, `golangci-json` (golangci-lint v1 or v2
JSON), `go-vet-text` (`go vet ./... 2>&1`), `generic-findings-json` (read a
report file, or the command's stdout when the input path is `-`),
`file-size` (no tool; every code language the code-health lanes scan), and `module-boundaries` (`modules`: name and path
globs; `allow`: which modules each may import; relative JavaScript and
TypeScript imports, plus the keys in `aliases`: a prefix such as
`{ "~/": "src/" }`, or a workspace package name such as
`{ "@acme/core": "packages/core/" }` for the package and its subpaths;
`aliases` joins the configuration digest only when set), `workaround-comments` (one `comment/<marker>`
finding per comment line with an upper-case `TODO`, `FIXME`, `HACK`, or `XXX`,
or the word workaround), and `duplication` (one `duplication/block` finding per
run of at least `window` significant lines, default 8, repeated from earlier
in path order; blank lines, lone brackets, and bare name lists do not count), and `nesting-depth` (one `complexity/nesting` finding per file
whose deepest line nests more than `maxDepth` levels, default 5, carrying that
depth: braces with strings and comments removed, indentation for Python and
Ruby, shell and SQL skipped; a rough line scan, not a parser). They scan common
source extensions without a project tool and skip files over 512 KiB;
`extensions`, `window`, and `maxDepth` join the configuration digest only when
set. Exit code 1 from a findings tool is accepted as
"findings reported". Discovery adds `file-size`, `workaround-comments`,
`duplication`, and `nesting-depth` to every application profile, `type-check` with TypeScript and
`tsconfig.json`, and `lint` with ESLint, passing the `--ext` and
`--ignore-path` of the project's own eslint script. The test lane is the
`test` script, else `test:unit`, else a declared Jest or Vitest. Scans skip
what `.gitignore` excludes. Type-check criteria are not applicable to
JavaScript without TypeScript or `checkJs`. For Go it adds `type-check` through
`go vet` and `lint` when a `.golangci.*` config exists; for Python, `pytest`,
`ruff`, and `mypy` only when the project declares them (a config file or
section, or a requirements or `pyproject.toml` dependency), never from a stray
script. Python commands use `python`, or `python3` where only that is installed,
with `-X pycache_prefix=.foundation/quality/pycache` so bytecode does not change
the repository status. Tool paths are mapped to repository paths through the
repository's real path too (macOS reports `/tmp` as `/private/tmp`).

### Codebase lanes

Built-in, tool-free, and approximate (a line or token scan, not a parser);
a report carries `scanned`, and `scanned: 0` (no file in a language the lane
reads) makes readiness show the lane unmeasured, never clean. Imports are read
for JavaScript/TypeScript (with Vue and Svelte), Python, Go, Java/Kotlin, PHP,
and Ruby, resolving tsconfig/jsconfig `paths` (following relative `extends`),
SvelteKit `$lib`, Nuxt `~`/`@`, and the lane's `aliases`.

- `function-size` (`function/size/<name>`, `maxLines`, default 80) and
  `cognitive-complexity` (`function/cognitive/<name>`, `maxComplexity`,
  default 15, SonarSource's increments: branches, loops, catch, ternaries,
  runs of like boolean operators, plus nesting). `eslint-complexity-json` reads
  ESLint's `complexity`, `sonarjs/cognitive-complexity`, and
  `max-lines-per-function` instead.
- `import-cycles` (`import-cycle/<n>-<digest of the members>`, one per strongly
  connected group of files, Go packages, or the lane's `modules`).
- `dead-code` (`dead/file`: no file imports it and it is no entry point:
  package.json main/bin/exports/scripts, tests, root and config files,
  framework folders, domain APIs, `entries`, or a file that starts a program).
  `knip-json` and `vulture-text` read those tools instead; discovery prefers
  them when declared (vulture's exit 3 is a report).
- `duplication` compares Type-2 clones: identifiers and literals become one
  token, keywords stay, import lines and runs of same-shaped lines are not
  copies. Its configuration digest changed, so an older baseline asks to be
  recorded again.
- From `openspec/feature-map.json`: `feature-ownership` (`feature/unowned`, a
  source file no feature's `paths` names; tests and `ignore` globs excluded),
  `data-domains` (`domain/private-import`, an import of a domain's internals
  outside its `api`; `domain/foreign-data`, code outside a domain naming data
  it owns in a string or as a property), `domain-invariants` (each invariant
  names tests that exist; a glob must match), `api-contracts` (a domain with
  `api` names a `contract` file inside it or under `contracts/`),
  `shared-sdk` (`sdk/bypass/<id>`, an import an SDK `forbids` outside its
  `paths`), and `reference-implementations` (each domain has a reference, and
  each reference exists and carries no codebase finding at the floors,
  including cycles and the repository's module-boundaries lane).

Floors (`CODEBASE_FLOORS` in `quality-policy.mjs`): file 1000 lines
(`ceiling`), function 80 (`maxLines`), cognitive complexity 15
(`maxComplexity`), nesting 5 (`maxDepth`), copy window 8 (`window`), import
cycles 0 (`maxCycles`). A built-in lane applies the floor unless set; a tool or
command lane must declare its setting. A setting looser than its floor, or
undeclared, leaves the readiness row unmet while the ratchet still runs. A
`module-boundaries` lane whose `allow` lets every module import every other
has no direction and is unmet.

`module-boundaries` reads imports through the import graph (JavaScript and
TypeScript, Go, Python, JVM, PHP, Ruby; a Go module whose `go.mod` sits in a
subfolder resolves its own imports). `layers: { template: hexagonal | clean |
layered, module: "<glob>/*", shared, outer, crossModule, pure, forbidden }`
allows only inward imports inside every matching module and, across modules,
only the template's `crossModule` edges. Findings are
`boundary/<from>-><to>`, `boundary/cross-module/<from>-><to>`, and
`purity/<layer>` (an inner layer importing a package `forbidden` lists), each
with a fix hint such as "declare an interface in port and inject it". The
`layers` key joins the configuration digest only when set. Onboarding proposes
`layers` when the folders match a template and records existing wrong
directions in the baseline instead of allowing them.

### Static lanes

`secret-scan` is built in: provider key shapes (AWS, private key, GitHub,
GitLab, Slack, Stripe, Google, JWT) and high-entropy literals assigned to a
secret name, in code, config, `.env`, `.pem`, and `.key` files, skipping
placeholders, environment reads, tests, and fixtures; a finding never prints
the value, and `secret-scan: allow` on a line exempts it. Tool adapters:
`gitleaks-json`; `npm-audit-json`, `osv-json`, `govulncheck-json` (called
symbols only, at the call site), `pip-audit-json` for
`dependency-vulnerabilities`; `semgrep-json`, `gosec-json`, `bandit-json` for
`security-scan`; `format-list` (prettier `--list-different`, `gofmt -l`, ruff
or black `--check`) for `formatting`; `oasdiff-json` (breaking level) for
`api-compatibility`. An empty or malformed report is an error. Discovery
always adds `secret-scan` and adds the tools a project declares; a drafted
formatter command checks `--version` first and prints a completion marker, so
a declared but uninstalled formatter fails instead of reading clean.

For JavaScript and TypeScript, discovery also returns
`proposals.module-boundaries`: a draft lane read from real imports, relative
ones and path aliases (`~/`, `@/`) from tsconfig/jsconfig `paths`, or, when
the code uses `~/` or `@/` without one, guessed from the layout with
`aliasSource` asking the user to confirm. Vue, Svelte, and Astro components
are scanned when the project has them.
Modules are the directories under the source root (the deepest directory that
alone holds nested source; tests and hidden directories are left out), `allow`
lists every direction the code already has so the lane starts clean and fails
only a new direction, and `cycles` lists each import cycle for the user to
decide. `quality init` never writes a proposal; the `onboard` skill adds it
after the user agrees.

## Per-repository onboarding

A topology of many repositories onboards a few at a time. `quality discover
--repo <id>,...` and `quality init --write --repo <id>,...` touch only the named
repositories: init adds them (with `onboardedAt`) to an existing configuration,
keeps the others, and sets `unlisted: not-onboarded`. Without a change,
`quality run` and `quality doctor` then measure only the onboarded
repositories, and doctor reports the rest as one count. `quality readiness`
adds `onboarding` (`onboarded` of `total` writable repositories and up to five
`candidates` ranked by recorded changes, sensitive names such as auth or
payments, and declared lint or type tools) and `repositories`, each onboarded
repository's codebase, static, and verification layers, and its UI rows read
from that repository's own files (design tokens, accessibility lint, rendered
checks, DESIGN.md); the control root of several repositories carries no UI
rows of its own. Each repository row also lists its own agent guide and
`REVIEW.md` when they are not ready. Scans stop at a nested repository (a
directory with its own `.git`), so a root never counts its repositories' files. `outcomes` adds
`onboardingByRepository`, comparing each repository before and after its own
`onboardedAt` on the changes that selected it. Measured on a synthetic
800-repository topology: readiness, doctor, init, and run of the onboarded
repositories each take under three seconds; discovery of every repository
takes about 20 seconds.

## Pyramid readiness

`quality readiness [--pretty]` reports the project against the poteto pyramid
in six layers, strongest first:

1. **codebase**, judged top down in sublayers (each row carries `sublayer`):
   domain (`data-domains`, `domain-invariants`, `api-contracts`; no declared
   domain is unmet), architecture (`module-boundaries`, `import-cycles`,
   `shared-sdk`), code architecture (`feature-map`, `feature-ownership`,
   `dead-code`, `duplication`, `reference-implementations`, `ui-tokens`), and
   code (`file-size`, `function-size`, `cognitive-complexity`,
   `nesting-depth`); the layer's next step comes from the highest sublayer
   with a gap.
2. **static**: `lint`, `type-check`, `workaround-comments`, `formatting`,
   `secret-scan`, `dependency-vulnerabilities`, `security-scan`,
   `api-compatibility` (not applicable without an OpenAPI or Swagger document
   or a domain contract), `ui-a11y-lint`. A lane without a tool names the
   tools it reads.
3. **verification**: `tests`, `tests-fast`, `tests-stable`, `verify`,
   `critical-journeys` (every feature with `journey.critical: true` has
   `outcomes` and an `e2e` test that exists), `test-environment`
   (docker-compose.test.yml, testcontainers, a dev container, or a test:env
   script), `invariant-properties` (every domain invariant names a test using
   a property library such as fast-check, hypothesis, rapid, jqwik, or
   proptest), `coverage` (a CRAP or coverage lane ratchets), `mutation` (an
   automated-mutation lane ratchets), and the UI rows.
4. **prose**: `guide-rules` (every imperative sentence in
   `CLAUDE.md`/`AGENTS.md` has a `quality/rule-enforcement.json` row with a
   check), `guide-map` (each guide at most 200 lines, its package scripts
   defined, its local links present), `domain-language` (every domain has a
   name and summary), `decision-records` (docs/adr, or an OpenSpec
   `Rationale`), `architecture-map` (a document — feature map
   `architecture.doc`, else `docs/architecture.md` or `ARCHITECTURE.md` — names
   every layer declared in `architecture.layers`, states the dependency
   direction and where each kind of code goes, and every layer has real paths;
   unmeasured without declared layers), `security-guide` (SECURITY.md with guidance), `runbooks`
   (required only for a project that deploys), `ui-design-doc`.
5. **review**: from a "Risk levels" table in `REVIEW.md` (Level | Paths |
   Approval, or the L1–L5 form Level | ระดับ | นิยาม | Paths | Approval |
   Controls; low/medium/high/critical read as L1/L2/L4/L5): `risk-levels` (a high or critical area whose paths match
   files), `review-policy` (every level names its approval, and every L1–L5
   row its definition and controls),
   `critical-approval` (an @approver or CODEOWNERS and a stated rollback
   plan; L5 may state a recovery plan instead); then `first-proof-pass` (at least 70%) and `escaped-defects` (at
   most 10%) once three changes are archived.
6. **feedback**: `lessons` (recurring lessons have a check; `cloop lessons`
   counts a code recurring in 2 changes by default and drafts a check — lint
   rule, test, or architecture rule — with its path),
   `incident-regressions` (every closed incident in `openspec/incidents/`
   names a regression file that exists; the next step names each incident and
   a draft test path), `lesson-enforcement` (every row of
   `openspec/lessons.md` names an existing check or `judgment:`), and
   `repeat-mistakes` (the share of archived changes needing review repairs is
   no higher in the later half than the earlier, with three per half), and
   `quality-config-committed` (the quality configuration is committed, so
   `cloop outcomes` can date onboarding and compare before and after).

The review layer also carries `outcomes-alignment`: once readiness is at least
90%, first-proof pass after onboarding must not have fallen by 10 points or
more; when it has, the row is unmet and names the most frequent first-proof
failure causes, so a high score that is not helping the work is visible.

Each lane's status history keeps its duration and whether a failure was
caught and then repaired in the same change. `quality doctor` names a lane
that takes over 40% of a repository's static-analysis time while catching
under 5% of at least five runs, and suggests narrower `paths`, moving it to
the Land gate, or running it only for high-risk changes. A provider that
leaves the repository changed fails its lane with the changed files and the
command, and the doctor suggests `isolation: "harness-sandbox"` or an output
path outside the repository.

Each findings lane is judged twice: `<lane>` ratchets, and `<lane>-clear` says
its debt is gone (for example `file-size` and `file-size-clear`). A criterion without a fact is unmeasured and is never scored; a layer's
percent counts measured criteria only. `doctor` carries the same summary as
the `pyramid` setup row with the next step for the weakest layer, and Change
Loop's own repository is scored with the same criteria
(`runtime/quality/pyramid-readiness.mjs`). Every row carries `why`, a plain
reason it helps the work, for the agent to explain a gap. Without
`quality/foundation-quality.json`, `setup` names one step, running the
`onboard` skill, for every lane row instead of one setup command per lane.

An unmet test, verify, stable-test, or fast-test row is the next step before
any other layer: running tests and the real thing helps an agent more than
static checks (in Meta's 2025 ablation, test feedback raised the solve rate
from 28.5% to 43.9%, static analysis alone to 34.1%). Each `quality run`
records a lane's last ten runs (status, duration, workspace digest) next to its
result. The quality configuration, baselines, and `REVIEW.md` are always read
from the project root, never from a change's sandbox, so a change cannot
loosen the checks that judge it.

Readiness measures whether the checks exist, not whether the work got
better. `outcomes` answers that: it splits archived changes at the first
commit of `quality/foundation-quality.json` and compares first-proof pass,
review repairs, user decisions, lead time, known cost, and declared escaped
defects, each with its denominator. A side with fewer than three changes is
`insufficient`, the matched view keeps only work-type cohorts present on both
sides, and a difference is reported as after minus before, never as an
improvement. Each change also names why its first proof did not pass
(`review`, `provider:<name>`), and the comparison lists providers that only
one side ran (onboarding usually adds a full static-analysis gate) with a
comparable first-proof pass that counts only review repairs and providers
both sides ran.

A project with a user interface (a UI framework dependency, or `.tsx`, `.jsx`,
`.vue`, `.svelte`, `.astro`, or `.html` files outside tests) also gets five UI
rows, read from its files and every `package.json` (`runtime/quality/ui-readiness.mjs`):
design tokens `ui-tokens` (codebase), an accessibility lint `ui-a11y-lint`
(static), a rendered browser check `ui-rendered` and an accessibility check on
rendered pages `ui-accessibility` (verification), and one `DESIGN.md` or
`uxui.md`, `ui-design-doc` (prose). A project without a user interface shows none of them;
they are not applicable, never unmet. The tokens row is met only when a token
source exists (a tokens or theme file, the Tailwind config, or CSS custom
properties) and no stylesheet (`.css`, `.scss`, `.sass`, `.less` outside
tests) writes a color literal outside a custom-property definition; its detail
names the count per file.

## Baseline and debt authority

```bash
cloop quality baseline
cloop quality baseline --write \
  --decision-ref <ref> --reason <why>
cloop quality run --full \
  [--shard-index <zero-based> --shard-count <n>]
cloop quality debt
```

Baseline writes require explicit decision provenance. Inside a change
(`--change` or `FOUNDATION_CHANGE_ID`) every result must have been measured on
that change's workspace as it is now; a result from the main checkout or from
earlier content is refused before anything is written, naming the
`cloop quality run --change <id> --capability <c>` to run first. Exceptions identify one
function or mutant, never a glob, and require compensating evidence, owner,
approver, tracking issue, risk, and expiry within 90 days.

## Fail-closed rules

- A selected repository missing from config fails, unless the config sets
  `unlisted: not-onboarded` (written by `quality init --repo`): then it is a
  passing lane with reduced assurance that says it is not onboarded.
- A required profile capability cannot set `required: false`.
- Unsupported or unavailable capability never becomes pass or zero; reduced
  assurance remains visible in the aggregate.
- Quality does not authorize edits outside the declared Change surface.
- A finished task's literal `[paths:]` entry the change did not touch fails
  scope: the agreement must not claim work the diff does not contain. Change
  the file, or remove it with `cloop change amend` (globs and unfinished tasks
  are not judged; a declared directory counts when a file inside it changed).
- `harness-sandbox` mutation requires a selected Change workspace.
- A provider that does not restore Git status fails.
- Mutation over SQL/MongoDB must use an isolated per-run data store.

When the committed quality config exists, it is the project's static-analysis
wiring: a change whose diff makes the policy infer static-analysis requires it
(it is no longer only an advisory), and evidence bootstrap binds it to
`quality run --enforce`. The generic command adapter
records full/reduced assurance in the receipt observation and preserves the
per-repository summary in the command log.
