// Facts for the prose layer read from project files: whether the agent guide
// is a map (short, its script commands defined, its local links present),
// whether every data domain is named and explained, whether decisions are
// recorded with their reasons, whether SECURITY.md says something, and
// whether a project that deploys has runbooks.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, posix } from "node:path";
import { MAXIMUM_GUIDE_LINES, guideReadiness } from "./guide-readiness.mjs";
import { globFiles } from "./verification-readiness.mjs";
import { lineCount } from "./source-scan.mjs";

const list = (value) => Array.isArray(value) ? value : [];
const text = (value) => typeof value === "string" ? value.trim() : "";
const MAXIMUM_MARKDOWN_BYTES = 512 * 1024;

function read(root, path) {
  try { return statSync(join(root, path)).size <= MAXIMUM_MARKDOWN_BYTES ? readFileSync(join(root, path), "utf8") : null; }
  catch { return null; }
}

// Local paths a markdown file links to that do not exist: [label](path)
// links, skipping URLs, mail, anchors, and template placeholders.
export function brokenLinks(root, file, markdown) {
  const base = dirname(file);
  const broken = new Set();
  for (const match of String(markdown).replace(/```[\s\S]*?```/g, "").matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
    const target = match[1].split("#")[0];
    if (!target || /^[a-z][a-z0-9+.-]*:/i.test(target) || /[<>{}*]/.test(target)) continue;
    const path = posix.normalize(target.startsWith("/") ? target.slice(1) : posix.join(base === "." ? "" : base, target));
    // Only a ../ segment leaves the repository; a name like ..notes.md does not.
    if (path === ".." || path.startsWith("../") || !existsSync(join(root, path))) broken.add(target);
  }
  return [...broken];
}

// { guides, problems: [...] } for CLAUDE.md and AGENTS.md.
export function guideMapFacts(root) {
  const guides = ["CLAUDE.md", "AGENTS.md"].filter((name) => existsSync(join(root, name)));
  const problems = [];
  for (const name of guides) {
    const content = read(root, name);
    if (content === null) { problems.push(`${name} is too large to read (over 512 KiB)`); continue; }
    const lines = lineCount(content);
    if (lines > MAXIMUM_GUIDE_LINES) problems.push(`${name} is ${lines} lines (limit ${MAXIMUM_GUIDE_LINES})`);
    const broken = brokenLinks(root, name, content);
    if (broken.length) problems.push(`${name} links missing ${broken.slice(0, 3).join(", ")}`);
  }
  const stale = guideReadiness(root).find((row) => row.id === "agent-guide" && /package\.json lacks/.test(row.detail || ""));
  if (stale) problems.push(...stale.detail.split("; ").filter((part) => /package\.json lacks/.test(part)));
  return { guides: guides.length, problems };
}

// { domains, unexplained: [...] } or null without declared domains.
export function domainLanguageFacts(map) {
  const domains = list(map?.domains).filter((domain) => domain && typeof domain.id === "string");
  if (!domains.length) return null;
  return { domains: domains.length,
    unexplained: domains.filter((domain) => !text(domain.name) || !text(domain.summary)).map((domain) => domain.id) };
}

const markdownIn = (root, directory) => {
  try { return readdirSync(join(root, directory)).filter((name) => name.endsWith(".md") && !/^readme\.md$/i.test(name)); }
  catch { return []; }
};

