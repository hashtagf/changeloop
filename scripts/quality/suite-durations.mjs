// Suite durations for run-all's scheduling, read from a CI log.
// run-all prints `▶ <label> (<seconds>s)` for every suite; a suite seen in
// several runs or shards keeps its longest time. The result is only an order:
// it decides which suites start first and how --shard K/N spreads them, never
// whether a suite runs or passes.
//
//   gh run view <id> --log | node scripts/quality/suite-durations.mjs --write
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, isMain } from "./lib.mjs";

export const DURATIONS_FILE = join(ROOT, ".claude/tests/suite-durations.tsv");
const SUITE_LINE = /▶ (.+) \((\d+)s\)\s*$/;

/** @param {string} log @returns {Array<[number, string]>} seconds and label, longest first */
export function suiteDurations(log) {
  const longest = new Map();
  for (const line of log.split(/\r?\n/)) {
    const match = SUITE_LINE.exec(line);
    if (!match) continue;
    const [, label, seconds] = match;
    longest.set(label, Math.max(longest.get(label) ?? 0, Number(seconds)));
  }
  return [...longest].map(([label, seconds]) => /** @type {[number, string]} */ ([seconds, label]))
    .sort((a, b) => b[0] - a[0] || a[1].localeCompare(b[1]));
}

export function durationsTable(rows) {
  return rows.map(([seconds, label]) => `${seconds}\t${label}\n`).join("");
}

if (isMain(import.meta.url)) {
  const rows = suiteDurations(readFileSync(0, "utf8"));
  if (!rows.length) { console.error("suite-durations: no '▶ label (Ns)' lines in the input"); process.exit(1); }
  if (process.argv.includes("--write")) {
    writeFileSync(DURATIONS_FILE, durationsTable(rows));
    console.log(`suite-durations: ${rows.length} suites written`);
  } else process.stdout.write(durationsTable(rows));
}
