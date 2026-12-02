// Pyramid readiness: how far a codebase is from the poteto pyramid, layer by
// layer, from facts the caller collects. Change Loop measures its own
// repository and every installed project with these same criteria, so the
// principle travels with the tool.
//
// Each findings lane is judged twice: does it ratchet (growth is stopped),
// and is it clear (the existing debt is gone).
//
//   1 codebase      the code itself resists misuse, judged top down in four sublayers:
//                   domain (data domains own their data, invariants have tests, APIs have contracts),
//                   architecture (directed boundaries, no import cycles, shared SDKs not bypassed),
//                   code architecture (feature map owns every file, no dead code, no copies, clean references),
//                   code (file and function size, cognitive complexity, nesting), each under a floor
//   2 static        tools catch the rest: lint, types, stopgap comments
//   3 verification  behavior is proven: tests, coverage, mutation
//   4 prose         guidance is the last resort: recurring lessons and guide rules have checks
//   5 review        people review by risk level, critical areas have an owner and a rollback, few defects escape
//   6 feedback      every mistake becomes a guardrail: lessons and incidents name their checks, repeats fall
//
// A criterion is met, unmet (with the next step that meets it), or unmeasured
// (no fact yet). A layer's percent counts only measured criteria; nothing
// unmeasured is ever scored as zero or as a pass. Every row also says, in
// plain words, why it helps the work (`why`), so the agent can explain a gap
// to the user without reading the criteria code. Setup gaps route to the
// `onboard` skill: the agent sets the project up, the user only confirms.

import { lingeringFix } from "../core/node-test-exit.mjs";
import { CODEBASE_FLOORS } from "./quality-policy.mjs";
import { REPEAT_MINIMUM_PER_HALF } from "./feedback-readiness.mjs";
import { incidentHintText } from "./incident-records.mjs";
import { evaluateArchitectureMap } from "./prose-readiness.mjs";
import { outcomesAlignmentVerdict, qualityConfigCommittedVerdict } from "./outcomes-alignment.mjs";

export const READINESS_PROTOCOL = "foundation-pyramid-readiness-v1";
export const LAYERS = Object.freeze(["codebase", "static", "verification", "prose", "review", "feedback"]);
// The codebase layer's order: a gap in a higher sublayer is fixed first.
export const CODEBASE_SUBLAYERS = Object.freeze(["domain", "architecture", "code-architecture", "code"]);
// Outcome targets for the review layer; three archived changes before judging.
// A test lane slower than this is skipped between edits, so it stops guiding the agent.
export const FAST_TEST_MS = 120000;
// Criteria the evidence says help an agent most: running tests, fast and stable.
// When one is unmet it is the next step, whatever layer it sits in.
const FIRST_NEXT = Object.freeze(["tests", "verify", "tests-stable", "tests-fast"]);
export const REVIEW_TARGETS = Object.freeze({ minimumChanges: 3, firstProofPassRate: 0.7, escapedDefectRate: 0.1 });

const ONBOARD = "run the onboard skill (the agent sets up the checks and asks the user only to confirm baselines and drafts)";

const LANE_NEXT = {
  // Nothing is configured yet: one setup pass covers every lane.
  unconfigured: () => `${ONBOARD}; it runs cloop quality discover and cloop quality init --write`,
  "no-lane": (capability) => `add a '${capability}' lane to quality/foundation-quality.json ` +
    "(cloop quality discover shows the providers it found and drafts module boundaries; the onboard skill adds it with the user)",
  "not-run": (capability) => `cloop quality run --capability ${capability}`,
  "no-baseline": (capability) =>
    `cloop quality baseline --write --capability ${capability} --decision-ref <ref> --reason <why>`,
  incompatible: (capability) =>
    `cloop quality baseline --write --capability ${capability} --decision-ref <ref> --reason <why>`
};

// A lane set looser than its floor still ratchets, but its row is unmet: a
// lax ceiling must not buy the score. `settings` holds each lane's applied
// threshold (null when a tool lane does not declare it); absent, no check.
function floorVerdict(capability, settings) {
  const floor = CODEBASE_FLOORS[capability];
  if (!floor || !settings || !(capability in settings)) return null;
  const value = settings[capability];
  if (value === null || value === undefined) return { status: "unmet",
    detail: `${capability}: the lane does not declare its ${floor.setting}, so it cannot be compared with the floor ${floor.limit}`,
    next: `declare "${floor.setting}": ${floor.limit} or stricter on the ${capability} provider in quality/foundation-quality.json` };
  if (value > floor.limit) return { status: "unmet",
    detail: `${capability}: ${floor.setting} ${value} is looser than the floor ${floor.limit}`,
    next: `lower ${floor.setting} to ${floor.limit} or less; record what the stricter limit adds as baseline debt` };
  return null;
}

// A quality lane is met only while it ratchets: configured, run, and compared
// against a compatible baseline, at or under its floor.
function lane(id, layer, label, capability, alternatives = [], sublayer = null) {
  return {
    id, layer, label, sublayer,
    evaluate: ({ lanes = {}, configured, notApplicable = {}, settings, unscanned = {} }) => {
      if (notApplicable[capability]) return { status: "not-applicable", detail: notApplicable[capability] };
      const state = [capability, ...alternatives].map((name) => lanes[name]).find((value) => value === "ratcheting")
        || lanes[capability] || (configured === false ? "unconfigured" : "no-lane");
      if (state === "ratcheting" && unscanned[capability])
        return { status: "unmeasured", detail: `${capability} found no file in a language it reads` };
      if (state === "ratcheting") {
        if (capability === "module-boundaries" && settings?.[capability] === "undirected")
          return { status: "unmet", detail: "module-boundaries lets every module import every other, so it has no direction",
            next: "list in allow only the directions the architecture intends (for example handler -> application -> domain) and break the rest" };
        return floorVerdict(capability, settings) || { status: "met", detail: `${capability} ratchets against its baseline` };
      }
      return { status: "unmet", detail: `${capability}: ${state}`, next: (LANE_NEXT[state] || LANE_NEXT["no-lane"])(capability) };
    }
  };
}

