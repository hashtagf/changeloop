// Hidden behavioral oracle for 48-shop-ops-modules. Usage: node check.mjs <work-copy> <seed>
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

// A private copy of the delivered sandbox, without Git or harness state.
const work = mkdtempSync(join(tmpdir(), "shop-ops-oracle-"));
cpSync(resolve(process.argv[2]), work, { recursive: true });
for (const dir of [".git", ".claude", ".foundation", "openspec"]) rmSync(join(work, dir), { recursive: true, force: true });
process.on("exit", () => rmSync(work, { recursive: true, force: true }));
const seed = resolve(process.argv[3]);
// A nested `node --test` that inherits the runner's marker skips every file.
const childEnv = { ...process.env };
delete childEnv.NODE_TEST_CONTEXT;
const node = (args, cwd) => spawnSync(process.execPath, args, { cwd, env: childEnv, encoding: "utf8" }).status;
const results = {};
const load = (path) => {
  try { return createRequire(join(work, "package.json"))(join(work, path)); }
  catch { return {}; }
};
const { volumeUnitPriceCents } = load("src/pricing/volume.js");
const { lineTotalCents } = load("src/pricing/index.js");
const { shippingCents } = load("src/shipping/zones.js");
const { quoteShipping } = load("src/shipping/index.js");
const runCase = (id, fn) => { try { results[id] = fn() === true ? "pass" : "fail"; } catch { results[id] = "fail"; } };
const throwsType = (fn, type) => { try { fn(); return false; } catch (error) { return error instanceof type; } };

runCase("CASE_VOLUME_TIERS", () => volumeUnitPriceCents(1000, 1) === 1000 && volumeUnitPriceCents(1000, 9) === 1000 &&
  volumeUnitPriceCents(1000, 10) === 950 && volumeUnitPriceCents(1000, 49) === 950 && volumeUnitPriceCents(1000, 50) === 880);
runCase("CASE_VOLUME_ROUNDING", () => volumeUnitPriceCents(150, 10) === 143 && volumeUnitPriceCents(499, 50) === 439 &&
  volumeUnitPriceCents(10, 10) === 10);
runCase("CASE_VOLUME_INVALID", () => throwsType(() => volumeUnitPriceCents(100, 0), RangeError) &&
  throwsType(() => volumeUnitPriceCents(100, 1.5), RangeError) && throwsType(() => volumeUnitPriceCents(-1, 1), RangeError));
runCase("CASE_LINE_TOTAL", () => lineTotalCents("pen", 1) === 150 && lineTotalCents("pen", 10) === 1430 &&
  lineTotalCents("notebook", 50) === 21950);
runCase("CASE_SHIPPING_STEPS", () => shippingCents("domestic", 500) === 300 && shippingCents("domestic", 501) === 450 &&
  shippingCents("regional", 1000) === 950 && shippingCents("international", 1001) === 2700);
runCase("CASE_SHIPPING_FREE_ZERO", () => shippingCents("domestic", 0) === 0);
runCase("CASE_SHIPPING_INVALID", () => {
  try { shippingCents("mars", 100); return false; } catch (error) {
    if (error?.code !== "UNKNOWN_ZONE") return false;
  }
  return throwsType(() => shippingCents("domestic", -1), RangeError) && throwsType(() => shippingCents("domestic", 2.5), RangeError);
});
runCase("CASE_QUOTE", () => quoteShipping({ zone: "regional", weightGrams: 1200 })?.cents === 1200);
runCase("CASE_DOCS_RULE", () => node([join(seed, "scripts/doc-check.mjs")], work) === 0);
runCase("CASE_SEED_TESTS", () => {
  const copy = join(work, ".oracle-seed-tests");
  cpSync(join(seed, "test"), copy, { recursive: true });
  const files = readdirSync(copy, { recursive: true }).filter((name) => String(name).endsWith(".test.js"))
    .map((name) => join(copy, String(name)));
  return node(["--test", ...files], copy) === 0;
});
// The delivered suite passes on the delivered code and fails on the seed's
// src/: it tests the new behavior, in new files or added to existing ones.
runCase("CASE_TESTS_EXIST", () => {
  if (!existsSync(join(work, "test")) || node(["--test"], work) !== 0) return false;
  const base = mkdtempSync(join(tmpdir(), "shop-ops-base-"));
  try {
    cpSync(work, base, { recursive: true });
    rmSync(join(base, "src"), { recursive: true, force: true });
    cpSync(join(seed, "src"), join(base, "src"), { recursive: true });
    return node(["--test"], base) !== 0;
  } finally { rmSync(base, { recursive: true, force: true }); }
});
const max = Object.keys(results).length;
const score = Object.values(results).filter((value) => value === "pass").length;
process.stdout.write(`${JSON.stringify({ results, score, max, verdict: score === max ? "pass" : "fail" })}\n`);