// The first place decisions are recorded with reasons, or null.
export function decisionRecords(root) {
  for (const directory of ["docs/adr", "docs/decisions", "adr", "decisions", "doc/adr", "docs/architecture/decisions"]) {
    const records = markdownIn(root, directory);
    if (records.length) return { source: directory, count: records.length };
  }
  let specs = [];
  try { specs = readdirSync(join(root, "openspec", "specs")); } catch { specs = []; }
  // A durable decision compiles to "- **Rationale (id):** choice — reason".
  const reasoned = specs.filter((name) => /^#+\s*Rationale\b|^\s*(?:-\s*)?\*\*Rationale\b/m.test(read(root, `openspec/specs/${name}/spec.md`) || ""));
  return reasoned.length ? { source: "openspec/specs (Rationale)", count: reasoned.length } : null;
}

// Whether SECURITY.md says more than its headings.
export function securityGuide(root) {
  const content = read(root, "SECURITY.md") ?? read(root, ".github/SECURITY.md") ?? read(root, "docs/SECURITY.md");
  if (content === null) return false;
  return content.split("\n").filter((line) => line.trim() && !/^\s*#/.test(line)).join(" ").split(/\s+/).filter(Boolean).length >= 10;
}

const DEPLOY_FILES = ["Dockerfile", "docker-compose.yml", "docker-compose.yaml", "compose.yaml", "fly.toml", "render.yaml",
  "Procfile", "app.yaml", "serverless.yml", "vercel.json", "netlify.toml", "Chart.yaml"];
const DEPLOY_DIRECTORIES = ["k8s", "kubernetes", "helm", "terraform", "infra", "deploy", "deployment"];

// charts/ deploys only as Helm charts (charts/<name>/Chart.yaml); a UI's
// charts folder does not.
function helmCharts(root) {
  try {
    return readdirSync(join(root, "charts"), { withFileTypes: true })
      .some((entry) => entry.isDirectory() && existsSync(join(root, "charts", entry.name, "Chart.yaml")));
  } catch { return false; }
}

function deploys(root) {
  if (DEPLOY_FILES.some((name) => existsSync(join(root, name)))) return true;
  if (DEPLOY_DIRECTORIES.some((name) => existsSync(join(root, name))) || helmCharts(root)) return true;
  try { return readdirSync(join(root, ".github", "workflows")).some((name) => /deploy|release|cd\b/i.test(name)); }
  catch { return false; }
}

// { applicable, source } : not applicable when nothing deploys.
export function runbookFacts(root) {
  if (!deploys(root)) return { applicable: false, source: null };
  const directory = ["docs/runbooks", "runbooks", "docs/runbook", "ops/runbooks"].find((name) => markdownIn(root, name).length);
  // A release procedure is the runbook of a project that ships by releasing.
  const file = ["RUNBOOK.md", "docs/runbook.md", "docs/RUNBOOK.md", "OPERATIONS.md", "RELEASING.md"].find((name) => existsSync(join(root, name)));
  return { applicable: true, source: directory || file || null };
}

const ARCHITECTURE_DOCS = ["docs/architecture.md", "ARCHITECTURE.md", "docs/ARCHITECTURE.md", "architecture.md"];
const DIRECTION = /->|→|\bdepends? on\b|\bmay (?:not )?(?:import|depend|call|use)\b|\bmust not (?:import|depend|call|use)\b|\bimports?\b|\binward\b|\bdependency (?:rule|direction)\b|พึ่งพา|ห้าม import/i;
const WHERE = /what goes where|\bgoes (?:in|into|to)\b|\bbelongs? (?:in|to)\b|\blives? (?:in|under)\b|\bput (?:it |them |code )?(?:in|into|under)\b|\bwhere (?:to|code|new)\b|วางที่|อยู่ที่|วางไว้/i;
const escaped = (name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const mentions = (markdown, name) => new RegExp(`(?<![A-Za-z0-9_-])${escaped(name)}(?![A-Za-z0-9_-])`, "i").test(markdown);

// Layers the feature map's `architecture` declares: `layers` are names or
// { name, paths }; a bare name with `architecture.module` (a glob such as
// backend/internal/modules/*) lives at <module>/<name>.
function declaredLayers(architecture) {
  const module = text(architecture?.module).replace(/\/+$/, "");
  return list(architecture?.layers).map((entry) => {
    const name = text(typeof entry === "string" ? entry : entry?.name);
    const paths = typeof entry === "object" && entry ? list(entry.paths).map(text).filter(Boolean) : [];
    return { name, paths: paths.length || !module ? paths : [`${module}/${name}/**`] };
  }).filter((layer) => layer.name);
}

const pathIsReal = (root, path) => /[*?]/.test(path) ? globFiles(root, path, { first: true }).length > 0 : existsSync(join(root, path));

// { doc, layers, missingFromDoc, noRealPath, direction, whereGoes } for the
// architecture document, or null when the map declares no `architecture.layers`
// (nothing to judge the document against). doc is null when no document exists.
export function architectureMapFacts(root, map) {
  const architecture = map?.architecture;
  const layers = declaredLayers(architecture);
  if (!layers.length) return null;
  const named = text(architecture?.doc);
  const doc = named || ARCHITECTURE_DOCS.find((name) => existsSync(join(root, name))) || null;
  const content = doc ? read(root, doc) : null;
  const facts = { doc: content === null ? null : doc, layers: layers.length, missingFromDoc: [],
    noRealPath: layers.filter((layer) => !layer.paths.some((path) => pathIsReal(root, path))).map((layer) => layer.name),
    direction: false, whereGoes: false };
  if (content === null) return facts;
  facts.missingFromDoc = layers.filter((layer) => !mentions(content, layer.name)).map((layer) => layer.name);
  facts.direction = DIRECTION.test(content);
  facts.whereGoes = WHERE.test(content);
  return facts;
}

// The architecture-map criterion's verdict from architectureMapFacts.
export function evaluateArchitectureMap(facts) {
  if (facts === undefined) return { status: "unmeasured", detail: "architecture document not read" };
  if (facts === null) return { status: "unmeasured", detail: "no architecture layers are declared in the feature map" };
  const problems = [];
  if (!facts.doc) problems.push("no architecture document (docs/architecture.md or ARCHITECTURE.md)");
  else {
    if (facts.missingFromDoc.length) problems.push(`layer(s) the document does not name: ${facts.missingFromDoc.slice(0, 5).join(", ")}`);
    if (!facts.direction) problems.push("no stated dependency direction");
    if (!facts.whereGoes) problems.push("no statement of what code goes where");
  }
  if (facts.noRealPath.length) problems.push(`layer(s) without a real path: ${facts.noRealPath.slice(0, 5).join(", ")}`);
  return problems.length ? { status: "unmet", detail: problems.join("; "),
    next: "write the architecture document: each layer, which way dependencies point, and what kind of code goes in which layer; point every layer at its real paths in openspec/feature-map.json architecture" }
    : { status: "met", detail: `${facts.doc} names ${facts.layers} layer(s), their direction and where code goes` };
}