// A ratchet stops growth; this asks whether the existing debt is gone. Unmet
// while the lane's latest result still carries findings, unmeasured before it
// runs, and unmet when the lane counts against a limit looser than its floor:
// zero findings at a lax limit says nothing about the floor.
function clear(id, layer, label, capability, sublayer = null) {
  return {
    id, layer, label, sublayer,
    evaluate: ({ findings = {}, notApplicable = {}, unscanned = {}, settings }) => {
      if (notApplicable[capability]) return { status: "not-applicable", detail: notApplicable[capability] };
      if (unscanned[capability]) return { status: "unmeasured", detail: `${capability} found no file in a language it reads` };
      const count = findings[capability];
      if (count === undefined || count === null) return { status: "unmeasured", detail: `${capability} has no result` };
      if (count === 0) return floorVerdict(capability, settings) || { status: "met", detail: `no ${capability} findings` };
      return { status: "unmet", detail: `${count} ${capability} finding(s) remain`,
          next: "shrink them through ordinary changes (cloop quality debt lists each), then lower the baseline" };
    }
  };
}

// A UI criterion applies only to a project with a user interface; without one
// it is not applicable, which is neither measured nor listed.
function uiOutsideScope(facts) {
  if (facts === undefined || facts === null) return { status: "unmeasured", detail: "UI surface not read" };
  // A multi-repository control root only gathers repositories: each onboarded
  // repository carries its own UI rows.
  if (facts.perRepository) return { status: "not-applicable", detail: "UI is judged per repository" };
  return facts.present ? null : { status: "not-applicable", detail: "no user interface" };
}

function ui(id, layer, label, field, next) {
  return {
    id, layer, label,
    evaluate: ({ ui: facts }) => uiOutsideScope(facts) || (facts[field] ? { status: "met", detail: `${facts[field]}` }
      : { status: "unmet", detail: `UI (${facts.framework || `${facts.uiFiles} UI file(s)`}) without it`, next })
  };
}

const TOKENS_NEXT = "define colors, type, and spacing once (a tokens file, CSS custom properties, or the Tailwind " +
  "config) and reference them; skill ux-ui-principles drafts DESIGN.md and tokens from the code";

// Tokens are met only when colors actually go through them: a token source
// alone, with colors still written inline beside it, is not.
function tokensVerdict(facts) {
  const { source, rawColors = 0, rawColorFiles = [] } = facts.tokens || {};
  if (!source) return { status: "unmet", detail: "no design-token source", next: TOKENS_NEXT };
  if (rawColors === 0) return { status: "met", detail: `${source}; no color written outside a token` };
  return { status: "unmet", detail: `${rawColors} color literal(s) outside token definitions: ${
    rawColorFiles.slice(0, 3).map((row) => `${row.path} ${row.count}`).join(", ")}`,
  next: "move each color into a named token (one per role, near-duplicates merged with the owner's approval) " +
    "and reference it with var(); skill ux-ui-principles extracts the palette from the code" };
}

function rate(numerator, denominator) {
  return denominator ? numerator / denominator : null;
}

