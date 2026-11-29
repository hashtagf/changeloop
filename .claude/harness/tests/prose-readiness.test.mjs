// The prose layer: a guide that is a working map, domain language, decision
// records, SECURITY.md, and runbooks where the project deploys.
import assert from "node:assert/strict";
import test from "node:test";
import { tempProject } from "./fixtures/temp-project.mjs";
import { brokenLinks, decisionRecords, domainLanguageFacts, guideMapFacts, runbookFacts, securityGuide } from "../runtime/quality/prose-readiness.mjs";
import { pyramidReadiness } from "../runtime/quality/pyramid-readiness.mjs";

const project = (t, files) => tempProject(t, files, "prose-readiness");
const row = (facts, id) => pyramidReadiness(facts).criteria.find((criterion) => criterion.id === id);

test("a short guide with working links is a map", (t) => {
  const root = project(t, { "CLAUDE.md": "# Guide\n\nRead [architecture](docs/architecture.md) and [site](https://x.test).\n",
    "docs/architecture.md": "# A\n" });
  const facts = guideMapFacts(root);
  assert.deepEqual(facts, { guides: 1, problems: [] });
  assert.equal(row({ guideMap: facts }, "guide-map").status, "met");
});

test("a broken link or a guide over 200 lines is unmet and named", (t) => {
  const root = project(t, { "CLAUDE.md": "See [gone](docs/gone.md#part) and [ok](#anchor).\n", "AGENTS.md": "x\n".repeat(250) });
  const facts = guideMapFacts(root);
  assert.equal(facts.problems.length, 2);
  const value = row({ guideMap: facts }, "guide-map");
  assert.equal(value.status, "unmet");
  assert.match(value.detail, /docs\/gone\.md/);
  assert.match(value.detail, /AGENTS\.md is 250 lines/, "the trailing newline is not a line");
  assert.deepEqual(brokenLinks(root, "CLAUDE.md", "```\n[x](nope.md)\n```\n[t](<placeholder>)"), [], "code blocks and placeholders are not links");
});

test("a guide of exactly 200 lines is within the limit; one too large to read is not", (t) => {
  assert.deepEqual(guideMapFacts(project(t, { "CLAUDE.md": "x\n".repeat(200) })).problems, []);
  const facts = guideMapFacts(project(t, { "CLAUDE.md": "x".repeat(600 * 1024) }));
  assert.match(facts.problems.join(), /too large to read/);
  assert.equal(row({ guideMap: facts }, "guide-map").status, "unmet");
});

test("no agent guide is unmet and points at the claude-md skill", (t) => {
  const value = row({ guideMap: guideMapFacts(project(t, {})) }, "guide-map");
  assert.equal(value.status, "unmet");
  assert.match(value.next, /claude-md/);
});

test("every domain needs a name and a summary; none declared is unmeasured", () => {
  const map = { domains: [{ id: "orders", name: "Orders", summary: "Orders customers place" }, { id: "billing", name: "Billing" }] };
  const facts = domainLanguageFacts(map);
  assert.deepEqual(facts.unexplained, ["billing"]);
  assert.match(row({ domainLanguage: facts }, "domain-language").detail, /billing/);
  assert.equal(row({ domainLanguage: domainLanguageFacts({ domains: [map.domains[0]] }) }, "domain-language").status, "met");
  assert.equal(row({ domainLanguage: domainLanguageFacts({}) }, "domain-language").status, "unmeasured");
});

test("an ADR folder or an OpenSpec Rationale records decisions; neither is unmet", (t) => {
  assert.deepEqual(decisionRecords(project(t, { "docs/adr/0001-use-postgres.md": "# Use Postgres\n" })), { source: "docs/adr", count: 1 });
  assert.equal(decisionRecords(project(t, { "openspec/specs/x/spec.md": "### Requirement: R\n- **Rationale (D1):** keep it — because\n" })).count, 1);
  assert.equal(decisionRecords(project(t, { "docs/adr/README.md": "# ADRs\n" })), null, "a README alone records nothing");
  assert.equal(row({ decisions: null }, "decision-records").status, "unmet");
});

test("SECURITY.md counts only with guidance beyond its headings", (t) => {
  assert.equal(securityGuide(project(t, { "SECURITY.md": "# Security\n\nReport vulnerabilities privately to security@example.test; we answer within two days.\n" })), true);
  assert.equal(securityGuide(project(t, { "SECURITY.md": "# Security\n" })), false);
  assert.equal(row({ security: false }, "security-guide").status, "unmet");
});

test("runbooks are required only where the project deploys", (t) => {
  assert.deepEqual(runbookFacts(project(t, { "src/a.js": "" })), { applicable: false, source: null });
  assert.equal(row({ runbooks: { applicable: false, source: null } }, "runbooks").status, "not-applicable");
  assert.equal(row({ runbooks: runbookFacts(project(t, { Dockerfile: "FROM node\n" })) }, "runbooks").status, "unmet");
  assert.equal(runbookFacts(project(t, { Dockerfile: "FROM node\n", "docs/runbooks/db.md": "# DB down\n" })).source, "docs/runbooks");
  assert.equal(runbookFacts(project(t, { ".github/workflows/deploy.yml": "on: push\n" })).applicable, true);
});

test("a UI charts folder is not a deploy; Helm charts are", (t) => {
  assert.equal(runbookFacts(project(t, { "src/charts/bar.tsx": "", "charts/README.md": "# Charts\n" })).applicable, false);
  assert.equal(runbookFacts(project(t, { "charts/api/Chart.yaml": "name: api\n" })).applicable, true);
});

test("a project that ships by release has its release procedure as the runbook", (t) => {
  const facts = runbookFacts(project(t, { ".github/workflows/release.yml": "on: push\n", "RELEASING.md": "# Release\n" }));
  assert.deepEqual(facts, { applicable: true, source: "RELEASING.md" });
  assert.equal(row({ runbooks: facts }, "runbooks").status, "met");
});

test("only a ../ segment leaves the repository; a name starting with dots is a file", (t) => {
  const root = project(t, { "..notes.md": "# Notes\n" });
  assert.deepEqual(brokenLinks(root, "CLAUDE.md", "[n](..notes.md) [out](../other/README.md)"), ["../other/README.md"]);
});
