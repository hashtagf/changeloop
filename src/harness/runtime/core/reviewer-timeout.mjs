import { recordSignal } from "./signals.mjs";

// A reviewer run is bounded at 30 minutes. A configured timeout above that is
// cut to it, and says so once, so a review cut short is not read as a
// reviewer that set too short a limit.
export const REVIEWER_TIMEOUT_CAP_MS = 30 * 60 * 1000;

export function reviewerTimeout(configuredMs, requestedMs = REVIEWER_TIMEOUT_CAP_MS, identity = "reviewer") {
  const configured = Number(configuredMs) || REVIEWER_TIMEOUT_CAP_MS;
  if (configured > REVIEWER_TIMEOUT_CAP_MS)
    recordSignal("reviewer-timeout-capped", `configured reviewer '${identity}' timeoutMs ${configured} ` +
      `exceeds the ${REVIEWER_TIMEOUT_CAP_MS} ms cap; the review runs with the cap`);
  return Math.max(1, Math.min(configured, Number(requestedMs) || REVIEWER_TIMEOUT_CAP_MS, REVIEWER_TIMEOUT_CAP_MS));
}
