// Shared fixture for advance-runtime.test.mjs and advance-runtime-2.test.mjs.


export const stableHash = (value) => `hash:${JSON.stringify(value)}`;

export const base = {
  id: "change-a",
  state: { status: "building" },
  dispatch: { action: "build-complete" },
  workspaceHash: "workspace-a",
  proofCursor: {},
  authorityRequests: [],
  stableHash
};
