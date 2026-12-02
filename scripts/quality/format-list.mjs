#!/usr/bin/env node
// The formatter lane for this repository, which declares no external formatter.
// Its format is the whitespace contract every file already follows: LF line
// endings, no trailing whitespace, one final newline, and no tab indentation in
// JavaScript and JSON. Lists the files that break it, one per line, then the
// completion marker the `format-list` adapter requires (a listing without the
// marker is a formatter that never ran, so the lane errors rather than passes).
// Repository-only; never shipped.
//
//   node scripts/quality/format-list.mjs [root]
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { FORMAT_DONE } from "../../src/harness/runtime/quality/static-adapters.mjs";

const TEXT = /\.(?:mjs|js|cjs|json|md|sh|ya?ml|css|html|tsv)$/;
const SKIP = /(?:^|\/)(?:node_modules|dist|fixtures|test-results|vendor)\/|(?:^|\/)package-lock\.json$|^openspec\/changes\/archive\/|^website\/docs\/(?:build|\.astro|\.docusaurus)\//;
const TAB_INDENT = /\.(?:mjs|js|cjs|json)$/;
// Markdown keeps a deliberate two-space hard break.
const HARD_BREAK = /\.md$/;

export function formatViolations(path, text) {
  const reasons = [];
  if (text.includes("\r")) reasons.push("CRLF");
  const lines = text.split("\n");
  if (text.length && !text.endsWith("\n")) reasons.push("no final newline");
  else if (text.endsWith("\n\n")) reasons.push("blank lines at end of file");
  if (lines.some((line) => HARD_BREAK.test(path) ? /[ \t]+$/.test(line) && !/\S {2}$/.test(line) : /[ \t]+$/.test(line)))
    reasons.push("trailing whitespace");
  if (TAB_INDENT.test(path) && lines.some((line) => /^\t/.test(line))) reasons.push("tab indentation");
  return reasons;
}

export function listUnformatted(root) {
  const listed = spawnSync("git", ["ls-files", "-co", "--exclude-standard", "-z"], { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (listed.status !== 0) throw new Error(`git ls-files failed: ${listed.stderr.trim()}`);
  return listed.stdout.split("\0").filter((name) => name && TEXT.test(name) && !SKIP.test(name)).sort().filter((name) => {
    let text;
    try { text = readFileSync(join(root, name), "utf8"); } catch { return false; }
    return formatViolations(name, text).length > 0;
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = resolve(process.argv[2] || fileURLToPath(new URL("../..", import.meta.url)));
  for (const name of listUnformatted(root)) console.log(name);
  console.log(FORMAT_DONE);
}
