// Imports read from source text, for the languages a line scan can follow:
// JavaScript/TypeScript (with Vue and Svelte), Python, Go, Java/Kotlin, PHP,
// and Ruby. Not a parser: an import is a statement shape, resolved to a file
// the scan saw. Edges feed the import-cycle lane, the dead-code lane, the
// data-domain lane, and the shared-SDK lane. A repository with no file in a
// readable language reports `measured: 0`, so a lane says "unmeasured"
// instead of a clean zero.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join, posix } from "node:path";
import { pathMatches } from "./quality-evaluator.mjs";
import { sourceFiles } from "./source-scan.mjs";

const JS = Object.freeze([".js", ".mjs", ".cjs", ".jsx", ".ts", ".tsx", ".mts", ".cts", ".vue", ".svelte"]);
const LANGUAGES = Object.freeze({
  ...Object.fromEntries(JS.map((ext) => [ext, "js"])),
  ".py": "py", ".go": "go", ".java": "jvm", ".kt": "jvm", ".kts": "jvm", ".php": "php", ".rb": "rb"
});
export const GRAPH_EXTENSIONS = Object.freeze(Object.keys(LANGUAGES));
export const TEST_PATH = /(^|\/)(test|tests|__tests__|spec|specs|e2e|fixtures|__mocks__|testdata)\/|\.(test|spec)\.[^/]+$|(^|\/)test_[^/]+\.py$|_test\.(go|py)$|(Test|Tests|Spec)\.(java|kt|php)$/;

export function languageOf(path) {
  return LANGUAGES[posix.extname(path)] || null;
}

const lineAt = (text, index) => text.slice(0, index).split("\n").length;

