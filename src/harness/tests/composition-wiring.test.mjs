// The composed runtime reaches these behaviours through its real entry point.
// Each part had unit tests, but breaking its wiring failed no behaviour test
// (17 mutants on main, 2026-12-24).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { installConsumer } from "./fixtures/installed-consumer.mjs";

function consumer(t, files) {
  const project = mkdtempSync(join(tmpdir(), "composition-wiring-"));
  t.after(() => rmSync(project, { recursive: true, force: true }));
  installConsumer(project);
  for (const [path, value] of Object.entries(files)) {
    mkdirSync(dirname(join(project, path)), { recursive: true });
    writeFileSync(join(project, path), typeof value === "string" ? value : JSON.stringify(value));
  }
  const run = (...args) => {
    const result = spawnSync("node", [".claude/harness/foundation.mjs", ...args], { cwd: project, encoding: "utf8" });
    assert.equal(result.status, 0, `${args[0]}: ${result.stderr || result.stdout}`);
    return result.stdout;
  };
  return { project, run };
}
const NODE = { "package.json": { type: "module" }, "src/cart.js": "export const total = () => 0;\n" };
const NODE_TEST = { "test/cart.test.js": "import test from 'node:test';\ntest('cart', () => {});\n" };

test("context answers a query about a started change", (t) => {
  const { run } = consumer(t, { ...NODE, ...NODE_TEST });
  run("start", "--intent", "Return the cart item count", "--paths", "src/cart.js,test/cart.test.js",
    "--verify", "node --test test/cart.test.js");
  assert.deepEqual(JSON.parse(run("context", "return-the-cart-item-count", "--symbol", "total")).matches,
    [{ path: "src/cart.js", line: 1 }]);
});

test("evidence detection proposes the language's test runner in a project without package.json", (t) => {
  const { project, run } = consumer(t, { "go.mod": "module x\n\ngo 1.22\n", "cart.go": "package x\n", "cart_test.go": "package x\n" });
  run("start", "--intent", "Return the cart item count", "--paths", "cart.go,cart_test.go", "--verify", "go test ./...");
  const contract = join(project, "openspec/changes/return-the-cart-item-count/evidence.yaml");
  writeFileSync(contract, JSON.stringify({ ...JSON.parse(readFileSync(contract, "utf8")), providers: {} }));
  const found = JSON.parse(run("evidence-detect", "return-the-cart-item-count")).candidates
    .find((row) => row.provider === "test");
  assert.deepEqual(found?.config.command.slice(0, 2), ["go", "test"]);
});

test("quality readiness tells a project without tests from one without a test lane", (t) => {
  const detail = (files) => {
    const output = consumer(t, files).run("quality-readiness");
    return output.split("\n").filter((line) => /"detail": "(the repository has no tests|no test lane)"/.test(line)).map((line) => line.trim());
  };
  assert.match(detail(NODE).join(), /the repository has no tests/);
  const tested = detail({ ...NODE, ...NODE_TEST }).join();
  assert.match(tested, /no test lane/);
  assert.doesNotMatch(tested, /has no tests/);
});

test("a draft that names an investigation by id starts bound to it", (t) => {
  const { project, run } = consumer(t, { ...NODE, ...NODE_TEST, "evidence.md": "The retry path keeps the latest revision.\n",
    "openspec/investigations/demo.json": { version: 1, id: "demo", problem: "Why can a retry overwrite a newer revision?",
      mode: "analyze", sources: ["evidence.md"], hypotheses: [], decisions: [],
      facts: [{ key: "latest", statement: "The retry path keeps the latest revision.", sources: ["evidence.md"] }],
      conclusion: { status: "ready-for-change", summary: "Require revision checking." }, changeIntent: "Reject stale writes" },
    ".foundation/drafts/stale/proposal.md": "## Why\n\nStale writes lose data.\n",
    ".foundation/drafts/stale/change.json": { version: 5, intent: "Reject stale writes", workType: ["feature"], investigation: "demo",
      requirements: [{ description: "The system SHALL reject a write with an old revision",
        scenarios: [{ when: "an old revision is written", then: "the write is refused" }] }],
      tasks: [{ outcome: "Reject stale writes", verify: "node --test test/cart.test.js", paths: ["src/cart.js", "test/cart.test.js"] }] } });
  run("investigate", "openspec/investigations/demo.json");
  run("start", ".foundation/drafts/stale");
  assert.match(readFileSync(join(project, "openspec/changes/reject-stale-writes/proposal.md"), "utf8"),
    /Require revision checking\./, "the conclusion comes from the investigation, not the draft");
});
