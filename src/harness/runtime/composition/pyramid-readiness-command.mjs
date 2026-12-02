// `quality readiness`: an installed project's pyramid readiness from the facts
// its own state already holds — quality lanes and their baselines, the
// feature map, recurring lessons, the rule registry, and archived outcomes.
// Read-only; the criteria live in quality/pyramid-readiness.mjs, shared with
// Change Loop's own repository scorecard.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pyramidReadiness, readinessText } from "../quality/pyramid-readiness.mjs";
import { ruleRegistrySummary } from "../quality/rule-registry.mjs";
import { incidentSummary } from "../quality/incident-records.mjs";
import { uiReadinessFacts } from "../quality/ui-readiness.mjs";
import { changesPerRepository, onboardingCandidates } from "../quality/onboarding-candidates.mjs";
import { guideReadiness } from "../quality/guide-readiness.mjs";
import { typeCheckExemption } from "../quality/quality-discovery.mjs";
import { verifyFacts } from "../quality/verify-readiness.mjs";
import { knownTestFileCount } from "../quality/test-gap-discovery.mjs";
import { discoverRepositoryQuality } from "../quality/quality-discovery.mjs";
import { laneThreshold } from "../quality/quality-policy.mjs";
import { laneFile, lanesOf } from "../quality/quality-lanes.mjs";
import { GLOB_SCAN_LIMIT, journeyFacts, propertyFacts, testEnvironment } from "../quality/verification-readiness.mjs";
import { architectureMapFacts, decisionRecords, domainLanguageFacts, guideMapFacts, runbookFacts, securityGuide } from "../quality/prose-readiness.mjs";
import { reviewPolicyFacts } from "../quality/review-readiness.mjs";
import { lessonEnforcementFacts, repeatMistakeFacts } from "../quality/feedback-readiness.mjs";
import { sourceFiles } from "../quality/source-scan.mjs";
import { QUALITY_RESULT_RELATIVE } from "../quality/quality-runtime.mjs";

// A module-boundaries lane that lets every module import every other one
// has no direction; a built-in lane's allow list says which it is.
function boundaryDirection(provider) {
  if (!(provider.kind === "builtin" && provider.adapter === "module-boundaries")) return undefined;
  const names = (provider.modules || []).map((module) => module.name);
  if (names.length < 2) return "directed";
  return names.every((name) => names.every((other) => other === name || (provider.allow?.[name] || []).includes(other)))
    ? "undirected" : "directed";
}

// The loosest of two applied settings: unknown (null) and undirected win.
function looser(current, next) {
  if (current === undefined) return next;
  if (current === null || next === null) return null;
  if (current === "undirected" || next === "undirected") return "undirected";
  return typeof current === "number" && typeof next === "number" ? Math.max(current, next) : current;
}

// Each codebase lane's applied threshold and the lanes whose latest result
// read no file, project-wide and per repository, from the quality config.
function laneSettings(root) {
  let config;
  try { config = JSON.parse(readFileSync(join(root, "quality", "foundation-quality.json"), "utf8")); }
  catch { return { settings: undefined, unscanned: {}, repositories: {} }; }
  const settings = {};
  const unscanned = {};
  const repositories = {};
  for (const repository of config.repositories || []) {
    const own = repositories[repository.id] = { settings: {}, unscanned: {} };
    for (const { key, capability, provider } of lanesOf(repository)) {
      const applied = capability === "module-boundaries" ? boundaryDirection(provider)
        : laneThreshold(capability, provider, config.policy);
      if (applied !== undefined) {
        own.settings[capability] = looser(own.settings[capability], applied);
        settings[capability] = looser(settings[capability], applied);
      }
      const result = attempt(() => JSON.parse(readFileSync(join(root, QUALITY_RESULT_RELATIVE, repository.id, `${laneFile(key)}.json`), "utf8")));
      if (result?.scanned === 0) { own.unscanned[capability] = true; unscanned[capability] = true; }
    }
  }
  return { settings, unscanned, repositories };
}

