// A selected prototype becomes part of the approved agreement: each file is
// copied into the packet, so the approval identity (which hashes every packet
// byte) binds it, and a binding record names the requirements, claims, and
// tasks it constrains. Build reads the copies; Prove compares against them.
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, isAbsolute, join, relative, resolve } from "node:path";
import { unique } from "../../core/values.mjs";
import { providerCapability } from "../../evidence/provider-catalog.mjs";
import { relativeInside } from "../../core/paths.mjs";

export const PROTOTYPE_DIR = "prototype";
export const PROTOTYPE_BINDING = `${PROTOTYPE_DIR}/binding.json`;
export const PROTOTYPE_MODES = Object.freeze(["strict", "advisory"]);

const text = (value) => typeof value === "string" && value.trim() ? value.trim() : "";
const isUrl = (value) => /^[a-z][a-z0-9+.-]*:\/\//i.test(text(value));
const covered = (value) => Array.isArray(value) ? unique(value.map(text).filter(Boolean)) : [];

export function prototypeCovers(selection) {
  return covered(selection?.covers);
}

// The design's origin (a Figma frame, a hosted mockup). A URL is never bound:
// it can change after approval, so only a file in the project is copied and
// pinned, and a selection with a URL but no file is advisory.
export function prototypeUrl(selection) {
  return text(selection?.url);
}

// Every file the selection binds, in order: the single reference, then each
// screen. A screen without its own covers shows the selection's requirements.
export function prototypeScreens(selection) {
  if (!selection || typeof selection !== "object") return [];
  const rows = [];
  if (text(selection.reference) && !isUrl(selection.reference))
    rows.push({ name: "", reference: text(selection.reference), covers: prototypeCovers(selection) });
  for (const screen of Array.isArray(selection.screens) ? selection.screens : [])
    if (screen && typeof screen === "object" && text(screen.reference) && !isUrl(screen.reference))
      rows.push({ name: text(screen.name), reference: text(screen.reference),
        covers: Array.isArray(screen.covers) ? covered(screen.covers) : prototypeCovers(selection),
        ...(text(screen.url) ? { url: text(screen.url) } : {}) });
  return rows;
}

export function prototypeMode(selection) {
  if (text(selection?.mode)) return text(selection.mode);
  return prototypeScreens(selection).length || !prototypeUrl(selection) ? "strict" : "advisory";
}

// Prototype elements the agreement does not adopt ("BETA banner: legal forbids
// it"). The visual reviewer never asks for them and treats their presence in
// the real UI as a blocker, so a forbidden element is decided by the approved
// agreement, not by a reviewer's severity guess.
export function prototypeExcludes(selection) {
  return Array.isArray(selection?.excludes) ? unique(selection.excludes.map(text).filter(Boolean)) : [];
}

function coversIssues(value, label, requirementKeys) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.some((item) => !text(item)))
    return [`semantic draft ${label} must be an array of requirement keys`];
  const known = new Set(requirementKeys);
  const unknown = covered(value).filter((key) => !known.has(key));
  return unknown.length ? [`semantic draft ${label} names unknown requirement keys: ${unknown.join(", ")}`] : [];
}

function urlIssues(value, label) {
  if (value === undefined) return [];
  const https = URL.canParse(text(value)) && new URL(text(value)).protocol === "https:";
  return https ? [] : [`semantic draft ${label} must be an HTTPS URL`];
}

const URL_AS_FILE = "must be a file inside the project; put a design URL in url and export the design " +
  "(a PNG of each frame) into the project for the file, so the approved picture is pinned";

function screensIssues(screens, requirementKeys) {
  if (screens === undefined) return [];
  if (!Array.isArray(screens) || !screens.length)
    return ["semantic draft prototypeSelection.screens must be a non-empty array of { name, reference, covers? }"];
  return screens.flatMap((screen, index) => {
    const label = `prototypeSelection.screens[${index}]`;
    if (!screen || typeof screen !== "object" || Array.isArray(screen)) return [`semantic draft ${label} must be an object`];
    return [
      ...(!text(screen.reference) ? [`semantic draft ${label}.reference is required`]
        : isUrl(screen.reference) ? [`semantic draft ${label}.reference ${URL_AS_FILE}`] : []),
      ...coversIssues(screen.covers, `${label}.covers`, requirementKeys),
      ...urlIssues(screen.url, `${label}.url`)
    ];
  });
}

