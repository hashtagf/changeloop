#!/usr/bin/env node
// Static analysis of the website: what a page states must match the source.
//
//   facts     every marked number equals the value read from its source (website-facts.mjs)
//   commands  every `cloop ...` names a command `cloop help --all` lists, with flags its usage shows
//   json      every ```json example parses; a full quality config passes the runtime validator
//   links     every /docs/ link and #anchor resolves to a page and a heading
//   parity    an English page and its Thai counterpart share code blocks, commands, link
//             targets, facts, and their number of sections
//   names     every /slash command, installed .claude/ path, and FOUNDATION_/CLOOP_
//             variable exists in the shipped source; former product names appear
//             only under a heading that names them (the upgrade section)
//
// Any finding fails; fix the page or the wording rather than recording it.
// Repository-only; never shipped. Run: node scripts/docs/website-check.mjs
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { REPO_ROOT } from "./feature-map.mjs";
import { FACT_PHRASES, numberText, websiteFacts } from "./website-facts.mjs";

const DOCS = "website/docs/src/content/docs";
const LANDING = "website/index.html";
const GLOBAL_FLAGS = new Set(["--project", "-C", "--help", "--version"]);

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : name.endsWith(".md") ? [path] : [];
  });
}

/** Website pages as { file (repository path), slug (/docs/...), text }. */
export function websitePages(root = REPO_ROOT) {
  return walk(join(root, DOCS)).sort().map((path) => {
    const file = relative(root, path);
    const rel = relative(join(root, DOCS), path).replace(/\.md$/, "");
    const slug = rel === "index" ? "/docs/" : rel === "th/index" ? "/docs/th/" : `/docs/${rel.replace(/\/index$/, "")}/`;
    return { file, slug, text: readFileSync(path, "utf8") };
  });
}

// Fenced code blocks, as { lang, body, line }.
export function codeBlocks(text) {
  const blocks = [];
  const lines = text.split("\n");
  for (let index = 0; index < lines.length; index += 1) {
    const open = /^(\s*)(```+|~~~+)\s*([\w-]*)/.exec(lines[index]);
    if (!open) continue;
    const fence = open[2];
    const body = [];
    let end = index + 1;
    for (; end < lines.length && !lines[end].trim().startsWith(fence); end += 1) body.push(lines[end]);
    blocks.push({ lang: open[3] || "", body: body.join("\n"), line: index + 1 });
    index = end;
  }
  return blocks;
}

const prose = (text) => {
  // Text outside fenced blocks, with line structure kept for line numbers.
  const lines = text.split("\n");
  let inside = null;
  return lines.map((line) => {
    const fence = /^\s*(```+|~~~+)/.exec(line);
    if (fence && !inside) { inside = fence[1]; return ""; }
    if (fence && inside && line.trim().startsWith(inside)) { inside = null; return ""; }
    return inside ? "" : line;
  }).join("\n");
};

// --- the CLI surface -------------------------------------------------------

