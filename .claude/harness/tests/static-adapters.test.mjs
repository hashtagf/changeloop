// Reports of the static tools projects run become ratcheting findings; an
// empty or malformed report is an error, never zero findings.
import assert from "node:assert/strict";
import test from "node:test";
import {
  parseBanditJson, parseFormatList, parseGosecJson, parseGovulncheckJson, parseNpmAuditJson, parseOasdiffJson,
  parseOsvJson, parsePipAuditJson, parseSemgrepJson
} from "../runtime/quality/static-adapters.mjs";
import { FINDINGS_ADAPTERS } from "../runtime/quality/findings-ratchet.mjs";

const rules = (findings) => findings.map((row) => row.rule);

test("npm audit: one finding per vulnerable package and advisory; none when clean", () => {
  const report = { vulnerabilities: { lodash: { severity: "high", fixAvailable: true,
    via: [{ source: 1094, url: "https://github.com/advisories/GHSA-p6mc-m468-83gw", title: "Prototype Pollution" }] },
  express: { severity: "moderate", via: ["body-parser"] } } };
  assert.deepEqual(rules(parseNpmAuditJson(JSON.stringify(report))), ["vuln/lodash/GHSA-p6mc-m468-83gw", "vuln/express/transitive"]);
  assert.match(parseNpmAuditJson(JSON.stringify(report))[0].message, /high/);
  assert.deepEqual(parseNpmAuditJson(JSON.stringify({ vulnerabilities: {} })), []);
});

test("govulncheck: only called vulnerabilities, at the call site, in govulncheck's real stream order", () => {
  const stream = [{ config: { go_version: "go1.22" } },
    { finding: { osv: "GO-2024-2687", fixed_version: "v0.23.0", trace: [{ module: "golang.org/x/net", version: "v0.20.0" }] } },
    { finding: { osv: "GO-2024-2687", trace: [{ module: "golang.org/x/net", package: "golang.org/x/net/http2" }] } },
    { finding: { osv: "GO-2024-2687", fixed_version: "v0.23.0", trace: [
      { module: "golang.org/x/net", package: "golang.org/x/net/http2", function: "Server.ServeConn" },
      { module: "example.com/app", package: "example.com/app/internal/api", function: "serve", position: { filename: "internal/api/h.go", line: 12 } }] } },
    { finding: { osv: "GO-2023-1111", trace: [{ module: "golang.org/x/text", package: "golang.org/x/text/language" }] } }]
    .map((row) => JSON.stringify(row, null, 2)).join("\n");
  const findings = parseGovulncheckJson(stream);
  assert.deepEqual(findings.map((row) => [row.path, row.rule, row.line]), [["internal/api/h.go", "vuln/golang.org/x/net/GO-2024-2687", 12]],
    "the imported-but-not-called GO-2023-1111 is not reported");
});

test("osv-scanner and pip-audit name the package and the advisory", () => {
  const osv = { results: [{ source: { path: "/repo/go.sum" }, packages: [{ package: { name: "x", version: "1" }, vulnerabilities: [{ id: "GHSA-1" }] }] }] };
  assert.deepEqual(rules(parseOsvJson(JSON.stringify(osv))), ["vuln/x/GHSA-1"]);
  const pip = { dependencies: [{ name: "flask", version: "0.5", vulns: [{ id: "PYSEC-2019-179", fix_versions: ["1.0"] }] }, { name: "ok", version: "1", vulns: [] }] };
  assert.deepEqual(rules(parsePipAuditJson(JSON.stringify(pip))), ["vuln/flask/PYSEC-2019-179"]);
});

test("semgrep, gosec, and bandit become security findings at their path and line", () => {
  const semgrep = { results: [{ check_id: "javascript.express.security.audit.xss", path: "src/a.js", start: { line: 4 }, extra: { message: "XSS" } }] };
  assert.deepEqual(parseSemgrepJson(JSON.stringify(semgrep)).map((row) => [row.path, row.rule, row.line]),
    [["src/a.js", "security/javascript.express.security.audit.xss", 4]]);
  const gosec = { Issues: [{ rule_id: "G101", file: "main.go", line: "7-8", details: "hardcoded credentials", severity: "HIGH" }] };
  assert.deepEqual(parseGosecJson(JSON.stringify(gosec)).map((row) => [row.rule, row.line]), [["security/gosec-G101", 7]]);
  const bandit = { results: [{ test_id: "B602", filename: "./app/run.py", line_number: 11, issue_text: "shell=True", issue_severity: "HIGH" }] };
  assert.deepEqual(parseBanditJson(JSON.stringify(bandit)).map((row) => [row.path, row.rule]), [["app/run.py", "security/bandit-B602"]]);
});

test("formatter listings from prettier, gofmt, and ruff become one finding per file", () => {
  assert.deepEqual(parseFormatList("src/a.ts\n[warn] src/b.vue\nfoundation-format-done\n").map((row) => row.path), ["src/a.ts", "src/b.vue"]);
  assert.deepEqual(parseFormatList("Would reformat: app/a.py\n2 files would be reformatted, 9 files already formatted\nfoundation-format-done\n").map((row) => row.path), ["app/a.py"]);
  assert.deepEqual(parseFormatList("Makefile\nfoundation-format-done\n").map((row) => row.path), ["Makefile"], "a path without an extension still counts");
  assert.deepEqual(parseFormatList("foundation-format-done\n"), [], "every file formatted");
});

test("a formatter that never ran (not installed) is an error, not a clean lane", () => {
  assert.throws(() => parseFormatList(""), /may not be installed/);
});

test("oasdiff: a removed endpoint is a contract finding; info and warning levels are not breaking", () => {
  const rows = [{ id: "api-path-removed-without-deprecation", text: "api path removed", level: 3, operation: "GET", path: "/orders", source: "openapi.yaml" },
    { id: "endpoint-added", text: "added", level: 1, operation: "POST", path: "/x" }];
  assert.deepEqual(rules(parseOasdiffJson(JSON.stringify(rows))), ["contract/api-path-removed-without-deprecation/GET /orders"]);
});

test("an empty or malformed report is an error, not a clean lane", () => {
  assert.throws(() => parseNpmAuditJson(""), /printed no report/);
  assert.throws(() => parseSemgrepJson("not json"), /not JSON/);
  assert.throws(() => FINDINGS_ADAPTERS["npm-audit-json"].run({ repository: { id: "root", path: "/r" },
    provider: { adapter: "npm-audit-json" }, inputs: { report: "{}" } }), /no vulnerabilities object/);
});
