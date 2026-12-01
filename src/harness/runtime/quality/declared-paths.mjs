// A finished task's [paths:] says which files it changed. A literal path the
// change never touched makes the agreement claim work that is not in the diff
// (AI review reported it again and again as docs-drift and scope-drift). Globs
// describe an area, not a file, and an unfinished task may still touch its
// paths, so neither is judged.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { taskBlocks, taskMetadata } from "../contracts/change-artifacts.mjs";

const GLOB = /[*?{}[\]]/;

// As the declared surface reads a glob-free entry (workspace-surface.mjs): the
// file itself, or a directory whose files the change touched.
function touches(changed, { repository, path }) {
  return changed.some((row) => row.repositoryId === repository &&
    (row.path === path || row.path.startsWith(`${path}/`)));
}

/**
 * @param {string} tasksContent the change's tasks.md
 * @param {Array<{ repositoryId: string, path: string }>} changed the change's changed surface
 * @returns {Array<{ repository: string, path: string, task: string }>}
 */
export function untouchedDeclaredPaths(tasksContent, changed) {
  const seen = new Set();
  return taskBlocks(String(tasksContent || "")).map(taskMetadata).filter((task) => task.done)
    .flatMap((task) => task.paths.filter((path) => !GLOB.test(path))
      .map((path) => ({ repository: task.repository, path: path.replace(/^\.\//, "").replace(/\/+$/, ""), task: task.id })))
    .filter((row) => {
      const key = `${row.repository}\0${row.path}`;
      if (seen.has(key) || touches(changed, row)) return false;
      seen.add(key);
      return true;
    });
}

// The scope issues for a change: its tasks.md from the sandbox, else the root.
export function untouchedPathIssues({ root, change, state, surface }) {
  const tasksPath = [state?.workspace?.path, root].filter(Boolean)
    .map((base) => join(base, "openspec", "changes", change, "tasks.md")).find((path) => existsSync(path));
  if (!tasksPath) return [];
  return untouchedDeclaredPaths(readFileSync(tasksPath, "utf8"), surface)
    .map((row) => ({ repository: row.repository, path: row.path, reason: untouchedPathReason(change, row) }));
}

function untouchedPathReason(change, row) {
  return `${row.task} declares ${row.path} but the change does not touch it; change the file, or remove it ` +
    `from the task's paths with cloop change amend ${change} (updateTasks paths, reopen)`;
}
