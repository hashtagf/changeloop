// What Prove will judge about the files an EDIT or REPAIR hands the agent,
// told before it writes code: CRAP debt and the coverage floor, baselined
// findings and the size/complexity ceilings, lessons enforced on the path,
// review findings that keep recurring in the folder, the architecture layer
// and the domain's reference implementation, and the advisory risk level.
// Lines are ordered "would fail Prove" > debt > advice and cut to a byte
// budget; a source that is missing or unreadable is named in `unavailable`
// and never reads as clean. Built within a time budget: later than that, or on
// any error, the value is empty with its status, like relatedFiles. Read only;
// paths and numbers from the project's own results, no file content.
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, sep } from "node:path";
import { classifyChangeRisk } from "../core/risk-level.mjs";
import { LESSON_CODE } from "../contracts/lesson-enforcement.mjs";
import { REVIEW_FINDING_CODE_GUIDE } from "../contracts/review-finding-codes.mjs";
import { layerOf } from "./architecture-layers.mjs";
import { domainsOf, pathIn, readFeatureMapFile } from "./data-domains.mjs";
import { DEFAULT_CONSUMER_QUALITY_POLICY, CODEBASE_FLOORS, laneThreshold } from "./quality-policy.mjs";
import { pathMatches } from "./quality-evaluator.mjs";
import { referencesOf } from "./reference-implementations.mjs";
import { lineCount } from "./source-scan.mjs";

export const QUALITY_CONTEXT_BYTES = 1536;
export const QUALITY_CONTEXT_BUDGET_MS = 300;
const MAX_FILES = 8;
const MAX_FOLDERS = 3;
const LINE_CHARS = 170;
const NEAR_CEILING = 0.9;
const NEAR_CRAP = 0.75;
const RESULTS = ".foundation/quality/results";
const CONFIG = "quality/foundation-quality.json";
// Baselined finding lanes counted per file, under the name the agent sees.
const FINDING_LANES = Object.freeze([
  ["duplication", "duplication"], ["file-size", "file-size"], ["nesting-depth", "nesting"],
  ["function-size", "function-size"], ["cognitive-complexity", "complexity"], ["lint", "lint"],
  ["workaround-comments", "stopgap-comment"]
]);
const BASELINE_FILES = Object.freeze({ "workaround-comments": "workaround-comments" });
const LIMIT_LABELS = Object.freeze({
  "file-size": "file", "function-size": "fn", "cognitive-complexity": "complexity",
  "nesting-depth": "nesting", duplication: "dup"
});

const slash = (path) => path.split(sep).join("/");
const clip = (text, length = LINE_CHARS) => String(text).replace(/\s+/g, " ").trim().slice(0, length);

function json(path) {
  try { return JSON.parse(readFileSync(path, "utf8")); }
  catch (error) { if (error?.code === "ENOENT" || error instanceof SyntaxError) return null; throw error; }
}

const first = (...paths) => { for (const path of paths) { const value = json(path); if (value) return value; } return null; };

function relativeFiles(workspace, files) {
  const out = [];
  for (const file of files) {
    const path = isAbsolute(file) ? slash(relative(workspace, file)) : slash(String(file));
    if (!path || path.startsWith("..") || isAbsolute(path) || out.includes(path)) continue;
    try { if (statSync(join(workspace, path)).isFile()) out.push(path); } catch (error) { if (error?.code !== "ENOENT" && error?.code !== "ENOTDIR") throw error; } // new or removed: no context
  }
  return out.slice(0, MAX_FILES);
}

function repositoryOf(config) {
  const rows = Array.isArray(config?.repositories) ? config.repositories : [];
  return rows.find((row) => row?.id === "root") || rows[0] || null;
}

// The module-boundaries lane's modules/allow, when it declares no layers.
function boundariesOf(repository) {
  const lane = Object.entries(repository?.providers || {}).find(([key, value]) =>
    (key === "module-boundaries" || key.startsWith("module-boundaries:")) && value?.adapter === "module-boundaries" &&
    Array.isArray(value.modules) && value.allow && typeof value.allow === "object")?.[1];
  return lane ? { modules: lane.modules, allow: lane.allow } : null;
}

