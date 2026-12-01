// Files related in code to the files an EDIT or REPAIR hands the agent: tests
// that import them, other files that import them, and files they import. The
// agent opens these before searching the repository. Built from the import
// graph of the workspace on every envelope (about a tenth of a second for a
// few thousand files); a graph slower than the budget, or any error, gives an
// empty list with its status, so the envelope is never slower or refused.
// Paths and symbol names only: no file contents, and no change to the
// task's writable scope.
import { readFileSync } from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { TEST_PATH, importGraph } from "./import-graph.mjs";
import { topLevelSymbols } from "./symbol-index.mjs";

export const MAX_RELATED_FILES = 12;
export const RELATED_FILES_BUDGET_MS = 2000;
const RANK = { "covering-test": 0, "imports-target": 1, "imported-by-target": 2 };

function workspaceRelative(workspace, file) {
  const path = relative(workspace, file);
  return path && !path.startsWith("..") && !isAbsolute(path) ? path.split(sep).join("/") : null;
}

function symbolsOf(workspace, path) {
  return topLevelSymbols(path, readFileSync(join(workspace, path), "utf8"));
}

function candidates(imports, targets) {
  const rows = [];
  for (const row of imports) {
    if (!row.target || row.file === row.target) continue;
    if (targets.has(row.target) && !targets.has(row.file))
      rows.push({ path: row.file, via: row.target, reason: TEST_PATH.test(row.file) ? "covering-test" : "imports-target" });
    if (targets.has(row.file) && !targets.has(row.target))
      rows.push({ path: row.target, via: row.file, reason: "imported-by-target" });
  }
  return rows;
}

/**
 * @param {{ workspace?: string | null, files?: string[], budgetMs?: number, graph?: typeof importGraph,
 *   clock?: () => number }} input
 * @returns {{ relatedFiles: any[], relatedFilesStatus: string }}
 */
export function relatedFiles({
  workspace = null, files = [], budgetMs = RELATED_FILES_BUDGET_MS, graph = importGraph, clock = () => performance.now()
} = {}) {
  if (!workspace) return { relatedFiles: [], relatedFilesStatus: "no-workspace" };
  const targets = new Set(files.map((file) => workspaceRelative(workspace, file)).filter(Boolean));
  if (!targets.size) return { relatedFiles: [], relatedFilesStatus: "no-existing-files" };
  // Any failure while building the list, including reading a file's symbols,
  // is an empty list with its reason: the envelope never loses its read set.
  try { return build({ workspace, targets, budgetMs, graph, clock }); }
  catch (error) { return { relatedFiles: [], relatedFilesStatus: `unavailable: ${error.message}` }; }
}

function build({ workspace, targets, budgetMs, graph, clock }) {
  const started = clock();
  const imports = graph(workspace).imports;
  if (clock() - started > budgetMs) return { relatedFiles: [], relatedFilesStatus: "skipped-budget" };
  const best = new Map();
  for (const row of candidates(imports, targets)) {
    const prior = best.get(row.path);
    if (!prior || RANK[row.reason] < RANK[prior.reason]) best.set(row.path, row);
  }
  const ranked = [...best.values()].sort((left, right) =>
    RANK[left.reason] - RANK[right.reason] || left.path.localeCompare(right.path)).slice(0, MAX_RELATED_FILES);
  return {
    relatedFilesStatus: "built",
    relatedFiles: ranked.map((row) => ({
      path: resolve(workspace, row.path), reason: row.reason, via: row.via, symbols: symbolsOf(workspace, row.path)
    }))
  };
}
