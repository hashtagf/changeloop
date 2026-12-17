// A project's feature map: the features its users meet, each with the paths
// that implement it, so people and agents name the same thing. Project-owned
// at openspec/feature-map.json; Change Loop seeds it once and never rewrites it.
// Investigation and change intake read it as grounding, `features` checks it
// and names the features a change touches, and the approval page lists them.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { leasePathIsAllowed } from "../../core/graph-execution.mjs";
import { bestEffort } from "../../core/best-effort.mjs";
import { taskBlocks, taskMetadata } from "../../contracts/change-artifacts.mjs";

export const PROJECT_FEATURE_MAP_PATH = "openspec/feature-map.json";

const list = (value) => Array.isArray(value) ? value : [];
const text = (value) => typeof value === "string" ? value.trim() : "";

export function readProjectFeatureMap(root) {
  const path = join(root, PROJECT_FEATURE_MAP_PATH);
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8"));
}

// `exists(path)` reports whether a repository-relative path exists; omit it to
// skip path checks (for example in a sandbox that has not copied every file).
export function validateProjectFeatureMap(map, { exists = null } = {}) {
  const issues = [];
  if (!map || map.version !== 1 || !Array.isArray(map.features))
    return [`${PROJECT_FEATURE_MAP_PATH} must be { "version": 1, "features": [...] }`];
  const ids = new Set();
  for (const [index, feature] of map.features.entries()) {
    const label = text(feature?.id) || `features[${index}]`;
    if (!/^[a-z0-9][a-z0-9-]*$/.test(text(feature?.id))) issues.push(`${label}: id must be kebab-case`);
    else if (ids.has(feature.id)) issues.push(`${label}: duplicate id`);
    ids.add(feature?.id);
    if (!text(feature?.name)) issues.push(`${label}: name is required`);
    if (!text(feature?.summary)) issues.push(`${label}: summary says what the user sees or does`);
    if (!list(feature?.paths).length || list(feature.paths).some((path) => !text(path)))
      issues.push(`${label}: paths must list the files or globs that implement it`);
    for (const field of ["tests", "docs", "specs"])
      if (feature?.[field] !== undefined && (!Array.isArray(feature[field]) || feature[field].some((path) => !text(path))))
        issues.push(`${label}: ${field} must be a list of paths`);
    if (exists) for (const field of ["tests", "docs", "specs"])
      for (const path of list(feature?.[field]))
        if (!/[*?]/.test(path) && !exists(path)) issues.push(`${label}: ${field} path does not exist: ${path}`);
    if (exists) for (const path of list(feature?.paths)) {
      const literal = String(path).replace(/\/\*\*?$/, "").replace(/\/$/, "");
      if (!/[*?]/.test(literal) && !exists(literal)) issues.push(`${label}: paths entry does not exist: ${path}`);
    }
  }
  issues.push(...domainIssues(map), ...journeyIssues(map));
  return issues;
}

// A feature's journey: { critical, preconditions, outcomes, e2e }.
function journeyIssues(map) {
  return map.features.flatMap((feature, index) => feature?.journey === undefined ? []
    : oneJourneyIssues(feature.journey, `${text(feature?.id) || `features[${index}]`}: journey`));
}

const stringList = (value) => Array.isArray(value) && value.every((item) => text(item));

function oneJourneyIssues(journey, label) {
  if (!journey || typeof journey !== "object" || Array.isArray(journey)) return [`${label} must be an object`];
  const issues = journey.critical === undefined || typeof journey.critical === "boolean" ? []
    : [`${label}.critical must be true or false`];
  for (const field of ["preconditions", "outcomes", "e2e"])
    if (journey[field] !== undefined && !stringList(journey[field])) issues.push(`${label}.${field} must be a list of non-empty strings`);
  return issues;
}

const DOMAIN_FIELDS = new Set(["id", "name", "summary", "paths", "api", "contract", "data", "invariants", "references"]);
const pathList = (value) => Array.isArray(value) && value.every((path) => text(path));

