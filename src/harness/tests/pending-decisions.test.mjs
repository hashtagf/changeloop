import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  investigationStates, pendingDecisionRows, pendingDecisionsDigest
} from "../runtime/observability/pending-decisions.mjs";

const states = {
  cart: { status: "change", specApproval: { required: true, identity: null, requiredLanes: ["product", "tech"],
    lanes: { tech: { by: "lead" } } } },
  search: { status: "proven", specApproval: { required: true, identity: "sha" } },
  done: { status: "archived", specApproval: { required: true, identity: null } }
};
const readiness = { cart: "change", search: "ready-to-land", done: "archived" };

test("the digest lists owed approvals, Land, and investigation questions with their routes", () => {
  const rows = pendingDecisionRows({ ids: Object.keys(states), runtimeState: (id) => states[id],
    readiness: (id) => readiness[id], investigations: [
      { id: "retry-race", state: { action: { action: "ASK_USER", decision: { items: [
        { key: "policy", question: "Keep the latest write or merge?" }] } } } },
      { id: "quiet", state: { action: { action: "EDIT" } } }
    ] });
  assert.deepEqual(rows.map((row) => [row.subject, row.kind, row.route]), [
    ["cart", "spec-approval", "/change cart"],
    ["search", "land", "/land search"],
    ["retry-race", "investigation-decision", "/investigate retry-race"]
  ]);
  assert.match(rows[0].summary, /lanes: product/);
  assert.doesNotMatch(rows[0].summary, /tech/);
  assert.equal(rows[2].summary, "Keep the latest write or merge?");
  const digest = pendingDecisionsDigest(rows);
  assert.equal(digest.count, 3);
  assert.equal(pendingDecisionsDigest([]).note, "Nothing is waiting on the user.");
});

test("investigation states are read from durable state and unreadable files are skipped", (t) => {
  const root = mkdtempSync(join(tmpdir(), "pending-decisions-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  assert.deepEqual(investigationStates(root, () => null), []);
  const directory = join(root, ".foundation", "investigations");
  mkdirSync(directory, { recursive: true });
  writeFileSync(join(directory, "a.json"), "{}");
  writeFileSync(join(directory, "b.json"), "{");
  writeFileSync(join(directory, "notes.txt"), "x");
  assert.deepEqual(investigationStates(root, (path) => path.endsWith("a.json") ? { action: {} } : null)
    .map((row) => row.id), ["a"]);
});

test("Land authorized up front is not asked again", () => {
  const rows = pendingDecisionRows({ ids: ["a", "b"], readiness: () => "ready-to-land",
    runtimeState: (id) => ({ status: "proven", requestedThrough: id === "a" ? "archived" : "proven" }) });
  assert.deepEqual(rows.map((row) => row.subject), ["b"]);
});
