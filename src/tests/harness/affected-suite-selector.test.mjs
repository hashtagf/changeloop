import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  changedFiles, promotedSuites, selectAffectedSuites, suiteRunnerLabels
} from "../affected-suite-selector.mjs";

const labels = [
  "runtime syntax", "run-all process control", "composition-root wiring",
  "architecture boundaries", "single-source tables", "dashboard contracts",
  "configured reviewer adapters", "feedback review",
  "bounded review repair closure", "external operation handoff",
  "harness contracts (evidence recovery)",
  "harness contracts (evidence telemetry)",
  "harness contracts (evidence execution)",
  "harness contracts (evidence lifecycle)",
  "harness contracts (evidence review)",
  "harness contracts (evidence binding)",
  "harness contracts (evidence CI)",
  "harness contracts (evidence browser)",
  "harness contracts (evidence cache)",
  "harness contracts (evidence waiver)",
  "harness contracts (evidence service)", "proof loop end to end",
  "risk-tiered review contract", "review guard reconciliation",
  "land surface", "land surface mutation", "target drift mutation",
  "evidence binding mutation", "harness contracts (sandbox land)",
  "target drift", "spec sync land gate", "model drift land gate",
  "workspace surface"
];

test("printed CLI output sources promote the installer smoke; other edits do not", () => {
  const labels = ["installer smoke", "lint ratchet"];
  for (const file of ["src/harness/runtime/workflow/draft/semantic-draft-templates.mjs",
    "src/harness/runtime/workflow/draft/amendment-tasks.mjs", "src/harness/runtime/core/cli-router.mjs",
    "src/harness/runtime/workflow/change/change-materialize.mjs", "src/harness/commands.json", "cli.sh"])
    assert.deepEqual(promotedSuites([file], labels), ["installer smoke"], file);
  assert.deepEqual(promotedSuites(["README.md", "src/harness/runtime/workflow/draft/semantic-draft.mjs"], labels), []);
  assert.deepEqual(promotedSuites(["cli.sh"], ["lint ratchet"]), [], "an unregistered suite is never promoted");
});

test("every change selects the lint ratchet", () => {
  const known = [...labels, "lint ratchet", "lint rules"];
  for (const file of ["README.md", "dashboard/server.mjs", "src/harness/runtime/core/state-runtime.mjs"]) {
    const { selected, reasons } = selectAffectedSuites([file], known);
    assert.ok(selected.includes("lint ratchet"), file);
    assert.deepEqual(reasons.get("lint ratchet").slice(0, 1), ["always-on safety contract"], file);
  }
});

test("lint tooling and baseline edits select the lint rules suite", () => {
  const known = [...labels, "lint ratchet", "lint rules"];
  for (const file of [
    "scripts/lint/plugin.mjs", "scripts/lint/ratchet.mjs",
    "scripts/lint/test/rules.test.mjs", "quality/baselines/lint-ratchet-v1.json"
  ]) {
    assert.ok(selectAffectedSuites([file], known).selected.includes("lint rules"), file);
  }
  assert.equal(selectAffectedSuites(["README.md"], known).selected.includes("lint rules"), false);
});

test("skill and command edits select the skill contract suite; unrelated edits do not", () => {
  const known = [...labels, "skill contracts"];
  for (const file of [
    "src/skills/land/contract.json", "src/skills/build/SKILL.md",
    "src/commands/deliver.md", "scripts/lint/skill-contracts.mjs",
    "quality/baselines/skill-contracts-v1.json"
  ]) {
    assert.ok(selectAffectedSuites([file], known).selected.includes("skill contracts"), file);
  }
  assert.equal(selectAffectedSuites(["dashboard/server.mjs"], known).selected.includes("skill contracts"), false);
});