// Optional data domains, shared SDKs, references, and ignore globs: the codebase
// layer's declarations. Each piece of data has exactly one owning domain.
function domainIssues(map) {
  const issues = [];
  if (map.domains !== undefined && !Array.isArray(map.domains)) return ["domains must be a list"];
  const domainIds = new Set();
  const owners = new Map();
  for (const [index, domain] of list(map.domains).entries()) {
    const label = `domain ${text(domain?.id) || `domains[${index}]`}`;
    if (!/^[a-z0-9][a-z0-9-]*$/.test(text(domain?.id))) issues.push(`${label}: id must be kebab-case`);
    else if (domainIds.has(domain.id)) issues.push(`${label}: duplicate id`);
    domainIds.add(domain?.id);
    for (const field of Object.keys(domain || {}))
      if (!DOMAIN_FIELDS.has(field)) issues.push(`${label}: unknown field '${field}'`);
    if (!list(domain?.paths).length || !pathList(domain.paths)) issues.push(`${label}: paths must list the code it owns`);
    for (const field of ["api", "contract"])
      if (domain?.[field] !== undefined && !pathList(domain[field])) issues.push(`${label}: ${field} must be a list of paths`);
    for (const entry of list(domain?.data)) {
      const name = typeof entry === "string" ? entry : text(entry?.name);
      if (!name) { issues.push(`${label}: each data entry needs a name`); continue; }
      if (owners.has(name)) issues.push(`${label}: data '${name}' is already owned by domain ${owners.get(name)}; one owner per data`);
      else owners.set(name, domain.id);
    }
    for (const invariant of list(domain?.invariants))
      if (!text(invariant?.id) || !text(invariant?.statement) || (invariant.tests !== undefined && !Array.isArray(invariant.tests)))
        issues.push(`${label}: each invariant needs id, statement, and a tests list`);
  }
  for (const [index, feature] of map.features.entries())
    if (feature?.domain !== undefined && !domainIds.has(feature.domain))
      issues.push(`${text(feature?.id) || `features[${index}]`}: domain '${feature.domain}' is not declared`);
  for (const sdk of list(map.sdks))
    if (!text(sdk?.id) || !pathList(sdk?.paths) || !list(sdk?.forbids).length || !pathList(sdk.forbids))
      issues.push(`sdk ${text(sdk?.id) || "(no id)"}: needs id, paths, and the imports it forbids`);
  for (const reference of [...list(map.references), ...list(map.domains).flatMap((domain) => list(domain?.references))])
    if (!text(reference?.path)) issues.push("each reference needs a path");
    else if (reference.domain !== undefined && !domainIds.has(reference.domain))
      issues.push(`reference ${reference.path}: domain '${reference.domain}' is not declared`);
  if (map.ignore !== undefined && !pathList(map.ignore)) issues.push("ignore must be a list of globs");
  return issues;
}

