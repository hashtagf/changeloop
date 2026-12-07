import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  reviewFollowUpDecision, reviewFollowUpInputs, specDeltaShape
} from "../runtime/workflow/change/review-follow-up-approval.mjs";

const PR = "https://github.com/acme/shop/pull/42";
const spec = (...names) => `## MODIFIED Requirements\n\n${names.map((name) => `### Requirement: ${name}\n\nThe cart SHALL work.\n`).join("\n")}`;
const receipt = (fields = {}) => ({ version: 1, changeId: "cart-discount", branch: "change/cart-discount",
  commit: "a".repeat(40), pullRequest: { url: PR }, ...fields });
const input = (fields = {}) => ({ changeId: "cart-review", proposal: `Address the requested changes on ${PR}/files.`,
  design: "", receipts: [receipt()], followUpSpecs: [spec("Coupon total")],
  originSpecs: (id) => id === "cart-discount" ? [spec("Coupon total", "Coupon expiry")] : null, ...fields });

test("a review follow-up inside the approved requirements carries the approval", () => {
  const decision = reviewFollowUpDecision(input());
  assert.equal(decision.carry, true);
  assert.deepEqual(decision.origin, { changeId: "cart-discount", rootChangeId: "cart-discount",
    pullRequest: PR, requirements: ["coupon total"] });
});

test("a later follow-up on the same pull request inherits the first change's scope", () => {
  const second = receipt({ changeId: "cart-review", followUp: { mode: "update-existing", of: "cart-discount" } });
  const decision = reviewFollowUpDecision(input({ changeId: "cart-review-2", receipts: [second] }));
  assert.equal(decision.carry, true);
  assert.equal(decision.origin.rootChangeId, "cart-discount");
});

test("anything beyond the approved change keeps the ordinary approval question", () => {
  const reason = (fields) => reviewFollowUpDecision(input(fields)).reason;
  assert.match(reason({ proposal: "Unrelated work." }), /not a review follow-up/);
  assert.match(reason({ followUpSpecs: [spec("Coupon total", "Gift cards")] }), /outside the approved change: gift cards/);
  assert.match(reason({ followUpSpecs: [`${spec("Coupon total")}\n## REMOVED Requirements\n`] }), /removes approved behavior/);
  assert.match(reason({ openQuestions: ["Which currency?"] }), /open questions/);
  assert.match(reason({ lanes: ["product"] }), /approval lanes/);
  assert.match(reason({ originSpecs: () => null }), /archived agreement of 'cart-discount' is unavailable/);
  const other = receipt({ changeId: "search", pullRequest: { url: "https://github.com/acme/shop/pull/7" } });
  assert.match(reason({ receipts: [receipt(), other], proposal: `${PR} and https://github.com/acme/shop/pull/7` }),
    /more than one delivered pull request/);
  assert.match(reason({ receipts: [receipt({ version: 9 })] }), /not a review follow-up/);
});

test("requirement names and removals are read from spec deltas", () => {
  const shape = specDeltaShape([spec("A"), "## REMOVED Requirements\n### Requirement: B\n"]);
  assert.deepEqual([...shape.names].sort(), ["a", "b"]);
  assert.equal(shape.removes, true);
});

test("inputs come from delivery receipts and the archived packet", (t) => {
  const root = mkdtempSync(join(tmpdir(), "review-follow-up-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const write = (path, body) => { mkdirSync(join(root, path, ".."), { recursive: true }); writeFileSync(join(root, path), body); };
  write(".foundation/deliveries/cart-discount/receipt.json", JSON.stringify(receipt()));
  write(".foundation/deliveries/broken/receipt.json", "{");
  write("openspec/changes/archive/2026-12-01-cart-discount/specs/cart/spec.md", spec("Coupon total"));
  write("openspec/changes/cart-review/proposal.md", `Address the requested changes on ${PR}`);
  write("openspec/changes/cart-review/specs/cart/spec.md", spec("Coupon total"));
  const inputs = reviewFollowUpInputs(root, "cart-review");
  assert.equal(inputs.receipts.length, 1);
  assert.equal(inputs.originSpecs("missing"), null);
  assert.equal(reviewFollowUpDecision({ changeId: "cart-review", ...inputs }).carry, true);
});

test("change start records the carried approval so Build needs no second question", async (t) => {
  const { readFileSync } = await import("node:fs");
  const { fixture, writeJson, draft } = await import("./fixtures/change-atomic-start-fixture.mjs");
  const { assertSpecApproval } = await import("../runtime/core/user-decisions.mjs");
  const value = fixture(t);
  const write = (path, body) => { mkdirSync(join(value.root, path, ".."), { recursive: true }); writeFileSync(join(value.root, path), body); };
  write(".foundation/deliveries/atomic-origin/receipt.json", JSON.stringify(receipt({ changeId: "atomic-origin" })));
  write("openspec/changes/archive/2026-12-01-atomic-origin/specs/atomic-change/spec.md",
    "## ADDED Requirements\n\n### Requirement: atomic-outcome\n\nIt SHALL hold.\n");
  writeJson(value.draftPath, draft({ intent: `Address the requested changes on ${PR}` }));
  const lines = [];
  const log = console.log;
  console.log = (...args) => lines.push(args.join(" "));
  try { value.lifecycle.startAtomic(value.draftPath); } finally { console.log = log; }
  const state = JSON.parse(readFileSync(join(value.runtime, "atomic-change.json"), "utf8"));
  assert.doesNotThrow(() => assertSpecApproval(value.root, "atomic-change", state));
  assert.equal(state.specApproval.carriedFrom.rootChangeId, "atomic-origin");
  assert.match(state.specApproval.decisionRef, /^review-follow-up:atomic-origin:/);
  assert.match(lines.join("\n"), /approval carried from atomic-origin/);
  assert.doesNotMatch(lines.join("\n"), /awaiting user approval/);
});