// Why each criterion helps the work, in words a user understands.
const WHY = Object.freeze({
  "file-size": "small files keep each change easy for the agent and the reviewer to read; this stops a file from growing without limit",
  "file-size-clear": "oversized files are where agents most often edit the wrong part",
  "nesting-depth": "deeply nested code hides bugs; this stops it from getting deeper",
  "nesting-depth-clear": "flat code is easier to change safely",
  duplication: "copied code means a fix lands in one copy and the bug stays in another; this stops new copies",
  "duplication-clear": "every remaining copy is a fix that can be missed",
  "module-boundaries": "an agent cannot quietly wire parts of the system together that should stay apart",
  "module-boundaries-clear": "the architecture the team intended is the one in the code",
  "feature-map": "the agent finds the right code for a feature instead of guessing",
  "data-domains": "each piece of data has one owner, so no code changes another domain's data behind its back",
  "data-domains-clear": "no code reaches into another domain's internals or data",
  "domain-invariants": "business rules that must never break are enforced by tests, not by memory",
  "domain-invariants-clear": "every declared business rule has a test that exists",
  "api-contracts": "every part of the system talks to a domain through one written contract",
  "api-contracts-clear": "every domain API names a contract file that exists",
  "import-cycles": "parts that import each other change together; a cycle spreads every edit (Oyetoyan et al. 2015)",
  "import-cycles-clear": "no module or file imports itself back through others",
  "shared-sdk": "critical logic such as payments goes through one SDK that enforces it, instead of each caller remembering",
  "shared-sdk-clear": "no code calls a wrapped package around its SDK",
  "feature-ownership": "every file belongs to a feature, so an agent finds all the code of the feature it changes",
  "feature-ownership-clear": "no source file is missing from the feature map",
  "dead-code": "code nothing uses still misleads the agent that reads and copies it",
  "dead-code-clear": "no unused file is left",
  "reference-implementations": "the agent copies a correct, clean example instead of inventing a pattern",
  "reference-implementations-clear": "every domain has a reference and every reference is clean",
  "function-size": "agents most often pick the wrong function inside the right file; short functions narrow the choice",
  "function-size-clear": "no function is over the length limit",
  "cognitive-complexity": "code that is hard to follow is where agents' edits break behavior (Borg et al. 2026)",
  "cognitive-complexity-clear": "no function is over the complexity limit",
  "ui-tokens": "colors and spacing stay consistent across screens",
  lint: "common mistakes are caught automatically before review, and new ones cannot be added",
  "lint-clear": "no known lint problem is left in the code",
  formatting: "one format for every file, so diffs show only real changes and agents never reformat by hand",
  "formatting-clear": "no file is left out of the formatter",
  "secret-scan": "a key or password committed by an agent is caught before it ships",
  "secret-scan-clear": "no committed secret is waiting to be rotated",
  "dependency-vulnerabilities": "a dependency with a known vulnerability cannot be added unnoticed",
  "dependency-vulnerabilities-clear": "no known vulnerable dependency is left",
  "security-scan": "risky patterns (injection, weak crypto) are caught by a tool, not by review",
  "security-scan-clear": "no security finding is left open",
  "api-compatibility": "an API change that would break existing clients is caught before merge",
  "api-compatibility-clear": "no breaking API change is pending",
  "type-check": "type mistakes are caught before the code runs, and new ones cannot be added",
  "type-check-clear": "no known type error is left in the code",
  "workaround-comments": "TODO and workaround notes cannot pile up unnoticed",
  "workaround-comments-clear": "no unfinished workaround is left behind",
  "ui-a11y-lint": "accessibility mistakes in the UI code are caught automatically",
  tests: "every change is checked by the project's own tests; running tests helps an agent more than any other check",
  "tests-fast": "an agent runs a fast suite after every edit; a slow one it skips, and then it guides nothing",
  "tests-stable": "a flaky failure teaches the agent to rerun instead of fixing the code",
  verify: "running the change end to end catches what unit tests and types miss, and is hard to fool",
  "critical-journeys": "an agent cannot call a change done while a journey users depend on is untested end to end",
  "test-environment": "an agent can start the system and its data itself, and prove its work without waiting for a person",
  "invariant-properties": "rules that must never break are checked against many generated inputs, not one example",
  coverage: "tested code stays tested; risky untested code cannot grow",
  mutation: "proves the tests actually catch bugs instead of only running the code",
  "ui-rendered": "the screen is checked as users see it, not only as code",
  "ui-accessibility": "people using keyboards and screen readers can still use the product",
  lessons: "a mistake that already happened twice is caught by a check, not by memory",
  "guide-rules": "rules written for agents are enforced by checks instead of hoping they are read",
  "ui-design-doc": "every agent follows the same design rules",
  "guide-map": "a short guide whose commands and links work is read and followed; a long or stale one misleads every session",
  "domain-language": "people and agents use the same words for the same business things",
  "decision-records": "an agent that knows why a choice was made does not undo it",
  "architecture-map": "an agent that is told the layers, the dependency direction, and where each kind of code goes puts new code in the right place",
  "security-guide": "security expectations are written once, where agents and reporters look",
  runbooks: "a failure in production is fixed by following written steps, not by guessing",
  "lesson-enforcement": "a lesson that names its check cannot be forgotten by the next agent",
  "repeat-mistakes": "the same kind of mistake gets rarer as each one becomes a guardrail",
  "risk-levels": "people review the risky changes closely and let the safe ones through, instead of reviewing everything the same way",
  "review-policy": "every change knows who must approve it before it lands",
  "critical-approval": "a critical change always has an owner who approves it and a way back if it fails",
  "incident-regressions": "a bug that reached users cannot come back unnoticed",
  "outcomes-alignment": "a high score that does not make first runs pass more often is measuring the wrong things",
  "quality-config-committed": "without the committed quality configuration the harness cannot tell whether onboarding helped",
  "first-proof-pass": "most changes are right the first time, so work finishes sooner",
  "escaped-defects": "few bugs slip past the checks into later fixes"
});

const DOMAINS_NEXT = "run the onboard skill: it drafts domains in openspec/feature-map.json (the data each owns, " +
  "its API and contract, its invariants and their tests, a reference file) for the user to confirm";

// Lane and clear rows of one static capability; a lane without a tool says
// which tools it reads, and the secret lane needs none.
const STATIC_NEXT = {
  formatting: "add a 'formatting' lane with adapter format-list over prettier --list-different, gofmt -l, or ruff format --check",
  "secret-scan": "add the built-in 'secret-scan' lane (no tool needed), or adapter gitleaks-json over gitleaks",
  "dependency-vulnerabilities": "add a 'dependency-vulnerabilities' lane over npm audit --json (npm-audit-json), osv-scanner (osv-json), govulncheck -json (govulncheck-json), or pip-audit -f json (pip-audit-json)",
  "security-scan": "add a 'security-scan' lane over semgrep --json (semgrep-json), gosec -fmt json (gosec-json), or bandit -f json (bandit-json)",
  "api-compatibility": "add an 'api-compatibility' lane over oasdiff breaking --format json against the main branch's spec (oasdiff-json)"
};
function staticRows(capability, laneLabel, clearLabel) {
  const row = lane(capability, "static", laneLabel, capability);
  return [{ ...row, evaluate: (facts) => {
    const verdict = row.evaluate(facts);
    return verdict.status === "unmet" && verdict.detail.endsWith(": no-lane") ? { ...verdict, next: STATIC_NEXT[capability] } : verdict;
  } }, clear(`${capability}-clear`, "static", clearLabel, capability)];
}

// The human-review policy, judged from REVIEW.md's Risk levels table.
const POLICY_NEXT = "add a 'Risk levels' table to REVIEW.md (Level | Paths | Approval) naming the risky areas, " +
  "for example payments and auth as high or critical; onboard drafts it from the project's sensitive paths";
