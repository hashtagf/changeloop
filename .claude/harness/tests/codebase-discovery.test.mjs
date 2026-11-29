// Discovery drafts the codebase layer's lanes, preferring an installed
// dead-code tool, and adds the domain lanes once domains are declared.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { chmodSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { parseVultureText } from "../runtime/quality/dead-code.mjs";
import { codebaseProviders, discoverRepositoryQuality } from "../runtime/quality/quality-discovery.mjs";

function project(t, files) {
  const root = mkdtempSync(join(tmpdir(), "codebase-discovery-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), typeof text === "string" ? text : JSON.stringify(text));
  }
  return root;
}

const discover = (root) => discoverRepositoryQuality({ id: "root", path: root, relativePath: "." }).providers;

test("a project with knip in devDependencies reads dead code from knip", (t) => {
  const root = project(t, { "package.json": { name: "x", devDependencies: { knip: "5" } }, "src/a.ts": "export {}\n" });
  const providers = discover(root);
  assert.equal(providers["dead-code"].adapter, "knip-json");
  assert.deepEqual(providers["dead-code"].inputs, { report: "-" });
  for (const lane of ["function-size", "cognitive-complexity", "import-cycles"])
    assert.deepEqual(providers[lane], { kind: "builtin", adapter: lane, isolation: "read-only" }, lane);
});

test("a Go project without a dead-code tool gets the built-in lane", (t) => {
  const root = project(t, { "go.mod": "module example.com/x\n\ngo 1.22\n", "main.go": "package main\nfunc main() {}\n" });
  assert.deepEqual(discover(root)["dead-code"], { kind: "builtin", adapter: "dead-code", isolation: "read-only" });
});

test("a Python project that declares vulture reads dead code from vulture", (t) => {
  const root = project(t, { "requirements-dev.txt": "vulture==2.11\n", "app.py": "print(1)\n" });
  const lane = codebaseProviders(root, null)["dead-code"];
  assert.equal(lane.adapter, "vulture-text");
  // vulture exits 3 when it finds dead code; that is a report, not a failed lane.
  assert.equal(lane.command[0], "sh");
  assert.match(lane.command[2], /-m vulture \.; status=\$\?; \[ \$status -eq 3 \] && exit 0; exit \$status/);
  // A stub vulture that finds dead code (exit 3) yields a parsed report and exit 0; a crash still fails.
  const bin = join(root, "bin");
  mkdirSync(bin);
  for (const [name, status] of [["python", 3], ["python3", 3]]) {
    writeFileSync(join(bin, name), `#!/bin/sh\necho "app.py:3: unused function 'old' (60% confidence)"\nexit ${status}\n`);
    chmodSync(join(bin, name), 0o755);
  }
  const run = (env) => spawnSync(lane.command[0], lane.command.slice(1), { cwd: root, encoding: "utf8", env: { ...process.env, PATH: `${bin}:/usr/bin:/bin`, ...env } });
  const found = run({});
  assert.equal(found.status, 0);
  assert.deepEqual(parseVultureText(found.stdout).map((row) => row.rule), ["dead/function/old"]);
  for (const name of ["python", "python3"]) writeFileSync(join(bin, name), "#!/bin/sh\nexit 1\n");
  assert.equal(run({}).status, 1, "invalid input is still a failure");
});

test("feature ownership needs a feature map, and domain lanes need declared domains", (t) => {
  const bare = project(t, { "package.json": { name: "x" } });
  assert.equal(codebaseProviders(bare)["feature-ownership"], undefined);
  const mapped = project(t, { "package.json": { name: "x" },
    "openspec/feature-map.json": { version: 1, features: [], domains: [] } });
  assert.ok(codebaseProviders(mapped)["feature-ownership"]);
  assert.equal(codebaseProviders(mapped)["data-domains"], undefined);
  const domains = project(t, { "package.json": { name: "x" },
    "openspec/feature-map.json": { version: 1, features: [], domains: [{ id: "orders", paths: ["src/**"] }] } });
  const providers = codebaseProviders(domains);
  for (const lane of ["data-domains", "domain-invariants", "api-contracts", "shared-sdk", "reference-implementations"])
    assert.equal(providers[lane]?.adapter, lane, lane);
});

test("the onboard skill drafts domains and links the codebase guide and the playbook in both languages", () => {
  const skill = join(dirname(fileURLToPath(import.meta.url)), "../../skills/onboard");
  const body = readFileSync(join(skill, "SKILL.md"), "utf8");
  assert.match(body, /references\/codebase-guide\.md/);
  assert.match(body, /playbook\/engineering-playbook\.md/);
  for (const file of ["references/codebase-guide.md", "playbook/engineering-playbook.md", "playbook/engineering-playbook.th.md"])
    assert.ok(readFileSync(join(skill, file), "utf8").length > 500, file);
  assert.match(readFileSync(join(skill, "playbook/engineering-playbook.th.md"), "utf8"), /ทำให้เขียนผิดได้ยาก/);
  assert.match(readFileSync(join(skill, "references/codebase-guide.md"), "utf8"), /intended directions only/);
  const guides = readFileSync(join(skill, "references/guides.md"), "utf8");
  for (const topic of [/Risk levels/, /runbooks/, /Enforced by/, /ADRs/]) assert.match(guides, topic);
  const codebase = readFileSync(join(skill, "references/codebase-guide.md"), "utf8");
  for (const topic of [/secret-scan/, /journey/, /test environment/, /property-based test/]) assert.match(codebase, topic);
  for (const link of ["references/codebase-guide.md", "references/guides.md", "references/verify.md"]) assert.ok(body.includes(link), link);
  assert.match(body, /test environment/);
});