function layersOf(repository) {
  return Object.entries(repository?.providers || {}).find(([key, value]) =>
    (key === "module-boundaries" || key.startsWith("module-boundaries:")) &&
    value?.adapter === "module-boundaries" && value.layers && !Array.isArray(value.layers))?.[1].layers || null;
}

// The ceilings the project's own lanes apply, as one short string; only for
// lanes the project configures, so nothing is claimed for a lane it lacks.
function limitsText(policy, repository) {
  const parts = [];
  for (const capability of Object.keys(LIMIT_LABELS)) {
    const provider = Object.entries(repository?.providers || {})
      .find(([key]) => key === capability || key.startsWith(`${capability}:`))?.[1];
    if (!provider) continue;
    const value = laneThreshold(capability, provider, policy);
    if (Number.isFinite(value)) parts.push(`${LIMIT_LABELS[capability]}${capability === "duplication" ? " window " : "<="}${value}`);
  }
  if (Object.keys(repository?.providers || {}).some((key) => key === "lint" || key.startsWith("lint:") || key === "type-check"))
    parts.push("lint/type: no new findings");
  if (policy.crap) parts.push(`crap max new ${policy.crap.maximumNew}, warn ${policy.crap.warning}`);
  if (policy.coverage) parts.push(`coverage unit ${policy.coverage.unitChangedMinimum}% integration ${policy.coverage.integrationChangedMinimum}%`);
  return parts.join("; ");
}

function crapLines({ workspace, root, repositoryId, policy, paths }) {
  const data = first(join(root, RESULTS, repositoryId, "crap.json"), join(workspace, "quality", "baselines", repositoryId, "crap-v1.json"),
    join(root, "quality", "baselines", repositoryId, "crap-v1.json"));
  if (!data) return { unavailable: true, lines: [] };
  const floors = { unit: policy.coverage?.unitChangedMinimum, integration: policy.coverage?.integrationChangedMinimum };
  const lines = [];
  for (const path of paths) {
    const rows = (Array.isArray(data.functions) ? data.functions : []).filter((row) => row?.path === path)
      .sort((left, right) => (right.crap || 0) - (left.crap || 0));
    for (const row of rows.slice(0, 3)) {
      const floor = floors[row.coverageClass || "unit"];
      const low = Number.isFinite(row.coveragePercent) && Number.isFinite(floor) && row.coveragePercent < floor;
      const max = policy.crap?.maximumNew;
      const over = Number.isFinite(max) && row.crap >= max;
      const near = Number.isFinite(max) && row.crap >= max * NEAR_CRAP;
      if (!low && !near && !over) continue;
      const name = clip(String(row.id || "?").split(".").pop(), 40);
      lines.push({ path, priority: low || over ? 0 : 1,
        text: `crap: ${name}:${row.line ?? "?"} crap ${row.crap}${max ? ` (new max ${max})` : ""}, ` +
          `coverage ${row.coveragePercent ?? "?"}% (${row.coverageClass || "unit"} floor ${floor ?? "?"}%)${low ? " below floor" : ""}` });
    }
  }
  return { lines };
}

function findingLines({ workspace, root, repositoryId, paths, policy, repository }) {
  const ceiling = Number(policy.findings?.fileSizeCeiling || CODEBASE_FLOORS["file-size"].limit);
  const counts = new Map(paths.map((path) => [path, new Map()]));
  const unavailable = [];
  for (const [lane, label] of FINDING_LANES) {
    const name = BASELINE_FILES[lane] || lane;
    const data = first(join(workspace, "quality", "baselines", repositoryId, `${name}-v1.json`),
      join(root, "quality", "baselines", repositoryId, `${name}-v1.json`));
    const configured = Object.keys(repository?.providers || {}).some((key) => key === lane || key.startsWith(`${lane}:`));
    if (!data) { if (configured) unavailable.push(lane); continue; }
    for (const finding of Array.isArray(data.findings) ? data.findings : []) {
      const row = counts.get(finding?.path);
      if (row) row.set(label, (row.get(label) || 0) + 1);
    }
  }
  const lines = [];
  for (const path of paths) {
    let size = 0;
    try { size = lineCount(readFileSync(join(workspace, path), "utf8")); } catch { unavailable.push("file-size"); }
    if (size >= ceiling * NEAR_CEILING) lines.push({ path, priority: 0,
      text: `file-size: ${size} of ${ceiling} lines; ${size > ceiling ? "over: split before adding" : "near: add code in a new module"}` });
    const row = [...counts.get(path)].filter(([, count]) => count);
    if (row.length) lines.push({ path, priority: 1,
      text: `baselined findings: ${row.map(([label, count]) => `${label}×${count}`).join(" ")}; new ones fail Prove` });
  }
  return { lines, unavailable };
}

