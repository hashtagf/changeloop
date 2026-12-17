// The foundation lane: a low-risk change starts from one command instead of a
// two-file draft the agent writes, reads back, and repairs. The harness builds
// the smallest draft the compiler accepts (one requirement, one scenario, one
// task) and starts it through the same checks, risk derivation, spec delta,
// review routing, and Land gate as any other draft. A change the harness does
// not classify as rapid is refused with the route to a full draft, never
// started on a lighter contract.
//
// Paid A/B 2026-12-17 (docs/reports/foundation-mode-plan-2026-12-17.md): a
// low-risk change spent its extra cost in seven agent rounds of drafting
// before any product edit, not in harness work.

const text = (value) => typeof value === "string" ? value.trim() : "";

export const INTENT_DRAFT_FLAGS = Object.freeze(["intent", "paths", "verify"]);

/** Usage errors for `change start --intent`; empty when the flags are usable. */
export function intentDraftIssues(flags) {
  const issues = [];
  if (!text(flags.intent)) issues.push("--intent needs one sentence naming the observable outcome");
  const paths = intentPaths(flags.paths);
  if (!paths.length) issues.push("--paths needs the comma-separated files or globs the change edits, test files included");
  if (!text(flags.verify)) issues.push("--verify needs the command that fails on wrong behavior and passes on the change");
  return issues;
}

export function intentPaths(value) {
  return String(value || "").split(",").map((path) => path.trim()).filter(Boolean);
}

// A requirement must state SHALL; an intent that already does keeps its words.
function requirementText(intent) {
  if (/\bSHALL\b/.test(intent)) return intent;
  const lowered = intent.charAt(0).toLowerCase() + intent.slice(1);
  return `The system SHALL ${lowered.replace(/\.$/, "")}.`;
}

/**
 * The minimal v5 draft folder `change start --intent` compiles: `change.json`
 * and the `proposal.md` prose the folder needs, as { file: content }.
 */
export function intentDraftFolder(flags) {
  const draft = intentDraft(flags);
  return {
    "change.json": `${JSON.stringify(draft, null, 2)}\n`,
    "proposal.md": `## Goal\n\n${draft.intent}\n`
  };
}

/** The typed fields of that draft; keys, capability, and names are inferred. */
export function intentDraft({ intent, paths, verify }) {
  const outcome = text(intent);
  return {
    version: 5,
    intent: outcome,
    requirements: [{
      description: requirementText(outcome),
      scenarios: [{ when: "the change is in place", then: outcome }]
    }],
    tasks: [{ outcome, verify: text(verify), paths: intentPaths(paths) }]
  };
}

// An intent cannot declare riskSignals or fixes, so the words of the outcome
// are the only signal this route has. Paid round 2 (2026-12-17) started a
// refund endpoint and three regression fixes this way: the refund skipped
// review and none recorded `fixes`. Terms that name a risk the full draft
// would declare send the change there; a false match only costs a full draft.
/** @type {ReadonlyArray<[string, RegExp]>} */
const INTENT_RISK_TERMS = Object.freeze([
  ["financial", /\b(refunds?|payments?|charg(e|ed|es|ing)|billing|invoices?|payouts?|transfers?|withdraw\w*|ledger|currency)\b/i],
  ["access-control", /\b(owners?|admins?|roles?|permissions?|authori[sz]\w*|authenticat\w*|login|passwords?|tokens?|secrets?|40[13])\b/i],
  ["fixes", /\b(regress\w*|reintroduc\w*|broke|broken by)\b/i],
  ["performance-slo", /\b(faster|slow\w*|latency|throughput|performance|speed)\b/i],
  ["persisted-data-change", /\b(migrations?|schemas?|database|tables?|persist\w*|idempoten\w*)\b/i],
  ["external-integration", /\b(webhooks?|third[- ]party|external (api|service))\b/i]
]);

/** Risk signals the outcome's words name; any one sends the change to a full draft. */
export function intentRiskTerms(intent) {
  const words = text(intent);
  return INTENT_RISK_TERMS.filter(([, pattern]) => pattern.test(words)).map(([signal]) => signal);
}

/** The refusal for an intent the harness does not classify as rapid. */
export function intentNotRapidMessage(reasons = []) {
  const why = reasons.filter(Boolean);
  return "change start --intent is for low-risk changes only" +
    (why.length ? ` (${why.join("; ")})` : "") +
    "; write a full draft instead (declare its riskSignals or fixes there): cloop change start --template";
}
