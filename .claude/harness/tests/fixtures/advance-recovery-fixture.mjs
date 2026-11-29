// Shared fixture for advance-recovery.test.mjs and advance-recovery-2.test.mjs.
import { createAdvanceRuntime } from "../../runtime/workflow/advance/advance-runtime.mjs";
import { gateDigest } from "../../runtime/core/convergent-gate.mjs";
import { advanceRuntimeDeps } from "./runtime-deps.mjs";
import { createAdvanceRecovery } from "../../runtime/workflow/advance/advance-recovery.mjs";

export function fixture(overrides = {}) {
  let stored = { id: "demo", status: "building", contractRevision: 1 };
  let content = "original";
  let cursor = {};
  let proofCalls = 0;
  const options = {
    loadRuntime: () => structuredClone(stored),
    saveRuntime: (state) => { stored = structuredClone(state); },
    agentDispatchValue: () => ({ action: "build-complete" }),
    relevantHash: () => content,
    stableHash: gateDigest,
    deliveredAiAttempts: () => [], authorityStatusValue: () => ({ requests: [] }),
    readJson: () => cursor, proofAdvancePath: () => "unused",
    output: () => {},
    runProof: async () => { proofCalls++; return { status: "ACTION_REQUIRED", next: [{ reason: "test failed" }] }; },
    ...overrides
  };
  return {
    runtime: () => createAdvanceRuntime(advanceRuntimeDeps(options)),
    options,
    setContent: (value) => { content = value; },
    setCursor: (value) => { cursor = value; },
    setState: (value) => { stored = { ...stored, ...value }; },
    state: () => structuredClone(stored),
    calls: () => proofCalls
  };
}

export function answer(value, decision = "retry", reference = "user:answer-1") {
  return { decision, "decision-fingerprint": value.decision.fingerprint,
    "decision-ref": reference, reason: "Use the alternate configured environment" };
}

export function recoveryHarness(initial = {}) {
  let stored = { id: "demo", status: "building", ...initial };
  let subject = "content-a";
  const recovery = createAdvanceRecovery({
    loadRuntime: () => structuredClone(stored),
    saveRuntime: (state) => { stored = structuredClone(state); },
    subject: () => subject, now: () => "2026-10-06T00:00:00.000Z"
  });
  return { recovery, set: (patch) => { stored = { ...stored, ...patch }; },
    setSubject: (value) => { subject = value; }, state: () => stored };
}
