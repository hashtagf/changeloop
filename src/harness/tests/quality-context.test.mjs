// EDIT/REPAIR envelopes carry `qualityContext`: what Prove will judge about
// the handed files (CRAP and coverage floor, baselined findings, enforced
// lessons, recurring review findings, layer and reference, risk level), cut to
// a byte budget with the failing rules first, and empty with a status when
// there is nothing to say or the build is too slow.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { envelopeContextFiles } from "../runtime/workflow/advance/advance-envelope.mjs";
import { QUALITY_CONTEXT_BYTES, qualityContext, withQualityContext } from "../runtime/quality/quality-context.mjs";
import { recurringReviewFindings } from "../runtime/observability/lessons-runtime.mjs";

function project(t, files) {
  const root = mkdtempSync(join(tmpdir(), "quality-context-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), typeof text === "string" ? text : JSON.stringify(text));
  }
  return root;
}

const builtin = (adapter) => ({ kind: "builtin", adapter });
const CONFIG = {
  version: 1,
  policy: { version: 1, mode: "report", enforcement: "changed-code-ratchet", authority: "evidence-only",
    coverage: { unitChangedMinimum: 80, integrationChangedMinimum: 70 },
    complexity: { maximumChanged: 30 }, crap: { warning: 20, maximumNew: 30 }, findings: { fileSizeCeiling: 100 } },
  repositories: [{ id: "root", providers: {
    "file-size": builtin("file-size"), duplication: builtin("duplication"), "nesting-depth": builtin("nesting-depth"),
    "module-boundaries": { kind: "builtin", adapter: "module-boundaries",
      layers: { template: "hexagonal", module: "src/modules/*" } }
  } }]
};
const finding = (path, rule) => ({ path, rule, message: "x" });
const baseline = (findings) => ({ protocol: "foundation-findings-v1", findings });
const SRC = "src/modules/orders/application/place.go";
const BASE = {
  "quality/foundation-quality.json": CONFIG,
  [SRC]: "package application\n".repeat(95),
  "src/modules/orders/application/other.go": "package application\n",
  "quality/baselines/root/duplication-v1.json": baseline([finding(SRC, "duplication/block"), finding(SRC, "duplication/block")]),
  "quality/baselines/root/nesting-depth-v1.json": baseline([finding(SRC, "complexity/nesting")]),
  "quality/baselines/root/file-size-v1.json": baseline([]),
  ".foundation/quality/results/root/crap.json": { protocol: "foundation-crap-v1", functions: [
    { id: "application.Place", path: SRC, line: 12, crap: 31.5, coveragePercent: 60, coverageClass: "unit" },
    { id: "application.Tidy", path: SRC, line: 40, crap: 3, coveragePercent: 100, coverageClass: "unit" },
    { id: "application.Near", path: SRC, line: 50, crap: 24, coveragePercent: 90, coverageClass: "unit" }
  ] },
  "openspec/feature-map.json": { version: 1, domains: [{ id: "orders", name: "Orders", summary: "s",
    paths: ["src/modules/orders/**"], references: [{ pattern: "a use case", path: "src/modules/orders/application/other.go" }] }] },
  "openspec/lessons.md": "| Date | Lesson | Incident | Enforced by |\n|---|---|---|---|\n" +
    "| 2026-12-01 | orders: validate stock before charge | inc | `src/modules/orders/**` |\n",
  "REVIEW.md": "# Review\n\n## Risk levels\n\n| Level | Definition | Paths | Approval | Controls |\n|---|---|---|---|---|\n" +
    "| L4 High Risk | orders | `src/modules/orders/**` | expert | security review |\n"
};
const run = (root, extra = {}) => qualityContext({ workspace: root, root, files: [join(root, SRC)],
  recurring: recurringReviewFindings, ...extra });

test("a file of a feature with declared docs names those docs; a doc file itself does not", (t) => {
  const root = project(t, { [SRC]: "package application\n", "docs/orders.md": "# Orders\n",
    "openspec/feature-map.json": { version: 1, features: [{ id: "orders", name: "Orders", summary: "s",
      paths: ["src/modules/orders/**", "docs/orders.md"], docs: ["docs/orders.md"] }] } });
  const files = qualityContext({ workspace: root, root, files: [join(root, SRC), join(root, "docs/orders.md")] }).qualityContext.files;
  assert.deepEqual(files[SRC], ["feature docs to keep current: docs/orders.md"]);
  assert.equal(files["docs/orders.md"], undefined);
});

test("names every source for one file, failing rules first", (t) => {
  const root = project(t, BASE);
  const { qualityContext: value } = run(root);
  assert.equal(value.status, "built");
  assert.match(value.limits, /file<=100/);
  assert.match(value.limits, /crap max new 30/);
  const lines = value.files[SRC];
  assert.match(lines[0], /^crap: Place:12 crap 31\.5 .*coverage 60% \(unit floor 80%\) below floor/);
  assert.match(lines[1], /^file-size: 95 of 100 lines; near/);
  assert.ok(lines.some((line) => /^crap: Near:50/.test(line)), "near-maximum function listed");
  assert.ok(!lines.some((line) => /Tidy/.test(line)), "a healthy function is not listed");
  assert.ok(lines.some((line) => line === "baselined findings: duplication×2 nesting×1; new ones fail Prove"));
  assert.ok(lines.some((line) => line === "lesson (enforced by src/modules/orders/**): orders: validate stock before charge"));
  assert.ok(lines.some((line) => /layer application \(src\/modules\/orders\) may import application, port, domain.*orders reference: src\/modules\/orders\/application\/other\.go/.test(line)));
  assert.match(JSON.stringify(value.files["*"]), /risk: L4 High Risk/);
  const order = [...lines, ...value.files["*"]];
  assert.ok(order.findIndex((line) => /below floor/.test(line)) < order.findIndex((line) => /^lesson/.test(line)));
});

test("fits the byte budget and counts what it dropped, keeping failing lines", (t) => {
  const root = project(t, BASE);
  const { qualityContext: value } = run(root, { bytes: 700 });
  assert.ok(Buffer.byteLength(JSON.stringify(value)) <= 700);
  assert.ok(value.truncated > 0);
  assert.match(value.files[SRC][0], /below floor/);
  const full = run(root).qualityContext;
  assert.ok(Buffer.byteLength(JSON.stringify(full)) <= QUALITY_CONTEXT_BYTES);
});

test("a missing result is named, never read as clean", (t) => {
  const { ".foundation/quality/results/root/crap.json": _crap, ...rest } = BASE;
  const root = project(t, rest);
  const { qualityContext: value } = run(root);
  assert.ok(value.unavailable.includes("crap"));
  assert.ok(!value.files[SRC].some((line) => /^crap:/.test(line)));
});

test("a configured lane without a baseline is unavailable, not zero findings", (t) => {
  const { "quality/baselines/root/duplication-v1.json": _dup, ...rest } = BASE;
  const root = project(t, rest);
  assert.ok(run(root).qualityContext.unavailable.includes("duplication"));
});

test("no quality data, lessons, or risk table gives a status only", (t) => {
  const root = project(t, { "src/a.mjs": "export {};\n" });
  const value = qualityContext({ workspace: root, files: [join(root, "src/a.mjs")] });
  assert.deepEqual(value, { qualityContext: { status: "no-data" } });
  assert.deepEqual(qualityContext({ workspace: null, files: [] }), {});
  assert.deepEqual(qualityContext({ workspace: root, files: [join(root, "missing.mjs")] }),
    { qualityContext: { status: "no-existing-files" } });
});

test("files a task creates still get the project's limits", (t) => {
  const root = project(t, BASE);
  const { qualityContext: value } = qualityContext({ workspace: root, root, files: [join(root, "src/new.go")] });
  assert.equal(value.status, "built");
  assert.match(value.limits, /file<=100/);
  assert.deepEqual(Object.keys(value.files), []);
});

test("a build slower than the budget is empty with its status", (t) => {
  const root = project(t, BASE);
  let now = 0;
  const value = run(root, { clock: () => (now += 400) });
  assert.deepEqual(value, { qualityContext: { status: "skipped-budget" } });
});

test("recurring review findings drop codes priorFailures already shows", (t) => {
  const review = (code) => ({ resultStatus: "fail", findings: [{ severity: "major", path: SRC, code, message: `m ${code}` }] });
  const files = { ...BASE };
  for (const id of ["c1", "c2"]) {
    files[`.foundation/evidence/${id}/review-attempts/a1.json`] = review("silent-pass");
    files[`.foundation/evidence/${id}/review-attempts/a2.json`] = review("scope-drift");
    files[`.foundation/logs/${id}/operations.jsonl`] = "";
    files[`.foundation/runtime/${id}.json`] = { id, status: "archived" };
  }
  const root = project(t, files);
  const text = (value) => (value.files[SRC] || []).filter((line) => /^recurring/.test(line)).join("\n");
  const all = text(run(root).qualityContext);
  const deduped = text(run(root, { priorFailures: [{ code: "silent-pass" }] }).qualityContext);
  assert.match(all, /silent-pass/);
  assert.match(all, /scope-drift/);
  assert.ok(!/silent-pass/.test(deduped), "a code priorFailures names is not repeated");
  assert.match(deduped, /scope-drift/);
});

test("withQualityContext merges beside related and passes priorFailures through", (t) => {
  const root = project(t, BASE);
  const related = () => ({ relatedFiles: [], priorFailures: [{ code: "x" }] });
  const value = withQualityContext(related, { root })({ workspace: root, files: [join(root, SRC)] });
  assert.deepEqual(value.relatedFiles, []);
  assert.equal(value.qualityContext.status, "built");
});

test("hot path: a large result file stays within the time budget", (t) => {
  const functions = Array.from({ length: 20000 }, (_, i) => ({ id: `f${i}`, path: `src/f${i}.go`, crap: 1, coveragePercent: 100, coverageClass: "unit" }));
  const root = project(t, { ...BASE, ".foundation/quality/results/root/crap.json": { functions } });
  const started = performance.now();
  assert.equal(run(root).qualityContext.status, "built");
  assert.ok(performance.now() - started < 300);
});

test("the EDIT envelope carries qualityContext for its existing task files only", (t) => {
  const root = project(t, { ...BASE, "openspec/changes/c/proposal.md": "# c\n" });
  const value = envelopeContextFiles({
    packetDir: join(root, "openspec", "changes", "c"), state: { workspace: { path: root, mode: "copy" } },
    tasks: [{ id: "T001", allowedPaths: [SRC, "src/modules/orders/application/new.go"] }],
    related: withQualityContext(() => ({}), { root })
  });
  assert.deepEqual(Object.keys(value.qualityContext.files).filter((key) => key !== "*"), [SRC]);
  assert.equal("qualityContext" in envelopeContextFiles({ packetDir: join(root, "openspec", "changes", "c") }), false);
});

test("without an injected recurring reader there are no recurring lines and nothing unavailable", (t) => {
  const root = project(t, BASE);
  const { qualityContext: value } = run(root, { recurring: null });
  assert.ok(!(value.unavailable || []).includes("recurring"));
  assert.ok(!Object.values(value.files).flat().some((line) => /^recurring/.test(line)));
});
