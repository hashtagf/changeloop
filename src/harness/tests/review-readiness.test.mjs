// The human-review layer: REVIEW.md declares risk levels for areas of the
// code, the approval each level needs, and an approver and rollback plan for
// critical areas.
import assert from "node:assert/strict";
import test from "node:test";
import { tempProject } from "./fixtures/temp-project.mjs";
import { reviewPolicyFacts, riskLevelRows } from "../runtime/quality/review-readiness.mjs";
import { pyramidReadiness } from "../runtime/quality/pyramid-readiness.mjs";

const project = (t, files) => tempProject(t, files, "review-readiness");
const row = (facts, id) => pyramidReadiness(facts).criteria.find((criterion) => criterion.id === id);
const review = (rows) => `# Review rules\n\n## Risk levels\n\n| Level | Paths | Approval |\n|---|---|---|\n${rows.join("\n")}\n\n## Severity\n`;
const read = (root) => ({ reviewPolicy: reviewPolicyFacts(root) });

test("a high area whose paths match files is met, and every level names its approval", (t) => {
  const root = project(t, { "src/payments/charge.ts": "", "docs/a.md": "",
    "REVIEW.md": review(["| low | `docs/**` | AI review |", "| high | `src/payments/**` | AI review + tech lead |"]) });
  assert.equal(row(read(root), "risk-levels").status, "met");
  assert.equal(row(read(root), "review-policy").status, "met");
  assert.equal(row(read(root), "critical-approval").status, "not-applicable", "no critical level");
});

test("a risk path that matches no file is unmet and named", (t) => {
  const root = project(t, { "REVIEW.md": review(["| critical | src/ledger/** | @alice, rollback by flag |"]) });
  const value = row(read(root), "risk-levels");
  assert.equal(value.status, "unmet");
  assert.match(value.detail, /src\/ledger\/\*\*/);
});

test("no Risk levels table, or only low and medium levels, is unmet", (t) => {
  assert.equal(row(read(project(t, { "REVIEW.md": "# Review rules\n" })), "risk-levels").status, "unmet");
  assert.equal(row(read(project(t, {})), "risk-levels").status, "unmeasured", "no REVIEW.md: nothing to judge yet");
  const low = project(t, { "a.md": "", "REVIEW.md": review(["| low | a.md | AI review |"]) });
  assert.match(row(read(low), "risk-levels").detail, /no area is high or critical/);
});

test("a level without an approval is unmet and named", (t) => {
  const root = project(t, { "src/a.ts": "", "REVIEW.md": review(["| high | src/** |  |"]) });
  const value = row(read(root), "review-policy");
  assert.equal(value.status, "unmet");
  assert.match(value.detail, /high/);
});

test("critical needs a named approver (or CODEOWNERS) and a rollback plan", (t) => {
  const files = { "src/ledger/post.ts": "" };
  const both = project(t, { ...files, "REVIEW.md": review(["| critical | src/ledger/** | @alice approves; rollback plan required |"]) });
  assert.equal(row(read(both), "critical-approval").status, "met");
  const noRollback = project(t, { ...files, "REVIEW.md": review(["| critical | src/ledger/** | @alice approves |"]) });
  assert.match(row(read(noRollback), "critical-approval").detail, /a rollback plan/);
  const owners = project(t, { ...files, ".github/CODEOWNERS": "/src/ledger/ @team-ledger\n",
    "REVIEW.md": review(["| critical | src/ledger/** | ledger team; revert within 1 hour |"]) });
  assert.equal(row(read(owners), "critical-approval").status, "met", "CODEOWNERS names the approver");
});

test("a denied rollback or an email address does not satisfy critical approval", (t) => {
  const files = { "src/ledger/post.ts": "" };
  const denied = project(t, { ...files, "REVIEW.md": review(["| critical | src/ledger/** | @alice; no rollback plan |"]) });
  assert.match(row(read(denied), "critical-approval").detail, /a rollback plan/);
  const cannot = project(t, { ...files, "REVIEW.md": review(["| critical | src/ledger/** | @alice; changes cannot be undone |"]) });
  assert.equal(row(read(cannot), "critical-approval").status, "unmet");
  const email = project(t, { ...files, "REVIEW.md": review(["| critical | src/ledger/** | ledger@example.test; revert the release |"]) });
  assert.match(row(read(email), "critical-approval").detail, /a named approver/);
});

test("a high level with no paths names no area and is unmet", (t) => {
  const root = project(t, { "REVIEW.md": review(["| high |  | tech lead |"]) });
  const value = row(read(root), "risk-levels");
  assert.equal(value.status, "unmet");
  assert.match(value.detail, /high: no paths/);
});

test("without REVIEW.md every review-policy row is unread, not judged", (t) => {
  const facts = read(project(t, {}));
  for (const id of ["risk-levels", "review-policy", "critical-approval"]) assert.equal(row(facts, id).status, "unmeasured", id);
});

test("a malformed table without a Paths column declares no rows", () => {
  assert.deepEqual(riskLevelRows("## Risk levels\n\n| Level | Who |\n|---|---|\n| high | x |\n"), []);
  assert.equal(riskLevelRows("# nothing\n"), null);
});

const levels = (rows) => `# Review rules\n\n## Risk levels\n\n| Level | ระดับ | นิยาม | Paths | Approval | Controls |\n|---|---|---|---|---|---|\n${rows.join("\n")}\n\n## Severity\n`;

test("an L1–L5 table feeds the same facts; L5 may state recovery and L4 needs rollback", (t) => {
  const files = { "src/ledger/post.ts": "", "src/pay/a.ts": "" };
  const root = project(t, { ...files, "REVIEW.md": levels([
    "| L4 | High Risk | d | src/pay/** | Expert @bob | rollback plan |",
    "| L5 | Critical Risk | d | src/ledger/** | Governance @alice | recovery plan |"]) });
  const facts = reviewPolicyFacts(root);
  assert.deepEqual(facts.critical, { owner: true, rollback: true });
  assert.deepEqual(facts.high, { owner: true, rollback: true });
  assert.deepEqual(facts.incomplete, []);
  assert.equal(row(read(root), "critical-approval").status, "met");
  const bare = project(t, { ...files, "REVIEW.md": levels(["| L4 | High Risk |  | src/pay/** | Expert | |"]) });
  assert.deepEqual(reviewPolicyFacts(bare).incomplete, ["L4"]);
  assert.equal(reviewPolicyFacts(bare).high.owner, false);
});

test("a legacy table's facts carry no L1–L5 extras", (t) => {
  const root = project(t, { "src/a.ts": "", "REVIEW.md": review(["| high | src/** | @bob rollback |"]) });
  assert.deepEqual(Object.keys(reviewPolicyFacts(root)).sort(), ["critical", "rows", "unapproved", "unmatched"]);
});
