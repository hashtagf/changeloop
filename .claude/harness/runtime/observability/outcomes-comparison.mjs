// Why a change's first proof did not pass, and whether the before/after
// onboarding rates measure the same thing. Onboarding usually adds providers
// (a full static-analysis gate) that the earlier changes never ran; counting
// their failures only after onboarding reads a wider check as worse work.
// So each change names its causes (`review`, `provider:<name>`), the
// comparison lists the providers whose coverage changed sides, and a
// comparable rate counts only review repairs and providers both sides ran.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const entries = (path) => { try { return readdirSync(path, { withFileTypes: true }); } catch { return []; } };
const round = (value) => Number(value.toFixed(4));

/** { providers, failed } of one proof execution from its artifact logs, or null when none recorded a status. */
export function executionProviders(root) {
  const providers = new Map();
  for (const provider of entries(join(root, "artifacts")).filter((entry) => entry.isDirectory())) {
    for (const log of entries(join(root, "artifacts", provider.name)).filter((entry) => entry.isFile() && entry.name.endsWith(".log"))) {
      let status;
      try { status = readFileSync(join(root, "artifacts", provider.name, log.name), "utf8").match(/^status=(-?\d+)/)?.[1]; }
      catch { status = undefined; }
      if (status === undefined) continue;
      providers.set(provider.name, (providers.get(provider.name) ?? true) && status === "0");
    }
  }
  if (!providers.size) return null;
  const names = [...providers.keys()].sort();
  return { providers: names, failed: names.filter((name) => !providers.get(name)) };
}

/** The causes of a first proof that did not pass ([] when it passed), or null when unknown. */
export function firstProofCauses(first, reviewRepairRounds) {
  if (reviewRepairRounds === null) return null;
  const review = reviewRepairRounds > 0 ? ["review"] : [];
  if (!first) return review.length ? review : null;
  return [...review, ...first.failed.map((name) => `provider:${name}`)];
}

/** The providers of a change's first proof execution and why it did not pass. */
export function firstProofFields(executions, reviewRepairRounds) {
  const first = Array.isArray(executions) && executions.length ? executionProviders(executions[0]) : null;
  return { firstProofProviders: first ? first.providers : null, firstProofCauses: firstProofCauses(first, reviewRepairRounds) };
}

// Share of measured changes on one side that ran each provider.
function coverage(rows) {
  const measured = rows.filter((row) => Array.isArray(row.firstProofProviders));
  const counts = new Map();
  for (const row of measured) for (const name of row.firstProofProviders) counts.set(name, (counts.get(name) || 0) + 1);
  return { measured: measured.length, counts };
}

const share = (side, name) => (side.measured ? (side.counts.get(name) || 0) / side.measured : 0);

// Passed when no cause is a review repair or a provider both sides ran.
function comparableRate(rows, shared) {
  const values = rows.map((row) => row.firstProofCauses === null || row.firstProofCauses === undefined ? null
    : !row.firstProofCauses.some((cause) => cause === "review" || shared.has(cause.slice("provider:".length))));
  const known = values.filter((value) => value !== null);
  return { rate: known.length ? round(known.filter(Boolean).length / known.length) : null,
    denominator: known.length, unknownCount: values.length - known.length };
}

// How often each cause stopped a first proof on one side.
function causeCounts(rows) {
  const counts = {};
  for (const row of rows) for (const cause of row.firstProofCauses || []) counts[cause] = (counts[cause] || 0) + 1;
  return Object.fromEntries(Object.entries(counts).sort(([left], [right]) => left.localeCompare(right)));
}

/** Providers that changed sides, the shared ones, causes, and the comparable first-proof pass per side. */
export function providerComparison(before, after) {
  const left = coverage(before);
  const right = coverage(after);
  const names = [...new Set([...left.counts.keys(), ...right.counts.keys()])].sort();
  const shared = new Set(names.filter((name) => share(left, name) >= 0.5 && share(right, name) >= 0.5));
  const shifted = names.filter((name) => (share(left, name) >= 0.5) !== (share(right, name) >= 0.5))
    .map((name) => ({ provider: name, before: { ran: left.counts.get(name) || 0, measured: left.measured },
      after: { ran: right.counts.get(name) || 0, measured: right.measured } }));
  return { shared: [...shared], shifted,
    causes: { before: causeCounts(before), after: causeCounts(after) },
    comparableFirstProofPass: { before: comparableRate(before, shared), after: comparableRate(after, shared) } };
}

/** The --pretty lines for a comparison's provider view. */
export function providerComparisonText(value, known) {
  const providers = value.providers;
  if (!providers) return [];
  const causes = (side) => Object.entries(side).map(([cause, count]) => `${cause} ${count}`).join(", ") || "none";
  return [
    providers.shifted.length
      ? `Provider set changed (not comparable as-is): ${providers.shifted.map((row) =>
        `${row.provider} ran in ${row.before.ran}/${row.before.measured} before, ${row.after.ran}/${row.after.measured} after`).join("; ")}`
      : "Provider set unchanged across onboarding",
    `Comparable first-proof pass (review + shared providers): ${known(providers.comparableFirstProofPass.before)} -> ${
      known(providers.comparableFirstProofPass.after)}`,
    `First-proof causes: before ${causes(providers.causes.before)}; after ${causes(providers.causes.after)}`];
}
