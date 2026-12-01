// The built-in secret scan: provider key shapes and high-entropy credential
// assignments are findings that never print the value; placeholders and
// fixtures are not.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
function project(t, files) {
  const root = mkdtempSync(join(tmpdir(), "secret-scan-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), typeof text === "string" ? text : JSON.stringify(text));
  }
  return root;
}
import { secretScanFindings, secretsIn } from "../runtime/quality/secret-scan.mjs";
import { entropy } from "../runtime/core/secret-lines.mjs";
import { FINDINGS_ADAPTERS } from "../runtime/quality/findings-ratchet.mjs";

const AWS = ["AKIA", "Q3EGRB7XZ4N2JMLT"].join("");

test("an AWS access key in code is a finding that does not print the key", (t) => {
  const root = project(t, { "src/config.js": `export const key = "${AWS}";\n` });
  const findings = secretScanFindings(root, {});
  assert.deepEqual(findings.map((row) => [row.path, row.rule, row.line]), [["src/config.js", "secret/aws-access-key", 1]]);
  assert.ok(!findings[0].message.includes(AWS));
});

test("private keys, GitHub and Stripe tokens, and high-entropy password literals are found", () => {
  const rules = (text) => secretsIn("src/a.py", text).map((row) => row.rule);
  assert.deepEqual(rules("-----BEGIN RSA PRIVATE KEY-----"), ["secret/private-key"]);
  assert.deepEqual(rules(`token = "ghp_${"a1B2c3D4e5".repeat(4)}"`), ["secret/github-token"]);
  assert.deepEqual(rules(`key = "${["sk", "live"].join("_")}_${"9fQ2xL7pW3".repeat(3)}"`), ["secret/stripe-secret-key"]);
  assert.deepEqual(rules('DB_PASSWORD = "Xq7#vL9!pR2@mK4z"'), ["secret/assigned-credential"]);
});

test("placeholders, environment reads, low-entropy values, and fixtures are not secrets", (t) => {
  for (const line of ['password = "changeme"', 'api_key = "<your-api-key-here>"', 'token = "${TOKEN}"',
    'secret = "aaaaaaaaaaaaaaaa"', 'password = process.env.DB_PASSWORD', 'AWS_KEY = "AKIAIOSFODNN7EXAMPLE"',
    'auth: "การยืนยันสิทธิ์การเข้าถึงระบบ"', 'token_label: "Session-token-label"'])
    assert.deepEqual(secretsIn("src/a.js", line), [], line);
  const root = project(t, { "test/fixtures/keys.js": `"${AWS}"\n`, "src/a.test.js": `"${AWS}"\n`,
    "tests/bench/oracle/check.mjs": `"${AWS}"\n` });
  assert.deepEqual([...secretScanFindings(root, {})], []);
  assert.ok(entropy("Xq7#vL9!pR2@mK4z") > entropy("aaaaaaaaaaaaaaaa"));
});

test("a committed .env file and a .pem key file are scanned; a minified line still meets the key shapes", (t) => {
  const root = project(t, { ".env": `AWS_ACCESS_KEY_ID=${AWS}\n`, "deploy/server.pem": "-----BEGIN PRIVATE KEY-----\nMIIE\n",
    "public/app.js": `${"x".repeat(3000)}"${AWS}"\n` });
  assert.deepEqual(secretScanFindings(root, {}).map((row) => [row.path, row.rule]).sort(),
    [[".env", "secret/aws-access-key"], ["deploy/server.pem", "secret/private-key"], ["public/app.js", "secret/aws-access-key"]]);
});

test("an empty gitleaks report is an error, not a clean scan", () => {
  assert.throws(() => FINDINGS_ADAPTERS["gitleaks-json"].run({ repository: { id: "root", path: "/r" },
    provider: { adapter: "gitleaks-json" }, inputs: { report: "" } }), /--report-path -/);
});

test("a gitleaks report becomes one finding per leak", () => {
  const report = JSON.stringify([{ RuleID: "aws-access-token", File: "./src/a.js", StartLine: 3, Description: "AWS" },
    { RuleID: "generic-api-key", File: "src/b.js", StartLine: 9 }]);
  const result = FINDINGS_ADAPTERS["gitleaks-json"].run({ repository: { id: "root", path: "/repo" },
    provider: { adapter: "gitleaks-json" }, inputs: { report } });
  assert.deepEqual(result.findings.map((row) => [row.path, row.rule]), [["src/a.js", "secret/aws-access-token"], ["src/b.js", "secret/generic-api-key"]]);
});
