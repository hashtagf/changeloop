// The CLI's commands and flags are its public API: removing one is a finding,
// adding one is not, and a repository without a registry at HEAD reports none.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { REGISTRY, cliCompatibilityFindings, repositoryCliFindings } from "../cli-compatibility.mjs";

const registry = (commands) => ({ version: 1, commands, runtimeCommands: [] });
const base = registry([{ name: "advance", usage: "advance <change> --through build|proven [--approve-spec]" },
  { name: "doctor", usage: "doctor [--json]" }]);

test("a removed command is a finding", () => {
  const rules = cliCompatibilityFindings(base, registry([base.commands[0]])).map((row) => row.rule);
  assert.deepEqual(rules, ["cli/removed-command/doctor"]);
});

test("a flag missing from a command's usage is a finding", () => {
  const rules = cliCompatibilityFindings(base, registry([{ name: "advance", usage: "advance <change> --through build|proven" },
    base.commands[1]])).map((row) => row.rule);
  assert.deepEqual(rules, ["cli/removed-flag/advance/--approve-spec"]);
});

test("a runtime command, listed as a bare name, is a finding when removed", () => {
  const withRuntime = { ...base, runtimeCommands: ["proof-run", "describe"] };
  const rules = cliCompatibilityFindings(withRuntime, { ...base, runtimeCommands: ["describe"] }).map((row) => row.rule);
  assert.deepEqual(rules, ["cli/removed-command/proof-run"]);
  assert.deepEqual(cliCompatibilityFindings(withRuntime, withRuntime), []);
});

test("a bare runtime entry never erases a same-named CLI command's flags", () => {
  const both = { ...base, runtimeCommands: ["advance"] };
  const dropped = { ...both, commands: [{ name: "advance", usage: "advance <change> --through build|proven" }, base.commands[1]] };
  assert.deepEqual(cliCompatibilityFindings(both, dropped).map((row) => row.rule), ["cli/removed-flag/advance/--approve-spec"]);
  const registry = JSON.parse(readFileSync(new URL("../../../.claude/harness/commands.json", import.meta.url), "utf8"));
  const advance = registry.commands.find((row) => row.name === "advance");
  assert.ok(registry.runtimeCommands.includes("advance") && /--approve-spec/.test(advance.usage), "the real registry has this shape");
  const real = { ...registry, commands: registry.commands.map((row) => row.name === "advance"
    ? { ...row, usage: row.usage.replace(/\s*\[?--approve-spec[^\]\s]*\]?/g, "") } : row) };
  assert.ok(cliCompatibilityFindings(registry, real).some((row) => row.rule === "cli/removed-flag/advance/--approve-spec"));
});

test("the repository's registry has runtime commands the lane reads", () => {
  const registry = JSON.parse(readFileSync(new URL("../../../.claude/harness/commands.json", import.meta.url), "utf8"));
  // A name only the runtime list holds (some names are both CLI and runtime commands).
  const cli = new Set(registry.commands.map((row) => row.name));
  const runtimeOnly = registry.runtimeCommands.find((name) => !cli.has(name));
  assert.ok(runtimeOnly, "the registry has a runtime-only command");
  const removed = { ...registry, runtimeCommands: registry.runtimeCommands.filter((name) => name !== runtimeOnly) };
  assert.deepEqual(cliCompatibilityFindings(registry, removed).map((row) => row.rule), [`cli/removed-command/${runtimeOnly}`]);
});

test("an added command or flag is not a finding", () => {
  assert.deepEqual(cliCompatibilityFindings(base, registry([...base.commands,
    { name: "outcomes", usage: "outcomes [--pretty]" }])), []);
});

test("without a registry at HEAD there is nothing to compare", (t) => {
  assert.deepEqual(cliCompatibilityFindings(null, base), []);
  const root = mkdtempSync(join(tmpdir(), "cli-compat-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(dirname(join(root, REGISTRY)), { recursive: true });
  writeFileSync(join(root, REGISTRY), JSON.stringify(base));
  assert.deepEqual(repositoryCliFindings(root), [], "not a git repository");
  execFileSync("git", ["init", "-q"], { cwd: root });
  assert.deepEqual(repositoryCliFindings(root), [], "no commit yet");
});

test("the working tree is compared with HEAD", (t) => {
  const root = mkdtempSync(join(tmpdir(), "cli-compat-git-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const git = (...args) => execFileSync("git", args, { cwd: root, stdio: "ignore" });
  git("init", "-q"); git("config", "user.email", "t@example.invalid"); git("config", "user.name", "T");
  mkdirSync(dirname(join(root, REGISTRY)), { recursive: true });
  writeFileSync(join(root, REGISTRY), JSON.stringify(base));
  git("add", "-A"); git("commit", "-qm", "base");
  writeFileSync(join(root, REGISTRY), JSON.stringify(registry([base.commands[0]])));
  assert.deepEqual(repositoryCliFindings(root).map((row) => row.rule), ["cli/removed-command/doctor"]);
});