// Shape, link, and wiring issues. Existence and containment of the files are
// checked with the other referenced files. `providers` are the draft's
// execution providers.
export function prototypeSelectionIssues(selection, requirementKeys = [], providers = {}) {
  if (selection === undefined) return [];
  const issues = [];
  if (selection?.mode !== undefined && !PROTOTYPE_MODES.includes(selection.mode))
    issues.push(`semantic draft prototypeSelection.mode must be ${PROTOTYPE_MODES.join("|")}`);
  issues.push(...coversIssues(selection?.covers, "prototypeSelection.covers", requirementKeys));
  if (isUrl(selection?.reference)) issues.push(`semantic draft prototypeSelection.reference ${URL_AS_FILE}`);
  issues.push(...urlIssues(selection?.url, "prototypeSelection.url"),
    ...screensIssues(selection?.screens, requirementKeys));
  if (selection?.mode === "strict" && !prototypeScreens(selection).length && prototypeUrl(selection))
    issues.push("semantic draft prototypeSelection.mode 'strict' needs a design file in the project " +
      "(reference or screens) that Prove can compare with; export the design from the URL, or set mode 'advisory'");
  if (selection?.excludes !== undefined && (!Array.isArray(selection.excludes) ||
      selection.excludes.some((value) => !text(value))))
    issues.push("semantic draft prototypeSelection.excludes must be an array of prototype elements " +
      "the agreement does not adopt, each with its reason");
  issues.push(...prototypeWiringIssues(selection, providers));
  return issues;
}

// The change start NOTE for a design URL with no file: nothing pins it.
export function prototypeUrlNote(selection) {
  const url = prototypeUrl(selection);
  if (!url || prototypeScreens(selection).length) return "";
  return `prototype (advisory): ${url} is not pinned: the design can change after approval and Prove cannot ` +
    "compare against it; export each frame into the project and bind it with reference or screens";
}

// The wiring a strict binding owes, as one copyable snippet: the project's
// screenshot command feeds the harness-owned visual reviewer.
export const VISUAL_WIRING_EXAMPLE = Object.freeze({
  browser: { adapter: "command", command: ["node", "scripts/screenshot.mjs"], capability: "browser",
    inputMode: "browser-automation" },
  visual: { capability: "visual", screenshots: ["test-results/**"], dependsOn: ["browser"] }
});

// A strict binding makes `visual` required, and the reviewer sees only the
// screenshots a project provider writes. Without that wiring the change could
// not prove itself, so the draft says so at Change instead of at Prove.
export function prototypeWiringIssues(selection, providers = {}) {
  if (!selection || !prototypeScreens(selection).length || prototypeMode(selection) !== "strict") return [];
  const entries = Object.entries(providers && typeof providers === "object" ? providers : {});
  const visual = entries.filter(([name, config]) => providerCapability(name, config) === "visual");
  const fed = visual.some(([, config]) => Array.isArray(config?.screenshots) &&
    config.screenshots.some((value) => text(value)) &&
    (config.command || (Array.isArray(config.dependsOn) && config.dependsOn.length &&
      config.dependsOn.every((name) => entries.some(([other]) => other === name)))));
  if (fed) return [];
  return ["semantic draft prototypeSelection is strict, so the change must screenshot the bound screens: " +
    "add to execution ({\"version\":1,\"providers\":{...}}) a screenshot provider and the visual provider that " +
    "depends on it (leave test out: it is derived from the task verifies), for example " +
    `${JSON.stringify(VISUAL_WIRING_EXAMPLE)} (use the project's own command that saves PNGs), ` +
    "or set prototypeSelection.mode 'advisory' when the prototype is only a guide"];
}

