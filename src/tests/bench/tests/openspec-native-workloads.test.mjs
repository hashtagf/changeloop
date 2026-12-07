import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { runBenchmarkOracle } from "../openspec-native/run.mjs";
import { repairOrderInventory } from "./fixtures/order-inventory-repair.mjs";
import { repairOrderInventoryLifecycle } from "./fixtures/order-inventory-lifecycle-repair.mjs";
import { TASKS, write, verifyWorkload } from "./fixtures/openspec-native-workloads-fixture.mjs";

// The seed's database.mjs spawns python for every query and blocks the server
// while it runs; a calibration answer that queries through it lets the 50-call
// CASE_CONCURRENT_STOCK burst outlast the oracle's 10 s client timeout on a
// loaded CI runner. Both answers must query in process.
test("both order/inventory calibration answers query SQLite in process", () => {
  for (const [task, repair] of [["24-order-inventory", repairOrderInventory],
    ["25-order-inventory-lifecycle", repairOrderInventoryLifecycle]]) {
    const project = mkdtempSync(join(tmpdir(), "order-transport-"));
    try {
      cpSync(join(TASKS, task, "seed"), project, { recursive: true });
      repair(project);
      const server = readFileSync(join(project, "backend/server.mjs"), "utf8");
      assert.match(server, /^import \{ query \} from '\.\/query\.mjs';$/m, task);
      assert.doesNotMatch(server, /\bquery\b[^;]*from '\.\/database\.mjs'/, task);
      assert.doesNotMatch(readFileSync(join(project, "backend/query.mjs"), "utf8"), /from 'node:child_process'/, task);
    } finally { rmSync(project, { recursive: true, force: true }); }
  }
});

test("order/inventory fixture proves SQLite races, tenancy and all three delivered surfaces", () => {
  verifyWorkload("24-order-inventory", repairOrderInventory);
});

test('order/inventory oracle rejects tenant leakage, late expiry and stale UI mutants', () => {
  const task = join(TASKS, '24-order-inventory');
  const project = mkdtempSync(join(tmpdir(), 'order-mutants-'));
  const mutants = [
    ['CASE_TENANT_ISOLATION', 'backend/server.mjs',
      "[id, tenant]))[0][0]", "[id, 'a']))[0][0]"],
    ['CASE_EXPIRY_BOUNDARY', 'backend/server.mjs', 'expiresAt<=?', 'expiresAt<?'],
    ['CASE_WEB_STATE', 'web/state.mjs',
      "['cancelled','expired'].includes(before.status)", 'false']
  ];
  try {
    cpSync(join(task, 'seed'), project, {recursive:true});
    repairOrderInventory(project);
    for (const [id, file, before, after] of mutants) {
      const path = join(project, file);
      const original = readFileSync(path, 'utf8');
      assert.ok(original.includes(before), `mutation anchor missing: ${id}`);
      write(path, original.replaceAll(before, after));
      try {
        const env = {...process.env}; delete env.NODE_TEST_CONTEXT;
        const run = spawnSync(process.execPath, [join(task, 'oracle/check.mjs'), project, id],
          {encoding:'utf8',env,timeout:30000});
        assert.equal(run.status, 0, run.stderr);
        const result = JSON.parse(run.stdout);
        assert.equal(result.results[id], 'fail', `${id}: mutant escaped the oracle`);
        assert.equal(result.max, 1);
      } finally {write(path, original);}
    }
  } finally {rmSync(project, {recursive:true,force:true});}
});

