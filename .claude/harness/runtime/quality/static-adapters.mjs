// Reports of the static tools projects already run, as findings keyed by
// path and rule so they ratchet like lint: dependency vulnerabilities (npm
// audit, osv-scanner, govulncheck, pip-audit), security patterns (semgrep,
// gosec, bandit), unformatted files (prettier, gofmt, ruff format), and API
// changes that break clients (oasdiff). An empty or malformed report is an
// error, never zero findings.
const list = (value) => Array.isArray(value) ? value : [];
const slash = (path) => String(path || "").replace(/^\.\//, "");

function json(source, tool) {
  const text = String(source || "").trim();
  if (!text) throw new Error(`${tool} printed no report`);
  try { return JSON.parse(text); } catch (error) { throw new Error(`${tool} report is not JSON: ${error.message}`); }
}

// `npm audit --json` (v7+): { vulnerabilities: { name: { severity, via: [...] } } }.
export function parseNpmAuditJson(source) {
  const report = json(source, "npm audit");
  if (!report || typeof report.vulnerabilities !== "object") throw new Error("npm audit report has no vulnerabilities object");
  return Object.entries(report.vulnerabilities).flatMap(([name, row]) => {
    const advisories = list(row.via).filter((via) => via && typeof via === "object");
    const ids = advisories.length ? advisories.map((via) => String(via.url || via.source || via.title).split("/").pop()) : ["transitive"];
    return [...new Set(ids)].map((id) => ({ path: "package.json", rule: `vuln/${name}/${id}`,
      message: `${name} has a ${row.severity} vulnerability (${id}); upgrade it${row.fixAvailable ? " (a fix is available)" : ""}` }));
  });
}

// `osv-scanner --format json`: { results: [{ source: { path }, packages: [{ package, vulnerabilities: [{ id }] }] }] }.
export function parseOsvJson(source) {
  const report = json(source, "osv-scanner");
  return list(report.results).flatMap((result) => list(result.packages).flatMap((entry) =>
    list(entry.vulnerabilities).map((vulnerability) => ({ path: slash(result.source?.path) || "lockfile",
      rule: `vuln/${entry.package?.name}/${vulnerability.id}`,
      message: `${entry.package?.name}@${entry.package?.version} is affected by ${vulnerability.id}; upgrade it` }))));
}

// `govulncheck -json`: a stream of objects; a `finding` with a call trace is reachable.
// Top-level JSON objects printed one after another (pretty or compact).
export function jsonStream(text) {
  const objects = [];
  let depth = 0;
  let start = -1;
  let inString = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (inString) { inString = character === "\\" ? (index += 1, true) : character !== '"'; continue; }
    if (character === '"') inString = true;
    if (character === "{" && depth++ === 0) start = index;
    if (character === "}" && --depth === 0) objects.push(JSON.parse(text.slice(start, index + 1)));
  }
  return objects;
}

export function parseGovulncheckJson(source) {
  const text = String(source || "").trim();
  if (!text) throw new Error("govulncheck printed no report");
  const objects = jsonStream(text);
  // govulncheck streams module, package, then symbol findings per OSV; only a
  // symbol-level finding (its trace names a function) is called, so it is
  // the one reported, at its call site.
  const reachable = new Map();
  for (const { finding } of objects.filter((row) => row.finding?.osv)) {
    const trace = list(finding.trace);
    if (!trace.some((frame) => frame.function)) continue;
    const vulnerable = trace[0] || {};
    const caller = [...trace].reverse().find((frame) => frame.position?.filename) || {};
    const key = `${finding.osv}\0${vulnerable.module || ""}`;
    if (!reachable.has(key)) reachable.set(key, { finding, vulnerable, caller });
  }
  return [...reachable.values()].map(({ finding, vulnerable, caller }) => ({
    path: slash(caller.position?.filename) || "go.mod", rule: `vuln/${vulnerable.module || "go"}/${finding.osv}`,
    ...(caller.position?.line ? { line: caller.position.line } : {}),
    message: `${finding.osv} in ${vulnerable.module || "a module"} is called here; upgrade to ${finding.fixed_version || "a fixed version"}` }));
}

