// A short, actionable digest of a failed command log for a REPAIR envelope:
// which tests failed, where (file:line), and the failure lines themselves,
// with the full log's path for anything more. It reads any runner's output
// by recognizing common failure markers, falls back to the log's tail when
// none match, never hides a secret line, and never decides a verdict: the
// receipt and gate stay the only judges.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { lineSecret } from "../core/secret-lines.mjs";

export const DIGEST_MAX_CHARS = 6000;
const MAX_FAILURES = 10;
const MAX_LOCATIONS = 10;
const CONTEXT_AFTER = 4;
const TAIL_LINES = 40;

const FAILURE_MARKERS = [
  /^\s*[✖✗×]\s/u, // node --test, run-all failed suite
  /^\s*not ok \d+/, // TAP
  /^\s*●\s/u, // jest
  /^\s*FAIL\s/, // jest / vitest file
  /^\s*FAILED\s/, // pytest summary
  /^\s*--- FAIL:/, // go test
  /^E\s{2,}/, // pytest assertion detail
  /\b(?:AssertionError|TypeError|ReferenceError|SyntaxError|RangeError)\b/,
  /\berror TS\d+\b/,
  /regression\(s\)|over the baseline|below the baseline|failed suites|SOME SUITES FAILED/i
];

const TEST_NAME = [
  /^\s*✖\s+(.+?)(?:\s+\(\d+(?:\.\d+)?m?s\))?$/u,
  /^\s*not ok \d+ - (.+)$/,
  /^\s*●\s+(.+)$/u,
  /^\s*FAILED\s+(\S+)/,
  /^\s*--- FAIL:\s+(\S+)/,
  /^\s*✗\s+(.+)$/u
];
const SUMMARY_NAME = /^(?:failing tests:?|failed suites:?)$/i;
const LOCATION = /((?:\.{0,2}\/)?(?:[\w@.-]+\/)*[\w@.-]+\.(?:m?[jt]sx?|cjs|py|go|rs|java|kt|rb|php|cs|swift|dart|ex|exs|sh)):(\d+)/g;
const IGNORED_LOCATION = /(?:^|\/)node_modules\/|^node:|(?:^|\/)internal\//;

// JSON logs (quality-run) carry each suite's output as escaped strings.
function expandedLines(text) {
  const lines = [];
  for (const line of text.split("\n")) {
    const match = line.match(/^\s*"(?:stderr|stdout|output)":\s*"(.*)",?\s*$/);
    if (!match) { lines.push(line); continue; }
    try { lines.push(...JSON.parse(`"${match[1]}"`).split("\n")); }
    catch (error) { if (!(error instanceof SyntaxError)) throw error; lines.push(line); }
  }
  return lines;
}

const redacted = (line) => {
  const secret = lineSecret(line);
  return secret ? `[redacted: ${secret.rule}]` : line;
};

function testName(line) {
  for (const pattern of TEST_NAME) {
    const match = line.match(pattern);
    if (match && !SUMMARY_NAME.test(match[1].trim())) return match[1].trim();
  }
  return null;
}

function locationsIn(lines, workspace) {
  const found = [];
  for (const line of lines)
    for (const match of line.matchAll(LOCATION)) {
      let path = match[1];
      if (workspace && path.startsWith(`${workspace}/`)) path = path.slice(workspace.length + 1);
      if (!IGNORED_LOCATION.test(path)) found.push(`${path}:${match[2]}`);
    }
  return [...new Set(found)].slice(0, MAX_LOCATIONS);
}

function markedLines(lines) {
  const keep = new Set();
  lines.forEach((line, index) => {
    if (!FAILURE_MARKERS.some((pattern) => pattern.test(line))) return;
    for (let offset = 0; offset <= CONTEXT_AFTER && index + offset < lines.length; offset += 1)
      keep.add(index + offset);
  });
  return [...keep].sort((left, right) => left - right).map((index) => lines[index]);
}

function bounded(lines) {
  const kept = [];
  let size = 0;
  for (const line of lines) {
    if (size + line.length + 1 > DIGEST_MAX_CHARS) break;
    kept.push(line);
    size += line.length + 1;
  }
  return { excerpt: kept.join("\n"), truncated: lines.length - kept.length };
}

/**
 * @param {string} text the command log
 * @param {{ logPath?: string | null, workspace?: string | null }} [options]
 */
export function failureDigest(text, { logPath = null, workspace = null } = {}) {
  const lines = expandedLines(String(text || "")).map((line) => line.replace(/\s+$/, ""))
    .filter((line) => !/^(?:status|signal|durationMs)=/.test(line));
  const marked = markedLines(lines).map(redacted);
  const kind = marked.length ? "excerpt" : "tail";
  const chosen = marked.length ? marked : lines.filter(Boolean).slice(-TAIL_LINES).map(redacted);
  const failures = [...new Set(marked.map(testName).filter(Boolean))].slice(0, MAX_FAILURES);
  return {
    kind, logPath, failures, locations: locationsIn(chosen, workspace), ...bounded(chosen)
  };
}

// A project-relative artifact path resolved from the current directory or an
// ancestor (commands may run inside a change sandbox below the project root).
function projectPath(relativePath, start = process.cwd()) {
  if (!relativePath) return null;
  if (relativePath.startsWith("/")) return existsSync(relativePath) ? relativePath : null;
  for (let dir = resolve(start); ; dir = dirname(dir)) {
    const candidate = join(dir, relativePath);
    if (existsSync(candidate)) return candidate;
    if (dirname(dir) === dir) return null;
  }
}

/**
 * The digest of a failed receipt's command log, or null when it has none.
 * @param {any} receipt
 * @param {string | null} [provider]
 * @param {{ start?: string }} [options]
 */
export function receiptFailureDigest(receipt, provider = receipt?.provider || null, { start = undefined } = {}) {
  if (!receipt || receipt.status === "pass") return null;
  const artifact = (receipt.artifacts || []).find((row) => row?.type === "command-log");
  const path = projectPath(artifact?.path, start) || projectPath(artifact?.sourcePath, start) ||
    projectPath(receipt.log, start);
  if (!path) return null;
  try {
    return { provider, ...failureDigest(readFileSync(path, "utf8"), { logPath: path }) };
  } catch (error) {
    if (error?.code === "ENOENT" || error?.code === "EACCES") return null;
    throw error;
  }
}

// Digests of the failed providers; a provider without a readable log is left out.
export function failureDigests(readReceipt, id, failures = []) {
  const providers = [...new Set(failures.map((row) => row?.provider).filter(Boolean))];
  return providers.map((provider) => {
    let receipt = null;
    try { receipt = readReceipt(id, provider); }
    catch (error) { if (!(error instanceof SyntaxError) && error?.code !== "ENOENT") throw error; }
    return receiptFailureDigest(receipt, provider);
  }).filter(Boolean);
}
