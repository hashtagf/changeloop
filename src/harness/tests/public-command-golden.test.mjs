import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const fixture = JSON.parse(readFileSync(resolve(root,
  "src/harness/fixtures/public-command-contract-v1.json"), "utf8"));
const registry = JSON.parse(readFileSync(resolve(root,
  "src/harness/commands.json"), "utf8"));

// The source checkout is not a Change Loop project; the CLI runs from this
// checkout's cli.sh inside a minimal project.
const project = mkdtempSync(resolve(tmpdir(), "foundation-golden-"));
process.on("exit", () => rmSync(project, { recursive: true, force: true }));
mkdirSync(resolve(project, "openspec"), { recursive: true });
mkdirSync(resolve(project, ".claude"), { recursive: true });
writeFileSync(resolve(project, "openspec", "config.yaml"), "schema: spec-driven\n");
// The project's installed runtime is this checkout's, so cli.sh runs the code under test.
symlinkSync(resolve(root, "src", "harness"), resolve(project, ".claude", "harness"));
const cli = resolve(root, "cli.sh");
const inProject = { cwd: project, encoding: /** @type {const} */ ("utf8"),
  env: { ...process.env, CLAUDE_FOUNDATION_PROJECT: project } };

function digest(value) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function publicCliRows() {
  return registry.commands.filter((row) => row.audience !== "internal")
    .map(({ name, usage, audience, kind, idempotent, deprecated = false }) => ({
      name, usage, audience, kind, idempotent, deprecated
    }));
}

test("golden fixture freezes every public host and CLI command contract", () => {
  assert.equal(fixture.protocol, "foundation-public-command-golden-v1");
  const described = JSON.parse(execFileSync("bash", [cli, "describe", "--json"], inProject));
  const hostRows = described.filter((row) => row.surface === "host-command");
  const cliRows = publicCliRows();
  assert.equal(hostRows.length, fixture.hostCommands.count);
  assert.equal(cliRows.length, fixture.cliCommands.count);
  assert.equal(digest(hostRows), fixture.hostCommands.sha256);
  assert.equal(digest(cliRows), fixture.cliCommands.sha256);
});

test("the frozen public surface includes the read-only cross-change rollups", () => {
  const rows = publicCliRows();
  assert.equal(rows.length, 78);
  for (const name of ["outcomes", "lessons", "features", "context", "product status", "package", "quality readiness", "deliver status"])
    assert.deepEqual(rows.filter((row) => row.name === name).map(({ kind, idempotent }) =>
      ({ kind, idempotent })), [{ kind: "read", idempotent: true }], name);
  for (const name of ["lessons add", "lessons retire"])
    assert.deepEqual(rows.filter((row) => row.name === name).map(({ kind, audience }) =>
      ({ kind, audience })), [{ kind: "write", audience: "agent" }], name);
  assert.deepEqual(rows.filter((row) => row.name === "preview").map(({ kind }) => kind), ["write"]);
  assert.deepEqual(rows.filter((row) => row.name === "spec-review").map(({ kind, audience }) =>
    ({ kind, audience })), [{ kind: "write", audience: "agent" }]);
  assert.deepEqual(rows.filter((row) => row.name === "spec-drift").map(({ kind, audience }) =>
    ({ kind, audience })), [{ kind: "write", audience: "agent" }]);
});

test("runtime routes never name an internal primitive that advance performs", () => {
  // `sandbox inspect` (preserved-sandbox inspection) and `proof audit` (an
  // archived change's retained evidence) are read-only diagnostics with no
  // `advance` equivalent; every other internal command is reached through
  // `advance`, so no emitted route may name it.
  const diagnostic = new Set(["sandbox inspect", "proof audit"]);
  const internal = registry.commands.filter((row) => row.audience === "internal" &&
    !diagnostic.has(row.name)).map((row) => row.name);
  assert.ok(internal.includes("proof run") && internal.includes("evidence init"));
  const walk = (directory) => readdirSync(directory, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(resolve(directory, entry.name))
      : entry.name.endsWith(".mjs") ? [resolve(directory, entry.name)] : []);
  const offenders = [];
  for (const file of walk(resolve(root, "src/harness/runtime"))) {
    const source = readFileSync(file, "utf8");
    for (const name of internal)
      if (new RegExp(`cloop ${name}\\b`).test(source))
        offenders.push(`${file.slice(root.length + 1)}: ${name}`);
  }
  assert.deepEqual(offenders, []);
});

test("describe lists only public commands but still describes an internal one by name", () => {
  const run = (...args) => execFileSync("bash", [cli, "describe", ...args], inProject);
  const listed = JSON.parse(run("--json")).filter((row) => !row.surface).map((row) => row.name);
  assert.deepEqual(listed.sort(), publicCliRows().map((row) => row.name).sort());
  assert.equal(JSON.parse(run("proof run", "--json")).audience, "internal");
});

test("every frozen public command retains a successful non-mutating help route", () => {
  for (const row of publicCliRows()) {
    const result = spawnSync("bash", [cli, ...row.name.split(" "), "--help"], inProject);
    assert.equal(result.status, 0, `${row.name}: ${result.stderr || result.stdout}`);
    assert.ok(result.stdout.trim(), `${row.name}: empty help response`);
  }
});

test("change amend --template prints the amendment template without a change", () => {
  const run = (...args) => spawnSync("bash", [cli, "change", "amend", ...args], inProject);
  const result = run("--template");
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout).verifyOnly.updateTasks,
    [{ key: "<existing-task-key>", verify: "<command>" }]);
  assert.notEqual(run("--template", "demo").status, 0);
  assert.match(run("demo").stderr, /change amend requires --template or <change> <amendment\.json>/);
});

test("golden corpus keeps durable coverage for public outcome categories", () => {
  assert.deepEqual(Object.keys(fixture.observableOutcomeCoverage).sort(), [
    "blockedDecision", "invalidFlags", "recoveryCommand", "resumableFailure",
    "stdoutStderrAndExitStatus", "successAndRuntimeFiles"
  ]);
  for (const path of Object.values(fixture.observableOutcomeCoverage))
    assert.equal(existsSync(resolve(root, path)), true, path);
});
