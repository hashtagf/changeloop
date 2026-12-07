// Every decision waiting on the user, across active changes and
// investigations, read from durable state only (no provider call, no
// write). Each row names what the user decides and the route that resumes
// it, so one reply can settle them without opening each change.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

const text = (value) => typeof value === "string" ? value.trim() : "";

/**
 * @param {{ ids: string[], runtimeState: (id: string) => any, readiness: (id: string) => string,
 *   investigations: Array<{ id: string, state: any }> }} input
 */
export function pendingDecisionRows({ ids, runtimeState, readiness, investigations = [] }) {
  const rows = [];
  for (const id of ids) {
    const state = runtimeState(id);
    const approval = state?.specApproval;
    if (approval?.required && !approval.identity && state.status !== "archived") {
      const lanes = Array.isArray(approval.requiredLanes) ? approval.requiredLanes
        .filter((lane) => !approval.lanes?.[lane]) : [];
      rows.push({ subject: id, kind: "spec-approval",
        summary: `Approve the agreement for ${id}${lanes.length ? ` (lanes: ${lanes.join(", ")})` : ""}.`,
        route: `/change ${id}` });
    }
    // "ทำจนจบ"/"finish it" or a delivered target already granted Land; asking again would block.
    const landAuthorized = ["archived", "delivered"].includes(text(state?.requestedThrough));
    if (readiness(id) === "ready-to-land" && !landAuthorized)
      rows.push({ subject: id, kind: "land", summary: `${id} is proven; Land applies it as an uncommitted diff only on your instruction.`,
        route: `/land ${id}` });
  }
  for (const { id, state } of investigations) {
    const decision = state?.action?.decision;
    if (state?.action?.action !== "ASK_USER" || !decision) continue;
    const items = Array.isArray(decision.items) ? decision.items : [];
    rows.push({ subject: id, kind: "investigation-decision",
      summary: items.length ? items.map((item) => text(item.question) || text(item.key)).filter(Boolean).join("; ")
        : text(decision.summary) || `Investigation ${id} needs a decision.`,
      route: `/investigate ${id}` });
  }
  return rows;
}

export function investigationStates(root, readJsonOrNull) {
  const directory = join(root, ".foundation", "investigations");
  if (!existsSync(directory)) return [];
  return readdirSync(directory).filter((name) => name.endsWith(".json")).sort()
    .map((name) => ({ id: name.slice(0, -5), state: readJsonOrNull(join(directory, name)) }))
    .filter((row) => row.state && typeof row.state === "object");
}

export function pendingDecisionsDigest(rows) {
  return { version: 1, kind: "pending-decisions", count: rows.length, decisions: rows,
    note: rows.length ? "Each decision belongs to the user; agents never answer it on their behalf."
      : "Nothing is waiting on the user." };
}
