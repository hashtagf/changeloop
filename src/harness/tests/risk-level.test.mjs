// Advisory L1–L5 risk level: parsing both table formats, max(path, draft),
// declared riskLevel only raising, checklist status, and that nothing gates.
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { classifyChangeRisk, parseRiskTable, riskChecklist, riskLevelLabel } from "../runtime/core/risk-level.mjs";
import { approvalPackageLine, riskLevelLines } from "../runtime/workflow/draft/draft-packet-render.mjs";
import { renderPacketHeader } from "../runtime/workflow/validation/packet-overview.mjs";

const NEW = `## Risk levels

| Level | ระดับ | นิยาม | Paths | Approval | Controls |
|---|---|---|---|---|---|
| L1 | Minimal Risk | d | \`docs/**\` | Self | tests |
| L3 | Moderate Risk | d | \`src/api/**\` | Lead | integration |
| L4 | High Risk | d | \`src/payments/**\`, src/db | Expert @bob | rollback plan |

## Severity
`;
const LEGACY = "## Risk levels\n\n| Level | Paths | Approval |\n|---|---|---|\n| low | `docs/**` | AI review |\n| medium | `src/app/**` | AI |\n| high | `src/pay/**` | @bob |\n| critical | `src/ledger/**` | @bob rollback |\n";

test("parses the L1–L5 table and the legacy table", () => {
  const rows = parseRiskTable(NEW);
  assert.deepEqual(rows.map((row) => [row.id, row.level, row.legacy]), [["L1", "low", false], ["L3", "medium", false], ["L4", "high", false]]);
  assert.deepEqual(rows[2].paths, ["src/payments/**", "src/db"]);
  assert.equal(rows[2].controls, "rollback plan");
  assert.deepEqual(parseRiskTable(LEGACY).map((row) => [row.id, row.level, row.legacy]),
    [["L1", "low", true], ["L2", "medium", true], ["L4", "high", true], ["L5", "critical", true]]);
  assert.equal(parseRiskTable("# none"), null);
});

test("level is the highest path level; no paths and no draft is null", () => {
  const out = classifyChangeRisk({ paths: ["docs/a.md", "src/payments/x.ts"], table: NEW });
  assert.equal(out.level, "L4");
  assert.equal(out.source, "path");
  assert.equal(out.label, "L4 High Risk — Expert Review");
  assert.equal(classifyChangeRisk({ paths: ["src/db/m.sql"], table: NEW }).level, "L4", "plain directory covers its files");
  assert.equal(classifyChangeRisk({ paths: ["other.txt"], table: NEW }).level, null);
  assert.deepEqual(classifyChangeRisk({ paths: [], table: null }).missing, []);
});

test("draft impact raises over the path level; the higher wins", () => {
  const draft = { impact: "high", riskSignals: [] };
  const raised = classifyChangeRisk({ paths: ["docs/a.md"], draft, table: NEW });
  assert.equal(raised.level, "L4");
  assert.equal(raised.source, "draft");
  assert.equal(classifyChangeRisk({ paths: ["src/payments/a"], draft: { impact: "low" }, table: NEW }).source, "path");
  assert.equal(classifyChangeRisk({ draft: { impact: "high", riskSignals: ["financial"] } }).level, "L5");
  assert.equal(classifyChangeRisk({ draft: { impact: "medium" } }).level, "L3");
  assert.equal(classifyChangeRisk({ draft: { impact: "low" } }).level, "L1");
});

test("a declared riskLevel only raises; lower values add a NOTE", () => {
  const up = classifyChangeRisk({ paths: ["docs/a.md"], draft: { impact: "low", riskLevel: "L5" }, table: NEW });
  assert.equal(up.level, "L5");
  assert.equal(up.source, "draft");
  const down = classifyChangeRisk({ paths: ["src/payments/a"], draft: { impact: "low", riskLevel: "L2" }, table: NEW });
  assert.equal(down.level, "L4");
  assert.ok(down.reasons.some((reason) => /NOTE: declared L2 is below L4/.test(reason)));
  assert.ok(classifyChangeRisk({ draft: { riskLevel: "nope" } }).reasons.some((reason) => /not L1–L5/.test(reason)));
});