test("a runner that reads a changed file as text selects its suite; an import alone does not", () => {
  const registry = [
    'pin suite|node --test "$ROOT/src/harness/tests/pin.test.mjs"',
    'import suite|node --test "$ROOT/src/harness/tests/uses.test.mjs"',
    'gone suite|node --test "$ROOT/src/harness/tests/missing.test.mjs"'
  ].join("\n");
  const texts = {
    "src/harness/tests/pin.test.mjs":
      'const wiring = readFileSync(new URL("../runtime/composition/delivery-wiring.mjs", import.meta.url));\n',
    "src/harness/tests/uses.test.mjs":
      'import { compose } from "../runtime/composition/delivery-wiring.mjs";\nconst m = await import("../runtime/composition/delivery-wiring.mjs");\n'
  };
  const readText = (path) => {
    if (!(path in texts)) throw new Error(`ENOENT ${path}`);
    return texts[path];
  };
  const known = ["pin suite", "import suite", "gone suite"];
  const { selected, reasons } = selectAffectedSuites(
    ["src/harness/runtime/composition/delivery-wiring.mjs"], known, registry, { readText });
  assert.deepEqual(selected.filter((label) => known.includes(label)), ["pin suite"]);
  assert.match(reasons.get("pin suite").join(" "), /pin\.test\.mjs reads .*delivery-wiring\.mjs as text/);
  const without = selectAffectedSuites(["src/harness/runtime/composition/delivery-wiring.mjs"], known, registry);
  assert.deepEqual(without.selected, [], "no reader: rules and runners only");
});

test("a Pi adapter edit selects the Pi suites without the installer smoke; Pi install edits keep it", () => {
  const known = ["Pi host adapter", "installer smoke", "host capability matrix"];
  const adapter = selectAffectedSuites(["src/harness/adapters/pi-extension.mjs"], known).selected;
  assert.deepEqual(adapter.filter((label) => known.includes(label)).sort(), ["Pi host adapter", "host capability matrix"]);
  for (const file of ["src/harness/adapters/install-support.sh", "src/harness/adapters/install-pi.sh"])
    assert.ok(selectAffectedSuites([file], known).selected.includes("installer smoke"), file);
});

test("no changed files select no suites", () => {
  const { selected, reasons } = selectAffectedSuites([], labels);
  assert.deepEqual(selected, []);
  assert.equal(reasons.size, 0);
});

test("documentation edits select the documentation gate without unrelated suites", () => {
  const known = [...labels, "workflow documentation contracts", "user guidance contracts"];
  for (const file of [
    "README.md", "README.th.md", "AGENTS.md", "CLAUDE.md", "CONTRIBUTING.md",
    "WORKFLOW.md", "RELEASING.md", "src/tests/README.md",
    "src/harness/README.md", "src/harness/EVIDENCE.md",
    "src/harness/CONSUMER-QUALITY.md", "src/harness/lifecycle/change.md",
    "docs/reports/README.md",
    "website/docs/astro.config.mjs", "website/docs/src/content/docs/th/quickstart.md"
  ]) {
    const { selected } = selectAffectedSuites([file], known);
    assert.ok(selected.includes("workflow documentation contracts"), file);
    if (/^README(?:\.th)?\.md$/.test(file)) {
      assert.ok(selected.includes("user guidance contracts"), file);
    }
    assert.equal(selected.includes("dashboard contracts"), false, file);
    assert.equal(selected.includes("proof loop end to end"), false, file);
  }
  assert.equal(selectAffectedSuites(["dashboard/server.mjs"], known).selected
    .includes("workflow documentation contracts"), false);
});