const REVIEW_CRITERIA = Object.freeze([
  { id: "risk-levels", layer: "review", label: "Risky areas of the code have a declared risk level",
    // A project without REVIEW.md has no review policy to judge yet: the
    // installer seeds the file, and the guide row says to restore it.
    evaluate: ({ reviewPolicy: policy }) => policy === undefined || policy === null ? unread("REVIEW.md")
      : !policy.rows?.length ? { status: "unmet", detail: "REVIEW.md has no Risk levels table", next: POLICY_NEXT }
        : !policy.rows.some((row) => ["high", "critical"].includes(row.level)) ? { status: "unmet",
          detail: "no area is high or critical", next: POLICY_NEXT }
          : policy.unmatched.length ? { status: "unmet", detail: `risk path(s) match no file: ${policy.unmatched.slice(0, 3).join(", ")}`,
            next: "point each risk level at paths that exist" }
            : { status: "met", detail: `${policy.rows.length} risk level row(s)` } },
  { id: "review-policy", layer: "review", label: "Each risk level says what approval it needs",
    evaluate: ({ reviewPolicy: policy }) => policy === undefined || policy === null ? unread("REVIEW.md")
      : !policy.rows?.length ? { status: "unmeasured", detail: "no risk levels declared" }
        : policy.unapproved.length ? { status: "unmet", detail: `no approval for: ${policy.unapproved.join(", ")}`,
          next: "write the approval each level needs (for example: AI review; AI review + developer; tech lead + tester)" }
          : { status: "met", detail: "every level names its approval" } },
  { id: "critical-approval", layer: "review", label: "Critical areas have a named approver and a rollback plan",
    evaluate: ({ reviewPolicy: policy }) => policy === undefined || policy === null || !policy.rows?.length ? unread("REVIEW.md risk levels")
      : !policy.critical ? { status: "not-applicable", detail: "no critical risk level" }
        : !policy.critical.owner || !policy.critical.rollback ? { status: "unmet",
          detail: `critical approval lacks ${[!policy.critical.owner && "a named approver (@name or CODEOWNERS)", !policy.critical.rollback && "a rollback plan"].filter(Boolean).join(" and ")}`,
          next: "name the critical approver (@name, or CODEOWNERS for those paths) and state the rollback plan in its Approval cell" }
          : { status: "met", detail: "critical areas have an approver and a rollback plan" } }
]);

// The feedback loop: every mistake becomes a guardrail and repeats less.
const percent = (value) => `${Math.round(value * 100)}%`;
// One decimal, always rounded down from the exact value: a rate under its
// target never shows as the target, and a met one is never overstated. The
// small epsilon only absorbs float noise (0.7 * 1000 is 699.999...).
const exactPercent = (value) => {
  const tenths = Math.floor(value * 1000 + 1e-9);
  return `${(tenths / 10).toFixed(1).replace(/\.0$/, "")}%`;
};
const FEEDBACK_CRITERIA = Object.freeze([
  { id: "lesson-enforcement", layer: "feedback", label: "Every written lesson names what enforces it",
    evaluate: ({ lessonEnforcement: facts }) => facts === undefined ? unread("lessons")
      : facts === null ? { status: "unmeasured", detail: "no openspec/lessons.md lessons" }
        : facts.unenforced ? { status: "unmet", detail: `${facts.unenforced} of ${facts.lessons} lesson(s) name no existing check or judgment`,
          next: "name the test, lint rule, or check file that enforces each lesson in its Enforced by cell, or record judgment: <why>" }
          : { status: "met", detail: `${facts.lessons} lesson(s), each enforced` } },
  { id: "repeat-mistakes", layer: "feedback", label: "Changes need review repairs less often over time",
    evaluate: ({ repeatMistakes: facts }) => facts === undefined ? unread("outcomes")
      : facts === null ? { status: "unmeasured", detail: `need ${REPEAT_MINIMUM_PER_HALF * 2} archived changes with review history` }
        : facts.later <= facts.earlier ? { status: "met",
          detail: `review repairs ${percent(facts.earlier)} -> ${percent(facts.later)} of changes over ${facts.measured}` }
          : { status: "unmet", detail: `review repairs rose ${percent(facts.earlier)} -> ${percent(facts.later)} of changes over ${facts.measured}`,
            next: "cloop lessons --pretty: turn each recurring review finding into a check so the same mistake cannot pass again" } }
]);

// The prose layer's documents, judged from facts the command reads.
const unread = (name) => ({ status: "unmeasured", detail: `${name} not read` });
const PROSE_CRITERIA = Object.freeze([
  { id: "guide-map", layer: "prose", label: "The agent guide is a short map whose commands and links work",
    evaluate: ({ guideMap }) => guideMap === undefined ? unread("agent guide")
      : !guideMap.guides ? { status: "unmet", detail: "no CLAUDE.md or AGENTS.md",
        next: "ask the agent to write a short agent guide that links to docs (skill: claude-md)" }
        : guideMap.problems.length ? { status: "unmet", detail: guideMap.problems.join("; "),
          next: "fix the named commands and links, and move long sections into docs the guide links to (skill: claude-md)" }
          : { status: "met", detail: `${guideMap.guides} guide(s), short, with working commands and links` } },
  { id: "domain-language", layer: "prose", label: "Every data domain is named and explained",
    evaluate: ({ domainLanguage }) => domainLanguage === undefined ? unread("domain language")
      : domainLanguage === null ? { status: "unmeasured", detail: "no data domain is declared" }
        : domainLanguage.unexplained.length ? { status: "unmet",
          detail: `domain(s) without a name or summary: ${domainLanguage.unexplained.slice(0, 5).join(", ")}`,
          next: "give each domain in openspec/feature-map.json a name and a one-sentence summary in the business's words" }
          : { status: "met", detail: `${domainLanguage.domains} domain(s), each named and explained` } },
  { id: "decision-records", layer: "prose", label: "Decisions are recorded with their reasons",
    evaluate: ({ decisions }) => decisions === undefined ? unread("decision records")
      : decisions ? { status: "met", detail: `${decisions.count} in ${decisions.source}` }
        : { status: "unmet", detail: "no docs/adr records and no OpenSpec Rationale",
          next: "record each hard-to-reverse choice with its reason (docs/adr/NNNN-<title>.md, or a durable decision in the change)" } },
  { id: "architecture-map", layer: "prose", label: "An architecture document states layers, direction and where code goes",
    evaluate: ({ architectureMap }) => evaluateArchitectureMap(architectureMap) },
  { id: "security-guide", layer: "prose", label: "SECURITY.md states the project's security expectations",
    evaluate: ({ security }) => security === undefined ? unread("SECURITY.md")
      : security ? { status: "met", detail: "SECURITY.md has guidance" }
        : { status: "unmet", detail: "no SECURITY.md with guidance",
          next: "write SECURITY.md: how to report a vulnerability, secrets handling, and the areas that need extra review (onboard offers a draft)" } },
  { id: "runbooks", layer: "prose", label: "A deployed system has runbooks",
    evaluate: ({ runbooks }) => runbooks === undefined ? unread("runbooks")
      : !runbooks.applicable ? { status: "not-applicable", detail: "no deployment configuration" }
        : runbooks.source ? { status: "met", detail: runbooks.source }
          : { status: "unmet", detail: "the project deploys but has no runbook",
            next: "write docs/runbooks/<failure>.md for each known failure: symptoms, checks, fix, and who to call" } }
]);