// `pip-audit -f json`: { dependencies: [{ name, version, vulns: [{ id }] }] } or a bare list.
export function parsePipAuditJson(source) {
  const report = json(source, "pip-audit");
  const dependencies = Array.isArray(report) ? report : list(report.dependencies);
  return dependencies.flatMap((dependency) => list(dependency.vulns).map((vulnerability) => ({
    path: "requirements", rule: `vuln/${dependency.name}/${vulnerability.id}`,
    message: `${dependency.name}==${dependency.version} is affected by ${vulnerability.id}; upgrade to ${list(vulnerability.fix_versions)[0] || "a fixed version"}` })));
}

// `semgrep --json`: { results: [{ check_id, path, start: { line }, extra: { message } }] }.
export function parseSemgrepJson(source) {
  const report = json(source, "semgrep");
  return list(report.results).map((row) => ({ path: slash(row.path), rule: `security/${row.check_id}`,
    line: row.start?.line, message: String(row.extra?.message || row.check_id).slice(0, 280) }));
}

// `gosec -fmt json`: { Issues: [{ rule_id, file, line, details }] }.
export function parseGosecJson(source) {
  const report = json(source, "gosec");
  return list(report.Issues).map((row) => ({ path: slash(row.file), rule: `security/gosec-${row.rule_id}`,
    line: Number(String(row.line).split("-")[0]) || undefined, message: `${row.details} (${row.severity})` }));
}

// `bandit -f json`: { results: [{ test_id, filename, line_number, issue_text }] }.
export function parseBanditJson(source) {
  const report = json(source, "bandit");
  return list(report.results).map((row) => ({ path: slash(row.filename), rule: `security/bandit-${row.test_id}`,
    line: row.line_number, message: `${row.issue_text} (${row.issue_severity})` }));
}

// The marker a drafted formatter command prints after the formatter ran.
export const FORMAT_DONE = "foundation-format-done";
const FORMAT_SUMMARY = /^(?:\d+ files? (?:would be|left|already)|All (?:matched )?files|Oh no|Checking formatting|Code style issues|error:)/i;

// `prettier --list-different`, `gofmt -l`, `ruff format --check`, `black --check`:
// one path per line, optionally after "Would reformat:". When the output
// carries the done marker, a listing without it is a formatter that never
// ran (not installed), and is an error rather than a clean lane.
export function parseFormatList(source) {
  const lines = String(source || "").split(/\r?\n/).map((line) => line.trim());
  const marked = lines.includes(FORMAT_DONE);
  if (!marked && !lines.some(Boolean)) throw new Error("the formatter printed nothing and no completion marker; it may not be installed");
  return lines.filter((line) => line && line !== FORMAT_DONE)
    .map((line) => line.replace(/^(?:Would reformat:|would reformat)\s*/i, "").replace(/^\[warn\]\s*/, ""))
    .filter((line) => line && !FORMAT_SUMMARY.test(line))
    .map((path) => ({ path: slash(path), rule: "format/unformatted",
      message: "the file does not match the project's formatter; run the formatter on it" }));
}

// `oasdiff breaking --format json base.yaml head.yaml`: [{ id, text, level, operation, path, source }].
export function parseOasdiffJson(source) {
  const rows = json(source, "oasdiff");
  if (!Array.isArray(rows)) throw new Error("oasdiff report must be an array");
  return rows.filter((row) => row.level === undefined || Number(row.level) >= 3 || row.level === "error")
    .map((row) => ({ path: slash(row.source) || "openapi", rule: `contract/${row.id}/${row.operation || ""} ${row.path || ""}`.trim(),
      message: `${row.text || row.id}; keep the old behavior or version the API so clients do not break` }));
}
