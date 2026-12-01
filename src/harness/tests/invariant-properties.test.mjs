// Each domain invariant the feature map declares is tested here with many
// generated inputs (fast-check), not one hand-picked example, so a rule that
// holds only for the cases someone thought of fails here first.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import fc from "fast-check";
import { CRITERIA, LAYERS, pyramidReadiness } from "../runtime/quality/pyramid-readiness.mjs";
import { CODEBASE_FLOORS } from "../runtime/quality/quality-policy.mjs";
import { createReceiptValidity } from "../runtime/evidence/receipt-validity.mjs";
import { createLandJournal } from "../runtime/workflow/transaction/land-journal.mjs";

const RUNS = { numRuns: 200 };
const LANE_STATES = ["ratcheting", "no-baseline", "not-run", "incompatible", "unreadable"];
const CAPABILITIES = [...new Set(CRITERIA.map((row) => row.id.replace(/-clear$/, "")))];

// Facts of any shape the readiness command can produce: lanes in any state,
// findings present or absent, and the optional fact groups set or missing.
const facts = fc.record({
  configured: fc.boolean(),
  lanes: fc.dictionary(fc.constantFrom(...CAPABILITIES), fc.constantFrom(...LANE_STATES)),
  findings: fc.dictionary(fc.constantFrom(...CAPABILITIES), fc.nat({ max: 50 })),
  statuses: fc.dictionary(fc.constantFrom("test", "crap"), fc.constantFrom("pass", "fail")),
  featureMap: fc.option(fc.record({ features: fc.nat({ max: 5 }), issues: fc.nat({ max: 2 }), domains: fc.nat({ max: 3 }) }), { nil: undefined }),
  verify: fc.option(fc.constant({ source: "e2e", kind: "directory" }), { nil: undefined }),
  environment: fc.option(fc.constant({ source: "devcontainer", kind: "file" }), { nil: undefined })
}, { requiredKeys: ["configured"] });

test("invariant quality/unmeasured-is-not-pass: no unmeasured row is ever counted met or scored zero", () => {
  fc.assert(fc.property(facts, (value) => {
    const result = pyramidReadiness(value);
    for (const layer of result.layers) {
      const rows = result.criteria.filter((row) => row.layer === layer.layer && row.status !== "not-applicable");
      const measured = rows.filter((row) => row.status !== "unmeasured");
      assert.equal(layer.measured, measured.length);
      assert.equal(layer.met, measured.filter((row) => row.status === "met").length);
      // A layer with nothing measured has no score, never 0%.
      if (!measured.length) assert.equal(layer.percent, null);
    }
    assert.deepEqual(result.layers.map((layer) => layer.layer), [...LAYERS]);
  }), RUNS);
});

test("invariant quality/floor-cannot-be-loosened: a setting looser than its floor is never met", () => {
  const looser = fc.constantFrom(...Object.keys(CODEBASE_FLOORS)).chain((capability) =>
    fc.integer({ min: CODEBASE_FLOORS[capability].limit + 1, max: CODEBASE_FLOORS[capability].limit + 5000 })
      .map((setting) => ({ capability, setting })));
  fc.assert(fc.property(looser, fc.nat({ max: 20 }), ({ capability, setting }, count) => {
    const value = pyramidReadiness({ configured: true, lanes: { [capability]: "ratcheting" },
      findings: { [capability]: count }, settings: { [capability]: setting } });
    for (const row of value.criteria.filter((criterion) => criterion.id === capability || criterion.id === `${capability}-clear`))
      assert.notEqual(row.status, "met", `${row.id} with ${setting} (floor ${CODEBASE_FLOORS[capability].limit})`);
  }), RUNS);
});

