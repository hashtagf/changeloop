// The codebase layer cannot be bought with a lax setting: a lane looser than
// its floor still ratchets but its readiness row is unmet. The layer reads
// top down (domain, architecture, code architecture, code), so the next step
// comes from the highest sublayer with a gap, after the test rows.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { CODEBASE_SUBLAYERS, CRITERIA, pyramidReadiness } from "../runtime/quality/pyramid-readiness.mjs";
import { CODEBASE_FLOORS, laneThreshold } from "../runtime/quality/quality-policy.mjs";
import { CODEBASE_CAPABILITIES } from "../runtime/quality/findings-ratchet.mjs";
import { createPyramidReadinessCommand } from "../runtime/composition/pyramid-readiness-command.mjs";

const LANES = ["file-size", "nesting-depth", "duplication", "module-boundaries", "lint", "type-check",
  "workaround-comments", ...CODEBASE_CAPABILITIES];
const ready = (extra = {}) => ({
  configured: true,
  lanes: Object.fromEntries([...LANES, "test", "crap", "automated-mutation"].map((lane) => [lane, "ratcheting"])),
  findings: Object.fromEntries(LANES.map((lane) => [lane, 0])),
  statuses: { test: "pass" },
  histories: { test: [{ status: "pass", durationMs: 1000, workspaceDigest: "a" }, { status: "pass", durationMs: 1000, workspaceDigest: "a" }] },
  verify: { source: "e2e", kind: "directory" },
  featureMap: { features: 3, issues: 0, domains: 2 },
  ...extra
});
const row = (value, id) => value.criteria.find((criterion) => criterion.id === id);

test("a ceiling looser than the floor leaves the file-size row unmet and names the floor", () => {
  const value = pyramidReadiness(ready({ settings: { "file-size": 5000 } }));
  const fileSize = row(value, "file-size");
  assert.equal(fileSize.status, "unmet");
  assert.match(fileSize.detail, /ceiling 5000 is looser than the floor 1000/);
  assert.match(fileSize.next, /lower ceiling to 1000 or less/);
});

test("a ceiling at the floor is met", () => {
  assert.equal(row(pyramidReadiness(ready({ settings: { "file-size": 1000 } })), "file-size").status, "met");
});

test("a nesting limit stricter than the floor is met", () => {
  assert.equal(row(pyramidReadiness(ready({ settings: { "nesting-depth": 4 } })), "nesting-depth").status, "met");
});

test("a duplication window wider than the floor is unmet", () => {
  const duplication = row(pyramidReadiness(ready({ settings: { duplication: 20 } })), "duplication");
  assert.equal(duplication.status, "unmet");
  assert.match(duplication.detail, /window 20 is looser than the floor 8/);
});

test("a tool lane that does not declare its threshold cannot be compared and is unmet", () => {
  const fileSize = row(pyramidReadiness(ready({ settings: { "file-size": null } })), "file-size");
  assert.equal(fileSize.status, "unmet");
  assert.match(fileSize.next, /declare "ceiling": 1000/);
});

test("the applied threshold is the provider's setting, the built-in default, or unknown for a tool", () => {
  assert.equal(laneThreshold("file-size", { kind: "builtin", adapter: "file-size" }), 1000);
  assert.equal(laneThreshold("file-size", { kind: "builtin", adapter: "file-size" }, { findings: { fileSizeCeiling: 3000 } }), 3000);
  assert.equal(laneThreshold("file-size", { kind: "builtin", adapter: "generic-findings-json", command: ["x"] }), null);
  assert.equal(laneThreshold("file-size", { kind: "command", ceiling: 900 }), 900);
  assert.equal(laneThreshold("function-size", { kind: "builtin", adapter: "function-size" }), 80);
  assert.equal(laneThreshold("cognitive-complexity", { kind: "builtin", adapter: "cognitive-complexity" }), 15);
  assert.equal(laneThreshold("lint", { kind: "builtin", adapter: "eslint-json" }), undefined);
  assert.deepEqual(Object.fromEntries(Object.entries(CODEBASE_FLOORS).map(([key, floor]) => [key, floor.limit])),
    { "file-size": 1000, "function-size": 80, "cognitive-complexity": 15, "nesting-depth": 5, duplication: 8, "import-cycles": 0 });
});

test("codebase criteria run domain, architecture, code architecture, then code", () => {
  const order = CRITERIA.filter((criterion) => criterion.layer === "codebase").map((criterion) => criterion.sublayer);
  assert.ok(order.every(Boolean), "every codebase criterion names its sublayer");
  const ranks = order.map((sublayer) => CODEBASE_SUBLAYERS.indexOf(sublayer));
  assert.deepEqual(ranks, [...ranks].sort((left, right) => left - right));
});

test("with domains undeclared and a file over the ceiling, the codebase next step is the domains", () => {
  const facts = ready({ featureMap: { features: 3, issues: 0, domains: 0 } });
  facts.findings["file-size"] = 2;
  const value = pyramidReadiness(facts);
  assert.equal(row(value, "data-domains").status, "unmet");
  assert.equal(row(value, "file-size-clear").status, "unmet");
  assert.equal(value.layers[0].next, row(value, "data-domains").next);
  assert.equal(value.focus.next, row(value, "data-domains").next);
  assert.match(value.focus.next, /onboard skill: it drafts domains/);
});

test("an unmet test row still comes before the domains", () => {
  const value = pyramidReadiness(ready({ statuses: { test: "fail" }, featureMap: { features: 3, issues: 0, domains: 0 } }));
  assert.equal(row(value, "data-domains").status, "unmet");
  assert.equal(value.focus.next, row(value, "tests").next);
  assert.equal(value.focus.layer, "verification");
});

function project(t, files) {
  const root = mkdtempSync(join(tmpdir(), "codebase-floors-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), typeof text === "string" ? text : JSON.stringify(text));
  }
  return root;
}

test("the installed command reads each lane's threshold and direction from the quality config", (t) => {
  const providers = {
    "file-size": { kind: "builtin", adapter: "file-size", ceiling: 5000 },
    "nesting-depth": { kind: "builtin", adapter: "nesting-depth" },
    duplication: { kind: "builtin", adapter: "generic-findings-json", command: ["node", "x.mjs"], inputs: { report: "-" } },
    "module-boundaries": { kind: "builtin", adapter: "module-boundaries",
      modules: [{ name: "a", paths: ["a/**"] }, { name: "b", paths: ["b/**"] }], allow: { a: ["b"], b: ["a"] } },
    "import-cycles": { kind: "builtin", adapter: "import-cycles" }
  };
  const root = project(t, {
    "quality/foundation-quality.json": { version: 1, repositories: [{ id: "root", providers }] },
    ".foundation/quality/results/root/import-cycles.json": { findings: [], scanned: 0 }
  });
  const lanes = Object.fromEntries(Object.keys(providers).map((key) => [key, "ratcheting"]));
  const value = createPyramidReadinessCommand({ root, log: () => {}, lessonsValue: () => ({ lessons: [] }),
    outcomesValue: () => ({ changes: [] }), laneStates: () => ({ lanes, findings: {}, statuses: {}, histories: {} })
  }).readinessValue();
  assert.equal(row(value, "file-size").status, "unmet");
  assert.equal(row(value, "nesting-depth").status, "met");
  assert.match(row(value, "duplication").detail, /does not declare its window/);
  assert.equal(row(value, "module-boundaries").status, "unmet");
  assert.match(row(value, "module-boundaries").detail, /no direction/);
  assert.equal(row(value, "import-cycles").status, "unmeasured", "a lane that read no file is not clean");
});
