// When and with which command a lane runs inside a change.
//
// `schedule: "land"` moves an expensive lane (mutation, a long integration
// run) out of every Prove round: inside a change it reports `deferred`, and
// the Land gate runs it once on the proven content before anything is
// applied, as it runs the whole test suite. A failure there is a repair before
// Land, never a silent pass. Without a change (CI, inventory) and with --full
// the lane runs as usual.
//
// `after: "<lane>"` with `standalone: [argv]` lets a lane read what an earlier
// lane of the same repository produced in the same run (a CRAP lane reading
// the coverage the test lane just wrote) instead of producing it again. The
// lane's `command` runs only when that lane ran its own full command in this
// run and passed; otherwise (reused, skipped, deferred, its affected variant,
// or failed) the `standalone` command produces the input itself, so a stale
// artifact is never read.
//
// Light lanes run before heavy ones. When an enforced run inside a change is
// already stopped by a light lane (or the change's scope), a heavy lane is not
// run on content the repair is about to change: it reports `unavailable` with
// assurance `postponed`, never a pass, and runs once the light lanes pass.
import { laneCostFacts } from "./flaky-lanes.mjs";

export const SCHEDULES = Object.freeze(["prove", "land"]);

/** Validates schedule, after, and standalone of one provider. */
export function validateLaneSchedule(key, provider, label, failAt) {
  if (provider.schedule !== undefined && !SCHEDULES.includes(provider.schedule))
    failAt(`${label}.schedule must be ${SCHEDULES.join("|")}`);
  if (provider.after === undefined) {
    if (provider.standalone !== undefined) failAt(`${label}.standalone needs after (the lane whose output it replaces)`);
    return;
  }
  if (typeof provider.after !== "string" || !provider.after.trim() || provider.after === key)
    failAt(`${label}.after must name another lane of the repository`);
  if (!Array.isArray(provider.standalone) || !provider.standalone.length ||
      provider.standalone.some((part) => typeof part !== "string" || !part.trim()))
    failAt(`${label}.standalone must be the command (argv) that produces the input when '${provider.after}' did not run`);
}

/** Validates that every `after` names a lane of the same repository that does not itself wait on another. */
export function validateLaneOrder(providers, label, failAt) {
  for (const [key, provider] of Object.entries(providers || {})) {
    if (provider?.after === undefined) continue;
    const producer = providers[provider.after];
    if (!producer) failAt(`${label}.${key}.after names '${provider.after}', which is not a lane of this repository`);
    if (producer.after !== undefined) failAt(`${label}.${key}.after names '${provider.after}', which itself waits on '${producer.after}'`);
    if (producer.schedule === "land" && provider.schedule !== "land")
      failAt(`${label}.${key}.after names '${provider.after}', which runs only in the Land gate`);
  }
}

/** Lanes in run order: a lane that reads another's output runs after every lane that does not. */
export function orderLanes(lanes) {
  return [...lanes.filter((lane) => lane.provider?.after === undefined),
    ...lanes.filter((lane) => lane.provider?.after !== undefined)];
}

// A lane whose recorded runs average this long is heavy. An unmeasured lane is
// not, and a test lane never is: its failures are what a repair needs first.
export const HEAVY_LANE_MS = 60000;

/**
 * Keys of a repository's heavy lanes; a lane that reads a heavy lane's output waits with it.
 * @param {Array<{ key: string, capability: string, provider: any }>} lanes
 * @param {(key: string) => any[]} historyOf
 */
export function heavyLanes(lanes, historyOf) {
  const heavy = new Set(lanes.filter(({ key, capability }) => capability !== "test" &&
    (laneCostFacts(historyOf(key))?.meanMs ?? 0) >= HEAVY_LANE_MS).map(({ key }) => key));
  for (const { key, provider } of lanes) if (heavy.has(provider?.after)) heavy.add(key);
  return heavy;
}

/** The row of a heavy lane that waits for the failing light lanes. */
export function postponedLane({ repository, capability }) {
  return { repository, capability, status: "unavailable", assurance: "postponed", required: true,
    reason: "not run yet: a faster check already failed; this lane runs once those pass" };
}

/** Whether the lane runs only in the Land gate inside a change. */
export function landScheduled(provider) {
  return provider?.schedule === "land";
}

/**
 * The row a Land-scheduled lane reports inside a change, or null when it runs now.
 * @param {{ activeChange: string|null, full?: boolean, landGate?: boolean, repository: string, provider: any }} options
 */
export function deferredLane({ activeChange, full = false, landGate = false, repository, provider }) {
  if (!activeChange || full || landGate || !landScheduled(provider)) return null;
  return { repository, status: "pass", assurance: "deferred", required: true,
    reason: "schedule: land — runs once in the Land gate on the proven content, before anything is applied" };
}

/** The provider to run: its own command when the lane it reads ran fresh and passed, else its standalone command. */
export function scheduledProvider(provider, freshLanes) {
  if (provider?.after === undefined || freshLanes.has(provider.after)) return provider;
  return { ...provider, command: provider.standalone };
}
