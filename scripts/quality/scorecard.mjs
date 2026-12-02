#!/usr/bin/env node
// Repository quality scorecard: code health from the committed ratchet
// baselines, the test inventory, and how each rule in the agent guides is
// enforced (the poteto pyramid: architecture, type, lint, test, and mutation
// checks above judgment calls above prose). On a green build the baselines
// equal the code, because the ratchet fails until improvements are tightened.
//
//   node scripts/quality/scorecard.mjs              JSON
//   node scripts/quality/scorecard.mjs --markdown   a table for a CI job summary
//   node scripts/quality/scorecard.mjs --check      fail when the rule registry is
//                                                   stale or prose-only rules grow
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { RULE_LAYERS, ruleRegistrySummary } from "../../src/harness/runtime/quality/rule-registry.mjs";
import { pyramidReadiness } from "../../src/harness/runtime/quality/pyramid-readiness.mjs";
import { incidentSummary } from "../../src/harness/runtime/quality/incident-records.mjs";
import { createOutcomesRuntime } from "../../src/harness/runtime/observability/outcomes-runtime.mjs";
import { uiReadinessFacts } from "../../src/harness/runtime/quality/ui-readiness.mjs";
import { createLessonsRuntime } from "../../src/harness/runtime/observability/lessons-runtime.mjs";
import { laneStatusRecord } from "../../src/harness/runtime/quality/quality-lanes.mjs";
import { lessonFacts } from "../../src/harness/runtime/composition/pyramid-readiness-command.mjs";
import { CODEBASE, allCode } from "./repository-codebase.mjs";
import { listUnformatted } from "./format-list.mjs";
import { secretScanFindings } from "../../src/harness/runtime/quality/secret-scan.mjs";
import { journeyFacts, propertyFacts, testEnvironment } from "../../src/harness/runtime/quality/verification-readiness.mjs";
import {
  decisionRecords, domainLanguageFacts, guideMapFacts, runbookFacts, securityGuide
} from "../../src/harness/runtime/quality/prose-readiness.mjs";
import { reviewPolicyFacts } from "../../src/harness/runtime/quality/review-readiness.mjs";
import { lessonEnforcementFacts, repeatMistakeFacts } from "../../src/harness/runtime/quality/feedback-readiness.mjs";
import { FINDINGS_ADAPTERS } from "../../src/harness/runtime/quality/findings-ratchet.mjs";
import { laneThreshold } from "../../src/harness/runtime/quality/quality-policy.mjs";
import { validateProjectFeatureMap } from "../../src/harness/runtime/workflow/validation/project-feature-map.mjs";

const HERE = fileURLToPath(new URL(".", import.meta.url));
export const REPO_ROOT = resolve(HERE, "../..");
export const RULES = "quality/rule-enforcement.json";
const LINT_BASELINE = "quality/baselines/lint-ratchet-v1.json";
const SKILL_BASELINE = "quality/baselines/skill-contracts-v1.json";
const LAYERS = RULE_LAYERS;
const TEST_ROOTS = ["src", "scripts", "dashboard"];

const readJson = (root, path) => JSON.parse(readFileSync(join(root, path), "utf8"));
const sum = (values) => values.reduce((total, value) => total + value, 0);

function walk(root, dir, keep) {
  const absolute = join(root, dir);
  if (!existsSync(absolute)) return [];
  return readdirSync(absolute, { withFileTypes: true }).flatMap((entry) => {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return entry.name === "node_modules" || entry.name === "results" ? [] : walk(root, path, keep);
    return entry.isFile() && keep(path) ? [path] : [];
  });
}

const lines = (text) => text.length ? text.split("\n").length - (text.endsWith("\n") ? 1 : 0) : 0;

