import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";

import { browserEvidencePrecheck, RUN_UNBOUND_BROWSER_ENV } from "../runtime/evidence/browser-evidence-precheck.mjs";
import { createProviderScheduler } from "../runtime/evidence/provider-scheduler.mjs";

const SPEC = (claim) => `import { test } from "@playwright/test";
test("saves", { annotation: { type: "claim", description: "${claim}" } }, async () => {});\n`;
const WRAPPED = { adapter: "playwright", command: ["npm", "run", "test:e2e"] };
const DIRECT = { adapter: "playwright", command: ["npx", "playwright", "test"] };

function project(t, files, { git = true } = {}) {
  const root = mkdtempSync(join(tmpdir(), "browser-precheck-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, content] of Object.entries({
    "package.json": JSON.stringify({ scripts: { "test:e2e": "playwright test", other: "node run.mjs" } }), ...files
  })) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  if (git) assert.equal(spawnSync("git", ["init", "-q"], { cwd: root }).status, 0);
  return root;
}
const check = (cwd, config, claims, env = {}) => browserEvidencePrecheck("browser", config, { claims, cwd, env });

test("a package script without a JSON report is refused before it runs, with the fix", (t) => {
  const cwd = project(t, { "playwright.config.ts": "export default { reporter: [['html'], ['list']] };\n",
    "e2e/a.spec.ts": SPEC("save-profile") });
  const outcome = check(cwd, WRAPPED, ["save-profile"]);
  assert.equal(outcome.status, "error");
  assert.match(outcome.detail, /^not run: .*prints no JSON report: set providers\.browser\.command to run Playwright directly/);
  assert.doesNotMatch(outcome.detail, /names claim/);
});

test("a claim no test source names is refused; the agreement that declares it does not count", (t) => {
  const cwd = project(t, { "e2e/a.spec.ts": SPEC("save-profile-twice"),
    "openspec/changes/x/evidence.json": JSON.stringify({ claims: ["save-profile"] }) });
  const outcome = check(cwd, DIRECT, ["save-profile", "save-profile-twice"]);
  assert.match(outcome.detail, /no test source names claim\(s\) save-profile: annotate/,
    "a longer claim id does not name the shorter one");
  assert.match(outcome.detail, new RegExp(`${RUN_UNBOUND_BROWSER_ENV}=1`));
  assert.equal(check(cwd, DIRECT, ["save-profile"], { [RUN_UNBOUND_BROWSER_ENV]: "1" }), null);
});

test("a run that can become evidence, or whose sources cannot be judged, starts as before", (t) => {
  const cwd = project(t, { "e2e/a.spec.ts": SPEC("save-profile") });
  assert.equal(check(cwd, DIRECT, ["save-profile"]), null);
  assert.equal(check(cwd, { ...WRAPPED, report: "out.json" }, ["save-profile"]), null);
  assert.equal(check(cwd, { ...WRAPPED, command: [...WRAPPED.command, "--", "--reporter=json"] }, ["save-profile"]), null);
  assert.equal(check(cwd, { ...WRAPPED, command: ["npm", "run", "other"] }, []), null, "an unknown runner is not judged");
  assert.equal(check(cwd, { adapter: "command", command: ["npm", "test"] }, ["absent"]), null);
  const configured = project(t, { "playwright.config.ts": "export default { reporter: 'json' };\n" });
  assert.equal(check(configured, WRAPPED, []), null);
  const elsewhere = project(t, { "src/app.ts": "export {};\n" });
  assert.equal(check(elsewhere, DIRECT, ["save-profile"]), null, "no Playwright test here, so absence proves nothing");
  const manifest = project(t, { "playwright.config.ts": 'import { defineConfig } from "@playwright/test";\n',
    "package.json": JSON.stringify({ devDependencies: { "@playwright/test": "1" } }), "run.sh": "save-profile\n" });
  assert.equal(check(manifest, DIRECT, ["save-profile"]), null, "a manifest or config does not show where the tests live");
  const plain = project(t, { "e2e/a.spec.ts": SPEC("other") }, { git: false });
  assert.equal(check(plain, DIRECT, ["save-profile"]), null, "sources that cannot be searched never stop a run");
});

