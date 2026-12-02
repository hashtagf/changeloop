// Change Loop onboards itself through the consumer path. Its quality lanes
// reuse the repository's own guards, so the consumer readiness and the
// repository scorecard must count the same findings. The codebase layer's
// lanes run the shipped functions over the harness, scripts, and tests.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { REPO_ROOT, codeHealth } from "../scorecard.mjs";
import { ratchetVerdictFindings, repositoryFindings } from "../repository-findings.mjs";
import { CODEBASE, allCode, repositoryCodebaseFindings, shippedCode } from "../repository-codebase.mjs";
import { CODEBASE_CAPABILITIES, evaluateFindingsRatchet, normalizeFindingsReport } from "../../../src/harness/runtime/quality/findings-ratchet.mjs";
import { CODEBASE_FLOORS, laneThreshold } from "../../../src/harness/runtime/quality/quality-policy.mjs";

const config = JSON.parse(readFileSync(join(REPO_ROOT, "quality/foundation-quality.json"), "utf8"));
const providers = config.repositories.find((row) => row.id === "root").providers;

test("every findings lane runs the repository's own guard", () => {
  // The test and automated-mutation lanes are checked in repository-quality-config.test.mjs;
  // the tool lanes below run their tool.
  for (const [capability, provider] of Object.entries(providers)
    .filter(([name]) => !["test", "automated-mutation", ...Object.keys(TOOL_LANES)].includes(name)))
    assert.deepEqual(provider.command, ["node", "scripts/quality/repository-findings.mjs", capability], capability);
});

// npm audit reaches the network and its advisories change on their own, so it
// runs only when the manifests change; semgrep reads the repository's own
// rules so its findings change only with the rules or the code.
const TOOL_LANES = {
  "dependency-vulnerabilities": { adapter: "npm-audit-json", command: ["npm", "audit", "--json"] },
  "security-scan": { adapter: "semgrep-json", command: ["semgrep", "scan", "--config", "quality/semgrep-rules.yml"] },
  // The repository's own whitespace formatter; it lists files, so no tool to install.
  formatting: { adapter: "format-list", command: ["node", "scripts/quality/format-list.mjs"] }
};

test("the tool lanes run their tool deterministically", () => {
  for (const [capability, expected] of Object.entries(TOOL_LANES)) {
    assert.equal(providers[capability].adapter, expected.adapter, capability);
    assert.deepEqual(providers[capability].command.slice(0, expected.command.length), expected.command, capability);
  }
  assert.deepEqual(providers["dependency-vulnerabilities"].paths, ["package.json", "package-lock.json"]);
  assert.ok(!providers["security-scan"].command.some((part) => /^(?:p\/|auto$|r\/)/.test(part)), "no registry rule pack");
});

test("the repository runs every codebase lane and declares each threshold at its floor", () => {
  for (const capability of [...CODEBASE_CAPABILITIES, "file-size", "nesting-depth", "duplication"]) {
    assert.ok(providers[capability], capability);
    assert.ok(CODEBASE[capability], capability);
  }
  for (const [capability, floor] of Object.entries(CODEBASE_FLOORS))
    assert.equal(laneThreshold(capability, providers[capability], config.policy), floor.limit, capability);
});

test("the consumer lanes count what the scorecard counts", async () => {
  const code = codeHealth(REPO_ROOT);
  const count = async (capability) => (await repositoryFindings(capability)).length;
  assert.equal(await count("lint"), code.lintFindings);
  assert.equal(await count("type-check"), code.typeFindings);
  assert.equal(await count("workaround-comments"), code.workaroundComments);
  assert.equal(await count("module-boundaries"), 0, "the architecture check passes");
  assert.equal(await count("import-cycles"), 0, "the runtime has no import cycle");
  assert.equal(await count("secret-scan"), 0, "no secret is committed in code, scripts, or tests");
  assert.ok(providers["secret-scan"], "the repository runs the shipped secret scan");
});

test("size, nesting, and copies cover scripts and tests, not only the harness", () => {
  const files = allCode(REPO_ROOT);
  assert.ok(files.some((path) => path.startsWith("scripts/")));
  assert.ok(files.some((path) => path.startsWith("src/harness/tests/")));
  assert.ok(files.some((path) => path.startsWith("src/tests/")));
  assert.ok(!files.some((path) => path.includes("/fixtures/")), "fixtures are inputs, not code");
  assert.ok(shippedCode(REPO_ROOT).every((path) => path.startsWith("src/")));
});

function repository(t, files) {
  const root = mkdtempSync(join(tmpdir(), "repository-codebase-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

test("a script that grows past 1000 lines is a regression against the recorded baseline", (t) => {
  const root = repository(t, { "scripts/tool.mjs": "export const a = 1;\n" });
  const report = (findings) => normalizeFindingsReport({ repository: "root",
    tool: { name: "generic-findings-json", version: "unknown", adapterVersion: "1", configDigest: "x" }, findings });
  const baseline = report(repositoryCodebaseFindings("file-size", root));
  assert.deepEqual(baseline.findings, []);
  writeFileSync(join(root, "scripts/tool.mjs"), "export const a = 1;\n".repeat(1001));
  const current = report(repositoryCodebaseFindings("file-size", root));
  const evaluation = evaluateFindingsRatchet({ current, baseline });
  assert.equal(evaluation.status, "fail");
  assert.deepEqual(evaluation.regressions.map((row) => [row.path, row.current]), [["scripts/tool.mjs", 1001]]);
});

// The lint ratchet failed only inside Prove's test lane: a tracked file that
// grew a few lines, a new type error, or a drop awaiting --tighten. The lint
// lane now carries that verdict so the preflight names it in seconds.
test("the lint lane reports the lint ratchet's regressions and pending tightening", () => {
  const baseline = { version: 1, sizeCeiling: 1500,
    violations: { "a.mjs": { "types/TS2339": 0, "no-unused-vars": 2 } },
    sizes: { "src/harness/foundation.mjs": 747, "big.mjs": 794 } };
  const current = { sizes: { "src/harness/foundation.mjs": 747, "big.mjs": 800 },
    violations: { "a.mjs": { "types/TS2339": 1, "no-unused-vars": 1 } },
    details: { "a.mjs": { "types/TS2339": [{ line: 4, message: "Property 'x' does not exist" }] } } };
  const rows = ratchetVerdictFindings(current, baseline).map((row) => [row.path, row.rule]);
  assert.deepEqual(rows.sort(), [["a.mjs", "lint-ratchet/tighten"], ["a.mjs", "lint-ratchet/types/TS2339"], ["big.mjs", "lint-ratchet/size"]]);
  assert.deepEqual(ratchetVerdictFindings({ sizes: baseline.sizes, violations: baseline.violations, details: {} }, baseline), []);
});
