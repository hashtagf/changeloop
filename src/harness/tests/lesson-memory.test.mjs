// Project memory: a recorded lesson reaches a REPAIR that touches its files or
// fails with its code and nothing else; a delivered change that earned a
// lesson offers one; `lessons add` writes only a verified row.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { LESSONS_COMFORTABLE, MAX_REPAIR_LESSONS, lessonDraft, lessonReach, lessonReport, lessonReportLines, recordedLessons, repairLessons, retirableLessons, withRepairLessons } from "../runtime/observability/lesson-memory.mjs";
import { lessonFromFlags, lessonRow, withLessonRow } from "../runtime/observability/lesson-record.mjs";
import { priorFailures } from "../runtime/observability/repair-memory.mjs";
import { createLessonsRuntime, lessonsText } from "../runtime/observability/lessons-runtime.mjs";
import { LESSONS_GROUNDING_BYTES, inspectRepositoryIntelligence, projectGroundingPaths } from "../runtime/workflow/validation/repository-intelligence.mjs";
import { envelopeContextFiles, repairSubject } from "../runtime/workflow/advance/advance-envelope.mjs";
import { createAdvanceRuntime } from "../runtime/workflow/advance/advance-runtime.mjs";
import { advanceRuntimeDeps } from "./fixtures/runtime-deps.mjs";

const TEMPLATE = readFileSync(new URL("../templates/lessons.md", import.meta.url), "utf8");
// The public entry the agent runs, so its routing is tested too.
const CLI = fileURLToPath(new URL("../../../cli.sh", import.meta.url));
const write = (path, value) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, typeof value === "string" ? value : JSON.stringify(value));
};