const declaredDomains = (facts) => (facts.domains ?? facts.featureMap?.domains) > 0;

// Lane and clear rows of one codebase capability.
const codebase = (sublayer, capability, laneLabel, clearLabel) => [
  lane(capability, "codebase", laneLabel, capability, [], sublayer),
  clear(`${capability}-clear`, "codebase", clearLabel, capability, sublayer)
];

/** @typedef {{ status: string, detail: string, next?: string }} Verdict */
/** @type {ReadonlyArray<{ id: string, layer: string, label: string, sublayer?: string | null, evaluate: (facts: any) => Verdict }>} */
export const CRITERIA = Object.freeze([
  {
    id: "data-domains", layer: "codebase", sublayer: "domain", label: "Data domains own their data and code",
    // Judged from the declared domain count: no feature map, or one without
    // domains, is unmet whatever the lane says.
    evaluate: (facts) => !declaredDomains(facts)
      ? { status: "unmet", detail: "no data domains are declared (openspec/feature-map.json domains)", next: DOMAINS_NEXT }
      : lane("data-domains", "codebase", "", "data-domains").evaluate(facts)
  },
  {
    id: "data-domains-clear", layer: "codebase", sublayer: "domain", label: "No code reaches into another domain's internals or data",
    // With no domain declared, nothing was checked: not clean, unmeasured.
    evaluate: (facts) => declaredDomains(facts) ? clear("", "codebase", "", "data-domains").evaluate(facts)
      : { status: "unmeasured", detail: "no data domains to check against" }
  },
  ...codebase("domain", "domain-invariants", "Domain invariants ratchet", "Every domain invariant has a test that exists"),
  ...codebase("domain", "api-contracts", "API contracts ratchet", "Every domain API has a contract that exists"),
  ...codebase("architecture", "module-boundaries", "Modules import only what they may", "No boundary violations remain"),
  ...codebase("architecture", "import-cycles", "No new import cycles", "No import cycles remain"),
  ...codebase("architecture", "shared-sdk", "No new SDK bypasses", "No code bypasses a shared SDK"),
  {
    id: "feature-map", layer: "codebase", sublayer: "code-architecture", label: "Features map to the code behind them",
    evaluate: ({ featureMap }) => featureMap === undefined ? { status: "unmeasured", detail: "feature map not read" }
      : featureMap?.features > 0 && !featureMap.issues
        ? { status: "met", detail: `${featureMap.features} feature(s)` }
        : { status: "unmet", detail: featureMap ? `${featureMap.features} feature(s), ${featureMap.issues || 0} issue(s)` : "no feature map",
          next: "onboard the project (skill: onboard) to draft openspec/feature-map.json, then cloop features --strict" }
  },
  ...codebase("code-architecture", "feature-ownership", "No new file outside the feature map", "Every source file belongs to a feature"),
  ...codebase("code-architecture", "dead-code", "No new unused files", "No unused files remain"),
  ...codebase("code-architecture", "duplication", "No new copied blocks", "No copied blocks remain"),
  ...codebase("code-architecture", "reference-implementations", "Reference implementations ratchet",
    "Every domain has a clean reference implementation"),
  { id: "ui-tokens", layer: "codebase", sublayer: "code-architecture", label: "UI colors come from design tokens",
    evaluate: ({ ui: facts }) => uiOutsideScope(facts) || tokensVerdict(facts) },
  ...codebase("code", "file-size", "No file grows past the size ceiling", "No file is over the size ceiling"),
  ...codebase("code", "function-size", "No function grows past the length limit", "No function is over the length limit"),
  ...codebase("code", "cognitive-complexity", "No function grows past the complexity limit",
    "No function is over the complexity limit"),
  ...codebase("code", "nesting-depth", "No file nests deeper than its baseline", "No file nests past the depth limit"),
  lane("lint", "static", "Lint findings ratchet", "lint"),
  clear("lint-clear", "static", "No lint findings remain", "lint"),
  lane("type-check", "static", "Type findings ratchet", "type-check"),
  clear("type-check-clear", "static", "No type findings remain", "type-check"),
  lane("workaround-comments", "static", "Stopgap comments ratchet", "workaround-comments"),
  clear("workaround-comments-clear", "static", "No stopgap comments remain", "workaround-comments"),
  ...staticRows("formatting", "Formatting ratchets", "Every file matches the formatter"),
  ...staticRows("secret-scan", "No new committed secret", "No committed secret remains"),
  ...staticRows("dependency-vulnerabilities", "No new vulnerable dependency", "No known vulnerable dependency remains"),
  ...staticRows("security-scan", "No new security finding", "No security finding remains"),
  ...staticRows("api-compatibility", "No API change breaks a client", "No breaking API change remains"),
  ui("ui-a11y-lint", "static", "An accessibility lint covers the UI", "a11yLint",
    "add the framework's accessibility lint (eslint-plugin-jsx-a11y, eslint-plugin-vuejs-accessibility, " +
    "svelte-check, @angular-eslint template rules, @html-eslint for plain HTML, or Biome) to the lint lane"),
  {
    id: "tests", layer: "verification", label: "A test lane proves behavior",
    // A configured test lane counts only while its latest run passes.
    evaluate: (/** @type {{ lanes?: Record<string, string>, statuses?: Record<string, string>, configured?: boolean, testFiles?: number | null }} */
      { lanes = {}, statuses = {}, configured, testFiles }) => {
      // No test file at all is not a lane discovery missed: say so, and offer a runner.
      if ((!lanes.test || lanes.test === "no-lane") && testFiles === 0)
        return { status: "unmet", detail: "the repository has no tests",
          next: "propose adding a test runner (vitest for JS/TS, go test, pytest) through /change; " +
            "the user approves it per repository, and no test is written automatically" };
      if (!lanes.test || lanes.test === "no-lane")
        return { status: "unmet", detail: "no test lane", next: LANE_NEXT[configured === false ? "unconfigured" : "no-lane"]("test") };
      if (!statuses.test) return { status: "unmeasured", detail: "the test lane has not run" };
      return statuses.test === "pass" ? { status: "met", detail: "the test lane passed on its latest run" }
        : { status: "unmet", detail: `the test lane's latest run is ${statuses.test}`,
          next: "fix the failing tests (cloop quality run --capability test shows them)" };
    }
  },
  {
    id: "tests-fast", layer: "verification", label: "The test lane is fast enough to run every turn",
    evaluate: (/** @type {{ histories?: Record<string, Array<any>> }} */ { histories = {} }) => {
      const runs = (histories.test || []).filter((run) => Number.isFinite(run?.durationMs));
      if (!runs.length) return { status: "unmeasured", detail: "the test lane has no timed run" };
      const latest = runs.at(-1).durationMs;
      // Splitting a suite does not help when it waits after its tests: name that cause.
      // A history row recorded before this field existed carries none and reads as not lingering.
      const lingering = runs.at(-1).lingering;
      if (Number.isFinite(lingering?.testsMs) && Number.isFinite(lingering?.wallMs))
        return { status: "unmet",
          detail: `tests finished in ${Math.round(lingering.testsMs / 1000)}s but the run took ${Math.round(lingering.wallMs / 1000)}s`,
          next: lingeringFix() };
      return latest <= FAST_TEST_MS ? { status: "met", detail: `latest run took ${Math.round(latest / 1000)}s` }
        : { status: "unmet", detail: `latest run took ${Math.round(latest / 1000)}s (target ${FAST_TEST_MS / 1000}s)`,
          next: "give agents a fast test script (unit tests only, slow suites split out) and point the test lane at it" };
    }
  },
  {
    id: "tests-stable", layer: "verification", label: "The test lane gives one result for unchanged code",
    evaluate: (/** @type {{ histories?: Record<string, Array<any>> }} */ { histories = {} }) => {
      const runs = (histories.test || []).filter((run) => run?.workspaceDigest && ["pass", "fail"].includes(run.status));
      // Runs grouped by the tree they measured; a tree run more than once is a stability sample.
      const byDigest = new Map();
      for (const run of runs) byDigest.set(run.workspaceDigest, [...(byDigest.get(run.workspaceDigest) || []), run.status]);
      const repeated = [...byDigest.values()].filter((statuses) => statuses.length > 1);
      if (!repeated.length) return { status: "unmeasured", detail: "no repeated run of unchanged code yet" };
      const flaky = repeated.filter((statuses) => new Set(statuses).size > 1).length;
      return flaky ? { status: "unmet", detail: `${flaky} unchanged tree(s) both passed and failed`,
        next: "find and fix the flaky tests: an agent that sees a flaky failure learns to rerun instead of fix" }
        : { status: "met", detail: `${repeated.length} tree(s) re-run with the same result` };
    }
  },
  {
    id: "verify", layer: "verification", label: "The agent can run the real thing to check a change",
    evaluate: ({ verify }) => verify === undefined ? { status: "unmeasured", detail: "verify route not read" }
      : verify ? { status: "met", detail: `${verify.source} (${verify.kind})` }
        : { status: "unmet", detail: "no verify skill, end-to-end or smoke suite",
          next: "onboard drafts a verify skill that starts the app and drives one real flow (references/verify.md)" }
  },
  {
    id: "critical-journeys", layer: "verification", label: "Every critical user journey has an end-to-end test",
    evaluate: ({ journeys }) => journeys === undefined ? { status: "unmeasured", detail: "journeys not read" }
      : !journeys?.critical ? { status: "unmet", detail: "no feature map journey is marked critical",
        next: "run the onboard skill: it drafts each critical journey in openspec/feature-map.json (preconditions, outcomes, e2e test) for the user to confirm" }
        : journeys.gaps.length ? { status: "unmet",
          detail: `${journeys.gaps.length} of ${journeys.critical} critical journey(s) lack ${journeys.gaps.slice(0, 3).map((row) => `${row.id} (${row.missing.join(", ")})`).join(", ")}`,
          next: "give each critical journey its expected outcomes and an end-to-end test that exists (Playwright, Cypress, an API suite)" }
          : { status: "met", detail: `${journeys.critical} critical journey(s), each with an end-to-end test` }
  },
  {
    id: "test-environment", layer: "verification", label: "A reproducible test environment starts on demand",
    evaluate: ({ environment }) => environment === undefined ? { status: "unmeasured", detail: "test environment not read" }
      : environment ? { status: "met", detail: `${environment.source} (${environment.kind})` }
        : { status: "unmet", detail: "no docker-compose.test.yml, testcontainers, devcontainer, supabase/config.toml, or test:env script",
          next: "add docker-compose.test.yml (or testcontainers) that starts the app's services with seeded test data, never production" }
  },
  {
    id: "invariant-properties", layer: "verification", label: "Business invariants are tested with generated inputs",
    evaluate: ({ properties }) => properties === undefined ? { status: "unmeasured", detail: "invariants not read" }
      : properties === null ? { status: "unmeasured", detail: "no domain invariant is declared" }
        : properties.missing.length ? { status: "unmet",
          detail: `${properties.missing.length} of ${properties.invariants} invariant(s) without a property-based test: ${properties.missing.slice(0, 3).join(", ")}`,
          next: "test each invariant with a property library (fast-check, hypothesis, rapid, jqwik, proptest) and name that test in the invariant" }
          : { status: "met", detail: `${properties.invariants} invariant(s), each with a property-based test` }
  },
  lane("coverage", "verification", "Coverage or CRAP ratchets", "crap", ["coverage"]),
  lane("mutation", "verification", "Mutation testing ratchets", "automated-mutation"),
  ui("ui-rendered", "verification", "The UI is checked rendered in a browser", "rendered",
    "add a browser check that saves screenshots (Playwright, or a 'screenshot' script); prototype-bound " +
    "changes feed those screenshots to the visual check"),
  ui("ui-accessibility", "verification", "Accessibility is checked on the rendered UI", "a11yCheck",
    "add an accessibility check on rendered pages (@axe-core/playwright, jest-axe, or pa11y) as a " +
    "'test:accessibility' script; Prove runs it as the accessibility provider"),
  {
    id: "lessons", layer: "feedback", label: "Every recurring lesson has a check or a recorded judgment",
    evaluate: ({ lessons }) => !lessons ? { status: "unmeasured", detail: "lessons not read" }
      : lessons.pending === 0 ? { status: "met", detail: `${lessons.recurring} recurring lesson(s), none prose-only` }
        : { status: "unmet", detail: `${lessons.pending} of ${lessons.recurring} recurring lesson(s) without a check`,
          next: "cloop lessons --pretty; adopt each check from its adoption draft through /change" }
  },
  {
    id: "guide-rules", layer: "prose", label: "Every agent-guide rule names its check or why none can exist",
    evaluate: ({ rules }) => !rules
      ? { status: "unmet", detail: "no quality/rule-enforcement.json",
        next: `${ONBOARD}; it lists each rule from CLAUDE.md/AGENTS.md in quality/rule-enforcement.json with the check that enforces it` }
      : rules.issues > 0 ? { status: "unmet", detail: `${rules.issues} registry issue(s)`,
        next: "fix the rows quality/rule-enforcement.json reports (stale quote, missing check file)" }
        : rules.unregistered > 0 ? { status: "unmet",
          detail: `${rules.unregistered} rule sentence(s) in CLAUDE.md/AGENTS.md have no registry row`,
          next: "add a quality/rule-enforcement.json row for each listed sentence (cloop quality readiness --pretty lists them)" }
        : rules.prose === 0 ? { status: "met", detail: `${rules.registered} rule(s), none prose-only` }
          : { status: "unmet", detail: `${rules.prose} of ${rules.registered} rule(s) are prose only`,
            next: "enforce each prose-only rule with a test, lint rule, or type, or record judgment: <why>" }
  },
  ...PROSE_CRITERIA,
  ui("ui-design-doc", "prose", "UI rules live in one DESIGN.md", "design",
    "write DESIGN.md (direction, tokens, components, states) so agents follow one source; skill " +
    "ux-ui-principles can extract it from the code"),
  ...REVIEW_CRITERIA,
  ...FEEDBACK_CRITERIA,
  {
    id: "incident-regressions", layer: "feedback", label: "Every closed incident names a regression test that exists",
    evaluate: ({ incidents }) => incidents === undefined || incidents === null
      ? { status: "unmeasured", detail: "no openspec/incidents records" }
      : incidents.closed === 0 ? { status: "unmeasured", detail: `${incidents.total} incident(s), none closed` }
        : incidents.missing.length === 0
          ? { status: "met", detail: `${incidents.closed} closed incident(s), each with a regression` }
          : { status: "unmet", detail: `${incidents.missing.length} closed incident(s) without an existing regression: ${incidents.missing.slice(0, 3).join(", ")}`,
            next: `name the test that fails without the fix in each incident's Regression row (a path in backticks): ${incidentHintText(incidents.hints)}` }
  },
  {
    id: "first-proof-pass", layer: "review", label: "Most changes pass proof on the first run",
    evaluate: ({ outcomes }) => {
      if (!outcomes || outcomes.measured < REVIEW_TARGETS.minimumChanges)
        return { status: "unmeasured", detail: `${outcomes?.measured || 0} measured archived change(s); need ${REVIEW_TARGETS.minimumChanges}` };
      const value = rate(outcomes.firstProofPasses, outcomes.measured);
      return value >= REVIEW_TARGETS.firstProofPassRate
        ? { status: "met", detail: `${exactPercent(value)} first-proof pass` }
        : { status: "unmet", detail: `${exactPercent(value)} first-proof pass (target ${REVIEW_TARGETS.firstProofPassRate * 100}%)`,
          next: "cloop lessons --pretty: move the recurring review and blocker codes into checks" };
    }
  },
  { id: "outcomes-alignment", layer: "review", label: "A high readiness comes with a first-proof pass that did not fall",
    evaluate: ({ readinessPercent, onboarding }) => outcomesAlignmentVerdict({ readinessPercent, onboarding }) },
  { id: "quality-config-committed", layer: "feedback", label: "quality/foundation-quality.json is committed so onboarding can be dated",
    evaluate: ({ configured, onboarding }) => qualityConfigCommittedVerdict({ configured, onboarding }) },
  {
    id: "escaped-defects", layer: "review", label: "Few defects escape to a later fix",
    evaluate: ({ outcomes }) => {
      if (!outcomes || outcomes.archived < REVIEW_TARGETS.minimumChanges)
        return { status: "unmeasured", detail: `${outcomes?.archived || 0} archived change(s); need ${REVIEW_TARGETS.minimumChanges}` };
      const value = rate(outcomes.escapedDefects, outcomes.archived);
      return value <= REVIEW_TARGETS.escapedDefectRate
        ? { status: "met", detail: `${outcomes.escapedDefects} escaped defect(s) in ${outcomes.archived} change(s)` }
        : { status: "unmet", detail: `${outcomes.escapedDefects} escaped defect(s) in ${outcomes.archived} change(s)`,
          next: "for each change declared in fixes, add the regression at the lowest layer that would have caught it" };
    }
  }
]);

