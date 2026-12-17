// Reasoning effort a configured reviewer may run at, per adapter CLI. `high`
// stays the shipped default; a project may lower or raise it once a sweep on
// its own review packets shows the trade. Each set is what that CLI accepts:
// Claude Code `--effort`, Codex `model_reasoning_effort`, Pi `--thinking`.
export const REVIEWER_EFFORTS = Object.freeze({
  "claude-cli": Object.freeze(["low", "medium", "high", "xhigh", "max"]),
  "codex-cli": Object.freeze(["low", "medium", "high", "xhigh"]),
  "pi-cli": Object.freeze(["low", "medium", "high", "xhigh"])
});

export function reviewerEffortAllowed(adapter, effort) {
  return Boolean(REVIEWER_EFFORTS[adapter]?.includes(effort));
}

export function reviewerEffortChoices(adapter) {
  return (REVIEWER_EFFORTS[adapter] || ["high"]).join("|");
}