export function codeHealth(root) {
  const baseline = readJson(root, LINT_BASELINE);
  const totals = { lint: 0, types: 0, nestingFiles: 0, nestingMax: 0, duplicateBlocks: 0, workaroundComments: 0 };
  for (const rules of Object.values(baseline.violations))
    for (const [rule, count] of Object.entries(rules)) {
      if (rule.startsWith("types/")) totals.types += count;
      else if (rule === "complexity/nesting") {
        totals.nestingFiles += 1;
        totals.nestingMax = Math.max(totals.nestingMax, count);
      } else if (rule === "duplication/block") totals.duplicateBlocks += count;
      else {
        totals.lint += count;
        if (rule === "changeloop/no-workaround-comment") totals.workaroundComments += count;
      }
    }
  const sizes = Object.entries(baseline.sizes).sort(([, a], [, b]) => b - a);
  const ceiling = baseline.sizeCeiling;
  const runtime = walk(root, "src/harness/runtime", (path) => path.endsWith(".mjs"));
  return {
    lintFindings: totals.lint,
    typeFindings: totals.types,
    filesOverSizeCeiling: sizes.filter(([, size]) => size > ceiling).length,
    sizeCeiling: ceiling,
    largestFile: sizes[0] ? { path: sizes[0][0], lines: sizes[0][1] } : null,
    filesNestedOverLimit: totals.nestingFiles,
    deepestNesting: totals.nestingMax,
    duplicateBlocks: totals.duplicateBlocks,
    workaroundComments: totals.workaroundComments,
    runtimeFiles: runtime.length,
    runtimeLines: sum(runtime.map((path) => lines(readFileSync(join(root, path), "utf8"))))
  };
}

