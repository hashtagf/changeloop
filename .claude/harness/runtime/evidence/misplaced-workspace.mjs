// Work landing in the root workspace while every implementation task targets
// a child repository is almost always a misplaced edit: each repository has
// its own workspace, and agents have written into the root one. The hint names
// the target workspace instead of leaving a bare path list.
// Where work for the child repositories belongs, named by the workspace each
// one was given (the root workspace is a different checkout).
export function misplacedWorkspaceHint(childIds, repositories) {
  const targets = childIds.map((repo) => {
    const workspace = repositories.find((row) => row.id === repo)?.workspacePath;
    return workspace ? `'${repo}' at ${workspace}` : `'${repo}'`;
  });
  return `; all implementation tasks target ${childIds.map((repo) => `'${repo}'`).join(", ")} — ` +
    `if this work belongs there, move it into that repository's own workspace (${targets.join(", ")}); ` +
    "the root workspace is a different checkout";
}
