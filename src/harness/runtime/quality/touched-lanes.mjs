// `quality run --change <id> --touched`: the Build self-check. It runs the
// lanes whose cost scales with the edit (findings, CRAP, and a test lane's
// affected command) and records statuses Prove reuses when the inputs match.
// It is report-only and never replaces the full quality summary.
import { FINDINGS_CAPABILITIES } from "./findings-ratchet.mjs";

/** Whether the touched self-check runs this lane. */
export function touchedLane(capability, provider) {
  if (FINDINGS_CAPABILITIES.has(capability) || capability === "crap") return true;
  return capability === "test" && Array.isArray(provider?.affected);
}
