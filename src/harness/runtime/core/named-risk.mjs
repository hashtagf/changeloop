// Words in a change's intent that name a risk a full draft would declare as a
// riskSignal or `fixes`. A typed declaration stays the only input that raises
// the tier; these words only take away the rapid lane's review exemption, so
// a change whose author forgot the signal still gets one low-tier review.
// Paid rounds 2-3 (2026-12-17/18): a refund, three regression fixes, and a
// speed-up started without the signal and went unreviewed. A false match costs
// one low-tier review, so the terms favour recall but avoid words with an
// everyday UI or tooling sense (table, token, schema).

/** @type {ReadonlyArray<[string, RegExp]>} */
const NAMED_RISK_TERMS = Object.freeze([
  ["financial", /\b(refunds?|payments?|charg(e|ed|es|ing)|billing|invoices?|payouts?|transfers?|withdraw\w*|ledger|currency|money)\b/i],
  ["access-control", /\b(owners?|admins?|roles?|permissions?|authori[sz]\w*|authenticat\w*|login|passwords?|access tokens?|auth tokens?|secrets?|40[13])\b/i],
  ["fixes", /\b(regress\w*|reintroduc\w*|broke|broken by)\b/i],
  ["performance-slo", /\b(faster|slow(er|ness|s|ly)?|latency|throughput|performance|speed( up|s up|ing up)?)\b/i],
  ["persisted-data-change", /\b(migrations?|database|db schema|persist\w*|idempoten\w*)\b/i],
  ["external-integration", /\b(webhooks?|third[- ]party|external (api|service))\b/i]
]);

/** The risk signals the text names, in a fixed order. */
export function namedRiskTerms(value) {
  const words = typeof value === "string" ? value : "";
  return NAMED_RISK_TERMS.filter(([, pattern]) => pattern.test(words)).map(([signal]) => signal);
}

/** Named risks the change did not declare: no matching riskSignal and, for a regression, no `fixes`. */
export function undeclaredNamedRisks(intent, riskSignals = [], fixes = []) {
  const declared = new Set([...(riskSignals || []).map(String), ...((fixes || []).length ? ["fixes"] : [])]);
  return namedRiskTerms(intent).filter((signal) => !declared.has(signal));
}
