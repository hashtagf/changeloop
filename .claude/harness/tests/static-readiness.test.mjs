// The static layer's readiness rows and the lanes discovery proposes.
import assert from "node:assert/strict";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
function project(t, files) {
  const root = mkdtempSync(join(tmpdir(), "static-readiness-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), typeof text === "string" ? text : JSON.stringify(text));
  }
  return root;
}
import { pyramidReadiness } from "../runtime/quality/pyramid-readiness.mjs";
import { staticProviders } from "../runtime/quality/quality-discovery.mjs";
import { createPyramidReadinessCommand } from "../runtime/composition/pyramid-readiness-command.mjs";

const row = (value, id) => value.criteria.find((criterion) => criterion.id === id);

test("without a secret lane the row is unmet and names the built-in lane", () => {
  const secret = row(pyramidReadiness({ configured: true }), "secret-scan");
  assert.equal(secret.status, "unmet");
  assert.match(secret.next, /built-in 'secret-scan' lane \(no tool needed\)/);
  assert.match(row(pyramidReadiness({ configured: true }), "dependency-vulnerabilities").next, /npm audit --json/);
});

test("a secret kept in the baseline still leaves the clear row unmet", () => {
  const value = pyramidReadiness({ configured: true, lanes: { "secret-scan": "ratcheting" }, findings: { "secret-scan": 1 } });
  assert.equal(row(value, "secret-scan").status, "met");
  assert.equal(row(value, "secret-scan-clear").status, "unmet");
});

test("api compatibility does not apply without an OpenAPI file or a domain contract", (t) => {
  const read = (root) => createPyramidReadinessCommand({ root, log: () => {}, laneStates: () => null,
    lessonsValue: () => ({ lessons: [] }), outcomesValue: () => ({ changes: [] }) }).readinessValue();
  assert.equal(row(read(project(t, { "package.json": { name: "x" } })), "api-compatibility").status, "not-applicable");
  assert.equal(row(read(project(t, { "package.json": { name: "x" }, "openapi.yaml": "openapi: 3.1.0\n" })), "api-compatibility").status, "unmet");
  for (const path of ["api/openapi.yml", "openapi/v1.yaml", "docs/api/spec.json"])
    assert.equal(row(read(project(t, { "package.json": { name: "x" },
      [path]: path.endsWith(".json") ? "{ \"openapi\": \"3.0.0\" }" : "openapi: 3.1.0\n" })), "api-compatibility").status, "unmet", path);
});

test("a declared but uninstalled formatter fails the lane instead of reading clean", (t) => {
  const root = project(t, { "pyproject.toml": "[tool.ruff]\n" });
  const lane = staticProviders(root, null).formatting;
  // ruff declared but no module: python -m ruff exits 1, like a missing npx package.
  const bin = join(root, "bin");
  mkdirSync(bin);
  for (const name of ["python", "python3"]) {
    writeFileSync(join(bin, name), "#!/bin/sh\necho 'No module named ruff' >&2\nexit 1\n");
    chmodSync(join(bin, name), 0o755);
  }
  const run = spawnSync(lane.command[0], lane.command.slice(1), { cwd: root, encoding: "utf8",
    env: { ...process.env, PATH: `${bin}:/usr/bin:/bin` } });
  assert.equal(run.status, 2);
  assert.doesNotMatch(run.stdout, /foundation-format-done/);
  assert.match(run.stderr, /formatter not installed/);
});

test("a spec behind a long comment counts; an indented openapi key in another file does not", (t) => {
  const read = (root) => createPyramidReadinessCommand({ root, log: () => {}, laneStates: () => null,
    lessonsValue: () => ({ lessons: [] }), outcomesValue: () => ({ changes: [] }) }).readinessValue();
  const license = `# ${"license text ".repeat(60)}\n`.repeat(3);
  assert.equal(row(read(project(t, { "spec/v2.yaml": `${license}openapi: 3.1.0\n` })), "api-compatibility").status, "unmet");
  assert.equal(row(read(project(t, { "config/tools.yaml": "generators:\n  openapi: enabled\n" })), "api-compatibility").status, "not-applicable");
});

test("discovery always proposes the secret scan and the tools a project declares", (t) => {
  const js = staticProviders(project(t, { "package-lock.json": "{}" }), { devDependencies: { prettier: "3" } });
  assert.match(js.formatting.command[2], /case \$status in 0\|1\) echo "foundation-format-done"/);
  assert.match(js.formatting.command[2], /^npx --no-install prettier --version >\/dev\/null 2>&1 \|\| \{/);
  assert.deepEqual(js["secret-scan"], { kind: "builtin", adapter: "secret-scan", isolation: "read-only" });
  assert.equal(js.formatting.adapter, "format-list");
  assert.equal(js["dependency-vulnerabilities"].adapter, "npm-audit-json");
  assert.match(js["dependency-vulnerabilities"].command[2], /npm audit --json; status=\$\?; case \$status in 1\) exit 0/);
  const go = staticProviders(project(t, { "go.mod": "module x\n", ".semgrep.yml": "rules: []\n" }), null);
  assert.deepEqual(go.formatting.command, ["sh", "-c", 'gofmt -l . && echo "foundation-format-done"']);
  assert.match(go["dependency-vulnerabilities"].command[2], /govulncheck -json \.\/\.\.\.; status=\$\?; case \$status in 3\)/);
  assert.equal(go["security-scan"].adapter, "semgrep-json");
  assert.equal(staticProviders(project(t, {}), null).formatting, undefined);
});
