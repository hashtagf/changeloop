// The feedback loop: every written lesson names what enforces it, and changes
// need review repairs less often over time.
import assert from "node:assert/strict";
import test from "node:test";
import { tempProject } from "./fixtures/temp-project.mjs";
import { lessonEnforcementFacts, repeatMistakeFacts } from "../runtime/quality/feedback-readiness.mjs";
import { CRITERIA, LAYERS, pyramidReadiness, readinessText } from "../runtime/quality/pyramid-readiness.mjs";

const row = (facts, id) => pyramidReadiness(facts).criteria.find((criterion) => criterion.id === id);
const lessons = (rows) => `# Lessons\n\n| Date | Lesson | Incident | Enforced by |\n|---|---|---|---|\n${rows.join("\n")}\n`;

test("feedback is the sixth layer and holds lessons and incidents", () => {
  assert.deepEqual(LAYERS.at(-1), "feedback");
  for (const id of ["lessons", "incident-regressions", "lesson-enforcement", "repeat-mistakes"])
    assert.equal(CRITERIA.find((criterion) => criterion.id === id).layer, "feedback", id);
  assert.match(readinessText(pyramidReadiness({})), /6 feedback/);
});

test("every lesson naming an existing check or a judgment is met; an empty cell is unmet", (t) => {
  const root = tempProject(t, { "test/a.test.js": "",
    "openspec/lessons.md": lessons(["| 2026-01-01 | Never X | i | `test/a.test.js` |", "| 2026-01-02 | Ask Y | i | judgment: needs a person |"]) });
  assert.deepEqual(lessonEnforcementFacts(root), { lessons: 2, unenforced: 0 });
  assert.equal(row({ lessonEnforcement: lessonEnforcementFacts(root) }, "lesson-enforcement").status, "met");
  const open = tempProject(t, { "openspec/lessons.md": lessons(["| 2026-01-01 | Never X | i |  |", "| 2026-01-02 | Never Y | i | `gone.test.js` |"]) });
  const value = row({ lessonEnforcement: lessonEnforcementFacts(open) }, "lesson-enforcement");
  assert.equal(value.status, "unmet");
  assert.match(value.detail, /2 of 2 lesson/);
});

test("a short row and a row without outer pipes still count as lessons", (t) => {
  const markdown = "| Date | Lesson | Incident | Enforced by |\n|---|---|---|---|\n" +
    "| 2026-01-01 | Never X | i | `test/a.test.js` |\n| 2026-01-02 | Never Y | i |\n2026-01-03 | Never Z | i | judgment: needs a person\n";
  const root = tempProject(t, { "test/a.test.js": "", "openspec/lessons.md": markdown });
  assert.deepEqual(lessonEnforcementFacts(root), { lessons: 3, unenforced: 1 }, "the short row has an empty Enforced by cell");
  assert.equal(row({ lessonEnforcement: lessonEnforcementFacts(root) }, "lesson-enforcement").status, "unmet");
});

test("a lessons file too large to read is not read, not 'no lessons'", (t) => {
  const root = tempProject(t, { "openspec/lessons.md": "x".repeat(600 * 1024) });
  assert.equal(lessonEnforcementFacts(root), undefined);
  assert.match(row({ lessonEnforcement: undefined }, "lesson-enforcement").detail, /not read/);
});

test("no lessons file is unmeasured", (t) => {
  assert.equal(lessonEnforcementFacts(tempProject(t, {})), null);
  assert.equal(row({ lessonEnforcement: null }, "lesson-enforcement").status, "unmeasured");
});

const history = (repairs) => repairs.map((count, index) => ({ archivedAt: `2026-01-${String(index + 1).padStart(2, "0")}T00:00:00Z`,
  reviewRepairRounds: count }));

test("review repairs falling from the earlier half to the later is met; rising is unmet", () => {
  const falling = repeatMistakeFacts(history([1, 1, 0, 1, 0, 0, 0, 1]));
  assert.deepEqual(falling, { earlier: 0.75, later: 0.25, measured: 8 });
  assert.equal(row({ repeatMistakes: falling }, "repeat-mistakes").status, "met");
  const rising = row({ repeatMistakes: repeatMistakeFacts(history([0, 0, 0, 1, 1, 1])) }, "repeat-mistakes");
  assert.equal(rising.status, "unmet");
  assert.match(rising.next, /cloop lessons --pretty/);
});

test("too few archived changes, or rows without review history, are unmeasured", () => {
  assert.equal(repeatMistakeFacts(history([1, 0, 1, 0])), null);
  assert.equal(repeatMistakeFacts([...history([1, 0, 1, 0]), { archivedAt: "x", reviewRepairRounds: 1 },
    { archivedAt: "2026-02-01T00:00:00Z", reviewRepairRounds: "many" }]), null);
  assert.equal(row({ repeatMistakes: null }, "repeat-mistakes").status, "unmeasured");
});