function project(t, rows = []) {
  const root = mkdtempSync(join(tmpdir(), "lesson-memory-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const stores = { runtimeDir: join(root, ".foundation/runtime"), evidenceDir: join(root, ".foundation/evidence"),
    lessonsPath: join(root, "openspec/lessons.md") };
  if (rows.length) write(stores.lessonsPath, `${TEMPLATE.trimEnd()}\n${rows.join("\n")}\n`);
  for (const path of ["src/pay/refund.js", "src/pay/refund.test.js", "app/[id]/page.tsx"]) write(join(root, path), "export {};\n");
  const change = (id, attempts, status = "archived") => {
    write(join(stores.runtimeDir, `${id}.json`), { id, status, archivedAt: "2026-12-10T00:00:00Z" });
    attempts.forEach((attempt, index) => {
      const base = { attempt: index + 1, timestamp: `2026-12-1${index}T00:00:00Z` };
      write(join(stores.evidenceDir, id, "review-attempts", `000${index + 1}-d.json`), { ...base, status: "dispatched", scope: attempt.scope });
      write(join(stores.evidenceDir, id, "review-attempts", `000${index + 1}-c.json`), { ...base, status: "completed",
        completedAt: base.timestamp, findings: [], ...attempt });
    });
  };
  return { root, stores, change, file: (path) => join(root, path) };
}
const finding = (id, code, path = "root/src/pay/refund.js", severity = "major") => ({ id, code, path, severity, line: 3, message: `${code}: ${id}` });
const failed = (...findings) => ({ resultStatus: "fail", findings, scope: { mode: "full", paths: [] } });
const passed = (...paths) => ({ resultStatus: "pass", scope: { mode: "delta", paths } });
const byFile = "| 2026-12-01 | `data-integrity`: Two writes ran without a transaction. Worked: one transaction around both. Files: `src/pay/**` | refund-v1 | `src/pay/refund.test.js` |";
const byCode = "| 2026-12-05 | `missing-failure-path` (4 changes): empty input was never handled | — | judgment: depends on the input |";
const unrelated = "| 2026-12-09 | Run the suite in the sandbox before Land | — | judgment: workflow |";

test("rows are read in the seeded, hand-written, and recorded formats", () => {
  const rows = recordedLessons([TEMPLATE, byFile, byCode, unrelated,
    "| 2026-12-02 | `1..N` then `execution.yaml` and `cd a && b` | — | `quality:lint` |", "| not a date | x | y | z |"].join("\n"));
  assert.deepEqual(rows.map((row) => [row.code, row.paths]), [["data-integrity", ["src/pay/**", "src/pay/refund.test.js"]],
    ["missing-failure-path", []], [null, []], [null, []]], "prose tokens without a folder are not files");
  assert.equal(rows[0].lesson, "Two writes ran without a transaction.");
  assert.equal(rows[0].worked, "one transaction around both.");
  assert.equal(rows[1].worked, null);
});

test("a repair is shown the lesson for its file and the one for its failure code, never an unrelated one", (t) => {
  const value = project(t, [byCode, byFile, unrelated]);
  value.change("now", [failed(finding("F1", "missing-failure-path"))], "building");
  const input = { workspace: value.root, files: [value.file("src/pay/refund.js")] };
  assert.deepEqual(repairLessons(value.stores, input), {}, "an EDIT is shown none");
  const { lessons } = repairLessons(value.stores, { ...input, repair: { change: "now", findingIds: ["F1"] } });
  assert.deepEqual(lessons.map((row) => row.matched), ["src/pay/refund.js", "missing-failure-path"], "its file first, then its code");
  assert.equal(lessons[0].worked, "one transaction around both.");
  assert.deepEqual(repairLessons(value.stores, { workspace: value.root, files: [], repair: { change: "now", findingIds: ["F9"] } }), {},
    "a finding that is not under repair matches nothing");
  const many = project(t, Array.from({ length: 5 }, () => byFile));
  assert.equal(repairLessons(many.stores, { workspace: many.root, files: [many.file("src/pay/refund.js")], repair: { change: "x" } }).lessons.length,
    MAX_REPAIR_LESSONS);
});

test("a failing quality lane matches a lesson with its name; prose that mentions a path does not", (t) => {
  const value = project(t, ["| 2026-12-05 | `crap`: a new function had no test | — | `quality:crap` |"]);
  const lessons = (reason) => repairLessons(value.stores, { workspace: value.root, repair: { change: "now", reason } }).lessons;
  assert.equal(lessons("consumer quality gate fail: root/lint: x | root/crap: ratchet failed").length, 1);
  assert.equal(lessons("review found src/crap.js: odd"), undefined);
});

test("another repository's file matches by its repository id, and brackets in a path are literal", (t) => {
  const value = project(t, ["| 2026-12-05 | `security`: x Files: `api/src/auth.js` | — | judgment: y |",
    "| 2026-12-04 | `security`: z Files: `app/[id]/page.tsx` | — | judgment: y |"]);
  const api = join(value.root, "sandboxes/api");
  write(join(api, "src/auth.js"), "");
  const shown = (files) => repairLessons(value.stores, { workspace: value.root, repositories: { api }, files, repair: { change: "now" } }).lessons;
  assert.deepEqual(shown([join(api, "src/auth.js")]).map((row) => row.matched), ["api/src/auth.js"]);
  assert.deepEqual(shown([value.file("app/[id]/page.tsx")]).map((row) => row.matched), ["app/[id]/page.tsx"]);
  value.change("old", [failed(finding("F1", "security", "api/src/auth.js"))]);
  assert.equal(priorFailures(value.stores, { workspace: value.root, repositories: { api }, files: [join(api, "src/auth.js")] }).priorFailures.length, 1);
});

test("no lessons file shows nothing; an unreadable one says so and keeps the rest of the context", (t) => {
  const value = project(t);
  const input = { workspace: value.root, files: [], repair: { change: "now" } };
  assert.deepEqual(repairLessons(value.stores, input), {});
  mkdirSync(value.stores.lessonsPath, { recursive: true });
  const context = withRepairLessons(() => ({ relatedFiles: ["kept"] }), value.stores)(input);
  assert.deepEqual(context.relatedFiles, ["kept"]);
  assert.match(context.lessonsStatus, /^unavailable: /);
});

test("a past failure names the files that repaired it", (t) => {
  const value = project(t);
  value.change("old", [failed(finding("F1", "data-integrity")),
    passed("root/src/pay/refund.js", "root/src/pay/refund.test.js", "root/openspec/changes/old/tasks.md")]);
  const [row] = priorFailures(value.stores, { workspace: value.root, files: [value.file("src/pay/refund.js")] }).priorFailures;
  assert.deepEqual(row.repairedIn, ["src/pay/refund.js", "src/pay/refund.test.js"]);
});

test("a delivered change offers a lesson only when it was hard-won or repeats an earlier one", (t) => {
  const value = project(t);
  value.change("once", [failed(finding("F1", "data-integrity")), passed("root/src/pay/refund.js")]);
  assert.equal(lessonDraft(value.stores, "once"), null, "one ordinary finding is not a lesson");
  value.change("again", [failed(finding("F1", "data-integrity")), passed("root/src/pay/refund.js", "root/src/pay/refund.test.js")]);
  const draft = lessonDraft(value.stores, "again");
  assert.match(draft.why, /1 earlier change/);
  assert.deepEqual(draft.paths, ["src/pay/refund.js"]);
  assert.match(draft.usage, /^cloop lessons add --change again --code data-integrity .*--enforced-by "src\/pay\/refund\.test\.js"$/);
  value.change("hard", [failed(finding("F1", "concurrency")), failed(finding("F2", "concurrency")), passed()]);
  assert.match(lessonDraft(value.stores, "hard").why, /2 failed reviews/);
  value.change("minor", [failed(finding("F1", "concurrency", undefined, "minor"))]);
  assert.equal(lessonDraft(value.stores, "minor"), null);
  assert.equal(lessonDraft(value.stores, "unknown"), null);
  write(value.stores.lessonsPath, `${TEMPLATE}${byFile}\n${byFile.replace("refund-v1", "hard")}\n`);
  assert.equal(lessonDraft(value.stores, "again"), null, "its code already has a lesson");
  assert.equal(lessonDraft(value.stores, "hard"), null, "this change already recorded one");
});

test("lessons add refuses a guess and round-trips a real row", () => {
  const facts = { changeExists: (id) => id === "refund-v2", pathExists: (path) => ["src/pay/refund.js", "test/refund.test.js"].includes(path) };
  const flags = { change: "refund-v2", code: "data-integrity", lesson: "A retry | charged twice because the key was new",
    worked: "Reuse the first request's key", paths: "src/pay/refund.js,src/pay/**", "enforced-by": "test/refund.test.js" };
  const { value, issues } = lessonFromFlags(flags, facts);
  assert.deepEqual(issues, []);
  const markdown = withLessonRow(`${TEMPLATE}${byCode}\n`, lessonRow(value, "2026-12-23"));
  const [first, second] = recordedLessons(markdown);
  assert.equal(second.code, "missing-failure-path", "earlier rows stay, below the new one");
  assert.deepEqual([first.date, first.code, first.lesson, first.worked, first.source],
    ["2026-12-23", "data-integrity", "A retry | charged twice because the key was new.", "Reuse the first request's key.", "refund-v2"]);
  assert.deepEqual(first.paths, ["src/pay/refund.js", "src/pay/**", "test/refund.test.js"]);
  assert.equal(recordedLessons(withLessonRow("# Notes\n\nmine\n", lessonRow(value, "2026-12-23"))).length, 1, "a file without the table gains one");
  const refused = (over) => lessonFromFlags({ ...flags, ...over }, facts).issues.join(" ");
  assert.match(refused({ change: "nope" }), /--change must name a change/);
  assert.match(refused({ code: "other" }), /--code/);
  assert.match(refused({ lesson: "<what went wrong and why, one sentence>" }), /placeholder/);
  assert.match(refused({ worked: "short" }), /--worked must be one sentence/);
  assert.match(refused({ worked: undefined }), /--worked/);
  assert.match(refused({ lesson: "The key ghp_abcdefghijklmnopqrstuvwxyz0123456789 leaked" }), /secret/);
  assert.match(refused({ paths: "src/gone.js" }), /names no project file: src\/gone\.js/);
  assert.match(refused({ paths: "../x.js" }), /names no project file/);
  assert.match(refused({ "enforced-by": "be careful" }), /--enforced-by/);
  assert.deepEqual(lessonFromFlags({ ...flags, "enforced-by": "judgment: depends on the provider" }, facts).issues, []);
});

test("cloop lessons add writes once and refuses without writing", (t) => {
  const value = project(t);
  write(join(value.root, "openspec/config.yaml"), "schema: spec-driven\n");
  // The installed runtime is this checkout's, so cli.sh runs the code under test.
  mkdirSync(join(value.root, ".claude"), { recursive: true });
  symlinkSync(fileURLToPath(new URL("..", import.meta.url)), join(value.root, ".claude/harness"));
  write(value.stores.lessonsPath, TEMPLATE);
  value.change("refund-v2", []);
  const add = (...extra) => spawnSync("bash", [CLI, "lessons", "add", "--change", "refund-v2", "--code", "data-integrity",
    "--lesson", "A retry charged the customer twice", "--worked", "Reuse the first request's key", ...extra],
  { cwd: value.root, encoding: "utf8", env: { ...process.env, CLAUDE_FOUNDATION_PROJECT: value.root } });
  const cloop = (...args) => spawnSync("bash", [CLI, ...args],
    { cwd: value.root, encoding: "utf8", env: { ...process.env, CLAUDE_FOUNDATION_PROJECT: value.root } });
  const refused = add("--enforced-by", "be careful");
  assert.notEqual(refused.status, 0);
  assert.match(refused.stderr, /lessons add: --enforced-by must name/);
  assert.equal(readFileSync(value.stores.lessonsPath, "utf8"), TEMPLATE);
  const ok = add("--paths", "src/pay/refund.js", "--enforced-by", "src/pay/refund.test.js");
  assert.equal(ok.status, 0, ok.stderr);
  assert.equal(JSON.parse(ok.stdout).status, "recorded");
  assert.equal(JSON.parse(add("--enforced-by", "src/pay/refund.test.js").stdout).status, "already-recorded");
  assert.equal(recordedLessons(readFileSync(value.stores.lessonsPath, "utf8")).length, 1);
  // A wrong lesson is moved out with its reason, never deleted.
  const [{ id }] = recordedLessons(readFileSync(value.stores.lessonsPath, "utf8"));
  assert.match(cloop("lessons", "retire", id).stderr, /requires --reason/);
  assert.match(cloop("lessons", "retire", "00000000", "--reason", "wrong cause").stderr, /no lesson '00000000'/);
  assert.equal(recordedLessons(readFileSync(value.stores.lessonsPath, "utf8")).length, 1, "a refusal moves nothing");
  assert.equal(JSON.parse(cloop("lessons", "retire", id, "--reason", "wrong cause | the key was fine").stdout).status, "retired");
  assert.equal(readFileSync(value.stores.lessonsPath, "utf8"), TEMPLATE, "the rest of the file is untouched");
  const archive = readFileSync(join(value.root, "openspec/lessons-archive.md"), "utf8");
  assert.match(archive, new RegExp(`\\| ${id} \\| \\d{4}-\\d{2}-\\d{2} \\| wrong cause \\\\\\| the key was fine \\| .*A retry charged the customer twice`));
  assert.equal(JSON.parse(cloop("lessons", "retire", id, "--reason", "wrong cause").stdout).status, "already-retired");
  assert.equal(readFileSync(join(value.root, "openspec/lessons-archive.md"), "utf8"), archive);
});

test("the report says which lessons can reach a repair and which did not stop the mistake", (t) => {
  const value = project(t, [byFile, byCode, "| 2026-12-05 | `contract-invalid`: x | — | judgment: y |", unrelated,
    "| 2026-12-05 | `security`: gone Files: `src/gone.js` | — | judgment: y |"]);
  value.change("later", [failed(finding("F1", "missing-failure-path"))]);
  const report = createLessonsRuntime({ runtimeDir: value.stores.runtimeDir, evidenceDir: value.stores.evidenceDir,
    logsDir: join(value.root, ".foundation/logs"), lessonsDocument: value.stores.lessonsPath,
    reviewAttemptRecords: () => [{ timestamp: "2026-12-10T00:00:00Z", findings: [{ code: "missing-failure-path" }] }],
    projectFileExists: (path) => existsSync(join(value.root, path)), fail: assert.fail }).lessonsValue();
  assert.deepEqual(report.recorded.map((row) => [row.reach, row.recurredIn]), [["file", []], ["code", ["later"]],
    ["intake-only", []], ["intake-only", null], ["code", []]]);
  const text = lessonsText(report);
  assert.match(text, /by file 1, by code 2, read only at intake 2/);
  assert.match(text, /missing-failure-path \(2026-12-05\) was raised again in 1 change\(s\) since/);
  assert.match(text, /names files that are gone: src\/gone\.js/);
  assert.equal(lessonReach({ paths: ["src/**"], code: null }, () => false).reach, "file");
});

test("the envelope carries a fitting lesson on a REPAIR and none on an EDIT", (t) => {
  const value = project(t, [byFile]);
  const context = (action) => envelopeContextFiles({ packetDir: join(value.root, "openspec/changes/now"),
    state: { workspace: { path: value.root, mode: "copy" } },
    ...repairSubject("now", { action, reason: "review failed",
      repairGraph: { nodes: [{ paths: ["root/src/pay/refund.js"], findingIds: ["F1"] }] } }),
    related: withRepairLessons(() => ({}), value.stores) });
  const repair = context("REPAIR");
  assert.equal(repair.lessons[0].matched, "src/pay/refund.js");
  assert.match(repair.lessonsUse, /ignore a lesson that does not fit/);
  assert.equal("lessons" in context("EDIT"), false);
});

test("a delivered change carries its lesson draft, and a failing reader changes nothing", async () => {
  const run = (lessonDraft) => createAdvanceRuntime(advanceRuntimeDeps({ loadRuntime: () => ({ status: "archived" }),
    deliveredAiAttempts: () => [], lessonDraft })).advanceThrough("change-a", "archived");
  const offered = await run((id) => ({ code: "data-integrity", id }));
  assert.equal(offered.userState, "DELIVERED");
  assert.deepEqual(offered.lessonDraft, { code: "data-integrity", id: "change-a" });
  const quiet = await run(() => { throw new Error("unreadable"); });
  assert.equal(quiet.userState, "DELIVERED");
  assert.equal("lessonDraft" in quiet, false);
});

test("advance hands the repaired failure to the context builder, and an EDIT hands none", async (t) => {
  const value = project(t, [byFile]);
  const inputs = [];
  const advance = (proof) => createAdvanceRuntime(advanceRuntimeDeps({
    loadRuntime: () => ({ status: "proven", workspace: { path: value.root, mode: "copy" } }),
    agentDispatchValue: () => ({ action: "build-complete" }), relevantHash: () => "w", deliveredAiAttempts: () => [],
    authorityStatusValue: () => ({ requests: [] }), readJson: () => ({ status: "PASS", workspaceHash: "w" }),
    proofAdvancePath: () => "/proof.json", stableHash: (input) => JSON.stringify(input), hasLandGrant: () => true, runLand: async () => { throw new Error(proof); },
    changePath: () => join(value.root, "openspec/changes/now"),
    relatedFiles: (input) => { inputs.push(input); return { relatedFiles: ["seen"] }; }
  })).advanceThrough("now", "archived");
  const result = await advance("root/crap: ratchet failed");
  assert.equal(result.action, "REPAIR", result.reason);
  assert.equal(result.legacyAction, "REPAIR_LAND_RUNTIME", result.reason);
  assert.deepEqual(result.relatedFiles, ["seen"], "a failure inside the context builder would drop this silently");
  assert.deepEqual(inputs.at(-1).repair, { change: "now", reason: "root/crap: ratchet failed", findingIds: [] });
  assert.equal(repairSubject("now", { action: "EDIT" }).repair, null);
});

test("a lesson that did not help is hidden from the next repair of the same change, and only there", (t) => {
  const value = project(t, [byFile, byCode]);
  value.change("now", [failed(finding("F1", "missing-failure-path"))], "building");
  const repair = (change, id) => repairLessons(value.stores, { workspace: value.root, files: [value.file("src/pay/refund.js")],
    repair: { change, findingIds: [id] } });
  assert.equal(repair("now", "F1").lessons.length, 2);
  assert.equal("lessonsHidden" in repair("now", "F1"), false);
  value.change("now", [failed(finding("F1", "missing-failure-path")), failed(finding("F2", "missing-failure-path"))], "building");
  const again = repair("now", "F2");
  assert.equal("lessons" in again, false, "both were shown and the review failed again");
  assert.match(again.lessonsHidden, /^2 lesson\(s\).*cloop lessons retire <id>/);
  value.change("other", [failed(finding("F1", "missing-failure-path"))], "building");
  assert.equal(repair("other", "F1").lessons.length, 2, "another change still sees them");
});

test("a quality lane that fails two rounds in a row hides its lesson; a new failure does not", (t) => {
  const value = project(t, ["| 2026-12-05 | `crap`: a new function had no test | — | `quality:crap` |"]);
  const stores = { ...value.stores, logsDir: join(value.root, ".foundation/logs") };
  const show = () => repairLessons(stores, { workspace: value.root, repair: { change: "now", reason: "quality gate fail: root/crap: ratchet failed" } });
  const rounds = (...statuses) => write(join(stores.logsDir, "now/quality-rounds.jsonl"),
    `${statuses.map((status) => JSON.stringify({ lanes: [{ lane: "root/crap", status }] })).join("\n")}\n`);
  assert.equal(show().lessons.length, 1, "no recorded round");
  rounds("fail");
  assert.equal(show().lessons.length, 1);
  assert.equal("premiseCheck" in show(), false);
  rounds("fail", "fail");
  assert.equal("lessons" in show(), false);
  assert.deepEqual(show().premiseCheck.repeated, ["crap"]);
  rounds("fail", "pass", "fail");
  assert.equal(show().lessons.length, 1);
});

test("a failure that returns after a repair asks for the shared belief; a first or new one does not", (t) => {
  const value = project(t);
  const other = "root/src/pay/ledger.js";
  // Through the builder the envelope uses, with no lessons file.
  const repair = (id) => withRepairLessons(() => ({ relatedFiles: [] }), value.stores)({ workspace: value.root,
    files: [value.file("src/pay/refund.js")], repair: { change: "now", findingIds: [id] } });
  const rounds = (...findings) => value.change("now", findings.map((row) => failed(row)), "building");
  rounds(finding("F1", "silent-pass"));
  assert.deepEqual(repair("F1"), { relatedFiles: [] }, "a first failure");
  rounds(finding("F1", "silent-pass"), finding("F2", "data-integrity", other));
  assert.deepEqual(repair("F2"), { relatedFiles: [] }, "another file and code, though the task holds the earlier file");
  rounds(finding("F1", "silent-pass", other, "minor"), finding("F2", "silent-pass", other));
  assert.deepEqual(repair("F2"), { relatedFiles: [] }, "a minor finding asked for no repair");
  rounds(finding("F1", "silent-pass"), finding("F2", "data-integrity"));
  assert.deepEqual(repair("F2").premiseCheck.repeated, ["src/pay/refund.js"], "the same file");
  assert.match(repair("F2").premiseCheck.check, /belief.*share.*experiment.*prove it wrong/);
  rounds(finding("F1", "silent-pass"), finding("F2", "silent-pass", other));
  assert.deepEqual(repair("F2").premiseCheck.repeated, ["silent-pass"], "the same code");
  rounds(finding("F1", "other"), finding("F2", "other", other));
  assert.deepEqual(repair("F2"), { relatedFiles: [] }, "`other` names no shared cause");
  mkdirSync(value.stores.lessonsPath, { recursive: true });
  rounds(finding("F1", "silent-pass"), finding("F2", "silent-pass"));
  assert.match(repair("F2").lessonsStatus, /^unavailable: /);
  assert.ok(repair("F2").premiseCheck, "an unreadable lessons file does not hide it");
});

test("a lessons file of any size never stops intake, and a small one still grounds it", (t) => {
  const value = project(t, [byFile]);
  const seeded = () => inspectRepositoryIntelligence({ projectRoot: value.root, query: ["refund"], seedPaths: ["src/pay/refund.js"] });
  assert.deepEqual(projectGroundingPaths(value.root), ["openspec/lessons.md"]);
  assert.ok(seeded().readSet.some((row) => row.path === "openspec/lessons.md"));
  for (const size of [LESSONS_GROUNDING_BYTES + 1, 300 * 1024, 2 * 1024 * 1024]) {
    writeFileSync(value.stores.lessonsPath, `${TEMPLATE}${byFile}\n${"x".repeat(size)}`);
    assert.deepEqual(projectGroundingPaths(value.root), [], String(size));
    assert.equal(seeded().status, "ready", String(size));
  }
  assert.equal(repairLessons(value.stores, { workspace: value.root, files: [value.file("src/pay/refund.js")], repair: { change: "x" } }).lessons.length, 1,
    "a repair still finds its lesson in a large file");
});

test("the report suggests what to retire and never a lesson that is still needed", () => {
  const exists = (path) => path !== "src/gone.js";
  const row = (date, text, enforced = "judgment: y") => `| ${date} | ${text} | — | ${enforced} |`;
  const now = Date.parse("2026-12-23");
  const why = (rows, raised = []) => {
    const markdown = rows.join("\n");
    return retirableLessons(markdown, exists, lessonReport(markdown, exists, raised), now).map((entry) => [entry.date, entry.why]);
  };
  const few = [row("2026-12-05", "`security`: moved Files: `src/gone.js`"), row("2026-12-04", "`security`: half Files: `src/gone.js`, `src/a.js`"),
    row("2026-12-03", "`crap`: Add a test."), row("2026-12-01", "`crap`: add a test"), row("2026-01-01", "`lint`: old", "`quality:lint`")];
  assert.deepEqual(why(few), [["2026-12-05", "every file it names is gone"], ["2026-12-01", "a newer lesson says the same"]],
    "an old enforced lesson stays while there are few");
  const many = [...few, ...Array.from({ length: LESSONS_COMFORTABLE }, (_, index) => row("2026-12-02", `\`lint\`: case ${index}`))];
  assert.ok(why(many).some(([date, reason]) => date === "2026-01-01" && /a check has enforced it/.test(reason)));
  assert.equal(why(many, [{ code: "lint", id: "c", day: "2026-06-01" }]).some(([date]) => date === "2026-01-01"), false, "it came back since");
  const report = lessonReport(few.join("\n"), exists, []);
  assert.ok(lessonReportLines(report, retirableLessons(few.join("\n"), exists, report, now))
    .some((line) => /^- \[[0-9a-f]{8}\] can be retired: .* → cloop lessons retire [0-9a-f]{8} --reason/.test(line)));
});