// The literal directory or file a `[paths:]` scope or glob starts from.
function prefixOf(scope) {
  const parts = String(scope).replace(/^\.\//, "").split("/");
  const fixed = [];
  for (const part of parts) { if (/[*?]/.test(part)) break; fixed.push(part); }
  return fixed.join("/");
}

// Features whose paths overlap any of the given changed paths or task scopes.
// A scope overlaps a feature when either one's literal prefix contains the other.
export function featuresForPaths(map, paths) {
  if (!map || !Array.isArray(map.features)) return [];
  const scopes = [...new Set(list(paths).map((path) => String(path).replace(/^\.\//, "")).filter(Boolean))];
  const overlaps = (featurePath, scope) => {
    if (leasePathIsAllowed(scope, [featurePath]) || leasePathIsAllowed(prefixOf(scope), [featurePath])) return true;
    const a = prefixOf(featurePath);
    const b = prefixOf(scope);
    return Boolean(a && b) && (a === b || a.startsWith(`${b}/`) || b.startsWith(`${a}/`));
  };
  return map.features
    .filter((feature) => list(feature?.paths).some((featurePath) => scopes.some((scope) => overlaps(featurePath, scope))))
    .map((feature) => ({ id: feature.id, name: feature.name }));
}

// Features whose code the changed files touch while none of the feature's
// declared `docs` changed: the docs a person should check before Land. Advice
// only; a feature without `docs` is never listed, and docs or tests changes
// alone do not count as code.
export function featureDocsToReview(map, changedPaths) {
  if (!map || !Array.isArray(map.features)) return [];
  const changed = [...new Set(list(changedPaths).map((path) => String(path).replace(/^\.\//, "")).filter(Boolean))];
  const within = (path, globs) => list(globs).some((glob) => path === glob || leasePathIsAllowed(path, [glob]));
  return map.features.flatMap((feature) => {
    const docs = list(feature?.docs).filter((path) => text(path));
    if (!docs.length) return [];
    const code = changed.filter((path) => within(path, feature.paths) && !within(path, docs) && !within(path, feature.tests));
    if (!code.length || changed.some((path) => within(path, docs))) return [];
    return [{ id: feature.id, name: feature.name, changed: code.slice(0, 3), docs }];
  });
}

// The feature map describes the root repository; a [repo:<id>] task's paths
// are relative to its own repository and name no root feature.
export function rootTaskPaths(tasks) {
  return list(tasks).filter((task) => (text(task?.repository) || "root") === "root")
    .flatMap((task) => list(task?.paths));
}

export function projectFeaturesForDraft(root, draft) {
  let map = null;
  try { map = readProjectFeatureMap(root); }
  catch (error) { return { available: false, error: `invalid ${PROJECT_FEATURE_MAP_PATH}: ${error.message}`, features: [] }; }
  if (!map) return { available: false, features: [] };
  return { available: true, features: featuresForPaths(map, rootTaskPaths(draft?.tasks)) };
}

// `features [--change <id>]`: validates the map and, for a change, names the
// features its task scopes and changed files touch.
export function createProjectFeaturesCommand({
  root, loadRuntime, activeChangePath, canonicalChangedSurface, fail, log = console.log
}) {
  // Changed files of the root repository; none before Build has a sandbox.
  const changedPaths = (id, state) => bestEffort(() => canonicalChangedSurface(id, state)
    .filter((row) => (row.repositoryId || "root") === "root").map((row) => row.path), []);
  const taskScopes = (changeDir) => {
    const tasks = join(changeDir, "tasks.md");
    return existsSync(tasks)
      ? rootTaskPaths(taskBlocks(readFileSync(tasks, "utf8")).map(taskMetadata)) : [];
  };
  function featuresValue(flags = {}) {
    let map;
    try { map = readProjectFeatureMap(root); }
    catch (error) { fail(`invalid ${PROJECT_FEATURE_MAP_PATH}: ${error.message}`); }
    if (!map) return { path: PROJECT_FEATURE_MAP_PATH, available: false, issues: [], features: [],
      next: `write ${PROJECT_FEATURE_MAP_PATH} (seeded on install) to name this project's features` };
    const issues = validateProjectFeatureMap(map, { exists: (path) => existsSync(join(root, path)) });
    const value = { path: PROJECT_FEATURE_MAP_PATH, available: true, issues,
      features: map.features.map((feature) => ({ id: feature.id, name: feature.name, summary: feature.summary })) };
    if (flags.change) {
      const state = loadRuntime(flags.change);
      const scopes = [...taskScopes(activeChangePath(flags.change, state)), ...changedPaths(flags.change, state)];
      value.change = flags.change;
      value.touched = featuresForPaths(map, scopes);
      const docsToReview = featureDocsToReview(map, changedPaths(flags.change, state));
      if (docsToReview.length) value.docsToReview = docsToReview;
    }
    return value;
  }

  function showFeatures(flags = {}) {
    const value = featuresValue(flags);
    if (!flags.pretty) log(JSON.stringify(value, null, 2));
    else {
      const lines = [value.available ? `Features (${value.path}): ${value.features.length}` : `No feature map: ${value.next}`];
      for (const feature of value.features) lines.push(`- ${feature.id}: ${feature.name}`);
      for (const issue of value.issues) lines.push(`! ${issue}`);
      if (value.change) lines.push(`Touched by ${value.change}: ${value.touched.map((row) => row.id).join(", ") || "none"}`);
      for (const row of value.docsToReview || [])
        lines.push(`? ${row.id}: code changed (${row.changed.join(", ")}) but not its docs: ${row.docs.join(", ")}`);
      log(lines.join("\n"));
    }
    if (value.issues.length && flags.strict) fail(`${PROJECT_FEATURE_MAP_PATH} has ${value.issues.length} issue(s)`);
    return value;
  }

  return { featuresValue, showFeatures };
}

// Setup readiness rows for `doctor`: the project-owned files that make the
// project ready for agents. Never an error; each row names its next step.
export function projectSetupReadiness(root) {
  const rows = [];
  let map = null;
  let readError = null;
  try { map = readProjectFeatureMap(root); }
  catch (error) { readError = error.message; }
  if (readError) rows.push({ id: "feature-map", level: "warn",
    detail: `invalid ${PROJECT_FEATURE_MAP_PATH}: ${readError}`, next: `fix the JSON, then run 'cloop features --strict'` });
  else if (!map) rows.push({ id: "feature-map", level: "info",
    detail: `${PROJECT_FEATURE_MAP_PATH} is missing`,
    next: "rerun 'cloop init' to seed it, then ask the agent to onboard the project" });
  else {
    const issues = validateProjectFeatureMap(map, { exists: (path) => existsSync(join(root, path)) });
    if (!list(map.features).length) rows.push({ id: "feature-map", level: "warn",
      detail: `${PROJECT_FEATURE_MAP_PATH} names no features`,
      next: "ask the agent to onboard the project (skill: onboard), which drafts it for you to confirm" });
    else if (issues.length) rows.push({ id: "feature-map", level: "warn",
      detail: `${map.features.length} feature(s), ${issues.length} issue(s): ${issues[0]}`,
      next: "run 'cloop features --strict' and fix the listed paths" });
    else rows.push({ id: "feature-map", level: "ok", detail: `${map.features.length} feature(s)`, next: null });
  }
  rows.push(existsSync(join(root, "openspec", "lessons.md"))
    ? { id: "lessons", level: "ok", detail: "openspec/lessons.md present", next: null }
    : { id: "lessons", level: "info", detail: "openspec/lessons.md is missing",
      next: "rerun 'cloop init' to seed it" });
  return rows;
}
