#!/usr/bin/env node
// The fast test tier agents run after every edit: the in-process unit and
// contract tests under src/harness/tests and scripts/quality/test, in one
// `node --test` pool. The shell-fixture, installer, upgrade, mutation and
// end-to-end suites stay in `src/tests/run-all.sh` (default gate, `--full` in
// CI, and the full run before Land); this tier is a quick signal, not the gate.
// Host-session variables are removed like run-all.sh does, so a test never acts
// on the caller's project. Repository-only; never shipped.
//
//   node scripts/quality/test-fast.mjs [--list] [test files...]
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { availableParallelism } from "node:os";
import { delimiter, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL(".", import.meta.url)), "../..");
// Suites that start full harness or installer fixtures: owned by run-all.sh rows.
export const SLOW_UNITS = new Set(["installer-split.test.mjs", "evidence-proof-split.test.mjs"]);
const FOLDERS = ["src/harness/tests", "scripts/quality/test"];

// Test files that run-all.sh rows in its SLOW tier name: real-Git end-to-end,
// installer and seam suites, each over a minute. Read from the runner so the
// two tiers cannot drift apart.
export function slowTierFiles(root = ROOT) {
  const runAll = readFileSync(join(root, "src/tests/run-all.sh"), "utf8");
  const slow = new Set((runAll.match(/^SLOW='([^']*)'/m)?.[1] || "").split("\n").filter(Boolean));
  const files = new Set(SLOW_UNITS);
  for (const row of runAll.split("\n")) {
    const at = row.indexOf("|");
    if (at > 0 && slow.has(row.slice(0, at)))
      for (const match of row.matchAll(/([\w-]+\.test\.mjs)/g)) files.add(match[1]);
  }
  return files;
}

export function fastTestFiles(root = ROOT) {
  const slow = slowTierFiles(root);
  return FOLDERS.flatMap((folder) => readdirSync(join(root, folder))
    .filter((name) => name.endsWith(".test.mjs") && !slow.has(name)).sort()
    .map((name) => `${folder}/${name}`));
}

// run-all.sh keeps only its own runner controls from the host's FOUNDATION_* variables.
export function hostFreeEnvironment(env, root = ROOT) {
  const keep = /^FOUNDATION_(?:TEST_JOBS|SUITE_TIMEOUT_SECONDS|TIMEOUT_RETRY|CHANGED_FILES|TEST_BASE|RUN_ALL_TIER|QUALITY_CHANGED_FILES|COVERAGE_SPLIT)$/;
  const clean = Object.fromEntries(Object.entries(env).filter(([name]) => !name.startsWith("FOUNDATION_") || keep.test(name)));
  for (const name of ["CLAUDE_FOUNDATION_PROJECT", "CLAUDE_PROJECT_DIR", "PI_SESSION_FILE"]) delete clean[name];
  clean.PATH = `${join(root, "node_modules/.bin")}${delimiter}${clean.PATH || ""}`;
  clean.GIT_OPTIONAL_LOCKS = "0";
  return clean;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const files = args.filter((arg) => !arg.startsWith("--"));
  const selected = files.length ? files : fastTestFiles();
  if (args.includes("--list")) { console.log(selected.join("\n")); process.exit(0); }
  const jobs = Number(process.env.FOUNDATION_TEST_JOBS) || Math.max(2, availableParallelism());
  const run = spawnSync(process.execPath, ["--test", `--test-concurrency=${jobs}`, ...selected],
    { cwd: ROOT, stdio: "inherit", env: hostFreeEnvironment(process.env) });
  process.exit(run.status ?? 1);
}
