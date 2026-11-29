// Shared SDKs: code outside the SDK must not import what it wraps.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { forbids, sharedSdkFindings } from "../runtime/quality/shared-sdk.mjs";
import { FINDINGS_ADAPTERS } from "../runtime/quality/findings-ratchet.mjs";

function project(t, files) {
  const root = mkdtempSync(join(tmpdir(), "shared-sdk-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), typeof text === "string" ? text : JSON.stringify(text));
  }
  return root;
}

const map = { version: 1, features: [], sdks: [
  { id: "payments", paths: ["packages/payments/**"], forbids: ["stripe"], reason: "every transfer needs an idempotency key" },
  { id: "db", paths: ["internal/store/**"], forbids: ["go.mongodb.org/mongo-driver"], reason: "handlers go through repositories" }] };

test("a call through the SDK is fine", (t) => {
  const root = project(t, { "src/checkout/pay.ts": "import { transfer } from '../../packages/payments';\n" });
  assert.deepEqual([...sharedSdkFindings(root, {}, { map })], []);
});

test("importing the wrapped package directly is a bypass that says why and what to use", (t) => {
  const root = project(t, { "src/checkout/pay.ts": "import Stripe from 'stripe';\n" });
  const findings = sharedSdkFindings(root, {}, { map });
  assert.deepEqual(findings.map((row) => [row.path, row.rule, row.line]), [["src/checkout/pay.ts", "sdk/bypass/payments", 1]]);
  assert.match(findings[0].message, /use the 'payments' SDK \(every transfer needs an idempotency key\)/);
});

test("the SDK itself may import what it wraps", (t) => {
  const root = project(t, { "packages/payments/client.ts": "import Stripe from 'stripe';\n" });
  assert.deepEqual([...sharedSdkFindings(root, {}, { map })], []);
});

test("a Go handler importing a sub-package of the forbidden driver is a bypass", (t) => {
  const root = project(t, { "internal/handler/x.go": "package handler\n\nimport (\n\t\"go.mongodb.org/mongo-driver/mongo\"\n)\n" });
  assert.deepEqual(sharedSdkFindings(root, {}, { map }).map((row) => [row.rule, row.line]), [["sdk/bypass/db", 4]]);
});

test("a forbidden name matches itself and its sub-paths in each language's separator only", () => {
  assert.ok(forbids("stripe", "stripe"));
  assert.ok(forbids("stripe/lib", "stripe"));
  assert.ok(forbids("com.stripe.Stripe", "com.stripe"));
  assert.ok(forbids("Stripe\\StripeClient", "Stripe"));
  assert.ok(!forbids("stripe-mock", "stripe"));
});

test("the lane reads the project's feature map", (t) => {
  const root = project(t, { "openspec/feature-map.json": map, "app/pay.py": "import stripe\n" });
  const result = FINDINGS_ADAPTERS["shared-sdk"].run({ repository: { id: "root", path: root }, provider: {} });
  assert.deepEqual(result.findings.map((row) => row.rule), ["sdk/bypass/payments"]);
});
