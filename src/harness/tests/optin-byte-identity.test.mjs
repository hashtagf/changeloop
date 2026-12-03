// A project that opts into nothing new (no REVIEW.md Risk levels table, a draft
// without the requirement-completeness fields) gets the same compiled change,
// start output, approval package, and fingerprints as before risk levels,
// Build self-check, and requirement completeness existed. The golden values
// below were captured by running this same scenario against commit 0f2d06f9
// (the base of wave A). The contract and review-policy fingerprints are hashes
// of the inputs contractFingerprint reads from the compiled change, because the
// function itself is not exposed by any command. The proposal.md hash was
// re-captured once when the packet outline took the PRD template's numbered
// section headings and order (the only change: headings, order, and the
// Definition of done's success line); every other value is the 0f2d06f9 one.
import assert from "node:assert/strict";
import test from "node:test";
import { hashes, runOptInScenario } from "./fixtures/optin-scenario.mjs";

const GOLDEN = {
  start: "41ecc6536d7b852db031d1689f4d1532bb1fdb696e7da85100de3f3c31baf8d6",
  package: "d6d4bfe8b6a33501287d20789ff20028d40b5e3e16eff12b99bd11f40426b672",
  files: {
    ".openspec.yaml": "17bf95e88d9e473c037d8c2ec30b1cb22646d1813180a644acc1224f61021aaa",
    "evidence.yaml": "52dd48a920244943cef6158e0ffefc8ac7c1df42d8b1b721e1bff7e0ae617d8e",
    "proposal.md": "81f83e673627788f003d0855898a7c805f891d5f6dd47cd88572d93508b03974",
    "specs/calc-exports-subtract/spec.md": "a59df4902d8e312694f7da30d1cc5c156d374faab8dacba55eaccde83e770877",
    "tasks.md": "07e62784330a6753cdb9474dcfbd8bc3462130971b0fca26b1943df8960820e2"
  },
  contractFingerprint: "4b17f25056ea6c90315c2f4f766706bc84bdf341b4418ab2c6f2d617acfff1da",
  reviewPolicyFingerprint: "e854d0219a4089a8d337562c71e7dd8e0fbd8f5cd4621877de31bd0efddce6c2"
};

const GOLDEN_PROPOSAL_HEAD = ["# Change: Calc exports subtract that returns a minus b", "", "- **Change:** `calc-exports-subtract-that-returns-a-minus-b` \u00b7 **Lane:** rapid (low risk)", "- **Review:** not required \u00b7 **Owner:** unassigned \u00b7 **Created:** <date>"].join("\n");

test("an opt-out project keeps byte-identical proposal, start output, approval package, and fingerprints", () => {
  const scenario = runOptInScenario();
  assert.ok(scenario.files["proposal.md"].startsWith(GOLDEN_PROPOSAL_HEAD), "proposal.md header");
  const actual = hashes(scenario);
  assert.deepEqual(actual.files, GOLDEN.files, "compiled change files");
  assert.equal(actual.contractFingerprint, GOLDEN.contractFingerprint, "contract fingerprint inputs");
  assert.equal(actual.reviewPolicyFingerprint, GOLDEN.reviewPolicyFingerprint, "review policy fingerprint inputs");
  assert.equal(actual.start, GOLDEN.start, "change start output");
  const advisory = JSON.parse(scenario.package);
  assert.equal("riskLevel" in advisory, false, "no riskLevel without a Risk levels table");
  assert.equal("requirementCompleteness" in advisory, false, "no completeness section when nothing is owed");
  assert.equal(actual.package, GOLDEN.package, "approval package JSON");
});
