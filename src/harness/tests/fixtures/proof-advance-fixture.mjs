// Shared fixture for proof-advance.test.mjs and proof-advance-2.test.mjs.
import { createProofExecutionRuntime } from "../../runtime/evidence/proof-execution-runtime.mjs";

// Every runtime installs its own exit and signal reclaim once; these files
// build dozens of runtimes in one process, so the default cap of ten warns.
process.setMaxListeners(100);

export function fixture(options = {}) {
  let state = { version: 2, id: "change-a", status: "building" };
  let phase = options.phase || "review";
  let executions = 0;
  let executionNeeded = options.executionNeeded ?? true;
  let executionFailuresRemaining = Number(
    options.failExecutionCount ?? (options.failExecutionOnce ? 1 : 0));
  let finalizations = 0;
  let blocked = 0;
  let closures = 0;
  const closureWorkspaceHashes = [];
  let proof = null;
  const requests = [...(options.requests || [])];
  const now = () => "2026-08-14T00:00:00.000Z";
  let workspaceHash = "workspace-a";
  const externalProviders = () => phase === "review"
    // Production validation sorts provider names, so acceptance appears first.
    // The controller must still select review by capability.
    ? ["acceptance", "review"]
    : phase === "acceptance" ? ["acceptance"]
    : phase === "external" ? ["external"] : [];
  const readiness = () => phase === "blocked" ? {
    version: 1,
    changeId: "change-a",
    status: "CONFIGURATION_ERROR",
    workspaceHash,
    issues: ["broken topology"],
    externalProviders: [],
    unavailableProviders: [],
    pendingTasks: [],
    next: [{ kind: "revise-configuration" }]
  } : {
    version: 1,
    changeId: "change-a",
    status: phase === "ready" ? "READY" : "NEEDS_USER_DECISION",
    workspaceHash,
    issues: [],
    externalProviders: externalProviders(),
    unavailableProviders: [],
    pendingTasks: [],
    next: []
  };
  const runtime = createProofExecutionRuntime({
    proofReadinessValue: readiness,
    relevantSnapshot: () => ({ id: "snapshot-a", workspaceHash }),
    loadRuntime: () => state,
    saveRuntime: (next) => { state = next; },
    now,
    requiredProviders: () => ["test", "review", "acceptance"],
    receiptValidity: (_id, provider) => ({
      validity: options.receiptOverrides?.[provider] || (provider === "test"
        ? (executionNeeded ? "missing" : "valid")
        : provider === "review"
          ? (phase === "review" ? "missing" : "valid")
          : (phase === "ready" ? "valid" : "missing"))
    }),
    rebindReusableReceipt: () => {},
    executionNodes: () => ({
      nodes: executionNeeded ? [{ provider: "test", covers: ["test"] }] : [],
      unconfigured: externalProviders(),
      unavailable: []
    }),
    collectableExecutionNodes: (_id, nodes) => ({ nodes, blocked: [] }),
    startRequiredServices: async () => [],
    runExecutionDag: options.runExecutionDag || (async (_id, nodes) => {
      if (executionFailuresRemaining > 0) {
        executionFailuresRemaining -= 1;
        throw new Error("simulated provider interruption");
      }
      if (nodes.length) executions += 1;
      if (nodes.length) executionNeeded = false;
      return nodes.map((node) => ({ provider: node.provider, status: "pass" }));
    }),
    durableArtifact: () => { throw new Error("no service artifacts expected"); },
    pendingTasks: () => [],
    proofPreflight: () => {},
    prove: () => {
      finalizations += 1;
      proof = {
        version: 2,
        status: "pass",
        proofRunId: `proof-${finalizations}`,
        workspaceHash,
        providers: ["test", "review", "acceptance"]
      };
      state = { ...state, status: "proven" };
    },
    proofAudit: () => options.invalidAudit
      ? { valid: false, reason: "invalid-proof" }
      : proof ? { valid: true, proof } : { valid: false, reason: "missing-proof" },
    readJson: () => proof,
    proofPath: () => "proof.json",
    providerCapability: (provider) => provider,
    providerConfig: (_id, provider) => ({
      adapter: provider === "test" ? "command" : "external"
    }),
    providerWorkspaceHash: (_id, provider, fallback) =>
      options.providerHashes?.[provider] || fallback,
    deliveredAiAttempts: () => options.deliveredAiAttempts || [],
    recordDeterministicReviewClosure: (_id, _provider, closureWorkspaceHash) => {
      closures += 1;
      closureWorkspaceHashes.push(closureWorkspaceHash);
      const result = options.closureResult || null;
      if (result?.closed) phase = "ready";
      return result;
    },
    authorityStatusValue: () => ({ requests: requests.map((request) => ({ ...request })) }),
    requestAuthority: (_id, flags) => {
      const provider = flags.type;
      const existing = requests.find((request) => request.provider === provider &&
        request.workspaceHash === workspaceHash &&
        ["requested", "dispatched", "pending"].includes(request.status));
      if (existing) return existing;
      const request = {
        requestId: `${provider}-${requests.length + 1}`,
        type: flags.type,
        provider,
        status: "requested",
        workspaceHash
      };
      requests.push(request);
      return request;
    },
    markBlocked: () => { blocked += 1; },
    ...(options.deliveryProofCurrent ? { deliveryProofCurrent: options.deliveryProofCurrent } : {}),
    ...(options.testDiscrimination ? {
      testDiscrimination: (_id, hash) => options.testDiscrimination(hash)
    } : {}),
    die: (message) => { throw new Error(message); }
  });
  return {
    runtime,
    requests,
    setPhase: (next) => { phase = next; },
    moveWorkspace: (next) => {
      workspaceHash = next;
      executionNeeded = true;
      phase = "review";
    },
    counters: () => ({ executions, finalizations, blocked, closures }),
    closureWorkspaceHashes: () => [...closureWorkspaceHashes],
    state: () => state
  };
}

export async function quiet(operation) {
  const priorLog = console.log;
  const priorError = console.error;
  console.log = () => {};
  console.error = () => {};
  try { return await operation(); }
  finally {
    console.log = priorLog;
    console.error = priorError;
  }
}

export async function captured(operation) {
  const lines = [];
  const priorLog = console.log;
  console.log = (...values) => lines.push(values.join(" "));
  try {
    const result = await operation();
    return { result, output: lines.join("\n") };
  } finally {
    console.log = priorLog;
  }
}

export async function within(promise, timeoutMs, message) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error(message)), timeoutMs);
      })
    ]);
  } finally {
    clearTimeout(timer);
  }
}
