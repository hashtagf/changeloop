// A provider that leaves the repository changed fails its lane. The reason names
// the changed files and the command, and says how to stop it; doctor repeats it
// from the lane's latest recorded status.

const MAX_FILES = 8;

// Paths of `git status --porcelain=v1 -z` output, each with its XY status.
function statusEntries(output) {
  const parts = String(output || "").split("\0").filter(Boolean);
  const rows = [];
  for (let index = 0; index < parts.length; index += 1) {
    const row = parts[index];
    rows.push(row);
    // A rename or copy names its source in the next field.
    if (/^[RC]/.test(row) || /^.[RC]/.test(row)) index += 1;
  }
  return rows;
}

/** Paths whose status differs between two porcelain outputs, sorted. */
export function changedStatePaths(before, after) {
  const was = new Set(statusEntries(before));
  const now = new Set(statusEntries(after));
  const paths = new Set();
  for (const row of [...was].filter((value) => !now.has(value)).concat([...now].filter((value) => !was.has(value))))
    paths.add(row.slice(3));
  return [...paths].sort();
}

const quote = (command) => (Array.isArray(command) ? command.join(" ") : "");
const SUGGESTION = 'set "isolation": "harness-sandbox" on the lane, or write the output to a path outside the repository';

/** The failure reason of a provider that changed repository state, naming files and command. */
export function stateChangeReason(command, files) {
  const shown = files.slice(0, MAX_FILES).join(", ");
  const more = files.length > MAX_FILES ? ` and ${files.length - MAX_FILES} more` : "";
  const named = files.length ? ` (${shown}${more})` : "";
  const run = quote(command);
  return `provider changed repository state and did not restore it${named}${run ? `; command: ${run}` : ""}; ${SUGGESTION}`;
}

/** The lane fields that record a state change, for the status file doctor reads. */
export function stateChangeRecord(command, files) {
  return { files: files.slice(0, 50), command: quote(command) };
}

/** `provider-changes-repository-state` from a lane's latest status record, or []. */
export function providerHygieneHints(repository, capability, lane, record) {
  const latest = Array.isArray(record?.history) && record.history.length ? record.history.at(-1) : record;
  const change = latest?.stateChange;
  if (!change?.files) return [];
  return [{ level: "warning", code: "provider-changes-repository-state", repository, capability, lane,
    files: change.files.slice(0, MAX_FILES), command: change.command || null,
    message: `the ${lane} lane's latest run left ${change.files.length} file(s) changed` +
      `${change.files.length ? ` (${change.files.slice(0, MAX_FILES).join(", ")})` : ""}` +
      `${change.command ? ` by \`${change.command}\`` : ""}; ${SUGGESTION}` }];
}