// A criterion whose file scan passed its limit is unmeasured with the reason.
/** @param {{ id: string, layer: string, label: string, sublayer?: string, evaluate: (facts: any) => any }} criterion @param {any} facts */
function criterionRow({ id, layer, label, sublayer, evaluate }, facts) {
  const verdict = facts.scanLimited?.[id] ? { status: "unmeasured", detail: facts.scanLimited[id] } : evaluate(facts);
  return { id, layer, label, ...(sublayer ? { sublayer } : {}), why: WHY[id], ...verdict };
}

/**
 * @param {{ lanes?: Record<string, string>, statuses?: Record<string, string>, configured?: boolean, findings?: Record<string, number>, featureMap?: { features: number, issues?: number, domains?: number } | null,
 *   settings?: Record<string, number | string | null>, unscanned?: Record<string, boolean>, domains?: number,
 *   scanLimited?: Record<string, string>,
 *   lessons?: { recurring: number, pending: number } | null,
 *   rules?: { registered: number, prose: number, issues?: number, unregistered?: number } | null,
 *   incidents?: { total: number, closed: number, missing: string[], hints?: Array<{ id: string, file: string, draftTestPath: string }> } | null,
 *   onboarding?: { status: string } | null,
 *   outcomes?: { archived: number, measured: number, firstProofPasses: number, escapedDefects: number } | null,
 *   ui?: { present: boolean, framework?: string | null, uiFiles?: number } & Record<string, any> | null }} facts
 */