const JS_PATTERNS = [
  /(?:^|[^\w$.])(?:import|export)\s+(?:[^'"`;]*?\s+from\s+)?["']([^"']+)["']/g,
  /\b(?:import|require)\s*\(\s*["']([^"']+)["']\s*\)/g
];

function jsImports(text) {
  const rows = [];
  for (const pattern of JS_PATTERNS) for (const match of text.matchAll(pattern))
    rows.push({ specifier: match[1], line: lineAt(text, match.index + match[0].search(/import|export|require/)) });
  return rows;
}

function pythonImports(text) {
  const rows = [];
  text.split("\n").forEach((raw, index) => {
    const line = raw.replace(/#.*$/, "");
    const from = line.match(/^\s*from\s+(\.*[\w.]*)\s+import\s+\(?([^)]*)\)?/);
    if (from) {
      const names = from[2].split(",").map((name) => name.trim().split(/\s+as\s+/)[0]).filter((name) => /^\w+$/.test(name));
      rows.push({ specifier: from[1], names, line: index + 1 });
      return;
    }
    const plain = line.match(/^\s*import\s+(.+)$/);
    if (plain) for (const part of plain[1].split(",")) {
      const name = part.trim().split(/\s+as\s+/)[0];
      if (/^[\w.]+$/.test(name)) rows.push({ specifier: name, line: index + 1 });
    }
  });
  return rows;
}

function goImports(text) {
  const rows = [];
  const single = /^\s*import\s+(?:[\w.]+\s+)?"([^"]+)"/gm;
  for (const match of text.matchAll(single)) rows.push({ specifier: match[1], line: lineAt(text, match.index) });
  for (const block of text.matchAll(/^\s*import\s*\(([\s\S]*?)\)/gm)) {
    const start = block.index + block[0].indexOf("(") + 1;
    for (const item of block[1].matchAll(/^\s*(?:[\w.]+\s+)?"([^"]+)"/gm))
      rows.push({ specifier: item[1], line: lineAt(text, start + item.index + item[0].indexOf("\"")) });
  }
  return rows;
}

function jvmImports(text) {
  return [...text.matchAll(/^\s*import\s+(?:static\s+)?([\w.]+?)(?:\.\*)?\s*;?\s*$/gm)]
    .map((match) => ({ specifier: match[1], line: lineAt(text, match.index) }));
}

function phpImports(text) {
  /** @type {Array<{ specifier: string, line: number, file?: boolean }>} */
  const rows = [...text.matchAll(/^\s*use\s+(?:function\s+|const\s+)?\\?([\w\\]+)/gm)]
    .map((match) => ({ specifier: match[1], line: lineAt(text, match.index) }));
  for (const match of text.matchAll(/\b(?:require|include)(?:_once)?\s*\(?\s*(?:__DIR__\s*\.\s*)?["']([^"']+)["']/g))
    rows.push({ specifier: match[1], file: true, line: lineAt(text, match.index) });
  return rows;
}

function rubyImports(text) {
  return [...text.matchAll(/^\s*(require_relative|require)\s*\(?\s*["']([^"']+)["']/gm)]
    .map((match) => ({ specifier: match[2], relative: match[1] === "require_relative", line: lineAt(text, match.index) }));
}

const READERS = { js: jsImports, py: pythonImports, go: goImports, jvm: jvmImports, php: phpImports, rb: rubyImports };

// Every import statement of one file, unresolved: [{ specifier, line, ... }].
export function importSpecifiers(path, text) {
  const language = languageOf(path);
  return language ? READERS[language](text).map((row) => ({ ...row, language })) : [];
}

function goModule(root) {
  try { return readFileSync(join(root, "go.mod"), "utf8").match(/^\s*module\s+(\S+)/m)?.[1] || null; }
  catch { return null; }
}

// Lookup by trailing path segments: "pkg.b" finds src/pkg/b.py, "Orders/Repo" finds app/Orders/Repo.php.
function suffixIndex(files, keysOf) {
  const index = new Map();
  for (const file of files) for (const key of keysOf(file)) (index.get(key) || index.set(key, []).get(key)).push(file);
  return (key) => {
    const found = index.get(key);
    if (!found) return null;
    return [...found].sort((left, right) => left.split("/").length - right.split("/").length || left.localeCompare(right))[0];
  };
}

function suffixes(segments) {
  return segments.map((_, index) => segments.slice(index));
}

function aliasTarget(aliases, specifier) {
  for (const key of Object.keys(aliases).sort((left, right) => right.length - left.length)) {
    if (key.endsWith("/") ? specifier.startsWith(key) : specifier === key || specifier.startsWith(`${key}/`)) {
      const rest = specifier.slice(key.length).replace(/^\//, "");
      return posix.join(aliases[key] || ".", rest || (key.endsWith("/") ? "" : "index"));
    }
  }
  return null;
}

// JSON with comments and trailing commas, as tsconfig allows; comment
// markers inside strings (such as "@/*") stay.
export function parseJsonc(text) {
  let out = "";
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '"') {
      const start = index;
      for (index += 1; index < text.length && text[index] !== '"'; index += 1) if (text[index] === "\\") index += 1;
      out += text.slice(start, index + 1);
    } else if (character === "/" && text[index + 1] === "/") {
      while (index < text.length && text[index] !== "\n") index += 1;
      out += "\n";
    } else if (character === "/" && text[index + 1] === "*") {
      index = text.indexOf("*/", index + 2);
      if (index < 0) break;
      index += 1;
    } else out += character;
  }
  return JSON.parse(out.replace(/,(\s*[}\]])/g, "$1"));
}

