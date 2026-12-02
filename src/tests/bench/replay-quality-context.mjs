#!/usr/bin/env node
// Offline replay (repository-only, read-only): for each change's first failing
// static-analysis collect in a consumer's .foundation/evidence, which failing
// lanes would the EDIT envelope's qualityContext have named before Build?
// A lane is "named" when the context built over the files that failed (those
// that still exist) states that lane's rule. Lanes the context cannot speak to
// (tests, scope, security scan, accessibility, mutation, timeouts) count as
// not named. Usage: replay-quality-context.mjs <consumer-root>... [--limit N]
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { qualityContext } from "../../harness/runtime/quality/quality-context.mjs";
import { recurringReviewFindings } from "../../harness/runtime/observability/lessons-runtime.mjs";

const MARKERS = {
  crap: /crap:|crap max new/, "file-size": /file<=|file-size:/, duplication: /dup window|duplication×/,
  "nesting-depth": /nesting<=|nesting×/, "function-size": /fn<=|function-size×/,
  "cognitive-complexity": /complexity<=|complexity×/, lint: /lint×|lint\/type/, "module-boundaries": /layer |module \S+ may import/
};
const args = process.argv.slice(2);
const limitAt = args.indexOf("--limit");
const limit = limitAt >= 0 ? Number(args.splice(limitAt, 2)[1]) : Infinity;

function firstFailure(root, change) {
  const dir = join(root, ".foundation", "evidence", change);
  const collects = readdirSync(dir).filter((name) => name.startsWith("collect-"))
    .sort((a, b) => Number(a.split("-")[1]) - Number(b.split("-")[1]));
  if (!collects.length) return null;
  const logs = join(dir, collects[0], "artifacts", "static-analysis");
  if (!existsSync(logs)) return null;
  for (const name of readdirSync(logs).filter((file) => file.endsWith(".log"))) {
    const text = readFileSync(join(logs, name), "utf8");
    if (text.startsWith("status=0")) continue;
    const at = text.indexOf('{\n  "protocol"');
    let summary = null;
    try { summary = at >= 0 ? JSON.parse(text.slice(at, text.lastIndexOf("}") + 1)) : null; } catch { summary = null; }
    return { text, summary };
  }
  return null;
}

function failingPaths(root, lane) {
  const result = lane.result || {};
  const rows = [...(result.findings || []), ...(result.functions || [])];
  return [...new Set(rows.map((row) => row?.path).filter((path) => typeof path === "string"))]
    .filter((path) => existsSync(join(root, path))).slice(0, 5);
}

const totals = { causes: 0, named: 0, changes: 0 };
for (const root of args.map((arg) => resolve(arg))) {
  const base = join(root, ".foundation", "evidence");
  if (!existsSync(base)) continue;
  for (const change of readdirSync(base).sort()) {
    if (totals.changes >= limit) break;
    let failure;
    try { failure = firstFailure(root, change); } catch { continue; }
    if (!failure) continue;
    totals.changes += 1;
    const lanes = (failure.summary?.lanes || []).filter((lane) => lane.status !== "pass");
    const causes = lanes.length ? lanes.map((lane) => lane.capability) : ["(unparsed timeout or crash)"];
    const files = lanes.flatMap((lane) => failingPaths(root, lane).map((path) => join(root, path)));
    const context = JSON.stringify(qualityContext({ workspace: root, root, files: [...new Set(files)], recurring: recurringReviewFindings, budgetMs: 60000 }).qualityContext || {});
    const row = causes.map((cause) => {
      const named = Boolean(MARKERS[cause]?.test(context));
      totals.causes += 1;
      if (named) totals.named += 1;
      return `${cause}:${named ? "named" : "-"}`;
    });
    console.log(`${root.split("/").pop()}/${change.slice(0, 40)}  ${row.join(" ")}  [files=${files.length} ctx=${context.length}B ${context.slice(0, 60)}]`);
  }
}
const share = totals.causes ? Math.round((1000 * totals.named) / totals.causes) / 10 : 0;
console.log(`changes=${totals.changes} causes=${totals.causes} named=${totals.named} share=${share}%`);