test("deleted tracked files remain part of affected selection", () => {
  const root = mkdtempSync(join(tmpdir(), "foundation-affected-deletion-"));
  try {
    execFileSync("git", ["init", "-q"], { cwd: root });
    execFileSync("git", ["config", "user.email", "test@example.invalid"], { cwd: root });
    execFileSync("git", ["config", "user.name", "Foundation Test"], { cwd: root });
    const path = join(root, "deleted.mjs");
    writeFileSync(path, "export default true;\n");
    execFileSync("git", ["add", "deleted.mjs"], { cwd: root });
    execFileSync("git", ["commit", "-qm", "baseline"], { cwd: root });
    rmSync(path);
    assert.deepEqual(changedFiles(root), ["deleted.mjs"]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a reviewer adapter edit selects review dependencies, not unrelated UI", () => {
  const { selected } = selectAffectedSuites([
    "src/harness/runtime/evidence/configured-reviewer.mjs"
  ], labels);
  assert.ok(selected.includes("configured reviewer adapters"));
  assert.ok(selected.includes("feedback review"));
  assert.ok(selected.includes("bounded review repair closure"));
  assert.equal(selected.includes("dashboard contracts"), false);
});

test("state identity edits include proof, land, and mutation detectors", () => {
  const { selected } = selectAffectedSuites([
    "src/harness/runtime/core/state-runtime.mjs"
  ], labels);
  for (const expected of [
    "harness contracts (evidence lifecycle)", "land surface",
    "land surface mutation", "target drift mutation", "evidence binding mutation"
  ]) assert.ok(selected.includes(expected), expected);
});

test("cross-cutting protocol edits expand to the full supplied suite set", () => {
  const { selected } = selectAffectedSuites([
    "src/harness/protocol.json"
  ], labels);
  assert.deepEqual(new Set(selected), new Set(labels));
});

test("the registry selects a suite whose label differs from its runner", () => {
  const registry = [
    'actionable validation and telemetry|sh "$HERE/harness/run-actionable-validation-telemetry-tests.sh"',
    'proof service lifecycle|node "$HERE/harness/run-service-session-tests.mjs"'
  ].join("\n");
  const { selected, reasons } = selectAffectedSuites([
    "src/tests/harness/run-actionable-validation-telemetry-tests.sh"
  ], [...labels, "actionable validation and telemetry", "proof service lifecycle"], registry);
  assert.ok(selected.includes("actionable validation and telemetry"));
  assert.equal(selected.includes("proof service lifecycle"), false);
  assert.match(reasons.get("actionable validation and telemetry")[0], /registered runner/);
});

test("a shared registered runner selects every suite that invokes it", () => {
  const registry = [
    'harness contracts (sandbox land)|sh "$HERE/harness/run-harness-tests.sh" sandbox-land',
    'harness contracts (change policy)|sh "$HERE/harness/run-harness-tests.sh" change-policy',
    'configured reviewer adapters|node "$ROOT/src/harness/tests/configured-reviewer.test.mjs"'
  ].join("\n");
  const mapped = suiteRunnerLabels(registry);
  assert.deepEqual(mapped.get("src/tests/harness/run-harness-tests.sh"), [
    "harness contracts (sandbox land)", "harness contracts (change policy)"
  ]);
  assert.deepEqual(mapped.get("src/harness/tests/configured-reviewer.test.mjs"), [
    "configured reviewer adapters"
  ]);
});

test("domain matches do not suppress runner stem self-selection", () => {
  const selfLabel = "authority runtime regression";
  const { selected } = selectAffectedSuites([
    "src/tests/harness/run-authority-runtime-regression-tests.mjs"
  ], [...labels, selfLabel]);
  assert.ok(selected.includes(selfLabel));
});

test("workload and benchmark fixture edits select the sentinel that runs the workload suite", () => {
  const known = [...labels, "openspec native sentinel"];
  for (const file of [
    "src/tests/bench/tests/openspec-native-workloads.test.mjs",
    "src/tests/bench/tests/fixtures/order-inventory-repair.mjs",
    "src/tests/bench/tasks/24-order-inventory/oracle/run.sh",
    "src/tests/bench/openspec-native/sentinel.mjs"
  ]) {
    const { selected } = selectAffectedSuites([file], known);
    assert.ok(selected.includes("openspec native sentinel"), file);
  }
});

test("a cross-cutting edit selects the full gate, not the release-only sentinel", () => {
  const known = [...labels, "openspec native sentinel"];
  const releaseOnly = ["openspec native sentinel"];
  const crossCutting = selectAffectedSuites(["src/harness/protocol.json"], known, "",
    { releaseOnly }).selected;
  assert.deepEqual(crossCutting.sort(), [...labels].sort());
  const benchmark = selectAffectedSuites(["src/tests/bench/openspec-native/sentinel.mjs"],
    known, "", { releaseOnly }).selected;
  assert.ok(benchmark.includes("openspec native sentinel"));
});

// Almost every new command edits the composition root or the CLI router; they
// select the wiring and command-surface suites, not the whole default gate.
test("a composition-root or router edit selects the wiring suites, not every suite", () => {
  const wiring = ["command registry", "change loop seams", "harness reliability gaps", "blocking policy"];
  const known = [...labels, ...wiring];
  for (const file of ["src/harness/foundation.mjs", "src/harness/runtime/core/cli-router.mjs"]) {
    const { selected, reasons } = selectAffectedSuites([file], known);
    for (const label of ["composition-root wiring", ...wiring]) {
      assert.ok(selected.includes(label), `${file} selects ${label}`);
      assert.ok(reasons.get(label).includes(file), `${label} names ${file}`);
    }
    assert.equal(selected.includes("land surface mutation"), false, file);
    assert.equal(selected.includes("dashboard contracts"), false, file);
  }
  const withDomain = selectAffectedSuites(["src/harness/foundation.mjs",
    "src/harness/runtime/workflow/land/land-runtime.mjs"], known).selected;
  assert.ok(withDomain.includes("land surface"), "the wired domain still selects its suites");
});

// Prove's affected run (run-all --defer-cross-cutting) leaves the full set to
// the Land gate; a plain --affected run still expands to it.
test("a deferred cross-cutting edit selects wiring suites and what names it, not every suite", () => {
  const wiring = ["command registry", "change loop seams", "harness reliability gaps", "blocking policy"];
  const known = [...labels, ...wiring, "upgrade compatibility"];
  const registry = 'upgrade compatibility|sh "$HERE/harness/run-upgrade-compat-tests.sh"';
  const readText = (path) => path.endsWith("run-upgrade-compat-tests.sh") ? 'jq . "$ROOT/src/harness/protocol.json"' : "";
  const deferred = selectAffectedSuites(["src/harness/protocol.json"], known, registry,
    { readText, deferCrossCutting: true });
  for (const label of ["composition-root wiring", ...wiring, "upgrade compatibility"])
    assert.ok(deferred.selected.includes(label), label);
  assert.equal(deferred.selected.includes("land surface mutation"), false);
  assert.match(deferred.reasons.get("command registry")[0], /full suite runs before Land/);
  const expanded = selectAffectedSuites(["src/harness/protocol.json"], known, registry, { readText });
  assert.ok(expanded.selected.includes("land surface mutation"), "plain --affected still expands");
});

// A Prove round runs the affected selection instead of the default gate, so a
// cross-cutting edit must not add the slow tier (CI runs it on every push).
test("a cross-cutting edit leaves the slow tier out unless a rule names it", () => {
  const known = [...labels, "installer smoke", "harness coverage ratchet"];
  const slow = ["installer smoke", "harness coverage ratchet"];
  const crossCutting = selectAffectedSuites(["src/tests/lib/harness-fixture.sh"], known, "", { slow }).selected;
  assert.deepEqual(crossCutting.sort(), [...labels].sort());
  const owned = selectAffectedSuites(["src/tests/lib/harness-fixture.sh", "src/harness/adapters/install-pi.mjs"], known, "", { slow }).selected;
  assert.ok(owned.includes("installer smoke"), "a rule that names a slow suite still selects it");
  assert.equal(owned.includes("harness coverage ratchet"), false);
});