export function pyramidReadiness(facts = {}) {
  // outcomes-alignment compares the readiness of every other criterion with measured results.
  const others = CRITERIA.map((criterion) => criterion.id === "outcomes-alignment" ? null : criterionRow(criterion, facts));
  const counted = others.filter((row) => row && row.status !== "not-applicable" && row.status !== "unmeasured");
  const readinessPercent = counted.length ? Math.round(counted.filter((row) => row.status === "met").length / counted.length * 100) : null;
  const criteria = CRITERIA.map((criterion, index) => others[index] || criterionRow(criterion, { ...facts, readinessPercent }));
  const layers = LAYERS.map((layer) => {
    const rows = criteria.filter((row) => row.layer === layer && row.status !== "not-applicable");
    const met = rows.filter((row) => row.status === "met").length;
    const measured = rows.filter((row) => row.status !== "unmeasured").length;
    return { layer, met, measured, total: rows.length,
      percent: measured ? Math.round(met / measured * 100) : null,
      next: rows.find((row) => row.status === "unmet")?.next || null };
  });
  // The weakest measured layer, top of the pyramid first: the cheapest place to invest next.
  const first = FIRST_NEXT.map((id) => criteria.find((row) => row.id === id && row.status === "unmet")).find(Boolean);
  const weakest = layers.find((layer) => layer.percent !== null && layer.percent < 100) || null;
  const focus = first ? { layer: first.layer, next: first.next } : weakest;
  const focusRow = first || (focus && criteria.find((row) => row.layer === focus.layer && row.status === "unmet"));
  // Before any quality lane exists, one onboarding pass covers every lane row.
  const setupNext = LANE_NEXT.unconfigured();
  const waiting = criteria.filter((row) => row.next === setupNext).map((row) => row.id);
  return { protocol: READINESS_PROTOCOL, layers, criteria,
    setup: waiting.length ? { next: setupNext, criteria: waiting } : null,
    focus: focus && { layer: focus.layer, next: focus.next, why: focusRow?.why || null } };
}

