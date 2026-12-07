// A review follow-up is the same change, so it keeps the user's approval.
// When a new change cites the pull request this project delivered for an
// earlier change (the review follow-up route of Deliver) and its agreement
// stays inside that change's approved requirements, the earlier approval
// carries: the user is not asked to approve the same scope again. Anything
// beyond that scope (a new requirement, a removal, an open question, a
// change that cites several delivered pull requests, or project approval
// lanes) keeps the ordinary approval question.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const text = (value) => typeof value === "string" ? value.trim() : "";
const RECEIPT_VERSION = 1;

export function pullRequestKey(value) {
  return text(value).replace(/[#?].*$/, "").replace(/[.,;:]+$/, "").replace(/\/+$/, "")
    .replace(/\/(?:files|commits|checks)$/, "").toLowerCase();
}

const citedUrls = (source) => new Set((String(source || "").match(/https?:\/\/[^\s)>]+/g) || []).map(pullRequestKey));

function specFiles(directory) {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { recursive: true }).map(String)
    .filter((path) => path.endsWith("spec.md")).map((path) => readFileSync(join(directory, path), "utf8"));
}

// The requirement names a packet's spec deltas declare, and whether it removes any.
export function specDeltaShape(specs) {
  const names = new Set();
  let removes = false;
  for (const body of specs) {
    for (const [, name] of body.matchAll(/^###\s+Requirement:\s*(.+?)\s*$/gm)) names.add(name.toLowerCase());
    if (/^##\s+REMOVED\s+Requirements/im.test(body)) removes = true;
  }
  return { names, removes };
}

/**
 * Pure decision. Returns { carry: true, origin } or { carry: false, reason }.
 * @param {{ changeId: string, proposal: string, design: string, receipts: any[],
 *   followUpSpecs: string[], originSpecs: (changeId: string) => string[] | null,
 *   openQuestions: string[], lanes: string[] }} input
 */
export function reviewFollowUpDecision({ changeId, proposal, design, receipts, followUpSpecs, originSpecs,
  openQuestions = [], lanes = [] }) {
  const cited = citedUrls(`${proposal}\n${design}`);
  const origins = receipts.filter((receipt) => receipt?.version === RECEIPT_VERSION &&
    receipt.changeId !== changeId && !receipt.multiRepository && receipt.pullRequest?.url &&
    cited.has(pullRequestKey(receipt.pullRequest.url)));
  const byPullRequest = new Map(origins.map((receipt) => [pullRequestKey(receipt.pullRequest.url), receipt]));
  if (!byPullRequest.size) return { carry: false, reason: "not a review follow-up of a delivered pull request" };
  if (byPullRequest.size > 1) return { carry: false, reason: "cites more than one delivered pull request" };
  if (lanes.length) return { carry: false, reason: "the project requires approval lanes" };
  if (openQuestions.length) return { carry: false, reason: "the design has open questions" };
  // The chain's first change owns the approved scope; later follow-ups inherit it.
  const [receipt] = byPullRequest.values();
  const originId = (receipt.followUp?.mode === "update-existing" && text(receipt.followUp.of)) || receipt.changeId;
  const original = originSpecs(originId) ?? originSpecs(receipt.changeId);
  if (!original) return { carry: false, reason: `the archived agreement of '${originId}' is unavailable` };
  const approved = specDeltaShape(original);
  const follow = specDeltaShape(followUpSpecs);
  if (follow.removes) return { carry: false, reason: "the follow-up removes approved behavior" };
  const outside = [...follow.names].filter((name) => !approved.names.has(name));
  if (outside.length) return { carry: false, reason: `the follow-up adds requirements outside the approved change: ${outside.join(", ")}` };
  return { carry: true, origin: { changeId: receipt.changeId, rootChangeId: originId,
    pullRequest: receipt.pullRequest.url, requirements: [...follow.names].sort() } };
}

// Filesystem adapter: delivery receipts under .foundation/deliveries and the
// archived packet under openspec/changes/archive/<date>-<id>.
export function reviewFollowUpInputs(root, id) {
  const deliveries = join(root, ".foundation", "deliveries");
  const receipts = existsSync(deliveries)
    ? readdirSync(deliveries, { withFileTypes: true }).filter((entry) => entry.isDirectory())
      .map((entry) => join(deliveries, entry.name, "receipt.json")).filter(existsSync)
      .map((path) => { try { return JSON.parse(readFileSync(path, "utf8")); } catch { return null; } })
      .filter(Boolean)
    : [];
  const packet = join(root, "openspec", "changes", id);
  const read = (name) => existsSync(join(packet, name)) ? readFileSync(join(packet, name), "utf8") : "";
  const archive = join(root, "openspec", "changes", "archive");
  const originSpecs = (changeId) => {
    if (!existsSync(archive)) return null;
    const folder = readdirSync(archive).filter((name) => name.replace(/^\d{4}-\d{2}-\d{2}-/, "") === changeId)
      .sort().at(-1);
    return folder ? specFiles(join(archive, folder, "specs")) : null;
  };
  return { proposal: read("proposal.md"), design: read("design.md"), receipts,
    followUpSpecs: specFiles(join(packet, "specs")), originSpecs };
}
