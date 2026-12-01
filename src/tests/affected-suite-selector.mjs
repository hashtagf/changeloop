import { execFileSync } from "node:child_process";
import { readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ALWAYS = [
  "runtime syntax",
  "run-all process control",
  "affected test selection",
  "composition-root wiring",
  "architecture boundaries",
  "single-source tables",
  "lint ratchet"
];

const EVIDENCE = [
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
  "harness contracts (evidence service)",
  "proof loop end to end",
  "bounded review repair closure"
];
const REVIEW = [
  "feedback review",
  "risk-tiered review contract",
  "configured reviewer adapters",
  "review guard reconciliation",
  "review history recovery",
  "bounded review repair closure"
];
const LAND = [
  "harness contracts (sandbox land)",
  "target drift",
  "land surface",
  "spec sync land gate",
  "model drift land gate"
];

const RULES = [
  // The installer smoke has no Pi case: an adapter edit runs the Pi suites only.
  [/pi-extension/, ["Pi host adapter", "host capability matrix"]],
  [/install-pi|adapters\/install-support|host-capabilities/, ["Pi host adapter", "installer smoke", "host capability matrix"]],
  [/^README(?:\.th)?\.md$/, ["user guidance contracts"]],
  [/^(?:(?:README(?:\.th)?|AGENTS|CLAUDE|CONTRIBUTING|WORKFLOW|RELEASING)\.md$|docs\/.*\.md$|website\/docs\/|src\/harness\/(?:README|EVIDENCE|CONSUMER-QUALITY)\.md$|src\/harness\/lifecycle\/[^/]+\.md$|src\/tests\/README\.md$)/,
    ["workflow documentation contracts"]],
  [/^dashboard\//, ["dashboard contracts"]],
  [/^scripts\/lint\/|^quality\/baselines\/lint-ratchet/, ["lint rules", "lint ratchet"]],
  [/^scripts\/quality\/coverage-ratchet|^quality\/baselines\/harness-coverage/, ["harness coverage ratchet"]],
  [/^src\/(?:skills|commands)\/|^scripts\/lint\/(?:skill-contracts|test\/(?:skill|lifecycle)-contracts)|^quality\/baselines\/skill-contracts/,
    ["skill contracts"]],
  // A case, its tooling, or an incident record that must keep an eval.
  [/^src\/tests\/evals\/|^openspec\/incidents\//, ["agent eval tooling", "agent evals"]],
  [/^src\/tests\/docs\//, ["workflow documentation contracts"]],
  [/^src\/tests\/interview\//, ["human interaction contracts"]],
  [/^src\/hooks\//, ["current hook contracts", "phase mutation guard"]],
  [/phase-guard-policy|shell-mutation-policy|exec-runtime|semantic-amendment|semantic-draft|semantic-intake|semantic-source-inventory|semantic-intake-intelligence|repository-intelligence|investigation-runtime|amendment-invalidation|selective-proof-plan|change-lifecycle/,
    ["lifecycle safety mutation"]],
  [/configured-reviewer|review-protocol|review-attempt-store/,
    REVIEW],
  [/handoff-runtime|handoff-policy/, ["external operation handoff", ...LAND]],
  [/authority-runtime|proof-advance|review-repair-closure/,
    [...REVIEW, "proof loop end to end"]],
  [/packet-runtime|packet-scaling|large-change-packet|agent-planning|runtime-environment/, [
    "packet scaling", "large change packets", "bounded review repair closure",
    "harness contracts (evidence review)"
  ]],
  [/repository-snapshot|state-runtime|workspace-surface|core\/git-ignore/, [
    ...EVIDENCE, ...LAND, "land surface mutation", "target drift mutation",
    "evidence binding mutation", "workspace surface", "git-ignored surface",
    "sandbox data-loss guards"
  ]],
  [/runtime\/evidence\/(?!configured-reviewer|review-protocol|review-attempt-store)/, [
    ...EVIDENCE, ...REVIEW, "land surface", "evidence binding mutation"
  ]],
  [/runtime\/workflow\/(?:land|apply|sandbox)/, [
    ...LAND, "change loop seams", "land surface mutation",
    "target drift mutation"
  ]],
  [/runtime\/workflow\/(?:change|security)|change-policy|change-validation/, [
    "harness contracts (change policy)", "change loop seams",
    "user guidance contracts", "harness contracts (evidence lifecycle)"
  ]],
  [/runtime\/observability\//, [
    "telemetry concurrency", "telemetry truth", "archive telemetry"
  ]],
  [/benchmark-runtime|test-discrimination|proof-execution-runtime|adapter-runtime|receipt-runtime|provider-catalog/,
    ["benchmark evidence"]],
  // The sentinel runs the workload suite itself; it has no registered runner row.
  [/^src\/tests\/bench\/(?:openspec-native\/|tasks\/|config\/|tests\/fixtures\/|tests\/openspec-native-workloads\.test\.mjs$)/,
    ["openspec native sentinel"]],
  [/outcomes-runtime|lessons-runtime|^src\/harness\/commands\.json$|^cli\.sh$/,
    ["outcomes and lessons"]],
  [/skill-routing|task-change/, ["skill routing", "advance lifecycle outcomes"]],
  [/runtime\/composition\//, [
    "composition-root wiring", "harness reliability gaps", "change loop seams"
  ]],
  [/^src\/settings\.json$|^src\/commands\/|^src\/harness\/AGENT\.md$|advance-runtime/,
    ["permission allowlist"]],
  [/evidence-contract|review-routing|change-lifecycle|install\.sh$|^foundation\.json$/,
    ["rapid fast path seam"]],
  // Real Go, Rust, Python, and Ruby consumers read these counters, providers, and installs.
  [/runner-summaries|test-provider-fallback|evidence-bootstrap|sandbox-setup|sandbox-repositories|validation\/dev-document|polyglot-lifecycle-seam/,
    ["polyglot lifecycle seam"]],
  // State a published release left behind is read by these upgrade paths.
  [/^install\.sh$|validation\/draft-version|workflow\/authority\.mjs$/,
    ["upgrade compatibility", "upgrade from 3.7.0", "upgrade from 3.7.0 (legacy review)"]],
  [/run-feedback-review-tests/, ["feedback review"]],
  [/run-land-surface-tests/, ["land surface"]],
  [/run-target-drift-tests/, ["target drift"]],
  [/run-reliability-gap-tests/, ["harness reliability gaps"]],
  [/run-changeloop-seam-tests/, ["change loop seams"]],
  [/configured-reviewer\.test/, ["configured reviewer adapters"]],
  [/handoff-policy\.test/, ["external operation handoff"]],
  [/proof-advance\.test/, ["bounded review repair closure"]],
  [/contracts\/evidence-proof|run-harness-tests/, EVIDENCE],
  [/advance-recovery|advance-runtime|lifecycle-reducer|lifecycle-outcome|convergent-gate|proof-readiness|proof-execution-runtime|land-runtime|lease-runtime|agent-dispatch|^WORKFLOW\.md$|^src\/harness\/lifecycle\/(?:prove|land)\.md$/,
    ["blocking policy"]],
  [/run-all\.sh|affected-suite-selector/, [
    "run-all process control", "affected test selection"
  ]]
];

// Slow-tier suites the default gate still runs when these files change: each
// is the only local check of what the edit alters, and CI once caught what the
// default gate could not (printed CLI output read by the installer smoke).
export const PROMOTED = [
  [/^src\/harness\/runtime\/(?:core\/cli-router|workflow\/draft\/(?:semantic-draft-templates|amendment-tasks)|workflow\/change\/change-materialize)\.mjs$|^src\/harness\/commands\.json$|^cli\.sh$/,
    ["installer smoke"]]
];

export function promotedSuites(files, suiteLabels) {
  const known = new Set(suiteLabels);
  const selected = new Set();
  for (const file of new Set(files))
    for (const [pattern, labels] of PROMOTED)
      if (pattern.test(file)) for (const label of labels) if (known.has(label)) selected.add(label);
  return [...selected].sort();
}

const CROSS_CUTTING = /^(?:src\/harness\/protocol\.json|src\/harness\/runtime\/(?:version\.mjs|core\/workspace-policy\.mjs)|src\/tests\/lib\/)/;

// The composition root and the CLI router change with almost every new
// command, so treating them as cross-cutting made each such Prove round run
// the whole default gate. They select the suites that check wiring and the
// command surface; the suites of the domains a change wires come from its
// other files, and the full suite still runs once before Land and before commit.
const COMPOSITION_ROOT = /^src\/harness\/(?:foundation\.mjs|runtime\/core\/cli-router\.mjs)$/;
const COMPOSITION = [
  "composition-root wiring",
  "command registry",
  "change loop seams",
  "harness reliability gaps",
  "blocking policy"
];

function addKnown(target, labels, known) {
  for (const label of labels) if (known.has(label)) target.add(label);
}

export function suiteRunnerLabels(registry = "") {
  const result = new Map();
  for (const row of String(registry).split("\n")) {
    const separator = row.indexOf("|");
    if (separator < 1) continue;
    const label = row.slice(0, separator).replace(/^!/, "");
    const command = row.slice(separator + 1);
    for (const match of command.matchAll(/\$(HERE|ROOT)\/([^"'\s]+\.(?:mjs|sh))/g)) {
      const file = match[1] === "HERE"
        ? `src/tests/${match[2]}` : match[2];
      const labels = result.get(file) || [];
      if (!labels.includes(label)) labels.push(label);
      result.set(file, labels);
    }
  }
  return result;
}

// A runner that reads a changed file as text (a wiring pin, a doc check)
// breaks when that file changes, yet no import or rule links them. The
// file's folder and name on a line that is not an import or export select
// the runner's suites; an unreadable runner is skipped.
const IMPORT_LINE = /^\s*(?:import|export)\b|\bfrom\s+["']|\bimport\(/;

function textReferences(changed, runnerLabels, readText) {
  const tails = changed.map((file) => [file, file.split("/").slice(-2).join("/")])
    .filter(([file, tail]) => tail.includes("/") && !runnerLabels.has(file));
  const found = [];
  if (!tails.length || !readText) return found;
  for (const [runner, labels] of runnerLabels) {
    let lines;
    try { lines = String(readText(runner)).split("\n").filter((line) => !IMPORT_LINE.test(line)); }
    catch { continue; }
    for (const [file, tail] of tails)
      if (lines.some((line) => line.includes(tail))) found.push({ file, runner, labels });
  }
  return found;
}

// `releaseOnly` names suites the full gate leaves out (run-all.sh RELEASE_ONLY)
// and `slow` the slow tier the default gate leaves out (run-all.sh SLOW). A
// cross-cutting edit selects the default gate, so it adds neither (CI runs the
// slow tier on every push); a rule or runner that names one still does.
// `deferCrossCutting` (Prove's affected run, run-all --defer-cross-cutting):
// a cross-cutting edit selects the always-on and wiring suites plus whatever
// its rules and text references name, and leaves the rest to the full suite
// that runs once before Land, instead of running that full suite every round.
export function selectAffectedSuites(files, suiteLabels, registry = "", { releaseOnly = [], slow = [], readText = null, deferCrossCutting = false } = {}) {
  const known = new Set(suiteLabels);
  const releaseOnlyLabels = new Set([...releaseOnly, ...slow]);
  const selected = new Set();
  const reasons = new Map();
  const runnerLabels = suiteRunnerLabels(registry);
  const changed = [...new Set(files)].sort();
  if (changed.length === 0) return { selected: [], reasons };
  addKnown(selected, ALWAYS, known);
  for (const label of selected) reasons.set(label, ["always-on safety contract"]);

  for (const file of changed) {
    for (const label of runnerLabels.get(file) || []) {
      if (!known.has(label)) continue;
      selected.add(label);
      reasons.set(label, [...(reasons.get(label) || []), `${file} is its registered runner`]);
    }
    if (CROSS_CUTTING.test(file) && deferCrossCutting) {
      for (const label of COMPOSITION) if (known.has(label)) {
        selected.add(label);
        reasons.set(label, [...(reasons.get(label) || []), `${file} is cross-cutting; the full suite runs before Land`]);
      }
    } else if (CROSS_CUTTING.test(file)) {
      for (const label of known) {
        if (releaseOnlyLabels.has(label)) continue;
        selected.add(label);
        const rows = reasons.get(label) || [];
        rows.push(`${file} is cross-cutting`);
        reasons.set(label, rows);
      }
      continue;
    }
    const rules = COMPOSITION_ROOT.test(file) ? [[COMPOSITION_ROOT, COMPOSITION], ...RULES] : RULES;
    for (const [pattern, labels] of rules) {
      if (!pattern.test(file)) continue;
      for (const label of labels) {
        if (!known.has(label)) continue;
        selected.add(label);
        const rows = reasons.get(label) || [];
        rows.push(file);
        reasons.set(label, rows);
      }
    }
    // A changed suite must always select itself even before a domain rule is
    // added. Match its runner basename against the label-normalized command
    // metadata supplied by run-all.
    if (file.startsWith("src/tests/")) {
      const stem = file.split("/").at(-1)
        .replace(/^run-/, "").replace(/-tests?(?:\.mjs|\.sh)$/, "")
        .replaceAll("-", " ");
      for (const label of known) if (label.includes(stem)) {
        selected.add(label);
        reasons.set(label, [...(reasons.get(label) || []), file]);
      }
    }
  }
  for (const { file, runner, labels } of textReferences(changed, runnerLabels, readText))
    for (const label of labels) {
      if (!known.has(label)) continue;
      selected.add(label);
      reasons.set(label, [...(reasons.get(label) || []), `${runner} reads ${file} as text`]);
    }
  return { selected: [...selected], reasons };
}

function gitLines(root, args) {
  try {
    return execFileSync("git", args, { cwd: root, encoding: "utf8" })
      .split("\n").map((row) => row.trim()).filter(Boolean);
  } catch { return []; }
}

export function changedFiles(root, base = null) {
  const tracked = base
    ? gitLines(root, ["diff", "--name-only", "--diff-filter=ACMRD", `${base}...HEAD`])
    : [];
  return [...new Set([
    ...tracked,
    ...gitLines(root, ["diff", "--name-only", "--diff-filter=ACMRD", "HEAD"]),
    ...gitLines(root, ["ls-files", "--others", "--exclude-standard"])
  ])];
}

// Compare real paths: invoked through a symlinked directory (macOS /tmp),
// argv[1] and import.meta.url name the same file differently.
const invokedDirectly = (() => {
  try { return realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1] || ""); }
  catch { return false; }
})();
if (invokedDirectly) {
  const root = process.argv[2];
  const labels = String(process.env.FOUNDATION_SUITE_LABELS || "")
    .split("\n").filter(Boolean);
  const files = Object.hasOwn(process.env, "FOUNDATION_CHANGED_FILES")
    ? process.env.FOUNDATION_CHANGED_FILES.split("\n").filter(Boolean)
    : changedFiles(root, process.env.FOUNDATION_TEST_BASE || null);
  if (process.argv[3] === "--promoted") {
    for (const label of promotedSuites(files, labels)) console.log(label);
    process.exit(0);
  }
  const result = selectAffectedSuites(files, labels,
    process.env.FOUNDATION_SUITE_REGISTRY || "", {
      releaseOnly: String(process.env.FOUNDATION_RELEASE_ONLY_SUITES || "")
        .split("\n").filter(Boolean),
      slow: String(process.env.FOUNDATION_SLOW_SUITES || "").split("\n").filter(Boolean),
      deferCrossCutting: process.env.FOUNDATION_DEFER_CROSS_CUTTING === "1",
      readText: (path) => readFileSync(join(root, path), "utf8")
    });
  if (!files.length) console.error("affected tests: no changed files");
  else console.error(`affected tests: ${files.length} changed file(s) selected ${result.selected.length}/${labels.length} suite(s)`);
  for (const label of result.selected) console.log(label);
}
