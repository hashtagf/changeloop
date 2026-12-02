// One consumer project that opts into nothing new: no REVIEW.md Risk levels
// table and a draft without any requirement-completeness field. The scenario
// is run through the real CLI (`start`, `package`) against any source checkout,
// so the same code can produce the 0f2d06f9 golden values and the current ones.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { installConsumer } from "./installed-consumer.mjs";

const DRAFT = {
  version: 5, intent: "Calc exports subtract that returns a minus b",
  requirements: [{ description: "The calc module SHALL export subtract(a, b) returning a minus b",
    scenarios: [{ when: "subtract(5, 3) is called", then: "it returns 2" }] }],
  tasks: [{ outcome: "Add subtract with a test", verify: "node --test", paths: ["src/**", "test/**"] }]
};

const sha = (text) => createHash("sha256").update(text).digest("hex");
const canonical = (value) => Array.isArray(value) ? value.map(canonical)
  : value && typeof value === "object"
    ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])])) : value;
const stable = (value) => sha(JSON.stringify(canonical(value)));
// Dates and times change per run; nothing else is normalized.
const undated = (text) => String(text).replace(/\d{4}-\d{2}-\d{2}(?:T[\d:.]+Z)?/g, "<date>");

function walk(directory, prefix = "") {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => entry.isDirectory()
    ? walk(join(directory, entry.name), `${prefix}${entry.name}/`) : [`${prefix}${entry.name}`]);
}

/** @param {{ sourceRoot?: string }} [options] */
export function runOptInScenario({ sourceRoot } = {}) {
  const temp = mkdtempSync(join(tmpdir(), "foundation-optin-"));
  try {
    const project = join(temp, "consumer");
    mkdirSync(project);
    installConsumer(project, sourceRoot ? { sourceRoot } : {});
    rmSync(join(project, "REVIEW.md"), { force: true });
    const folder = join(project, ".foundation/drafts/calc");
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, "change.json"), JSON.stringify(DRAFT));
    writeFileSync(join(folder, "proposal.md"), "## Why\n\nThe calculator cannot subtract.\n");
    const env = { ...process.env };
    for (const key of Object.keys(env)) if (/^(FOUNDATION_|CLAUDE_)/.test(key)) delete env[key];
    delete env.NODE_TEST_CONTEXT;
    const run = (...args) => spawnSync("node", [".claude/harness/foundation.mjs", ...args], { cwd: project, encoding: "utf8", env });
    const started = run("start", ".foundation/drafts/calc");
    const id = started.stdout.match(/^CREATED (\S+)/m)?.[1];
    if (!id) throw new Error(`start failed: ${started.stdout}${started.stderr}`);
    const packaged = run("package", id);
    const directory = join(project, "openspec/changes", id);
    const files = Object.fromEntries(walk(directory).sort().map((name) => [name, undated(readFileSync(join(directory, name), "utf8"))]));
    const state = JSON.parse(readFileSync(join(project, ".foundation/runtime", `${id}.json`), "utf8"));
    const claims = JSON.parse(files["evidence.yaml"]);
    const { declaredAt: _declaredAt, ...acceptance } = state.acceptance;
    // The inputs contractFingerprint hashes, read from the compiled change: the
    // function itself is internal to the runtime and not exposed by any command.
    const contractInputs = { intent: state.intent, impact: state.impact, coupling: state.coupling,
      reviewRequired: Boolean(state.reviewRequired), acceptance, claims: claims.claims, invariants: claims.invariants || [] };
    const reviewPolicyInputs = { required: Boolean(state.reviewRequired), tier: state.executionSurface?.reviewTier ?? null,
      securityTriggers: state.securityTriggers, capabilities: state.evidenceCapabilities };
    return { id, start: undated(started.stdout), package: undated(packaged.stdout), files,
      contractFingerprint: stable(contractInputs), reviewPolicyFingerprint: stable(reviewPolicyInputs) };
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

export const hashes = (scenario) => ({
  start: sha(scenario.start), package: sha(scenario.package),
  files: Object.fromEntries(Object.entries(scenario.files).map(([name, text]) => [name, sha(text)])),
  contractFingerprint: scenario.contractFingerprint, reviewPolicyFingerprint: scenario.reviewPolicyFingerprint
});