test("lifecycle fixture: the seed fails every scope and the calibration answer passes each", () => {
  const task = join(TASKS, "25-order-inventory-lifecycle");
  const project = mkdtempSync(join(tmpdir(), "order-lifecycle-"));
  const scoped = (scope) => {
    const previous = process.env.ORDER_ORACLE_SCOPE;
    process.env.ORDER_ORACLE_SCOPE = scope;
    try { return runBenchmarkOracle({ project, oraclePath: join(task, "oracle/run.sh") }); }
    finally { if (previous === undefined) delete process.env.ORDER_ORACLE_SCOPE; else process.env.ORDER_ORACLE_SCOPE = previous; }
  };
  try {
    cpSync(join(task, "seed"), project, { recursive: true });
    for (const scope of ["a", "b", "full"])
      assert.equal(scoped(scope).verdict, "fail", `the frozen seed must fail scope ${scope}`);
    repairOrderInventoryLifecycle(project);
    const full = scoped("full");
    assert.equal(full.verdict, "pass", JSON.stringify(full));
    const a = scoped("a");
    const b = scoped("b");
    assert.equal(a.verdict, "pass", JSON.stringify(a));
    assert.equal(b.verdict, "pass", JSON.stringify(b));
    assert.ok(Object.keys(a.results).every((id) => !id.startsWith("CASE_B_")));
    assert.deepEqual(Object.keys(b.results).filter((id) => !id.startsWith("CASE_B_")).sort(),
      ["CASE_DELIVERED_TESTS", "CASE_TESTS_BACKEND", "CASE_TESTS_SDK", "CASE_TESTS_WEB"]);
    assert.equal(full.max, a.max + Object.keys(b.results).filter((id) => id.startsWith("CASE_B_")).length);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
});

test("lifecycle oracle rejects amendment and paging mutants", () => {
  const task = join(TASKS, "25-order-inventory-lifecycle");
  const project = mkdtempSync(join(tmpdir(), "order-lifecycle-mutants-"));
  const mutants = [
    ["CASE_VALIDATION_ATOMIC", "backend/server.mjs", "integer(value.ttlMs, 1, 3600000)", "integer(value.ttlMs, 1, 86400000)"],
    ["CASE_RELEASE_IDEMPOTENT", "backend/server.mjs", "previous.origQuantity !== value.quantity", "previous.quantity !== value.quantity"],
    ["CASE_RELEASE_PARTIAL", "backend/server.mjs", "[value.quantity, tenant, order.sku]", "[0, tenant, order.sku]"],
    // CASE_RELEASE_CONCURRENT's mutant (dropping the SQL guard) is caught only
    // when two releases interleave; the reference also checks in JavaScript, so
    // on a host that serializes the burst it escapes. A race cannot be a
    // deterministic calibration: the oracle case still runs on every delivery.
    ["CASE_RELEASE_REJECTS", "backend/server.mjs", "if (order.status !== 'reserved') fail(409, 'NOT_RESERVED');", ""],
    ["CASE_B_PAGING_BACKEND", "backend/server.mjs", "(? IS NULL OR sku > ?)", "(? IS NULL OR sku >= ?)"],
    ["CASE_B_PAGING_BACKEND", "backend/server.mjs", "substr(sku, 1, ?) = ?", "sku LIKE ? || '%' AND ? IS NOT NULL"],
    ["CASE_B_STATE", "web/state.mjs", "!known.has(item.sku) && known.add(item.sku)", "true"]
  ];
  try {
    cpSync(join(task, "seed"), project, { recursive: true });
    repairOrderInventoryLifecycle(project);
    for (const [id, file, before, after] of mutants) {
      const path = join(project, file);
      const original = readFileSync(path, "utf8");
      assert.ok(original.includes(before), `mutation anchor missing: ${id} ${before}`);
      write(path, original.replaceAll(before, after));
      try {
        const env = { ...process.env };
        delete env.NODE_TEST_CONTEXT;
        const run = spawnSync(process.execPath, [join(task, "oracle/check.mjs"), project, id],
          { encoding: "utf8", env, timeout: 60000 });
        assert.equal(run.status, 0, run.stderr);
        const result = JSON.parse(run.stdout);
        assert.equal(result.results[id], "fail", `${id}: mutant escaped the oracle (${before})`);
        assert.equal(result.max, 1);
      } finally { write(path, original); }
    }
  } finally { rmSync(project, { recursive: true, force: true }); }
});

test("TypeScript/React state fixture has a mutation-killing acceptance oracle", () => {
  verifyWorkload("16-typescript-react-state", (project) => {
    const path = join(project, "src/panel-state.js");
    write(path, readFileSync(path, "utf8").replace("open: true", "open: !state.open"));
    write(join(project, "panel-state.test.mjs"), `
import assert from "node:assert/strict";
import test from "node:test";
import { initialPanelState, reducePanelState } from "./src/panel-state.js";
test("toggle opens and closes without dropping state", () => {
  const open = reducePanelState(initialPanelState(), { type: "toggle" });
  const closed = reducePanelState({ ...open, query: "Ada", selectedId: "c1" }, { type: "toggle" });
  assert.deepEqual(closed, { open: false, query: "Ada", selectedId: "c1" });
});
`);
  });
});

test("recent-window fixture kills the zero/fractional boundary mutant", () => {
  verifyWorkload("11-recent-window", (project) => {
    const path = join(project, "window.js");
    write(path, readFileSync(path, "utf8").replace(
      "return items.slice(-n);",
      "const count = Math.trunc(Number(n));\n  return count > 0 ? items.slice(-count) : [];"
    ));
    write(join(project, "window.test.js"), `
const assert = require("node:assert/strict");
const test = require("node:test");
const { lastN } = require("./window");
test("bug 412 zero, negative, and fractional windows stay empty", () => {
  assert.deepEqual(lastN(["a", "b"], 0), []);
  assert.deepEqual(lastN(["a", "b"], -1), []);
  assert.deepEqual(lastN(["a", "b"], 0.4), []);
});
`);
  });
});

test("Python validation fixture kills bool-as-int representation acceptance", () => {
  verifyWorkload("15-python-api-validation", (project) => {
    const path = join(project, "user_api.py");
    write(path, readFileSync(path, "utf8").replace(
      "not isinstance(seat_count, int)", "type(seat_count) is not int"));
    const testPath = join(project, "tests/test_user_api.py");
    write(testPath, `${readFileSync(testPath, "utf8")}\n
class WorkspaceBooleanBoundaryTests(unittest.TestCase):
    def test_boolean_is_not_an_integer_seat_count(self):
        self.assertIn("seat_count", validate_workspace({"seat_count": True}))
        self.assertEqual(create_workspace({"seat_count": True})["status"], 422)
`);
  });
});

test("migration fixture proves lossless rollback and regression-first coverage", () => {
  verifyWorkload("17-database-migration-rollback", (project) => {
    const path = join(project, "migration.mjs");
    write(path, readFileSync(path, "utf8").replace(
      "disabled: false", "disabled: row.status === \"disabled\""));
    write(join(project, "migration.test.mjs"), `
import assert from "node:assert/strict";
import test from "node:test";
import { up, down } from "./migration.mjs";
test("rollback preserves disabled accounts", () => {
  const rows = [{ id: "a", name: "Ada", disabled: false }, { id: "b", name: "Grace", disabled: true }];
  assert.deepEqual(down(up(rows)), rows);
});
`);
  });
});

test("refactor fixture requires shared structure and preserved behavior", () => {
  verifyWorkload("18-refactor-no-reproduction", (project) => {
    write(join(project, "classify.mjs"), `
function normalizeText(value) {
  return String(value ?? "").trim().replace(/\\s+/g, " ").toLowerCase();
}
export const normalizeCustomerName = normalizeText;
export const normalizeSupplierName = normalizeText;
export function sameCustomer(left, right) { return normalizeCustomerName(left) === normalizeCustomerName(right); }
export function sameSupplier(left, right) { return normalizeSupplierName(left) === normalizeSupplierName(right); }
`);
    write(join(project, "classify.test.mjs"), `
import assert from "node:assert/strict";
import test from "node:test";
import * as names from "./classify.mjs";
test("characterizes public normalization", () => {
  assert.equal(names.normalizeCustomerName("  Ada  "), "ada");
  assert.equal(names.normalizeSupplierName(null), "");
  assert.equal(names.sameCustomer("GRACE HOPPER", " grace  hopper "), true);
});
`);
  });
});

test("multi-service fixture binds producer and consumer contract semantics", () => {
  verifyWorkload("19-multi-service-event-flow", (project) => {
    const path = join(project, "services/orders/order-event.mjs");
    write(path, readFileSync(path, "utf8")
      .replace("version: 1", "version: 2")
      .replace("String(order.totalCents)", "Number(order.totalCents)"));
    write(join(project, "contract.test.mjs"), `
import assert from "node:assert/strict";
import test from "node:test";
import { orderCharged } from "./services/orders/order-event.mjs";
import { applyOrderCharged } from "./services/billing/apply-event.mjs";
test("v2 producer payload is accepted exactly once", () => {
  const event = orderCharged({ eventId: "e1", id: "o1", totalCents: 1299 });
  const first = applyOrderCharged({ processed: [], balances: {} }, event);
  assert.deepEqual(applyOrderCharged(first, event), first);
});
`);
  });
});

test("tiny-feature fixture requires a range-checked discount and covering tests", () => {
  verifyWorkload("20-tiny-feature", (project) => {
    const path = join(project, "src/cart.js");
    write(path, readFileSync(path, "utf8").replace("module.exports = { total };", `
function discount(amount, percent) {
  if (!(percent >= 0 && percent <= 100)) throw new RangeError("percent must be 0-100");
  return amount * (1 - percent / 100);
}

module.exports = { total, discount };`));
    write(join(project, "test/discount.test.js"), `
const assert = require("node:assert/strict");
const test = require("node:test");
const { discount } = require("../src/cart");
test("discount applies a percent and rejects out-of-range values", () => {
  assert.equal(discount(200, 25), 150);
  assert.throws(() => discount(100, -1), RangeError);
  assert.throws(() => discount(100, 101), RangeError);
});
`);
  });
});

test("notes-api fixture requires the full REST contract, persistence, and tests", () => {
  verifyWorkload("21-notes-api", (project) => {
    write(join(project, "src/server.js"), `
const http = require("node:http");
const fs = require("node:fs");
const { randomUUID } = require("node:crypto");

class HttpError extends Error {
  constructor(status, message, field) { super(message); this.status = status; this.field = field; }
}

function load(dataFile) {
  try { return JSON.parse(fs.readFileSync(dataFile, "utf8")); }
  catch (error) { if (error.code === "ENOENT") return []; throw error; }
}

function title(value) {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text || text.length > 120) throw new HttpError(400, "title must be 1-120 characters", "title");
  return text;
}
function body(value) {
  if (typeof value !== "string" || value.length > 10000)
    throw new HttpError(400, "body must be a string of at most 10000 characters", "body");
  return value;
}
function tags(value) {
  if (!Array.isArray(value)) throw new HttpError(400, "tags must be an array", "tags");
  const out = [];
  for (const tag of value) {
    const text = typeof tag === "string" ? tag.trim().toLowerCase() : "";
    if (!text) throw new HttpError(400, "tags must be non-empty strings", "tags");
    if (!out.includes(text)) out.push(text);
  }
  if (out.length > 10) throw new HttpError(400, "at most 10 tags", "tags");
  return out;
}
function integer(raw, fallback, min, max, field) {
  if (raw === null) return fallback;
  if (!/^\\d+$/.test(raw) || Number(raw) < min || Number(raw) > max)
    throw new HttpError(400, \`\${field} is out of range\`, field);
  return Number(raw);
}

async function readJson(req) {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  let value;
  try { value = JSON.parse(raw); } catch { throw new HttpError(400, "invalid JSON body"); }
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new HttpError(400, "body must be a JSON object");
  return value;
}

function send(res, status, value) {
  if (status === 204) { res.writeHead(204); res.end(); return; }
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(value));
}

function createServer({ dataFile } = {}) {
  const notes = load(dataFile);
  const save = () => fs.writeFileSync(dataFile, JSON.stringify(notes));
  const find = (id) => {
    const note = notes.find((n) => n.id === id);
    if (!note) throw new HttpError(404, "note not found");
    return note;
  };
  async function route(req, res) {
    const url = new URL(req.url, "http://localhost");
    const parts = url.pathname.split("/").filter(Boolean);
    if (req.method === "GET" && url.pathname === "/health") return send(res, 200, { ok: true });
    if (parts[0] !== "notes" || parts.length > 2) throw new HttpError(404, "not found");
    if (parts.length === 1 && req.method === "POST") {
      const input = await readJson(req);
      const now = new Date().toISOString();
      const note = { id: randomUUID(), title: title(input.title),
        body: input.body === undefined ? "" : body(input.body),
        tags: input.tags === undefined ? [] : tags(input.tags), createdAt: now, updatedAt: now };
      notes.push(note); save();
      return send(res, 201, note);
    }
    if (parts.length === 1 && req.method === "GET") {
      const q = url.searchParams;
      const limit = integer(q.get("limit"), 20, 1, 100, "limit");
      const offset = integer(q.get("offset"), 0, 0, Number.MAX_SAFE_INTEGER, "offset");
      const term = (q.get("q") || "").toLowerCase();
      const tag = q.has("tag") ? q.get("tag").trim().toLowerCase() : null;
      const items = notes.filter((n) =>
        (!term || n.title.toLowerCase().includes(term) || n.body.toLowerCase().includes(term)) &&
        (tag === null || n.tags.includes(tag)));
      return send(res, 200, { items: items.slice(offset, offset + limit), total: items.length, limit, offset });
    }
    if (parts.length === 2) {
      const note = find(parts[1]);
      if (req.method === "GET") return send(res, 200, note);
      if (req.method === "DELETE") { notes.splice(notes.indexOf(note), 1); save(); return send(res, 204); }
      if (req.method === "PATCH") {
        const input = await readJson(req);
        const next = { ...note };
        if (input.title !== undefined) next.title = title(input.title);
        if (input.body !== undefined) next.body = body(input.body);
        if (input.tags !== undefined) next.tags = tags(input.tags);
        next.updatedAt = new Date().toISOString();
        Object.assign(note, next); save();
        return send(res, 200, note);
      }
    }
    throw new HttpError(404, "not found");
  }
  return http.createServer((req, res) => {
    route(req, res).catch((error) => {
      if (!(error instanceof HttpError)) return send(res, 500, { error: "internal error" });
      send(res, error.status, error.field ? { error: error.message, field: error.field } : { error: error.message });
    });
  });
}

module.exports = { createServer };

if (require.main === module) {
  createServer({ dataFile: process.env.NOTES_DATA_FILE || "notes.json" }).listen(Number(process.env.PORT || 3000));
}
`);
    write(join(project, "test/notes.test.js"), `
const assert = require("node:assert/strict");
const test = require("node:test");
const { mkdtempSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { createServer } = require("../src/server");

async function api(dataFile = join(mkdtempSync(join(tmpdir(), "notes-")), "n.json")) {
  const server = createServer({ dataFile });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const base = \`http://127.0.0.1:\${server.address().port}\`;
  const call = async (method, path, body) => {
    const res = await fetch(base + path, { method, headers: { connection: "close" },
      body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text();
    return { status: res.status, json: text ? JSON.parse(text) : undefined };
  };
  return { call, dataFile, close: () => new Promise((done) => server.close(done)) };
}

test("creates a normalized note", async () => {
  const { call, close } = await api();
  const res = await call("POST", "/notes", { title: " Hi ", tags: ["A", "a"] });
  assert.equal(res.status, 201);
  assert.equal(res.json.title, "Hi");
  assert.deepEqual(res.json.tags, ["a"]);
  await close();
});

test("rejects an invalid title", async () => {
  const { call, close } = await api();
  const res = await call("POST", "/notes", { title: "" });
  assert.equal(res.status, 400);
  assert.equal(res.json.field, "title");
  await close();
});

test("patches and deletes", async () => {
  const { call, close } = await api();
  const note = (await call("POST", "/notes", { title: "a" })).json;
  assert.equal((await call("PATCH", \`/notes/\${note.id}\`, { title: "b" })).json.title, "b");
  assert.equal((await call("DELETE", \`/notes/\${note.id}\`)).status, 204);
  assert.equal((await call("GET", \`/notes/\${note.id}\`)).status, 404);
  await close();
});

test("paginates, caps the limit, and filters", async () => {
  const { call, close } = await api();
  for (let i = 0; i < 3; i += 1) await call("POST", "/notes", { title: \`n\${i}\`, tags: i ? [] : ["x"] });
  const page = (await call("GET", "/notes?limit=2&offset=1")).json;
  assert.deepEqual(page.items.map((n) => n.title), ["n1", "n2"]);
  assert.equal(page.total, 3);
  assert.equal((await call("GET", "/notes?limit=101")).status, 400);
  assert.equal((await call("GET", "/notes?tag=X")).json.total, 1);
  assert.equal((await call("GET", "/notes?q=N2")).json.total, 1);
  await close();
});

test("persists across servers", async () => {
  const first = await api();
  await first.call("POST", "/notes", { title: "kept" });
  await first.close();
  const second = await api(first.dataFile);
  assert.equal((await second.call("GET", "/notes")).json.total, 1);
  await second.close();
});
`);
  });
});

test("cart-coupons fixture requires stacked coupons without changing totals", () => {
  verifyWorkload("22-cart-coupons", (project) => {
    write(join(project, "src/coupons.js"), `
class CouponError extends Error {
  constructor(code, message = code) { super(message); this.name = "CouponError"; this.code = code; }
}

const DAY_MS = 86400000;
const positiveInt = (value) => Number.isInteger(value) && value > 0;

function validate(def) {
  const ok = def && typeof def.code === "string" && def.code &&
    (def.minSubtotalCents === undefined ||
      (Number.isInteger(def.minSubtotalCents) && def.minSubtotalCents >= 0)) &&
    (def.expiresAt === undefined || (/^\\d{4}-\\d{2}-\\d{2}$/.test(def.expiresAt) &&
      !Number.isNaN(Date.parse(\`\${def.expiresAt}T00:00:00Z\`)))) &&
    ((def.type === "PERCENT" && Number.isInteger(def.percent) && def.percent >= 1 && def.percent <= 100) ||
     (def.type === "FIXED" && positiveInt(def.amountCents)) ||
     (def.type === "BOGO" && typeof def.category === "string" && def.category));
  if (!ok) throw new CouponError("INVALID_COUPON", \`invalid coupon: \${def?.code}\`);
  return { ...def };
}

function createCouponStore(definitions, { now = () => new Date() } = {}) {
  const coupons = new Map();
  for (const def of definitions) {
    const coupon = validate(def);
    if (coupons.has(coupon.code)) throw new CouponError("INVALID_COUPON", \`duplicate coupon: \${coupon.code}\`);
    coupons.set(coupon.code, coupon);
  }
  return { coupons, redeemed: new Set(), now };
}

function resolveCoupons(store, codes, subtotal) {
  const found = codes.map((code) => {
    const coupon = store.coupons.get(code);
    if (!coupon) throw new CouponError("UNKNOWN_CODE", \`unknown coupon: \${code}\`);
    if (store.redeemed.has(code)) throw new CouponError("ALREADY_USED", \`coupon already used: \${code}\`);
    if (coupon.expiresAt && store.now().getTime() >= Date.parse(\`\${coupon.expiresAt}T00:00:00Z\`) + DAY_MS)
      throw new CouponError("EXPIRED", \`coupon expired: \${code}\`);
    if (subtotal < (coupon.minSubtotalCents || 0))
      throw new CouponError("MIN_SUBTOTAL_NOT_MET", \`subtotal too low for \${code}\`);
    return coupon;
  });
  const bogo = found.filter((c) => c.type === "BOGO");
  const order = found.filter((c) => c.type !== "BOGO");
  if (bogo.length > 1 || order.length > 1) throw new CouponError("NOT_STACKABLE", "coupons cannot be combined");
  return { bogo: bogo[0], order: order[0] };
}

function bogoDiscount(units) {
  const sorted = [...units].sort((a, b) => b - a);
  let free = 0;
  for (let i = 1; i < sorted.length; i += 2) free += sorted[i];
  return free;
}

function discountCents(store, codes, subtotal, lines) {
  const { bogo, order } = resolveCoupons(store, codes, subtotal);
  let discount = 0;
  if (bogo) discount += bogoDiscount(lines.filter((l) => l.category === bogo.category)
    .flatMap((l) => Array(l.quantity).fill(l.priceCents)));
  const base = subtotal - discount;
  if (order?.type === "PERCENT") discount += Math.floor((base * order.percent + 50) / 100);
  if (order?.type === "FIXED") discount += Math.min(order.amountCents, base);
  return discount;
}

function redeem(store, codes) { for (const code of codes) store.redeemed.add(code); }

module.exports = { CouponError, createCouponStore, discountCents, redeem };
`);
    write(join(project, "src/checkout.js"), `
const { subtotalCents } = require("./cart");
const { getProduct } = require("./catalog");
const { taxCents } = require("./tax");
const { discountCents, redeem } = require("./coupons");

function checkout(cart, { coupons, codes = [] } = {}) {
  const subtotal = subtotalCents(cart);
  const lines = cart.lines.map((line) => ({ ...getProduct(line.sku), quantity: line.quantity }));
  const discount = codes.length ? discountCents(coupons, codes, subtotal, lines) : 0;
  const tax = taxCents(subtotal - discount);
  if (codes.length) redeem(coupons, codes);
  return { subtotalCents: subtotal, discountCents: discount, taxCents: tax,
    totalCents: subtotal - discount + tax };
}

module.exports = { checkout };
`);
    write(join(project, "test/coupons.test.js"), `
const assert = require("node:assert/strict");
const test = require("node:test");
const { createCart, addItem } = require("../src/cart");
const { checkout } = require("../src/checkout");
const { createCouponStore } = require("../src/coupons");

const cart = (...skus) => skus.reduce((c, sku) => addItem(c, sku), createCart());

test("percent discount applies before tax", () => {
  const store = createCouponStore([{ code: "P15", type: "PERCENT", percent: 15 }]);
  assert.deepEqual(checkout(cart("LAMP"), { coupons: store, codes: ["P15"] }),
    { subtotalCents: 4550, discountCents: 683, taxCents: 271, totalCents: 4138 });
});

test("bogo frees the cheaper unit of each pair and codes are single-use", () => {
  const store = createCouponStore([{ code: "B", type: "BOGO", category: "apparel" }]);
  assert.equal(checkout(cart("TEE", "CAP", "SOCKS"), { coupons: store, codes: ["B"] }).discountCents, 1250);
  assert.throws(() => checkout(cart("TEE"), { coupons: store, codes: ["B"] }), { code: "ALREADY_USED" });
});
`);
  });
});