function sha256(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function containedFile(root, reference) {
  const refused = () =>
    new Error("prototypeSelection.reference must be an existing regular file inside the project");
  let canonical;
  let project;
  try {
    project = realpathSync(root);
    canonical = realpathSync(isAbsolute(reference) ? reference : resolve(root, reference));
  } catch { throw refused(); }
  const rel = relative(project, canonical);
  if (!rel || !relativeInside(rel) || !statSync(canonical).isFile()) throw refused();
  return canonical;
}

// A packet file name for each bound file: its basename, never the binding
// record's own name, and unique across the screens.
function packetNames(sources) {
  const taken = new Set();
  return sources.map((source, index) => {
    let name = basename(source) === "binding.json" ? "prototype-binding.json" : basename(source);
    if (taken.has(name)) name = `${index + 1}-${name}`;
    taken.add(name);
    return name;
  });
}

// Copies every bound file into <packet>/prototype/ and writes the binding
// record. Without a file (no selection, or only a URL), any earlier copy is
// removed so a revision that drops the prototype leaves no stale binding.
export function materializePrototype({ root, basePath, selection, claims = [], tasks = [] }) {
  const dir = join(basePath, PROTOTYPE_DIR);
  const screens = prototypeScreens(selection);
  if (!screens.length) {
    if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
    return null;
  }
  const sources = screens.map((screen) => containedFile(root, screen.reference));
  const names = packetNames(sources);
  if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const project = realpathSync(root);
  const files = screens.map((screen, index) => {
    const target = join(dir, names[index]);
    copyFileSync(sources[index], target);
    return { ...(screen.name ? { name: screen.name } : {}), file: `${PROTOTYPE_DIR}/${names[index]}`,
      source: relative(project, sources[index]).split("\\").join("/"), sha256: sha256(target),
      requirements: screen.covers, ...(screen.url ? { url: screen.url } : {}) };
  });
  const requirements = unique(files.flatMap((row) => row.requirements));
  const wanted = new Set(requirements);
  const bound = claims.filter((claim) => wanted.has(text(claim?.requirementKey)));
  const claimIds = unique(bound.map((claim) => claim.id)).sort();
  // What the reviewer must hold the screens to besides the picture: the
  // approved scenario of every bound claim.
  const agreement = claimIds.map((id) => {
    const claim = bound.find((row) => row.id === id);
    return { claim: id, requirement: text(claim?.requirementKey), scenario: text(claim?.scenario) };
  }).filter((row) => row.scenario);
  const excludes = prototypeExcludes(selection);
  const claimSet = new Set(claimIds);
  const taskIds = unique(tasks.filter((task) => (task?.claims || []).some((id) => claimSet.has(id)))
    .map((task) => task.id)).sort();
  // The first file stays in the single-file fields every reader knows; named
  // screens, or several files, are also listed each with its own digest.
  const url = prototypeUrl(selection);
  const binding = {
    version: 1,
    file: files[0].file,
    source: files[0].source,
    sha256: files[0].sha256,
    mode: prototypeMode(selection),
    requirements,
    claims: claimIds,
    tasks: taskIds,
    ...(url ? { url } : {}),
    ...(files.length > 1 || files.some((row) => row.name || row.url) ? { files } : {}),
    ...(agreement.length ? { agreement } : {}),
    ...(excludes.length ? { excludes } : {})
  };
  writeFileSync(join(basePath, PROTOTYPE_BINDING), `${JSON.stringify(binding, null, 2)}\n`);
  return binding;
}

// The binding of a compiled packet, or null. A copy whose bytes no longer match
// the recorded digest is reported, never silently trusted.
export function readPrototypeBinding(basePath) {
  const path = join(basePath, PROTOTYPE_BINDING);
  if (!existsSync(path)) return null;
  let binding;
  try { binding = JSON.parse(readFileSync(path, "utf8")); }
  catch { return null; }
  if (!binding || binding.version !== 1 || !text(binding.file)) return null;
  const listed = Array.isArray(binding.files) && binding.files.length ? binding.files
    : [{ file: binding.file, sha256: binding.sha256 }];
  const files = listed.map((row) => {
    const copy = join(basePath, text(row?.file));
    const present = Boolean(text(row?.file)) && existsSync(copy);
    return { ...row, path: copy, present, intact: present && sha256(copy) === row.sha256 };
  });
  return {
    ...binding,
    path: files[0].path,
    paths: files.map((row) => row.path),
    present: files.every((row) => row.present),
    intact: files.every((row) => row.intact)
  };
}