export function testInventory(root) {
  const suites = readFileSync(join(root, "src/tests/run-all.sh"), "utf8").split("\n")
    .map((line) => line.match(/^([a-z][a-z0-9 ().,'/-]*)\|/i)?.[1]).filter(Boolean);
  const files = TEST_ROOTS.flatMap((dir) => walk(root, dir, (path) => /\.test\.m?js$/.test(path)));
  const cases = sum(files.map((path) => (readFileSync(join(root, path), "utf8").match(/^test\(/gm) || []).length));
  const skills = existsSync(join(root, SKILL_BASELINE)) ? readJson(root, SKILL_BASELINE) : null;
  return {
    suites: suites.length,
    mutationSuites: suites.filter((name) => /mutation/.test(name)).length,
    testFiles: files.length,
    testCases: cases,
    skillsWithoutContract: Array.isArray(skills?.withoutContract) ? skills.withoutContract.length : null
  };
}

export { registryIssues } from "../../src/harness/runtime/quality/rule-registry.mjs";

export function pyramid(root) {
  return ruleRegistrySummary(root, readJson(root, RULES));
}

// This repository's facts for the pyramid readiness criteria Change Loop
// ships to installed projects: the same criteria, read from the repository's
// own ratchets instead of consumer quality lanes.
// The repository's lessons are the rows of openspec/lessons.md; one counts as
// enforced when its "Enforced by" cell names a file in the repository.
// A change's review attempts from the local store, read only.
const reviewAttemptReader = (evidenceDir) => (id) => {
  const dir = join(evidenceDir, id, "review-attempts");
  return existsSync(dir) ? readdirSync(dir).filter((name) => name.endsWith(".json")).sort()
    .flatMap((name) => { try { return [JSON.parse(readFileSync(join(dir, name), "utf8"))]; } catch { return []; } }) : [];
};

// The recurring lessons `cloop quality readiness` counts: codes that recur
// across archived changes in the local store, enforced or not. Null without a
// store (CI), so the row is unmeasured rather than met.
export function repositoryLessons(root) {
  const store = join(root, ".foundation");
  if (!existsSync(join(store, "runtime"))) return null;
  const lessons = createLessonsRuntime({ runtimeDir: join(store, "runtime"), evidenceDir: join(store, "evidence"),
    logsDir: join(store, "logs"), reviewAttemptRecords: reviewAttemptReader(join(store, "evidence")),
    lessonsDocument: join(root, "openspec", "lessons.md"), projectFileExists: (path) => existsSync(join(root, path)),
    fail: (message) => { throw new Error(message); } }).lessonsValue().lessons;
  return lessonFacts(lessons);
}

// The test lane's latest verdict and history as readiness reads them (time and
// stability rows); without a recorded run, a green build's pass and no history.
export function testLaneFacts(root) {
  const record = laneStatusRecord(root, "root", "test");
  return { statuses: { test: record?.status || "pass" },
    histories: record ? { test: Array.isArray(record.history) ? record.history : [record] } : {} };
}

// The local change store's archived outcomes, summarized as readiness reads
// them; null when the checkout has no store.
// Before and after onboarding, dated as `cloop outcomes` dates it: the first
// commit of the quality configuration. Null without a change store (CI).
export function repositoryOnboarding(root) {
  const store = join(root, ".foundation");
  if (!existsSync(join(store, "runtime"))) return null;
  const evidenceDir = join(store, "evidence");
  return createOutcomesRuntime({
    runtimeDir: join(store, "runtime"), evidenceDir, logsDir: join(store, "logs"),
    changeWorkTypes: () => [], reviewAttemptRecords: reviewAttemptReader(evidenceDir),
    onboardedAt: () => {
      const result = spawnSync("git", ["log", "--diff-filter=A", "--format=%cI", "--", "quality/foundation-quality.json"],
        { cwd: root, encoding: "utf8" });
      const at = result.status === 0 ? String(result.stdout || "").trim().split("\n").filter(Boolean).at(-1) : null;
      return at ? { at, source: "git: quality/foundation-quality.json first committed" } : null;
    }
  }).outcomesValue().onboarding;
}

export function repositoryOutcomes(root) {
  const store = join(root, ".foundation");
  if (!existsSync(join(store, "runtime"))) return null;
  const evidenceDir = join(store, "evidence");
  const changes = createOutcomesRuntime({
    runtimeDir: join(store, "runtime"), evidenceDir, logsDir: join(store, "logs"),
    changeWorkTypes: () => [],
    reviewAttemptRecords: reviewAttemptReader(evidenceDir)
  }).outcomesValue().changes;
  return {
    changes,
    archived: changes.length,
    measured: changes.filter((change) => change.firstProofPass !== null).length,
    firstProofPasses: changes.filter((change) => change.firstProofPass === true).length,
    escapedDefects: changes.reduce((total, change) => total + (change.escapedDefects || 0), 0)
  };
}

// An empty report each adapter accepts, to read the digest its configuration gives.
const EMPTY_REPORT = { "npm-audit-json": "{\"vulnerabilities\":{}}", "semgrep-json": "{\"results\":[]}" };

// A recorded baseline counts only while the lane's configuration still matches it.
function laneState(root, provider, baselinePath) {
  if (!existsSync(join(root, baselinePath))) return "no-baseline";
  const adapter = FINDINGS_ADAPTERS[provider.adapter] ? provider.adapter : "generic-findings-json";
  const current = FINDINGS_ADAPTERS[adapter].run({ repository: { id: "root", path: root }, provider,
    inputs: { report: EMPTY_REPORT[adapter] || "{\"findings\":[]}" } }).tool.configDigest;
  return readJson(root, baselinePath).tool?.configDigest === current ? "ratcheting" : "incompatible";
}

// The codebase layer's lanes, measured live (they take about a second): a
// lane ratchets once its consumer baseline is recorded, and each declares
// the threshold readiness compares with the floor.
const repositorySecrets = (root) => secretScanFindings(root, {}, { files: allCode(root) }).length;

export function codebaseFacts(root) {
  const config = existsSync(join(root, "quality/foundation-quality.json")) ? readJson(root, "quality/foundation-quality.json") : null;
  const providers = config?.repositories?.find((row) => row.id === "root")?.providers || {};
  const lanes = {};
  const findings = {};
  const settings = {};
  // The codebase lanes, and the static lanes this repository configures.
  for (const capability of [...Object.keys(CODEBASE), "secret-scan"].filter((name) => providers[name])) {
    lanes[capability] = laneState(root, providers[capability], `quality/baselines/root/${capability}-v1.json`);
    findings[capability] = capability === "secret-scan" ? repositorySecrets(root) : CODEBASE[capability](root).length;
    const threshold = laneThreshold(capability, providers[capability], config.policy);
    if (threshold !== undefined) settings[capability] = threshold;
  }
  // The repository's own whitespace formatter runs anywhere, like the guards.
  if (providers.formatting) {
    lanes.formatting = laneState(root, providers.formatting, "quality/baselines/root/formatting-v1.json");
    findings.formatting = listUnformatted(root).length;
  }
  // The tool lanes (npm audit needs the network, semgrep a local install, and
  // CI has neither): their latest count is the one their baseline recorded.
  for (const capability of ["dependency-vulnerabilities", "security-scan", "api-compatibility"].filter((name) => providers[name])) {
    const baseline = `quality/baselines/root/${capability}-v1.json`;
    lanes[capability] = laneState(root, providers[capability], baseline);
    if (existsSync(join(root, baseline))) findings[capability] = (readJson(root, baseline).findings || []).length;
  }
  return { lanes, findings, settings };
}

export function repositoryReadiness(root, card) {
  const ratcheting = "ratcheting";
  const projectMap = existsSync(join(root, "openspec/feature-map.json")) ? readJson(root, "openspec/feature-map.json") : null;
  const featureMap = existsSync(join(root, "docs/feature-map.json"))
    ? { features: (readJson(root, "docs/feature-map.json").features || []).length,
      domains: (projectMap?.domains || []).length,
      issues: projectMap ? validateProjectFeatureMap(projectMap, { exists: (path) => existsSync(join(root, path)) }).length : 0 }
    : null;
  const codebase = codebaseFacts(root);
  const outcomes = repositoryOutcomes(root);
  const testLane = testLaneFacts(root);
  const mutationBaselines = existsSync(join(root, "quality/baselines"))
    ? readdirSync(join(root, "quality/baselines")).filter((name) => /mutation/.test(name)).length : 0;
  return pyramidReadiness({
    lanes: {
      // scripts/lint/ratchet.mjs holds lint, tsc, sizes, nesting, copies, and
      // stopgap comments; architecture-check.mjs holds module boundaries.
      "file-size": ratcheting, "nesting-depth": ratcheting,
      duplication: ratcheting, "module-boundaries": ratcheting, lint: ratcheting, "type-check": ratcheting,
      "workaround-comments": ratcheting, test: "configured",
      // The coverage ratchet runs as a gate suite, not a quality lane, so the
      // coverage row reads it the way readiness does: no lane.
      ...(mutationBaselines ? { "automated-mutation": ratcheting } : {}),
      ...codebase.lanes
    },
    settings: codebase.settings,
    // run-all.sh is the test lane; on a green build it passed. Its recorded
    // runs (a maintainer checkout) time it as readiness does.
    ...testLane,
    // Change Loop verifies itself end to end in disposable consumer projects.
    verify: existsSync(join(root, "src/tests/e2e")) ? { source: "src/tests/e2e", kind: "directory" } : null,
    journeys: journeyFacts(root, projectMap),
    environment: testEnvironment(root),
    properties: propertyFacts(root, projectMap),
    guideMap: guideMapFacts(root),
    domainLanguage: domainLanguageFacts(projectMap),
    decisions: decisionRecords(root),
    security: securityGuide(root),
    runbooks: runbookFacts(root),
    reviewPolicy: reviewPolicyFacts(root),
    // On a green build the committed baseline equals the code.
    findings: {
      "module-boundaries": 0, lint: card.code.lintFindings,
      "type-check": card.code.typeFindings, "workaround-comments": card.code.workaroundComments,
      ...codebase.findings
    },
    featureMap,
    // Vulnerability, security, and API tools may be missing (npm audit needs
    // the network; semgrep and oasdiff are not dependencies): their rows read
    // the committed baseline count rather than claiming a pass.
    lessons: repositoryLessons(root),
    rules: { registered: card.pyramid.rules, prose: card.pyramid.proseOnly.length,
      issues: card.pyramid.registryIssues.length, unregistered: card.pyramid.unregistered.length },
    incidents: incidentSummary(root),
    ui: uiReadinessFacts(root),
    // Archived-change outcomes live in .foundation state: a maintainer's
    // checkout measures them, CI (no state) reports them unmeasured.
    outcomes,
    // Before and after onboarding, as `cloop outcomes` compares them.
    configured: existsSync(join(root, "quality/foundation-quality.json")),
    onboarding: repositoryOnboarding(root),
    lessonEnforcement: lessonEnforcementFacts(root),
    // A checkout without a change store (CI) has no history to compare.
    repeatMistakes: outcomes ? repeatMistakeFacts(outcomes.changes) : null
  });
}

export function scorecard(root = REPO_ROOT) {
  const card = { version: 1, code: codeHealth(root), tests: testInventory(root), pyramid: pyramid(root) };
  return { ...card, readiness: repositoryReadiness(root, card) };
}

export function markdown(card) {
  const { code, tests, pyramid: rules } = card;
  const row = (name, value) => `| ${name} | ${value} |`;
  return [
    "## Quality scorecard", "",
    "| Code health | Value |", "|---|---|",
    row("Lint findings", code.lintFindings),
    row("Type findings (tsc --checkJs)", code.typeFindings),
    row(`Files over ${code.sizeCeiling} lines`, `${code.filesOverSizeCeiling} (largest ${code.largestFile?.path} ${code.largestFile?.lines})`),
    row("Files nesting over 5 levels", `${code.filesNestedOverLimit} (deepest ${code.deepestNesting})`),
    row("Duplicated blocks", code.duplicateBlocks),
    row("Runtime", `${code.runtimeFiles} files, ${code.runtimeLines} lines`), "",
    "| Tests | Value |", "|---|---|",
    row("Suites (mutation)", `${tests.suites} (${tests.mutationSuites})`),
    row("Test files / cases", `${tests.testFiles} / ${tests.testCases}`), "",
    "| Rule enforcement (pyramid) | Rules |", "|---|---|",
    ...LAYERS.map((layer) => row(layer, rules.byLayer[layer])),
    row("Enforced share of checkable rules", `${rules.enforcedShare}%`),
    row("Prose only", rules.proseOnly.join(", ") || "none"),
    ...(rules.registryIssues.length ? ["", "Registry issues:", ...rules.registryIssues.map((issue) => `- ${issue}`)] : []),
    "", "| Pyramid readiness | Measured criteria met |", "|---|---|",
    ...card.readiness.layers.map((layer, index) => row(`${index + 1} ${layer.layer}`,
      layer.percent === null ? "unmeasured" : `${layer.percent}% (${layer.met}/${layer.measured}; ${layer.total - layer.measured} unmeasured)`)),
    ...card.readiness.criteria.filter((row) => !["met", "not-applicable"].includes(row.status))
      .map((item) => `- [${item.layer}${item.sublayer ? `/${item.sublayer}` : ""}] ${item.label}: ${item.status}, ${item.detail}`)
  ].join("\n");
}

export function checkIssues(card) {
  const issues = [...card.pyramid.registryIssues];
  const { proseOnly, proseOnlyCeiling } = card.pyramid;
  if (Number.isInteger(proseOnlyCeiling) && proseOnly.length > proseOnlyCeiling)
    issues.push(`prose-only rules grew to ${proseOnly.length} (ceiling ${proseOnlyCeiling}): enforce the new rule with a check, ` +
      "record a judgment call, or raise proseOnlyCeiling in a reviewed edit");
  if (Number.isInteger(proseOnlyCeiling) && proseOnly.length < proseOnlyCeiling)
    issues.push(`prose-only rules fell to ${proseOnly.length}: lower proseOnlyCeiling in ${RULES} to keep the gain`);
  const { unregistered, unregisteredCeiling } = card.pyramid;
  if (Number.isInteger(unregisteredCeiling) && unregistered.length > unregisteredCeiling)
    issues.push(`${unregistered.length - unregisteredCeiling} new rule sentence(s) in the agent guides have no ${RULES} row: ` +
      unregistered.slice(0, 3).map((row) => `${row.source}: "${row.sentence.slice(0, 80)}"`).join("; "));
  return issues;
}

export function main(argv = process.argv.slice(2), out = console) {
  const card = scorecard(REPO_ROOT);
  if (argv.includes("--check")) {
    const issues = checkIssues(card);
    for (const issue of issues) out.error(`scorecard: ${issue}`);
    if (issues.length) return 1;
    out.log(`scorecard: ${card.pyramid.rules} rules registered; ${card.pyramid.enforcedShare}% of checkable rules enforced`);
    return 0;
  }
  out.log(argv.includes("--markdown") ? markdown(card) : JSON.stringify(card, null, 2));
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  process.exitCode = main();