// A config's `compilerOptions.paths` as aliases, following relative
// `extends`; paths resolve from the config's `baseUrl` (or its folder).
function tsconfigAliases(root, file, seen = new Set()) {
  if (seen.has(file) || seen.size > 5) return null;
  seen.add(file);
  let config;
  try { config = parseJsonc(readFileSync(join(root, file), "utf8")); } catch { return null; }
  const directory = posix.dirname(file);
  const extended = [config.extends].flat().filter((name) => typeof name === "string" && name.startsWith("."))
    .map((name) => tsconfigAliases(root, posix.normalize(posix.join(directory, name.endsWith(".json") ? name : `${name}.json`)), seen))
    .reduce((all, aliases) => ({ ...all, ...(aliases || {}) }), {});
  const options = config.compilerOptions || {};
  const base = posix.join(directory, options.baseUrl || ".");
  const aliases = { ...extended };
  for (const [pattern, targets] of Object.entries(options.paths || {})) {
    const target = Array.isArray(targets) ? targets[0] : null;
    if (typeof target !== "string") continue;
    let value = posix.normalize(posix.join(base, target.replace(/\*$/, ""))).replace(/^\.\/?/, "").replace(/^\.$/, "");
    if (value.startsWith("..") || value.startsWith("/")) continue;
    if (pattern.endsWith("*") && value && !value.endsWith("/")) value += "/";
    aliases[pattern.replace(/\*$/, "")] = value;
  }
  return aliases;
}

const exists = (root, path) => { try { readFileSync(join(root, path)); return true; } catch { return false; } };
const CONFIG = (root, stem) => [".ts", ".js", ".mjs", ".cjs"].some((ext) => exists(root, `${stem}${ext}`));

// Import aliases a project resolves without saying so in its imports:
// tsconfig/jsconfig `paths` (Next.js "@/*": ["./*"], Vite "@/*": ["src/*"]),
// SvelteKit's `$lib`, and Nuxt's `~`/`@` (its generated .nuxt/tsconfig.json
// when present). An unreadable config adds nothing.
export function configAliases(root) {
  const aliases = {};
  if (CONFIG(root, "svelte.config")) aliases.$lib = "src/lib";
  if (CONFIG(root, "nuxt.config")) {
    const source = exists(root, "app/app.vue") || exists(root, "app/pages") ? "app/" : "";
    Object.assign(aliases, { "~/": source, "@/": source, "~~/": "", "@@/": "" });
  }
  for (const name of [".nuxt/tsconfig.json", "tsconfig.app.json", "tsconfig.json", "jsconfig.json"]) {
    const found = tsconfigAliases(root, name);
    if (found) Object.assign(aliases, found);
  }
  return aliases;
}

