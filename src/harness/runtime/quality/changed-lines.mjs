// The lines a change edited, per file, so the CRAP ratchet can hold the
// functions the agent touched to the coverage and complexity floors and leave
// the untouched functions of the same file as reported debt. Before this, one
// edited line made every function of its file meet the floors: legacy
// functions at 0% coverage failed Prove rounds of changes that never touched
// them (mcp-mongodb-apikey, spiffmeter, 2026-11).
//
// The value per path is "all" (a file the base does not hold: every function
// in it is new) or a list of [start, end] line ranges in the current file.
// null means the lines cannot be resolved; the caller then falls back to the
// whole file, never to a pass.

const HUNK = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/;

/** Parses `git diff -U0` output into current-file line ranges per path. */
export function parseUnifiedZeroDiff(text) {
  const ranges = new Map();
  let current = null;
  for (const line of String(text || "").split("\n")) {
    if (line.startsWith("+++ ")) {
      const target = line.slice(4);
      current = target === "/dev/null" ? null : target.replace(/^b\//, "");
      if (current && !ranges.has(current)) ranges.set(current, []);
      continue;
    }
    const hunk = current ? HUNK.exec(line) : null;
    if (!hunk) continue;
    const start = Number(hunk[1]);
    const count = hunk[2] === undefined ? 1 : Number(hunk[2]);
    // A pure deletion (count 0) sits between line `start` and `start + 1`:
    // the function around that seam lost lines, so it counts as touched.
    ranges.get(current).push(count === 0 ? [start, start + 1] : [start, start + count - 1]);
  }
  return ranges;
}

/**
 * @param {{ git: (args: string[], cwd: string) => { status: number | null, stdout: string },
 *   cwd: string, baseHead: string | null, paths: Iterable<string> }} options
 * @returns {Map<string, "all" | Array<[number, number]>> | null}
 */
export function changedLineRanges({ git, cwd, baseHead, paths }) {
  const wanted = [...new Set(paths)].sort();
  if (!wanted.length) return new Map();
  if (!baseHead || !cwd) return null;
  let diff;
  try {
    diff = git(["diff", "-U0", "--no-color", "--no-ext-diff", "--no-renames", baseHead, "--", ...wanted], cwd);
  } catch { return null; }
  if (!diff || diff.status !== 0) return null;
  const parsed = parseUnifiedZeroDiff(diff.stdout);
  const result = new Map();
  for (const path of wanted) {
    if (parsed.has(path)) { result.set(path, parsed.get(path)); continue; }
    // Absent from the diff: untracked (new) when the base lacks it, else no
    // line changed (mode-only or reverted).
    let inBase;
    try { inBase = git(["cat-file", "-e", `${baseHead}:${path}`], cwd)?.status === 0; }
    catch { return null; }
    result.set(path, inBase ? [] : "all");
  }
  return result;
}

/** Whether any edited range overlaps [start, end]; "all" and unknown spans count as touched. */
export function rangesTouch(ranges, start, end) {
  if (ranges === "all" || ranges === undefined) return true;
  if (!Number.isFinite(start)) return true;
  // An open span (the last function of a file) runs to Infinity.
  const last = typeof end === "number" && end >= start ? end : start;
  return ranges.some(([from, to]) => from <= last && to >= start);
}