function globsIn(cell) {
  return [...String(cell).matchAll(/`([^`]+)`/g)].map((match) => match[1].trim()).filter((token) => /[/*]/.test(token));
}

// Rows of the lessons table: [{ lesson, enforcedBy }] (date, lesson, incident, enforced by).
function lessonRows(markdown) {
  const rows = [];
  for (const line of markdown.split("\n")) {
    const cells = line.split("|").slice(1, -1).map((cell) => cell.trim());
    if (cells.length < 4 || /^-+$/.test(cells[0]) || cells[0].toLowerCase() === "date") continue;
    rows.push({ lesson: cells[1], enforcedBy: cells.at(-1) });
  }
  return rows;
}

function lessonLines({ workspace, root, paths }) {
  const text = [join(workspace, "openspec", "lessons.md"), join(root, "openspec", "lessons.md")]
    .find((path) => existsSync(path));
  if (!text) return [];
  const lines = [];
  for (const row of lessonRows(readFileSync(text, "utf8"))) {
    const tokens = globsIn(row.enforcedBy);
    for (const path of paths) {
      const hit = tokens.find((token) => token === path || pathMatches(path, [token]) ||
        (!/[*?]/.test(token) && path.startsWith(`${token.replace(/\/$/, "")}/`)));
      if (!hit) continue;
      lines.push({ path, priority: 2, text: `lesson (enforced by ${hit}): ${clip(row.lesson, 120)}` });
      break;
    }
  }
  return lines;
}

function referenceFor(path, map) {
  const domain = domainsOf(map).find((row) => pathIn(path, row.paths));
  if (!domain) return null;
  const reference = referencesOf(map).find((row) => row.domain === domain.id && row.path !== path);
  return { domain: domain.id, reference: reference?.path || null };
}

function architectureLines({ root, workspace, paths, layers, boundaries }) {
  let map = null;
  try { map = readFeatureMapFile(existsSync(join(workspace, "openspec", "feature-map.json")) ? workspace : root); }
  catch { map = null; }
  const lines = [];
  for (const path of paths) {
    const layer = layers ? layerOf(path, layers) : null;
    const ref = map ? referenceFor(path, map) : null;
    const module = !layer && boundaries ? boundaries.modules.find((row) => pathMatches(path, Array.isArray(row?.paths) ? row.paths : [])) : null;
    if (!layer && !module && !ref?.reference) continue;
    const parts = [];
    if (module && Array.isArray(boundaries.allow[module.name]))
      parts.push(`module ${module.name} may import ${boundaries.allow[module.name].join(", ") || "nothing"}`);
    if (layer) parts.push(`layer ${layer.layer} (${layer.module}) may import ${layer.mayImport.join(", ")}`);
    if (ref?.reference) parts.push(`${ref.domain} reference: ${ref.reference}`);
    lines.push({ path, priority: 2, text: parts.join("; ") });
  }
  return lines;
}

function riskLine({ workspace, root, paths, draft }) {
  const file = [join(workspace, "REVIEW.md"), join(root, "REVIEW.md")].find((path) => existsSync(path));
  if (!file) return null;
  const table = readFileSync(file, "utf8");
  if (!/^#{1,4}\s*Risk levels\b/im.test(table)) return null;
  const result = classifyChangeRisk({ paths, draft, table });
  if (!result.level) return null;
  const items = result.missing.length ? result.missing
    : result.checklist.filter((item) => item.status === "unknown").map((item) => item.label);
  const more = items.length > 3 ? ` (+${items.length - 3})` : "";
  return { priority: 2, text: `risk: ${result.label}${items.length ? `; ${result.missing.length ? "missing" : "to provide"}: ${items.slice(0, 3).join(", ")}${more}` : ""}` };
}

// recurringReviewFindings(root, folder) of lessons-runtime (same rule: a code
// in at least two changes under the folder, three at most), without its read
// of every runtime state (hundreds of MB in a long-lived project) or a parse of
// every attempt per advance: each attempt file is indexed as (code, path) in
// .foundation/cache, keyed by its size and mtime, so a warm advance only
// stats the files. A cache that cannot be read or written is rebuilt or skipped.
const RECURRING_MIN_CHANGES = 2;
const INDEX_FILE = join(".foundation", "cache", "quality-context-review-index.json");

function recurringIndex(root, persist) {
  const evidenceDir = join(root, ".foundation", "evidence");
  if (!existsSync(evidenceDir)) return [];
  let cache = null;
  try { cache = json(join(root, INDEX_FILE)); } catch { cache = null; }
  const known = cache?.version === 1 && cache.files && typeof cache.files === "object" ? cache.files : {};
  const files = {}, rows = [];
  let misses = 0;
  for (const change of readdirSync(evidenceDir)) {
    const dir = join(evidenceDir, change, "review-attempts");
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir).filter((file) => file.endsWith(".json"))) {
      const key = `${change}/${name}`;
      const stat = statSync(join(dir, name));
      const entry = known[key];
      let found = entry && entry[0] === stat.mtimeMs && entry[1] === stat.size ? entry[2] : null;
      if (!found) {
        misses += 1;
        const value = json(join(dir, name));
        found = (Array.isArray(value?.findings) ? value.findings : []).filter((finding) =>
          LESSON_CODE.test(String(finding?.code || "")) && finding.code !== "other")
          .map((finding) => [finding.code, String(finding.path || "").replace(/^\.?\//, "")]);
      }
      files[key] = [stat.mtimeMs, stat.size, found];
      for (const [code, path] of found) rows.push({ change, code, path });
    }
  }
  if (persist && (misses || Object.keys(known).length !== Object.keys(files).length)) {
    try {
      mkdirSync(join(root, ".foundation", "cache"), { recursive: true });
      const target = join(root, INDEX_FILE), temporary = `${target}.${process.pid}.tmp`;
      writeFileSync(temporary, JSON.stringify({ version: 1, files }));
      renameSync(temporary, target);
    } catch (error) { if (!error?.code) throw error; } // an unwritable index is a speed-up lost, never an error
  }
  return rows;
}

function recurringReader(root, persist) {
  const rows = recurringIndex(root, persist);
  return (folder) => {
    const prefix = String(folder || "").replace(/^\.?\//, "").replace(/\/+$/, "");
    const groups = new Map();
    for (const row of rows) {
      if (prefix && row.path !== prefix && !row.path.startsWith(`${prefix}/`)) continue;
      const group = groups.get(row.code) || new Set();
      group.add(row.change);
      groups.set(row.code, group);
    }
    return [...groups].filter(([, changes]) => changes.size >= RECURRING_MIN_CHANGES)
      .map(([code, changes]) => ({ code, summary: REVIEW_FINDING_CODE_GUIDE[code] || code, changes: changes.size }))
      .sort((left, right) => right.changes - left.changes || (left.code < right.code ? -1 : 1)).slice(0, 3);
  };
}

function recurringLines({ root, paths, priorFailures, clock, deadline, persist }) {
  const recurring = recurringReader(root, persist);
  const known = new Set((priorFailures || []).map((row) => row?.code).filter(Boolean));
  const lines = [], seen = new Set();
  for (const folder of [...new Set(paths.map((path) => dirname(path)))].slice(0, MAX_FOLDERS)) {
    if (clock() > deadline) break;
    for (const finding of recurring(folder)) {
      if (known.has(finding.code) || seen.has(`${folder}\0${finding.code}`)) continue;
      seen.add(`${folder}\0${finding.code}`);
      lines.push({ path: paths.find((path) => dirname(path) === folder), priority: 2,
        text: `recurring review finding in ${folder}/ (${finding.changes} changes): ${finding.code} ${clip(finding.summary, 60)}` });
    }
  }
  return lines;
}

// Fits the ordered lines into the byte budget; the rest are counted.
function pack({ limits, risk, lines, bytes }) {
  /** @type {Record<string, any>} */
  const value = { status: "built", ...(limits ? { limits } : {}), files: {} };
  const size = (candidate) => Buffer.byteLength(JSON.stringify(candidate));
  let dropped = 0;
  for (const line of [...(risk ? [risk] : []), ...lines].sort((left, right) => left.priority - right.priority)) {
    const target = line.path ?? "*";
    const had = value.files[target];
    value.files[target] = [...(had || []), line.text];
    if (size(value) > bytes - 24) { // 24: room for `truncated`
      if (had) value.files[target] = had; else delete value.files[target];
      dropped += 1;
    }
  }
  if (dropped) value.truncated = dropped;
  return value;
}

/**
 * @param {{ workspace?: string | null, root?: string | null, files?: string[], draft?: any,
 *   priorFailures?: any[], persist?: boolean, bytes?: number, budgetMs?: number, clock?: () => number }} input
 * @returns {{ qualityContext?: Record<string, any> }}
 */
export function qualityContext({
  workspace = null, root = null, files = [], draft = null, priorFailures = [], persist = true,
  bytes = QUALITY_CONTEXT_BYTES, budgetMs = QUALITY_CONTEXT_BUDGET_MS, clock = () => performance.now()
} = {}) {
  if (!workspace) return {};
  const base = root || workspace;
  try {
    const started = clock();
    const deadline = started + budgetMs;
    const paths = relativeFiles(workspace, files);
    const config = first(join(workspace, CONFIG), join(base, CONFIG));
    // Files a task creates get no per-file lines, but still the limits they must meet.
    if (!paths.length && !config) return { qualityContext: { status: "no-existing-files" } };
    const repository = repositoryOf(config);
    const repositoryId = repository?.id || "root";
    const policy = { ...DEFAULT_CONSUMER_QUALITY_POLICY, ...(config?.policy || {}) };
    const lines = [], unavailable = [];
    const guarded = (name, build) => {
      if (clock() > deadline) throw Object.assign(new Error("budget"), { budget: true });
      try { return build(); } catch (error) { if (error?.budget) throw error; unavailable.push(name); return []; }
    };
    if (config) {
      lines.push(...guarded("crap", () => {
        const crap = crapLines({ workspace, root: base, repositoryId, policy, paths });
        if (crap.unavailable) unavailable.push("crap");
        return crap.lines;
      }));
      lines.push(...guarded("findings", () => {
        const found = findingLines({ workspace, root: base, repositoryId, paths, policy, repository });
        unavailable.push(...found.unavailable);
        return found.lines;
      }));
    }
    lines.push(...guarded("lessons", () => lessonLines({ workspace, root: base, paths })));
    lines.push(...guarded("architecture", () => architectureLines({ root: base, workspace, paths, layers: layersOf(repository), boundaries: boundariesOf(repository) })));
    const risk = guarded("risk", () => [riskLine({ workspace, root: base, paths, draft })].filter(Boolean))[0] || null;
    lines.push(...guarded("recurring", () => recurringLines({ root: base, paths, priorFailures, clock, deadline, persist })));
    if (clock() > deadline) return { qualityContext: { status: "skipped-budget" } };
    if (!lines.length && !risk && !config) return { qualityContext: { status: unavailable.length ? `unavailable: ${unavailable.join(", ")}` : "no-data" } };
    const value = pack({ limits: config ? limitsText(policy, repository) : null, risk, lines, bytes });
    if (unavailable.length) value.unavailable = [...new Set(unavailable)];
    return { qualityContext: value };
  } catch (error) {
    return { qualityContext: { status: error?.budget ? "skipped-budget" : `unavailable: ${error.message}` } };
  }
}

// The envelope's injected context builder with the quality context added
// beside whatever `related` returns (relatedFiles, priorFailures, ...). A
// project with no quality data, lessons, or risk table gets a status only.
export function withQualityContext(related, { root }) {
  return (input) => {
    const base = related(input);
    return { ...base, ...qualityContext({ ...input, root, priorFailures: base?.priorFailures }) };
  };
}