// A resolver from (file, import row) to a scanned file, or null for an
// import that leaves the scanned files (a package, the standard library).
export function createResolver(root, files, { aliases = {} } = {}) {
  const known = new Set(files);
  const byLanguage = (language) => files.filter((file) => languageOf(file) === language);
  const python = suffixIndex(byLanguage("py"), (file) => {
    const parts = file.replace(/\.py$/, "").split("/");
    if (parts.at(-1) === "__init__") parts.pop();
    return suffixes(parts).map((rest) => rest.join("."));
  });
  const jvm = suffixIndex(byLanguage("jvm"), (file) => suffixes(file.replace(/\.(java|kts?)$/, "").split("/")).map((rest) => rest.join(".")));
  const php = suffixIndex(byLanguage("php"), (file) => suffixes(file.replace(/\.php$/, "").split("/")).map((rest) => rest.join("/")));
  // Modules by directory: the root go.mod, then go.mod files in the
  // directories above scanned Go files (a backend/ module in a monorepo).
  const goModules = new Map();
  for (const directory of new Set(byLanguage("go").map((file) => posix.dirname(file))))
    for (let current = directory; ; current = posix.dirname(current)) {
      if (!goModules.has(current)) goModules.set(current, goModule(current === "." ? root : join(root, current)));
      if (current === ".") break;
    }
  for (const [directory, name] of [...goModules]) if (!name) goModules.delete(directory);
  // A Go import names a package directory; any of its files stands for it.
  const goPackages = new Map();
  for (const file of byLanguage("go").sort()) if (!goPackages.has(posix.dirname(file)) || /_test\.go$/.test(goPackages.get(posix.dirname(file))))
    goPackages.set(posix.dirname(file), file);
  const firstKnown = (...candidates) => candidates.find((candidate) => known.has(candidate)) || null;
  const js = (from, specifier) => {
    const aliased = aliasTarget(aliases, specifier);
    if (!specifier.startsWith(".") && aliased === null) return null;
    const base = aliased !== null ? posix.normalize(aliased) : posix.normalize(posix.join(posix.dirname(from), specifier));
    return firstKnown(base, ...JS.map((ext) => `${base}${ext}`), ...JS.map((ext) => `${base}/index${ext}`));
  };
  const py = (from, row) => {
    let name = row.specifier;
    if (name.startsWith(".")) {
      const dots = name.match(/^\.+/)[0].length;
      const parts = posix.dirname(from).split("/").filter(Boolean);
      const base = parts.slice(0, parts.length - (dots - 1));
      const rest = name.slice(dots);
      const directory = [...base, ...(rest ? rest.split(".") : [])].join("/");
      const candidates = (row.names || []).map((child) => [`${directory}/${child}.py`, `${directory}/${child}/__init__.py`]).flat();
      return firstKnown(...candidates, `${directory}.py`, `${directory}/__init__.py`);
    }
    for (const child of row.names || []) {
      const found = python(`${name}.${child}`);
      if (found) return found;
    }
    for (let parts = name.split("."); parts.length; parts = parts.slice(0, -1)) {
      const found = python(parts.join("."));
      if (found) return found;
    }
    return null;
  };
  // A module resolves imports only for files beneath its go.mod; the nearest one wins.
  const go = (from, specifier) => {
    for (let current = posix.dirname(from); ; current = posix.dirname(current)) {
      const module = goModules.get(current);
      if (module && (specifier === module || specifier.startsWith(`${module}/`))) {
        const rest = specifier === module ? "" : specifier.slice(module.length + 1);
        const directory = posix.join(current, rest);
        return goPackages.get(directory) || null;
      }
      if (current === ".") return null;
    }
  };
  const jvmResolve = (specifier) => {
    for (let parts = specifier.split("."); parts.length > 1; parts = parts.slice(0, -1)) {
      const found = jvm(parts.join("."));
      if (found) return found;
    }
    return null;
  };
  const phpResolve = (from, row) => {
    if (row.file) return firstKnown(posix.normalize(posix.join(posix.dirname(from), row.specifier.replace(/^\//, ""))));
    const parts = row.specifier.split("\\");
    for (let start = 0; start < parts.length; start += 1) {
      const found = php(parts.slice(start).join("/"));
      if (found) return found;
    }
    return null;
  };
  const rb = (from, row) => {
    const base = row.relative ? posix.normalize(posix.join(posix.dirname(from), row.specifier)) : row.specifier;
    return firstKnown(base, `${base}.rb`, `lib/${base}.rb`);
  };
  return (from, row) => {
    switch (row.language) {
      case "js": return js(from, row.specifier);
      case "py": return py(from, row);
      case "go": return go(from, row.specifier);
      case "jvm": return jvmResolve(row.specifier);
      case "php": return phpResolve(from, row);
      case "rb": return rb(from, row);
      default: return null;
    }
  };
}

// A Go package is its directory; every other language's unit is the file.
export const graphNode = (path) => languageOf(path) === "go" ? posix.dirname(path) : path;

// { files, measured, imports: [{ file, line, specifier, target }] } where
// target is a scanned file (for Go, one file of the package) or null.
/** @param {string} root @param {Record<string, any>} [provider] @param {{ files?: string[], map?: any }} [options] */
export function importGraph(root, provider = {}, { files } = {}) {
  const scanned = (files || sourceFiles(root, provider, GRAPH_EXTENSIONS)).filter((file) => languageOf(file));
  const resolve = createResolver(root, scanned, { aliases: { ...configAliases(root), ...(provider.aliases || {}) } });
  const imports = [];
  for (const file of scanned) {
    let text;
    try { text = readFileSync(join(root, file), "utf8"); } catch { continue; }
    for (const row of importSpecifiers(file, text)) {
      const target = resolve(file, row);
      imports.push({ file, line: row.line, specifier: row.specifier, language: row.language, target });
    }
  }
  return { files: scanned, measured: scanned.length, imports };
}

// Strongly connected groups of more than one node (Tarjan).
export function stronglyConnected(nodes, edges) {
  const next = new Map(nodes.map((node) => [node, []]));
  for (const { from, to } of edges) if (next.has(from) && next.has(to)) next.get(from).push(to);
  let counter = 0;
  const index = new Map();
  const low = new Map();
  const stack = [];
  const onStack = new Set();
  const groups = [];
  const visit = (root) => {
    const work = [[root, 0]];
    index.set(root, counter); low.set(root, counter); counter += 1; stack.push(root); onStack.add(root);
    while (work.length) {
      const frame = work.at(-1);
      const [node, position] = frame;
      const targets = next.get(node);
      if (position < targets.length) {
        frame[1] += 1;
        const target = targets[position];
        if (!index.has(target)) {
          index.set(target, counter); low.set(target, counter); counter += 1; stack.push(target); onStack.add(target);
          work.push([target, 0]);
        } else if (onStack.has(target)) low.set(node, Math.min(low.get(node), index.get(target)));
        continue;
      }
      work.pop();
      if (work.length) low.set(work.at(-1)[0], Math.min(low.get(work.at(-1)[0]), low.get(node)));
      if (low.get(node) !== index.get(node)) continue;
      const group = [];
      let member;
      do { member = stack.pop(); onStack.delete(member); group.push(member); } while (member !== node);
      if (group.length > 1) groups.push(group.sort());
    }
  };
  for (const node of [...nodes].sort()) if (!index.has(node)) visit(node);
  return groups.sort((left, right) => left[0].localeCompare(right[0]));
}

// The finding for one strongly connected group, on the first import that closes it.
function cycleFinding(group, edges) {
  const members = new Set(group);
  const inside = edges.filter((row) => members.has(row.from) && members.has(row.to));
  const edge = [...inside].sort((left, right) => left.file.localeCompare(right.file) || left.line - right.line)[0];
  const shown = group.length > 6 ? `${group.slice(0, 6).join(" -> ")} ... (${group.length})` : group.join(" <-> ");
  // The members and the imports between them name the cycle, so a new
  // cycle joining an old group, or one closed inside it, changes the rule
  // the ratchet keys on.
  const internal = [...new Set(inside.map((row) => `${row.file}:${row.from}->${row.to}`))].sort();
  const digest = createHash("sha256").update([...group, "", ...internal].join("\n")).digest("hex").slice(0, 12);
  return { path: edge.file, rule: `import-cycle/${group.length}-${digest}`, line: edge.line, members: group,
    message: `import cycle: ${shown}; move what both sides need into a lower module or invert one dependency` };
}

// One `import-cycle` finding per cycle: between declared modules when the
// provider lists `modules` ({ name, paths }), otherwise between files (Go:
// packages). The finding sits on the first import that closes the cycle.
export function importCycleFindings(root, provider = {}, options = {}) {
  const graph = importGraph(root, provider, options);
  const modules = Array.isArray(provider.modules) && provider.modules.length ? provider.modules : null;
  const unitOf = modules
    ? (path) => modules.find((module) => pathMatches(path, module.paths || []))?.name || null
    : graphNode;
  const edges = [];
  for (const row of graph.imports) {
    if (!row.target) continue;
    const from = unitOf(row.file);
    const to = unitOf(row.target);
    if (from && to && from !== to) edges.push({ from, to, file: row.file, line: row.line });
  }
  const nodes = [...new Set(edges.flatMap((edge) => [edge.from, edge.to]))];
  const findings = stronglyConnected(nodes, edges).map((group) => cycleFinding(group, edges));
  return Object.assign(findings, { measured: graph.measured });
}