// Criteria that do not apply to a repository, by capability.
// Capabilities the quality config declares a lane for (for one repository id,
// or any): a declared lane is measured, never exempted as not applicable.
function declaredCapabilities(root, repositoryId = null) {
  const config = attempt(() => JSON.parse(readFileSync(join(root, "quality", "foundation-quality.json"), "utf8")));
  return new Set((config?.repositories || []).filter((row) => !repositoryId || row.id === repositoryId)
    .flatMap((row) => lanesOf(row).map((lane) => lane.capability)));
}

function exemptions(path, root = path, repositoryId = null) {
  const typeCheck = attempt(() => typeCheckExemption(path));
  const contracts = declaredCapabilities(root, repositoryId).has("api-compatibility") || attempt(() => apiContractPresent(path, root));
  return { ...(typeCheck ? { "type-check": typeCheck } : {}),
    ...(contracts === false ? { "api-compatibility": "no OpenAPI file and no domain contract" } : {}) };
}

// Whether a repository has an API contract a breaking change could violate:
// any YAML or JSON file whose top level declares `openapi` or `swagger`
// (within a bounded scan), or a domain contract in its own or the
// project-wide feature map.
function apiContractPresent(path, root = path) {
  const maps = [readProjectFeatureMap(path), path === root ? null : attempt(() => readProjectFeatureMap(root))];
  if (maps.some((map) => map?.domains?.some((domain) => Array.isArray(domain.contract) && domain.contract.length))) return true;
  // Likely spec names first, then the rest; a top-level key only (column 0
  // in YAML after comments, any top-level key position in JSON).
  const files = sourceFiles(path, {}, [".yaml", ".yml", ".json"]);
  const ranked = [...files.filter((file) => /openapi|swagger|api/i.test(file)), ...files.filter((file) => !/openapi|swagger|api/i.test(file))];
  return ranked.slice(0, 5000).some((file) => {
    const text = attempt(() => readFileSync(join(path, file), "utf8").slice(0, 8192)) || "";
    if (file.endsWith(".json")) return /^\s*\{[\s\S]*?"(?:openapi|swagger)"\s*:\s*"\d/.test(text) &&
      Boolean(attempt(() => { const value = JSON.parse(readFileSync(join(path, file), "utf8")); return value.openapi || value.swagger; }));
    return /^(?:openapi|swagger)\s*:\s*["']?\d/m.test(text);
  });
}
import {
  readProjectFeatureMap, validateProjectFeatureMap
} from "../workflow/validation/project-feature-map.mjs";

const PENDING_LESSONS = new Set(["open", "prose-only"]);

// A test-file count only for a language whose test files are recognised.
function testFilesOf(path) {
  const { profiles } = discoverRepositoryQuality({ id: "readiness", path, relativePath: "." });
  return knownTestFileCount(path, profiles);
}

// A read that throws leaves its fact unread. A glob scan that passed its
// entry limit also records the reason against the criteria it feeds, so they
// are unmeasured, never unmet or met on a partial file list.
function attempt(read, scanLimited = null, ids = []) {
  try { return read(); } catch (error) {
    if (scanLimited && error?.code === GLOB_SCAN_LIMIT) for (const id of ids) scanLimited[id] = error.message;
    return undefined;
  }
}

// The prose facts read from the project's documents.
function proseFacts(root, map, scanLimited) {
  return { guideMap: attempt(() => guideMapFacts(root)),
    domainLanguage: map === undefined ? undefined : attempt(() => domainLanguageFacts(map)) ?? null,
    decisions: attempt(() => decisionRecords(root)) ?? null,
    architectureMap: map === undefined ? undefined : attempt(() => architectureMapFacts(root, map)) ?? null,
    security: attempt(() => securityGuide(root)) ?? false,
    runbooks: attempt(() => runbookFacts(root)),
    reviewPolicy: attempt(() => reviewPolicyFacts(root), scanLimited, ["risk-levels", "review-policy", "critical-approval"]) ?? null };
}

// The verification facts read from project files and the feature map.
function verificationFacts(root, map, scanLimited) {
  const known = map !== undefined;
  return { verify: attempt(() => verifyFacts(root)),
    journeys: known ? attempt(() => journeyFacts(root, map), scanLimited, ["critical-journeys"]) ?? null : undefined,
    environment: attempt(() => testEnvironment(root)) ?? null,
    properties: known ? attempt(() => propertyFacts(root, map), scanLimited, ["invariant-properties"]) ?? null : undefined };
}

function featureMapFacts(root, map) {
  if (map === undefined || !map) return map;
  return { features: Array.isArray(map.features) ? map.features.length : 0,
    domains: Array.isArray(map.domains) ? map.domains.length : 0,
    issues: validateProjectFeatureMap(map, { exists: (path) => existsSync(join(root, path)) }).length };
}

export function lessonFacts(lessons) {
  return Array.isArray(lessons) ? { recurring: lessons.length,
    pending: lessons.filter((lesson) => PENDING_LESSONS.has(lesson.status)).length } : null;
}

function ruleFacts(registry) {
  if (registry === undefined || !registry) return registry;
  return { registered: registry.rules, prose: registry.proseOnly.length, issues: registry.registryIssues.length,
    unregistered: registry.unregistered.length };
}

function outcomeFacts(changes) {
  if (!Array.isArray(changes)) return null;
  return { archived: changes.length,
    measured: changes.filter((change) => change.firstProofPass !== null).length,
    firstProofPasses: changes.filter((change) => change.firstProofPass === true).length,
    escapedDefects: changes.reduce((total, change) => total + (change.escapedDefects || 0), 0) };
}

// A sibling repository's own UI, exemptions, verify route, and test
// environment; the control root's row reuses the project's.
function repositoryOwnFacts(repository, facts, root) {
  if (!repository) return { ui: undefined, notApplicable: facts.notApplicable, verify: facts.verify, environment: facts.environment };
  if (repository.type === "root")
    return { ui: { perRepository: true }, notApplicable: facts.notApplicable, verify: facts.verify, environment: facts.environment };
  return { ui: attempt(() => uiReadinessFacts(repository.path)), notApplicable: exemptions(repository.path, root, repository.id),
    verify: attempt(() => verifyFacts(repository.path)), environment: attempt(() => testEnvironment(repository.path)) ?? null };
}

// Layers a single repository owns; prose and review stay project-wide.
const REPOSITORY_LAYERS = ["codebase", "static", "verification"];

export function createPyramidReadinessCommand({ root, laneStates, lessonsValue, outcomesValue,
  repositoryCatalog = () => null, changeStates = () => [], log = console.log }) {
  function readinessFacts(quality = attempt(laneStates) || null, uiFacts = undefined) {
    const map = attempt(() => readProjectFeatureMap(root));
    const lessons = attempt(() => lessonsValue())?.lessons;
    const registry = attempt(() => ruleRegistrySummary(root));
    const outcomes = attempt(() => outcomesValue());
    const changes = outcomes?.changes;
    const applied = laneSettings(root);
    const scanLimited = {};
    return {
      scanLimited,
      settings: applied.settings,
      unscanned: applied.unscanned,
      repositorySettings: applied.repositories,
      notApplicable: exemptions(root),
      // Without a quality config every lane routes to one onboarding pass.
      configured: existsSync(join(root, "quality", "foundation-quality.json")),
      lanes: quality?.lanes || {},
      findings: quality?.findings || {},
      statuses: quality?.statuses || {},
      histories: quality?.histories || {},
      // Counted only where there is no test lane: the readiness row names "no tests".
      testFiles: quality?.lanes?.test ? null : attempt(() => testFilesOf(root)) ?? null,
      ...verificationFacts(root, map, scanLimited),
      ...proseFacts(root, map, scanLimited),
      featureMap: featureMapFacts(root, map),
      lessons: lessonFacts(lessons),
      rules: ruleFacts(registry),
      incidents: attempt(() => incidentSummary(root)),
      ui: uiFacts || attempt(() => uiReadinessFacts(root)),
      outcomes: outcomeFacts(changes),
      onboarding: outcomes?.onboarding,
      // A failed read stays undefined ("not read"), never "no lessons".
      lessonEnforcement: attempt(() => lessonEnforcementFacts(root)),
      repeatMistakes: Array.isArray(changes) ? repeatMistakeFacts(changes) : undefined
    };
  }

  // A multi-repository topology onboards one repository at a time: each
  // onboarded repository gets its own code layers, and the rest are ranked
  // so the agent can propose the next few for the user to pick.
  // UI rows read the repository's own files: design tokens, accessibility
  // lint, rendered checks, and DESIGN.md live in the repository, not the root.
  function repositoryRows(facts, quality, catalog) {
    const paths = new Map((catalog?.repositories || []).map((row) => [row.id, row]));
    return Object.entries(quality?.repositories || {}).map(([id, own]) => {
      const repository = paths.get(id);
      // The feature map is project-wide; a repository row judges its lanes and UI.
      // Domains are project-wide too, but every repository is judged against them.
      const value = pyramidReadiness({ ...facts, featureMap: undefined, domains: facts.featureMap?.domains ?? 0, configured: true,
        ...repositoryOwnFacts(repository, facts, root),
        lanes: own.lanes, findings: own.findings, statuses: own.statuses, histories: own.histories || {},
        settings: facts.repositorySettings?.[id]?.settings, unscanned: facts.repositorySettings?.[id]?.unscanned || {},
        testFiles: own.lanes?.test || !repository ? null : attempt(() => testFilesOf(repository.path)) ?? null });
      return { id, onboardedAt: own.onboardedAt || null,
        layers: value.layers.filter((layer) => REPOSITORY_LAYERS.includes(layer.layer))
          .map(({ layer, percent, met, measured }) => ({ layer, percent, met, measured })),
        ui: value.criteria.filter((row) => row.id.startsWith("ui-") && row.status !== "not-applicable")
          .map(({ id: criterion, label, status, next }) => ({ id: criterion, label, status, next: next || null })),
        // The repository's own AGENTS.md/CLAUDE.md and REVIEW.md, not the root's.
        guides: !repository || repository.type === "root" ? []
          : (attempt(() => guideReadiness(repository.path)) || []).filter((row) => row.level !== "ok")
            .map(({ id: guide, detail, next }) => ({ id: guide, detail, next })) };
    });
  }

  function onboarding(quality, catalog) {
    const repositories = catalog?.repositories || [];
    if (repositories.filter((repository) => repository.type !== "root").length < 1) return null;
    return { unlisted: quality?.unlisted || null, ...onboardingCandidates({ repositories,
      onboarded: new Set(Object.keys(quality?.repositories || {})),
      changed: changesPerRepository(attempt(changeStates) || []) }) };
  }

  function readinessValue() {
    const quality = attempt(laneStates) || null;
    const catalog = attempt(repositoryCatalog);
    const plan = onboarding(quality, catalog);
    // A control root of several repositories is not one UI: skip its scan.
    const facts = readinessFacts(quality, plan ? { perRepository: true } : undefined);
    const value = pyramidReadiness(facts);
    return plan ? { ...value, onboarding: plan, repositories: repositoryRows(facts, quality, catalog) } : value;
  }

  function showReadiness(flags = {}) {
    const value = readinessValue();
    log(flags.pretty ? readinessText(value) : JSON.stringify(value, null, 2));
    return value;
  }

  // One `doctor` setup row: each layer's percent and the next step for the
  // weakest measured layer, top of the pyramid first. Never an error.
  function readinessRow() {
    const value = readinessValue();
    const detail = value.layers.map((layer, index) =>
      `${index + 1} ${layer.layer} ${layer.percent === null ? "unmeasured" : `${layer.percent}%`}`).join(", ") +
      (value.onboarding ? `; onboarded ${value.onboarding.onboarded}/${value.onboarding.total} repositories` : "");
    return value.focus
      ? { id: "pyramid", level: "info", detail, next: value.focus.next }
      : { id: "pyramid", level: "ok", detail, next: null };
  }

  return { readinessValue, showReadiness, readinessRow };
}
