#!/usr/bin/env node
// Which features changed code without touching their docs? Reads the feature
// map Change Loop onboards itself with (openspec/feature-map.json, rendered
// from docs/feature-map.json) and the files changed since HEAD (the batch
// about to be committed) or since --base <ref>. Advice only: it always exits 0,
// because a code change does not always change what a page says; the author
// decides. Consumers get the same advice from `cloop features --change <id>`.
// Repository-only; never shipped.
//
//   node scripts/docs/doc-drift.mjs [--base <ref>] [--github]   (--github: as workflow notices)
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT, PROJECT_MAP_PATH } from "./feature-map.mjs";
import { featureDocsToReview } from "../../src/harness/runtime/workflow/validation/project-feature-map.mjs";

const git = (args, root) => spawnSync("git", args, { cwd: root, encoding: "utf8" }).stdout.split("\n").filter(Boolean);

export function changedFiles(root = REPO_ROOT, base = null) {
  if (base) return git(["diff", "--name-only", `${base}...HEAD`], root);
  return [...new Set([...git(["diff", "--name-only", "HEAD"], root), ...git(["ls-files", "--others", "--exclude-standard"], root)])];
}

export function main(argv = process.argv.slice(2), root = REPO_ROOT, out = console) {
  const baseAt = argv.indexOf("--base");
  const changed = changedFiles(root, baseAt >= 0 ? argv[baseAt + 1] : null);
  const map = JSON.parse(readFileSync(join(root, PROJECT_MAP_PATH), "utf8"));
  const rows = featureDocsToReview(map, changed);
  const prefix = argv.includes("--github") ? "::notice title=Doc drift::" : "doc drift (advice): ";
  for (const row of rows)
    out.log(`${prefix}${row.id}: ${row.changed.join(", ")} changed; check ${row.docs.join(", ")}`);
  out.log(`doc drift: ${changed.length} changed file(s), ${rows.length} feature(s) whose docs may need an update`);
  return 0;
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href)
  process.exitCode = main();