/** Command names and the flags each usage shows, from `cli.sh help --all`. */
export function cliSurface(root = REPO_ROOT) {
  const run = spawnSync("bash", [join(root, "cli.sh"), "help", "--all"], { cwd: root, encoding: "utf8" });
  const commands = new Map();
  for (const line of String(run.stdout || "").split("\n")) {
    const match = /^ {2}cloop (.+)$/.exec(line);
    if (!match) continue;
    const words = match[1].split(/\s+/);
    const name = [];
    for (const word of words) { if (/^[<[\-|(]/.test(word)) break; name.push(word.replace(/\[.*$/, "")); }
    const flags = new Set(match[1].match(/--?[a-zA-Z][\w-]*/g) || []);
    const key = name.join(" ");
    commands.set(key, new Set([...(commands.get(key) || []), ...flags]));
  }
  // `cloop init` forwards its options to install.sh, whose usage lists them.
  const installer = readFileSync(join(root, "install.sh"), "utf8");
  const usage = /usage\(\) \{\n {2}cat <<'EOF'\n([\s\S]*?)\nEOF/.exec(installer)?.[1] || "";
  if (commands.has("init")) for (const flag of usage.match(/--?[a-zA-Z][\w-]*/g) || []) commands.get("init").add(flag);
  return commands;
}

// `cloop ...` mentions: inline code spans and lines of shell blocks.
export function cloopMentions(text) {
  const mentions = [];
  const add = (raw, line) => {
    const cut = raw.split(/\s(?:\||&&|;|>|2>)\s|\s#\s|\s#$/)[0].trim();
    if (/^cloop(\s|$)/.test(cut)) mentions.push({ command: cut.replace(/\s+/g, " "), line });
  };
  const outside = prose(text).split("\n");
  outside.forEach((line, index) => {
    for (const span of line.matchAll(/`([^`]+)`/g)) add(span[1], index + 1);
  });
  for (const block of codeBlocks(text))
    if (["", "bash", "sh", "shell", "console", "text"].includes(block.lang))
      block.body.split("\n").forEach((line, offset) => add(line.replace(/^\s*\$\s*/, ""), block.line + offset + 1));
  return mentions;
}

export function commandFindings(file, text, surface) {
  const findings = [];
  for (const { command, line } of cloopMentions(text)) {
    const tokens = command.split(/\s+/).slice(1);
    if (!tokens.length || /^</.test(tokens[0])) continue; // `cloop` alone or a placeholder
    // `quality discover|init|run` names several subcommands at once.
    const alternatives = tokens.length > 1 && tokens[1].includes("|")
      ? tokens[1].split("|").map((sub) => [tokens[0], sub, ...tokens.slice(2)]) : [tokens];
    for (const words of alternatives) findings.push(...commandUseFindings(file, line, words, surface));
  }
  return findings;
}

function commandUseFindings(file, line, tokens, surface) {
  let name = null;
  for (let size = Math.min(3, tokens.length); size >= 1 && name === null; size -= 1) {
    const candidate = tokens.slice(0, size).join(" ");
    if (surface.has(candidate)) name = candidate;
  }
  if (name === null && tokens[0].startsWith("-")) name = "";
  if (name === null) return [{ check: "commands", file, line, detail: `unknown command: ${tokens.slice(0, 2).join(" ")}` }];
  const allowed = new Set([...GLOBAL_FLAGS, ...(surface.get(name) || [])]);
  return tokens.map((token) => /^(--?[a-zA-Z][\w-]*)/.exec(token)?.[1])
    .filter((flag) => flag && !allowed.has(flag))
    .map((flag) => ({ check: "commands", file, line, detail: `cloop ${name}: unknown flag ${flag}` }));
}

// --- facts -----------------------------------------------------------------

export function factMarks(text) {
  const marks = [];
  for (const match of text.matchAll(/<!--\s*fact:([\w-]+)\s*-->([\s\S]*?)<!--\s*\/fact\s*-->/g))
    marks.push({ name: match[1], value: match[2].trim(), line: text.slice(0, match.index).split("\n").length });
  for (const match of text.matchAll(/<(\w+)[^>]*\sdata-fact="([\w-]+)"[^>]*>([^<]*)<\/\1>/g))
    marks.push({ name: match[2], value: match[3].trim(), line: text.slice(0, match.index).split("\n").length });
  return marks;
}

// Marked facts plus facts stated in a known wording (FACT_PHRASES).
export function statedFacts(text) {
  const stated = factMarks(text);
  for (const [name, pattern] of FACT_PHRASES)
    for (const match of text.matchAll(pattern))
      stated.push({ name, value: match[1], line: text.slice(0, match.index).split("\n").length });
  return stated;
}

export function factFindings(file, text, facts) {
  return statedFacts(text).flatMap(({ name, value, line }) =>
    !(name in facts) ? [{ check: "facts", file, line, detail: `unknown fact '${name}'` }]
      : numberText(value) !== facts[name] ? [{ check: "facts", file, line, detail: `${name} is ${facts[name]}, the page says ${value}` }] : []);
}

// The landing page's fact strip states counts; each is a marked fact, or says
// with data-fact-exempt="<why>" that it is a design rule rather than a count.
export function landingStripFindings(text) {
  return [...text.matchAll(/<div class="fact[^"]*"[^>]*>\s*<strong([^>]*)>/g)]
    .filter((match) => !/data-fact(-exempt)?="[^"]+"/.test(match[1]))
    .map((match) => ({ check: "facts", file: LANDING, line: text.slice(0, match.index).split("\n").length,
      detail: "a fact-strip number is not a marked fact (data-fact)" }));
}

/** The landing page's list of evidence capabilities names exactly the ones the code has. */
export function landingCapabilityFindings(text, capabilities) {
  const list = text.match(/<ul id="capability-list">([\s\S]*?)<\/ul>/);
  const finding = (detail) => ({ check: "facts", file: LANDING,
    line: list ? text.slice(0, list.index).split("\n").length : 1, detail });
  if (!list) return [finding("the capability list (ul#capability-list) is missing")];
  const named = [...list[1].matchAll(/<li>([^<]*)<\/li>/g)].map((match) => match[1].trim());
  return [
    ...capabilities.filter((name) => !named.includes(name)).map((name) => finding(`the capability list omits ${name}`)),
    ...named.filter((name) => !capabilities.includes(name)).map((name) => finding(`the capability list names ${name}, which does not exist`))
  ];
}

// --- JSON examples ---------------------------------------------------------

export async function jsonFindings(file, text, root = REPO_ROOT) {
  const { validateConsumerQualityConfig } = await import(join(root, "src/harness/runtime/quality/quality-policy.mjs"));
  const findings = [];
  for (const block of codeBlocks(text).filter((row) => row.lang === "json")) {
    let value;
    try { value = JSON.parse(block.body); } catch {
      // A fragment such as `"lane": { ... }` is an object member.
      try { value = JSON.parse(`{${block.body}}`); } catch (error) {
        findings.push({ check: "json", file, line: block.line, detail: `example does not parse: ${String(error.message).split("\n")[0]}` });
        continue;
      }
    }
    if (value && value.version === 1 && value.policy && Array.isArray(value.repositories)) {
      try { validateConsumerQualityConfig(value); }
      catch (error) { findings.push({ check: "json", file, line: block.line, detail: `quality config example is invalid: ${error.message}` }); }
    }
  }
  return findings;
}

// --- links and anchors -----------------------------------------------------

// GitHub-style heading slugs, as Starlight renders them (github-slugger).
export function slugify(heading, seen = new Map()) {
  const base = heading.toLowerCase().replace(/<[^>]+>/g, "").replace(/`/g, "")
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, "").replace(/ /g, "-");
  const count = seen.get(base) || 0;
  seen.set(base, count + 1);
  return count ? `${base}-${count}` : base;
}

export function anchorsOf(text) {
  const seen = new Map();
  const anchors = new Set();
  for (const line of prose(text).split("\n")) {
    const heading = /^#{1,6}\s+(.+?)\s*#*\s*$/.exec(line);
    if (heading) anchors.add(slugify(heading[1].replace(/\[([^\]]+)\]\([^)]*\)/g, "$1"), seen));
  }
  for (const match of text.matchAll(/<a\s+(?:id|name)="([^"]+)"/g)) anchors.add(match[1]);
  return anchors;
}

export function linkTargets(text) {
  return [...prose(text).matchAll(/\]\((\/docs\/[^)\s]*)\)/g)].map((match) => ({
    target: match[1], line: text.slice(0, match.index).split("\n").length
  }));
}

export function linkFindings(pages, landing) {
  const bySlug = new Map(pages.map((page) => [page.slug, page]));
  const anchors = new Map(pages.map((page) => [page.slug, anchorsOf(page.text)]));
  const check = (file, target, line) => {
    const [path, anchor] = target.split("#");
    const slug = path.endsWith("/") ? path : `${path}/`;
    if (/\.(svg|png|jpg|jpeg|gif|webp|pdf|txt|xml)$/.test(path)) return [];
    if (!bySlug.has(slug)) return [{ check: "links", file, line, detail: `no page at ${path}` }];
    if (anchor && !anchors.get(slug).has(decodeURIComponent(anchor)))
      return [{ check: "links", file, line, detail: `no #${anchor} on ${slug}` }];
    return [];
  };
  const findings = pages.flatMap((page) => linkTargets(page.text).flatMap(({ target, line }) => check(page.file, target, line)));
  for (const match of landing.matchAll(/href="\.?(\/?docs\/[^"]*)"/g))
    findings.push(...check(LANDING, match[1].startsWith("/") ? match[1] : `/${match[1]}`,
      landing.slice(0, match.index).split("\n").length));
  return findings;
}

// --- English/Thai parity ---------------------------------------------------

const counted = (values) => values.reduce((map, value) => map.set(value, (map.get(value) || 0) + 1), new Map());
function multisetDiff(left, right) {
  const a = counted(left), b = counted(right);
  return [...new Set([...a.keys(), ...b.keys()])].filter((key) => (a.get(key) || 0) !== (b.get(key) || 0));
}

// Translation changes prose, comments, example strings, and heading anchors;
// it never changes structure. Compared per pair: the number of sections, the
// commands shown, the pages linked (anchors and -en/-th diagram suffixes
// dropped), the keys of each JSON example, and the marked facts.
const jsonKeys = (value) => value && typeof value === "object"
  ? Object.entries(value).flatMap(([key, child]) => [Array.isArray(value) ? "[]" : key, ...jsonKeys(child)]) : [];
function jsonShape(body) {
  for (const text of [body, `{${body}}`]) {
    try { return jsonKeys(JSON.parse(text)).join(","); } catch { /* try the fragment form */ }
  }
  return null;
}

const PARITY_ASPECTS = [
  ["sections", (text) => [String(prose(text).split("\n").filter((line) => /^##\s/.test(line)).length)]],
  ["command", (text) => [...new Set(cloopMentions(text).map((row) => row.command))]],
  ["link", (text) => [...new Set(linkTargets(text).map((row) => row.target.split("#")[0]
    .replace(/^\/docs\/th(\/|$)/, "/docs/").replace(/-(en|th)(\.\w+)$/, "$2").replace(/([^/])$/, "$1/")))]],
  ["json keys", (text) => codeBlocks(text).filter((block) => block.lang === "json").map((block) => jsonShape(block.body)).filter(Boolean)],
  ["fact", (text) => statedFacts(text).map((mark) => `${mark.name}=${numberText(mark.value)}`)]
];

export function parityFindings(pages) {
  const findings = [];
  const bySlug = new Map(pages.map((page) => [page.slug, page]));
  for (const page of pages.filter((row) => !row.slug.startsWith("/docs/th/"))) {
    const thai = bySlug.get(page.slug.replace(/^\/docs\//, "/docs/th/"));
    if (!thai) continue; // presence is the documentation-governance suite's check
    for (const [aspect, read] of PARITY_ASPECTS) {
      const english = read(page.text), translated = read(thai.text);
      for (const value of multisetDiff(english, translated)) {
        const side = english.includes(value) ? "English" : "Thai";
        findings.push({ check: "parity", file: thai.file, line: 0,
          detail: `${aspect} only in the ${side} page: ${value.slice(0, 100)}` });
      }
    }
  }
  return findings;
}

// --- names -----------------------------------------------------------------

// Former product names; a page may use one only under a heading naming it.
export const LEGACY_NAMES = [/claude-foundation/gi, /\bclaude foundation\b/gi, /\bfoundation harness\b/gi];
const ENV_PREFIX = /\b(?:FOUNDATION|CLOOP|CHANGELOOP)_[A-Z0-9_]*[A-Z0-9]\b/g;
// Commands of the host itself that pages tell users to run.
export const HOST_NATIVE_COMMANDS = new Set(["/reload"]); // Pi reloads its extensions

/** What the shipped source defines: slash commands, a path test, and variable names. */
export function shippedNames(root = REPO_ROOT) {
  const commands = new Set([...HOST_NATIVE_COMMANDS, ...readdirSync(join(root, "src/commands"))
    .filter((name) => name.endsWith(".md")).map((name) => `/${name.replace(/\.md$/, "")}`)]);
  const variables = new Set();
  const scan = (path) => {
    for (const name of readdirSync(path)) {
      const child = join(path, name);
      if (statSync(child).isDirectory()) { if (name !== "node_modules" && name !== "tests") scan(child); continue; }
      if (!/\.(mjs|js|ts|sh|json|md)$/.test(name)) continue;
      const source = readFileSync(child, "utf8");
      for (const match of source.matchAll(ENV_PREFIX)) variables.add(match[0]);
      // Host extensions register their own commands (Pi: `/changeloop`).
      for (const match of source.matchAll(/registerCommand\(\s*['"]([a-z][\w-]*)['"]/g)) commands.add(`/${match[1]}`);
    }
  };
  scan(join(root, "src"));
  for (const file of ["cli.sh", "install.sh"]) for (const match of readFileSync(join(root, file), "utf8").matchAll(ENV_PREFIX)) variables.add(match[0]);
  // `.claude/<x>` is installed from `src/<x>`; a path naming a glob or a
  // placeholder is checked up to its first variable part.
  const installed = (path) => {
    const fixed = path.replace(/^\.claude\//, "").split(/[*<{]/)[0].replace(/\/+$/, "");
    return existsSync(join(root, "src", fixed));
  };
  return { commands, variables, installed };
}

const inlineSpans = (text) => {
  const spans = [];
  prose(text).split("\n").forEach((line, index) => {
    for (const span of line.matchAll(/`([^`]+)`/g)) spans.push({ text: span[1], line: index + 1 });
  });
  return spans;
};

export function nameFindings(file, text, names) {
  const findings = [];
  for (const span of inlineSpans(text)) {
    const slash = /^(\/[a-z][a-z-]*)(?:\s|$)/.exec(span.text);
    if (slash && !span.text.slice(1).split(/\s/)[0].includes("/") && !names.commands.has(slash[1]))
      findings.push({ check: "names", file, line: span.line, detail: `no slash command ${slash[1]}` });
  }
  const lines = text.split("\n");
  let heading = "";
  lines.forEach((line, index) => {
    if (/^#{1,6}\s/.test(line)) heading = line;
    for (const match of line.matchAll(/(?<![\w/~])\.claude\/(?:harness|skills|commands|hooks|rules)\/[^\s`)'",;|]*[^\s`)'",;|.:]/g))
      if (!names.installed(match[0])) findings.push({ check: "names", file, line: index + 1, detail: `${match[0]} is not installed (no src/ counterpart)` });
    for (const match of line.matchAll(ENV_PREFIX))
      if (!names.variables.has(match[0])) findings.push({ check: "names", file, line: index + 1, detail: `${match[0]} is not read by the shipped source` });
    for (const pattern of LEGACY_NAMES)
      for (const match of line.matchAll(pattern))
        if (!heading.toLowerCase().includes(match[0].toLowerCase()) && !/"alternateName"/.test(line))
          findings.push({ check: "names", file, line: index + 1, detail: `former name '${match[0]}' outside a section about it` });
  });
  return findings;
}

// --- run -------------------------------------------------------------------

export async function websiteFindings(root = REPO_ROOT) {
  const pages = websitePages(root);
  const landing = readFileSync(join(root, LANDING), "utf8");
  const { PROVIDER_CONTRACTS } = await import(join(root, "src/harness/runtime/evidence/provider-catalog.mjs"));
  const facts = await websiteFacts(root);
  const surface = cliSurface(root);
  const names = shippedNames(root);
  const findings = [];
  for (const page of pages) {
    findings.push(...factFindings(page.file, page.text, facts), ...commandFindings(page.file, page.text, surface),
      ...await jsonFindings(page.file, page.text, root), ...nameFindings(page.file, page.text, names));
  }
  findings.push(...factFindings(LANDING, landing, facts), ...landingStripFindings(landing),
    ...landingCapabilityFindings(landing, Object.keys(PROVIDER_CONTRACTS)),
    ...nameFindings(LANDING, landing.replace(/<code>([^<]*)<\/code>/g, "`$1`"), names));
  for (const match of landing.matchAll(/<code>(cloop [^<]*)<\/code>/g))
    findings.push(...commandFindings(LANDING, `\`${match[1].replace(/&lt;/g, "<").replace(/&gt;/g, ">")}\``, surface));
  findings.push(...linkFindings(pages, landing), ...parityFindings(pages));
  return findings;
}

export async function main(root = REPO_ROOT, out = console) {
  const findings = await websiteFindings(root);
  for (const finding of findings) out.error(`website check: ${finding.file}:${finding.line} [${finding.check}] ${finding.detail}`);
  if (findings.length) return 1;
  out.log("website check: facts, commands, JSON examples, links, and English/Thai parity agree with the source");
  return 0;
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href)
  process.exitCode = await main();