test("projects that wire Playwright another way are never stopped by a guess", (t) => {
  const reporters = (config, script = "playwright test") => check(project(t, {
    "package.json": JSON.stringify({ scripts: { "test:e2e": script } }), "playwright.config.ts": config }), WRAPPED, []);
  for (const [why, config, script] of [
    ["a shared reporter variable", "export default defineConfig({ reporter: shared });"],
    ["a reporter condition", "export default defineConfig({ reporter: process.env.CI ? ci : 'list' });"],
    ["a reporter spread", "export default defineConfig({ reporter: [...shared, ['list']] });"],
    ["a spread after a written reporter", "export default defineConfig({ reporter: [['list'], ...shared] });"],
    ["options spread without a reporter", "export default defineConfig({ ...base, retries: 1 });"],
    ["a shared base config", "export default defineConfig(base, { retries: 1 });"],
    ["a re-exported config", "export default baseConfig;"],
    ["a config elsewhere", "export default defineConfig({});", "playwright test --config e2e/pw.config.ts"],
    ["a run in another directory", "export default defineConfig({});", "cd e2e && playwright test"]
  ]) assert.equal(reporters(config, script), null, why);
  assert.equal(reporters("export default defineConfig({ ...(ci ? { grep } : {}), reporter: [['html', { open: 'never' }], ['list']],\n" +
    "projects: [{ use: { ...devices['Desktop Chrome'] } }] });").status, "error", "plainly written reporters are readable");

  const built = (source) => check(project(t, { "e2e/a.spec.ts": `import { test } from "@playwright/test";\n${source}\n` }),
    DIRECT, ["save-profile"]);
  for (const source of [
    "const claim = (id) => ({ type: 'claim', description: id });",
    "for (const x of rows) test(x, { annotation: { type: 'claim', description: `save-${x}` } }, run);",
    "test('x', { annotation: { type: 'claim', description: 'save-' + kind } }, run);",
    "test.info().annotations.push({ description: ids[0], type: 'claim' });"
  ]) assert.equal(built(source), null, source);
  assert.equal(built("export const words = { 'claim': 'Claim ticket' };").status, "error", "a translation key is not a claim id");
  assert.equal(built("test('x', { annotation: [{ type: 'claim',\n  description: 'other' }] }, run);").status, "error",
    "ids written out in full are readable");
});

test("Prove reports the refusal without starting the provider, for every output it covers", async (t) => {
  const cwd = project(t, { "e2e/a.spec.ts": SPEC("save-profile") });
  const executed = [];
  const scheduler = (claims) => createProviderScheduler({
    requiredProviders: () => ["browser"], receiptValidity: () => ({ validity: "missing" }), providerConfig: () => DIRECT,
    commandExists: () => true, providerWorkspace: () => cwd, playwrightAvailability: () => ({}),
    evidence: () => ({}), providerCapability: (provider) => provider, adapterResources: () => [],
    resourcesConflict: () => false, providerClaims: (_id, output) => claims[output],
    executeAdapter: async (_id, provider) => { executed.push(provider); return { status: "pass" }; },
    log: () => {}, logError: () => {}, maxParallelProviders: () => 1, recordScheduler: () => {}, timestamp: Date.now
  });
  const node = { provider: "browser", config: DIRECT, dependsOn: [], covers: ["browser", "accessibility"] };
  const [refused] = await scheduler({ browser: ["save-profile"], accessibility: ["labels"] })
    .runExecutionDag("demo", [node], "run-1");
  assert.deepEqual(executed, []);
  assert.equal(refused.status, "error");
  assert.match(refused.detail, /claim\(s\) labels/);
  const [ran] = await scheduler({ browser: ["save-profile"], accessibility: [] }).runExecutionDag("demo", [node], "run-2");
  assert.equal(ran.status, "pass");
  assert.deepEqual(executed, ["browser"]);
});
