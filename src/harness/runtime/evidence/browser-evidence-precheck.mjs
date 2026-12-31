// Whether a Playwright provider's run could count as evidence at all, checked
// before it starts. A run without a JSON report, or whose sources never name a
// claim it must prove, ends `inconclusive` however many tests pass; a
// consumer's 20-minute suite passed 1,139 tests and only then said so.
// Anything this cannot establish from files runs as before.
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { isDirectPlaywright } from "./evidence-results.mjs";

export const RUN_UNBOUND_BROWSER_ENV = "FOUNDATION_RUN_UNBOUND_BROWSER";

const SCRIPT_RUN = /\b(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?([\w:.-]+)/g;
const PLAYWRIGHT_CONFIG = /^playwright[\w.-]*\.config\.[cm]?[jt]s$/;
const IMPORT_MARKER = "@playwright/test";
// Where a claim id counts: test sources and the data they load, never the
// agreement that declares it.
const SOURCES = ["ts", "tsx", "mts", "cts", "js", "jsx", "mjs", "cjs", "vue", "svelte", "feature", "json"]
  .map((extension) => `*.${extension}`);
// A manifest or config naming Playwright does not show where its tests live.
const NOT_SOURCES = ["openspec", ".foundation", ".claude", "**/package.json", "**/package-lock.json",
  "**/playwright*.config.*"].map((path) => `:(exclude,glob)${path}${path.includes("*") ? "" : "/**"}`);

// Reporters this cannot read from the config's own text: a variable, a
// condition, or a spread; or, with none written out, a shared base config.
const OPAQUE_REPORTER =
  /\breporter\s*:\s*(?:\[\s*)?(?![\s'"`[\]])|\breporter\s*[,}]|\breporter\s*:\s*\[[^;{]*\.\.\./;
const SHARED_CONFIG = /\.\.\.(?!\s*devices\b)|defineConfig\(\s*[^\s{]|export\s+default\s+(?!defineConfig\b)[A-Za-z_$]/;
const opaqueConfig = (source) => OPAQUE_REPORTER.test(source) ||
  (!/\breporter\s*:/.test(source) && SHARED_CONFIG.test(source));
// A script that points Playwright at a config or directory other than this one.
const ELSEWHERE = /(?:^|\s)(?:--config|-c)(?:[\s=]|$)|\bcd\s/;
// The value, not a key such as `"claim": "Claim ticket"` in a translation file.
const CLAIM_WORD = /['"`]claim['"`](?!\s*:)/g;
const LITERAL_CLAIM =
  /\btype\s*:\s*['"`]claim['"`]\s*,\s*description\s*:\s*(?:"[^"\n]*"|'[^'\n]*'|`[^`$]*`)\s*[,}]/g;

function text(path) {
  try { return readFileSync(path, "utf8"); } catch { return ""; }
}

// True only for a package script that runs Playwright while neither the
// command, the script, nor a Playwright config mentions a JSON reporter.
function lacksJsonReport(config, cwd) {
  if (config.report || isDirectPlaywright(config)) return false;
  const command = config.command.join(" ");
  let scripts = {};
  try { scripts = JSON.parse(text(join(cwd, "package.json"))).scripts || {}; } catch { return false; }
  const named = [...command.matchAll(SCRIPT_RUN)].map((match) => scripts[match[1]]).filter(Boolean);
  if (!named.some((script) => /\bplaywright\s+test\b/.test(script)) ||
      [command, ...named].some((value) => ELSEWHERE.test(value))) return false;
  let configs = [];
  try { configs = readdirSync(cwd).filter((name) => PLAYWRIGHT_CONFIG.test(name)); } catch { return false; }
  const sources = configs.map((name) => text(join(cwd, name)));
  return !sources.some(opaqueConfig) &&
    ![command, ...named, ...sources].some((value) => /json/i.test(value));
}

// True when some test builds its claim id at run time (a helper, a template, a
// data table): the sources then cannot show which claims the run will name.
function buildsClaimIds(cwd) {
  const found = spawnSync("git", ["grep", "--untracked", "-l", "-z", "-E", "['\"`]claim['\"`]", "--",
    ...SOURCES, ...NOT_SOURCES], { cwd, encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
  return String(found.stdout || "").split("\0").filter(Boolean).some((path) => {
    const source = text(join(cwd, path));
    return (source.match(CLAIM_WORD) || []).length > (source.match(LITERAL_CLAIM) || []).length;
  });
}

// The claims no source names, or [] when the sources cannot be searched.
function unnamedClaims(claims, cwd) {
  if (!claims.length) return [];
  const found = spawnSync("git", ["grep", "--untracked", "-h", "-o", "-F",
    ...[IMPORT_MARKER, ...claims].flatMap((value) => ["-e", value]), "--", ...SOURCES, ...NOT_SOURCES],
  { cwd, encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
  const names = new Set(String(found.stdout || "").split("\n"));
  // Without the import marker this is not where the tests live (an ignored
  // copy, another repository), so absence proves nothing.
  if (found.status !== 0 || !names.has(IMPORT_MARKER)) return [];
  const unnamed = claims.filter((claim) => !names.has(claim));
  return unnamed.length && buildsClaimIds(cwd) ? [] : unnamed;
}

/**
 * The outcome that replaces a Playwright run that cannot become evidence, or
 * null to run it.
 * @param {string} provider
 * @param {any} config
 * @param {{ claims: string[], cwd: string, env?: Record<string, string | undefined> }} context
 */
export function browserEvidencePrecheck(provider, config, { claims, cwd, env = process.env }) {
  if (config?.adapter !== "playwright" || !Array.isArray(config.command) ||
      env[RUN_UNBOUND_BROWSER_ENV] === "1") return null;
  const problems = [];
  if (lacksJsonReport(config, cwd)) problems.push(
    `its command prints no JSON report: set providers.${provider}.command to run Playwright directly ` +
    "(npx playwright test ...), or add --reporter=list,json with env PLAYWRIGHT_JSON_OUTPUT_NAME and the same path as `report`");
  const unnamed = unnamedClaims([...new Set(claims)], cwd);
  if (unnamed.length) problems.push(
    `no test source names claim(s) ${unnamed.join(", ")}: annotate the covering test with ` +
    "{ type: \"claim\", description: \"<claim-id>\" }, or remove a claim another provider proves from this provider's claims");
  if (!problems.length) return null;
  return { status: "error", detail: `not run: it could not count as evidence even if every test passed; ${
    problems.join("; ")}. If the sources build these names at run time, set ${RUN_UNBOUND_BROWSER_ENV}=1` };
}