export function readinessText(value) {
  const lines = ["Pyramid readiness (measured criteria met per layer):"];
  value.layers.forEach((layer, index) => lines.push(`  ${index + 1} ${layer.layer.padEnd(12)} ${
    layer.percent === null ? "unmeasured" : `${String(layer.percent).padStart(3)}%`}  (${layer.met}/${layer.measured} measured, ${layer.total} total)`));
  const setup = new Set(value.setup?.criteria || []);
  if (setup.size) lines.push(`  Quality checks are not set up yet; one onboarding pass covers ${setup.size} criteria:`,
    ...value.criteria.filter((row) => setup.has(row.id)).map((row) => `    - [${row.layer}] ${row.label}: ${row.why}`),
    `      next: ${value.setup.next}`);
  // Debt rows of an unconfigured lane only repeat the setup gap.
  const shown = (row) => !setup.has(row.id) && !(setup.size && row.status === "unmeasured" && row.id.endsWith("-clear"));
  for (const row of value.criteria.filter((row) => !["met", "not-applicable"].includes(row.status) && shown(row)))
    lines.push(`  - [${row.layer}${row.sublayer ? `/${row.sublayer}` : ""}] ${row.label}: ${row.status}, ${row.detail}${
      row.status === "unmet" && row.why ? `\n      why: ${row.why}` : ""}${row.next ? `\n      next: ${row.next}` : ""}`);
  if (value.focus) lines.push(`Focus: ${value.focus.layer}; ${value.focus.next}`);
  if (value.onboarding) lines.push(...onboardingLines(value));
  return lines.join("\n");
}

// Onboarded repositories, weakest first, and the next ones to propose.
function onboardingLines({ onboarding, repositories = [] }) {
  const percent = (row, layer) => {
    const value = row.layers.find((item) => item.layer === layer)?.percent;
    return value === null || value === undefined ? "unmeasured" : `${value}%`;
  };
  const score = (row) => row.layers.reduce((total, layer) => total + (layer.percent ?? 100), 0);
  const shown = [...repositories].sort((left, right) => score(left) - score(right) || left.id.localeCompare(right.id)).slice(0, 10);
  return [
    `Repositories onboarded: ${onboarding.onboarded}/${onboarding.total}`,
    ...shown.map((row) => {
      const ui = row.ui || [];
      const missing = ui.filter((item) => item.status === "unmet").map((item) => item.label);
      return `  ${row.id}: codebase ${percent(row, "codebase")}, static ${percent(row, "static")}, verification ${
        percent(row, "verification")}${ui.length ? `; UI ${ui.filter((item) => item.status === "met").length}/${ui.length}${
        missing.length ? ` (missing: ${missing.join("; ")})` : ""}` : ""}${
        (row.guides || []).length ? `; guides: ${row.guides.map((item) => item.id).join(", ")} not ready` : ""}`;
    }),
    ...(repositories.length > shown.length ? [`  ... ${repositories.length - shown.length} more`] : []),
    ...(onboarding.candidates.length ? ["Onboard next (ask the user which):",
      ...onboarding.candidates.map((row) => `  ${row.id}: ${row.reasons.join("; ")}`),
      ...(onboarding.remaining ? [`  ... ${onboarding.remaining} more not onboarded`] : [])] : [])
  ];
}