test("invariant evidence/receipt-valid-for-proven-content: a receipt for other content is never valid", (t) => {
  const root = mkdtempSync(join(tmpdir(), "invariant-receipt-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const stableHash = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
  const receipts = new Map();
  const world = { workspaceHash: "current" };
  const input = (workspaceHash) => ({ mode: "workspace", fingerprint: `input-${workspaceHash}` });
  const { receiptValidity } = createReceiptValidity({
    evidenceVault: join(root, "evidence"), providerProtocolVersion: "1", adapterProtocolVersion: "1",
    reviewProtocolVersion: "3", acceptanceProtocolVersion: "2",
    receiptPath: (_id, provider) => join(root, `${provider}.json`),
    readJson: (path, fallback) => receipts.get(path) ?? fallback,
    receiptPrototypeEvidence: () => false, contractFingerprint: () => "contract",
    providerConfig: () => ({ capability: "test" }), providerCapability: () => "test",
    reviewProvenanceResult: () => ({ complete: true, independent: true, diverse: true }),
    reviewPolicy: () => ({}), reviewAttemptByDigest: () => null, reviewAttemptIsValid: () => false,
    resolvedAcceptance: () => null, claimsForProvider: () => [{ id: "claim-a" }], stableHash,
    adapterFingerprint: () => "fingerprint", providerWorkspaceHash: () => world.workspaceHash,
    providerInputIdentity: (_id, _provider, _config, workspaceHash) => input(workspaceHash),
    validateArtifact: () => true, relevantHash: () => world.workspaceHash, identityBridges: () => [],
    relevantSnapshot: () => ({}), changeDiffIdentity: () => "diff", currentReviewRulesHash: () => null
  });
  const receipt = (workspaceHash) => ({ provider: "test", providerProtocolVersion: "1", adapterProtocolVersion: "1",
    providerFingerprint: "fingerprint", contractFingerprint: "contract", workspaceHash, inputIdentity: input(workspaceHash),
    claims: ["claim-a"], status: "pass", execution: "harness", artifacts: [{ type: "command-log", required: true }] });
  const path = join(root, "test.json");
  writeFileSync(path, "{}\n");
  receipts.set(path, receipt("current"));
  assert.equal(receiptValidity("change", "test").validity, "valid", "the fixture proves current content");
  fc.assert(fc.property(fc.string({ minLength: 1, maxLength: 40 }).filter((hash) => hash !== "current"), (proven) => {
    receipts.set(path, receipt(proven));
    assert.notEqual(receiptValidity("change", "test").validity, "valid", proven);
  }), RUNS);
});

test("invariant workflow/land-never-overwrites-drift: Land refuses a target that is neither before nor after", (t) => {
  const root = mkdtempSync(join(tmpdir(), "invariant-land-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const write = (path, content) => { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, content); };
  let run = 0;
  fc.assert(fc.property(fc.string(), fc.string(), fc.string(), (before, after, target) => {
    fc.pre(target !== before && target !== after);
    run += 1;
    const base = join(root, String(run));
    const sandbox = join(base, ".foundation", "sandbox");
    const writes = [];
    const runtime = createLandJournal({ root: base, transactions: join(base, ".foundation", "transactions"),
      fileDigest: (file) => readFileSync(file, "utf8"), directoryHash: (file) => `directory:${file}`,
      pathInside: (parent, file) => file.startsWith(`${parent}/`),
      readJson: (file) => JSON.parse(readFileSync(file, "utf8")),
      writeJson: (file, value) => { write(file, `${JSON.stringify(value)}\n`); writes.push(value); },
      now: () => "2026-11-29T00:00:00.000Z" });
    write(join(base, "app.txt"), target);
    write(join(sandbox, "app.txt"), after);
    const journal = { changeId: "change", transactionId: "transaction", sandboxPath: sandbox, appliedPaths: [], inFlightPaths: [] };
    assert.throws(() => runtime.applyEntry(journal, { path: "app.txt", before, after }, 0), /target changed during apply/);
    assert.equal(readFileSync(join(base, "app.txt"), "utf8"), target, "the drifted target is untouched");
    assert.deepEqual(writes, [], "nothing is journaled");
  }), { numRuns: 100 });
});
