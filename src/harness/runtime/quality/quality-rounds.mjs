// Why each Prove quality round of a change ran. One row per round goes to
// `.foundation/logs/<change>/quality-rounds.jsonl`: what changed since the
// round before (the base, the quality configuration, which changed files), how
// that round ended, and what each lane cost. Repeated rounds are the largest
// harness cost, and the command log alone cannot say whether one was needed.
// The record is local telemetry: it never decides a lane or fails a run.
import { createHash } from "node:crypto";
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { bestEffort } from "../core/best-effort.mjs";
import { configDigest } from "./quality-protocol.mjs";

const VERSION = 1;
const LISTED_FILES = 20;

function fileHash(path) {
  try { return createHash("sha256").update(readFileSync(path)).digest("hex"); }
  // Deleted, a directory (a submodule), or unreadable: still comparable.
  catch (error) { return `unreadable:${error.code}`; }
}

/** What a round measures, read before its lanes run; null when the run is not a whole round. */
export function roundInputs({ wholeRun, repositories, changed, config }) {
  if (!wholeRun) return null;
  const files = {};
  for (const { id, path } of repositories)
    for (const file of changed.get(id) || []) files[`${id}:${file}`] = fileHash(join(path, file));
  const byRepository = (field) => Object.fromEntries(repositories.map((row) => [row.id, row[field] || null]));
  return { files, config: configDigest(config), base: configDigest(byRepository("baseHead")),
    workspace: configDigest(byRepository("workspaceDigest")) };
}

/** What differs from the round before, and the first cause that explains this one. */
export function roundCause(previous, current) {
  if (!previous) return { cause: "first", changedFiles: [] };
  const changedFiles = [...new Set([...Object.keys(previous.files), ...Object.keys(current.files)])]
    .filter((file) => previous.files[file] !== current.files[file]).sort();
  const cause = previous.base !== current.base ? "base-moved"
    : previous.config !== current.config ? "quality-config-changed"
      : changedFiles.length ? "files-changed"
        : previous.workspace !== current.workspace ? "other-files-changed" : "same-content";
  return { cause, changedFiles };
}

/** Appends the round's row and keeps its inputs for the next comparison; no inputs, no row. */
export function recordQualityRound({ root, change, inputs, summary, durationMs }) {
  if (!inputs) return;
  // Advisory telemetry: an unwritable log must not turn a verdict into an error.
  bestEffort(() => {
    const directory = join(root, ".foundation", "logs", change);
    const statePath = join(directory, "quality-round-state.json");
    // No state, or one that cannot be read, starts the comparison again.
    const saved = bestEffort(() => JSON.parse(readFileSync(statePath, "utf8")), null);
    const previous = saved?.version === VERSION ? saved : null;
    const { cause, changedFiles } = roundCause(previous?.inputs, inputs);
    const round = (previous?.round || 0) + 1;
    const row = { version: VERSION, changeId: change, round, cause, previousStatus: previous?.status || null,
      changedFileCount: changedFiles.length, changedFiles: changedFiles.slice(0, LISTED_FILES),
      status: summary.status, durationMs: Math.round(durationMs), at: summary.generatedAt,
      lanes: summary.lanes.filter((lane) => lane.capability !== "scope").map((lane) => ({
        lane: `${lane.repository}/${lane.lane || lane.capability}`, status: lane.status,
        assurance: lane.assurance || null, durationMs: Number.isFinite(lane.durationMs) ? Math.round(lane.durationMs) : null })) };
    mkdirSync(directory, { recursive: true });
    appendFileSync(join(directory, "quality-rounds.jsonl"), `${JSON.stringify(row)}\n`);
    writeFileSync(statePath, `${JSON.stringify({ version: VERSION, round, status: summary.status, inputs })}\n`);
  });
}
