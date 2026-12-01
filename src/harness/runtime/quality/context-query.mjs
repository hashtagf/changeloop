// `cloop context <change>`: one read-only question about the change's code,
// answered from its workspace (the sandbox once Build created one):
//   --symbol <name>     where a top-level symbol is declared (path:line)
//   --dependents <path> files that import the path
//   --tests-for <path>  tests that import the path
//   --rules-for <path>  the change's tasks whose paths cover the path, with
//                       the requirement and scenario each claim proves
// Nothing is written. An empty answer carries its reason.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { TEST_PATH, importGraph } from "./import-graph.mjs";
import { pathMatches } from "./quality-evaluator.mjs";

export const CONTEXT_QUERIES = Object.freeze(["symbol", "dependents", "tests-for", "rules-for"]);
const MAX_MATCHES = 50;

const normalized = (path) => String(path || "").replace(/^\.\//, "");

function read(workspace, path) {
  try { return readFileSync(join(workspace, path), "utf8"); }
  catch (error) {
    if (["ENOENT", "EISDIR", "EACCES"].includes(error?.code)) return null;
    throw error;
  }
}

// Every top-level declaration of the name, exported or not, in every scanned
// file: a line starting (after an optional `export`/`pub`/`public`) with a
// declaration keyword and the name.
export function symbolMatches(workspace, name, graph = importGraph) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const declaration = new RegExp("^(?:export\\s+(?:default\\s+)?|pub\\s+|public\\s+)?(?:async\\s+)?(?:static\\s+)?" +
    "(?:function\\*?|class|const|let|var|interface|type|enum|def|func(?:\\s*\\([^)]*\\))?|module|trait|record|object|fun|struct|fn)" +
    `\\s+${escaped}\\b`);
  const matches = [];
  for (const path of graph(workspace).files) {
    const text = read(workspace, path);
    if (text === null || !text.includes(name)) continue;
    text.split("\n").forEach((row, index) => { if (declaration.test(row)) matches.push({ path, line: index + 1 }); });
  }
  return matches;
}

export function dependents(workspace, path, graph = importGraph, testsOnly = false) {
  const target = normalized(path);
  const rows = graph(workspace).imports.filter((row) => row.target === target && row.file !== target &&
    (!testsOnly || TEST_PATH.test(row.file)));
  return [...new Map(rows.map((row) => [row.file, { path: row.file, line: row.line }])).values()];
}

// Tasks of the compiled packet whose `[paths:...]` cover the path, with their claims.
export function rulesFor(packetDir, path) {
  const target = normalized(path);
  const tasksText = existsSync(join(packetDir, "tasks.md")) ? readFileSync(join(packetDir, "tasks.md"), "utf8") : "";
  const claims = new Map();
  try {
    for (const claim of JSON.parse(readFileSync(join(packetDir, "evidence.yaml"), "utf8")).claims || [])
      claims.set(claim.id, claim);
  } catch (error) { if (error?.code !== "ENOENT" && !(error instanceof SyntaxError)) throw error; }
  const tasks = [];
  for (const line of tasksText.split("\n")) {
    const task = line.match(/^- \[[ x]\] \*\*(T\d+)\*\* (.+?) \[key:/);
    const paths = line.match(/\[paths:([^\]]*)\]/)?.[1]?.split(",").map((value) => value.trim()).filter(Boolean) || [];
    if (!task || !paths.some((pattern) => pattern === target || pathMatches(target, [pattern]))) continue;
    const ids = line.match(/\[claims:([^\]]*)\]/)?.[1]?.split(",").map((value) => value.trim()).filter(Boolean) || [];
    tasks.push({ task: task[1], outcome: task[2], done: line.startsWith("- [x]"),
      claims: ids.map((id) => ({ id, requirementKey: claims.get(id)?.requirementKey || null,
        scenario: claims.get(id)?.scenario || null })) });
  }
  return tasks;
}

const EMPTY_REASON = {
  symbol: "no-declaration", dependents: "no-dependents", "tests-for": "no-covering-test", "rules-for": "no-task-covers-path"
};

/**
 * @param {{ workspace: string, packetDir: string, query: string, value: string, graph?: typeof importGraph }} input
 */
export function contextValue({ workspace, packetDir, query, value, graph = importGraph }) {
  const matches = query === "symbol" ? symbolMatches(workspace, value, graph)
    : query === "rules-for" ? rulesFor(packetDir, value)
      : dependents(workspace, value, graph, query === "tests-for");
  return {
    query, value, workspace, matches: matches.slice(0, MAX_MATCHES), truncated: Math.max(0, matches.length - MAX_MATCHES),
    ...(matches.length ? {} : { reason: EMPTY_REASON[query] })
  };
}

export function createContextQueryCommand({ loadRuntime, activeChangePath, root, fail, output = console.log }) {
  // `values` are the command's arguments; `parse` is the CLI's strict flag parser.
  function showContext(values, parse) {
    const { flags, rest } = parse(values, "context", { boolean: ["pretty"], value: [...CONTEXT_QUERIES] });
    const id = rest.length === 1 ? rest[0] : null;
    const asked = CONTEXT_QUERIES.filter((query) => flags[query] !== undefined);
    if (!id || asked.length !== 1)
      fail(`context requires a change and exactly one of ${CONTEXT_QUERIES.map((query) => `--${query}`).join(", ")}`);
    const state = loadRuntime(id);
    const workspace = state.workspace?.path && existsSync(state.workspace.path) ? state.workspace.path : root;
    const value = contextValue({ workspace, packetDir: activeChangePath(id, state), query: asked[0],
      value: String(flags[asked[0]]) });
    output(JSON.stringify(value, null, flags.pretty ? 2 : 0));
    return value;
  }
  return { showContext };
}