test("checklist shows present and missing from the draft, unknown without one", () => {
  const draft = { impact: "high", tasks: [{ title: "add integration test and rollback plan" }], scratch: {} };
  const out = classifyChangeRisk({ paths: ["src/payments/a"], draft, table: NEW });
  const status = Object.fromEntries(out.checklist.map((item) => [item.id, item.status]));
  assert.equal(status["integration-test"], "present");
  assert.equal(status["rollback-plan"], "present");
  assert.equal(status["security-review"], "missing");
  assert.ok(out.missing.includes("full regression tests"));
  assert.ok(riskChecklist("L5", null).every((item) => item.status === "unknown"), "unmeasured is never missing");
  assert.equal(riskChecklist("L1", {}).length, 1);
  assert.equal(riskChecklist("L5", {}).length, 10);
  assert.equal(riskChecklist("L4", { tasks: [{ t: "no rollback" }] }).find((i) => i.id === "rollback-plan").status, "missing");
});

test("labels and rendering are advisory text only", () => {
  assert.equal(riskLevelLabel("L2"), "L2 Low Risk — Peer Review");
  assert.equal(riskLevelLabel("x"), "");
  assert.equal(riskLevelLabel("l4"), "L4 High Risk — Expert Review");
  const risk = classifyChangeRisk({ paths: ["src/payments/a"], draft: { impact: "low" }, table: NEW });
  assert.match(riskLevelLines(risk, "en"), /risk level \(advisory\): L4 High Risk — Expert Review\n    - related automated tests: /);
  assert.match(riskLevelLines(risk, "th"), /ยังไม่มี/);
  assert.equal(riskLevelLines(null), "");
  assert.equal(approvalPackageLine({ language: "en", missing: true, summary: ["a"] }), "  approval page: none yet (summary below)\n    a\n");
  assert.match(approvalPackageLine({ language: "en", path: "p.html", warnings: [], riskLevel: risk }), /risk level \(advisory\)/);
});

test("proposal header names the level only when the draft declares one", () => {
  const state = { id: "c", createdAt: "2026-01-01T00:00:00Z", owner: "a" };
  const before = renderPacketHeader({ impact: "low" }, state);
  assert.doesNotMatch(before, /Risk level/);
  assert.match(renderPacketHeader({ riskLevel: "L4" }, state), /\*\*Risk level:\*\* L4 High Risk — Expert Review/);
});

test("the installed REVIEW.md template is the L1–L5 table and parses", () => {
  const rows = parseRiskTable(readFileSync(new URL("../templates/REVIEW.md", import.meta.url), "utf8"));
  assert.deepEqual(rows.map((row) => row.id), ["L1", "L2", "L3", "L4", "L5"]);
  assert.ok(rows.every((row) => row.definition && row.approval && row.controls && !row.legacy));
});

test("the package carries the advice only when REVIEW.md has a Risk levels table", async (t) => {
  const { mkdtempSync, writeFileSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { riskAdvice } = await import("../runtime/workflow/change/approval-package.mjs");
  const root = mkdtempSync(join(tmpdir(), "risk-advice-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const draft = { impact: "low", tasks: [{ paths: ["src/payments/a.ts"] }] };
  assert.equal(riskAdvice(root, draft), null, "no REVIEW.md");
  writeFileSync(join(root, "REVIEW.md"), "# Review rules\n");
  assert.equal(riskAdvice(root, draft), null, "no table");
  writeFileSync(join(root, "REVIEW.md"), NEW);
  const advice = riskAdvice(root, draft);
  assert.equal(advice.level, "L4");
  assert.equal(advice.advisory, true);
  assert.equal(advice.approval, "Expert @bob");
});
