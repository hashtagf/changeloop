import assert from "node:assert/strict";
import test from "node:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  assessPullRequest, createDeliveryStatus, deliveryReceiptStore, deliveryStatusNext, pullRequestCoordinates,
  receiptPullRequests, reviewExcerpt, unresolvedThreads
} from "../runtime/workflow/delivery/delivery-status.mjs";

const URL = "https://github.com/acme/shop/pull/42";
const HEAD = "a".repeat(40);
const openView = (fields = {}) => ({ state: "OPEN", isDraft: false, headRefOid: HEAD,
  reviewDecision: "APPROVED", ...fields });
const passing = [{ name: "test", bucket: "pass" }];
const thread = (fields = {}) => ({ isResolved: false, isOutdated: false, path: "src/cart.js", line: 7,
  comments: { nodes: [{ author: { login: "reviewer" }, body: "Handle the empty cart.", url: `${URL}#r1` }] },
  ...fields });

test("coordinates come only from a pull-request URL", () => {
  assert.deepEqual(pullRequestCoordinates(`${URL}/files`),
    { host: "github.com", owner: "acme", repository: "shop", slug: "acme/shop", number: 42 });
  assert.equal(pullRequestCoordinates("https://github.com/acme/shop/issues/42"), null);
  assert.equal(pullRequestCoordinates(""), null);
});

test("review text is a bounded excerpt and secret-looking text is redacted", () => {
  assert.equal(reviewExcerpt("  a\n\n b "), "a b");
  assert.equal(reviewExcerpt("x".repeat(400)).length, 280);
  assert.match(reviewExcerpt("password: hunter2-real-value"), /redacted/);
});

test("unreadable threads stay unknown instead of becoming zero", () => {
  assert.equal(unresolvedThreads(undefined), null);
  assert.deepEqual(unresolvedThreads([thread({ isResolved: true })]), []);
  const [row] = unresolvedThreads([thread()]);
  assert.equal(row.path, "src/cart.js");
  assert.equal(row.author, "reviewer");
});

test("routes follow the provider's answer, worst problem first", () => {
  const route = (input) => assessPullRequest({ url: URL, delivered: [HEAD], view: openView(),
    checks: passing, threads: [], ...input }).route;
  assert.equal(route({ view: openView({ state: "MERGED" }) }), "merged");
  assert.equal(route({ view: openView({ state: "CLOSED" }) }), "decide-closed");
  assert.equal(route({ checks: [{ name: "test", bucket: "fail" }] }), "follow-up-change");
  assert.equal(route({ threads: [thread()] }), "follow-up-change");
  assert.equal(route({ view: openView({ reviewDecision: "CHANGES_REQUESTED" }) }), "follow-up-change");
  assert.equal(route({ checks: [{ name: "test", bucket: "pending" }] }), "wait-ci");
  assert.equal(route({ checks: null }), "wait-ci");
  assert.equal(route({ threads: null }), "wait-review");
  assert.equal(route({ view: openView({ isDraft: true }) }), "wait-review");
  assert.equal(route({ view: openView({ reviewDecision: "REVIEW_REQUIRED" }) }), "wait-review");
  assert.equal(route({}), "ready-to-merge");
  assert.equal(route({ mergeMode: "after-checks" }), "merge-via-deliver");
});

test("a head Deliver did not publish is flagged, and a failed check keeps its link", () => {
  const value = assessPullRequest({ url: URL, delivered: ["b".repeat(40)], view: openView(),
    checks: [{ name: "lint", bucket: "fail", link: "https://ci.example/1" }], threads: [] });
  assert.match(value.attention.join(" "), /not a commit Deliver published/);
  assert.deepEqual(value.checks.failedLinks, [{ name: "lint", link: "https://ci.example/1" }]);
});

test("the next step cites the pull request for a follow-up change and never merges", () => {
  const entries = [
    { url: URL, route: "ready-to-merge" },
    { url: "https://github.com/acme/api/pull/7", route: "follow-up-change" }
  ];
  const next = deliveryStatusNext("cart", entries);
  assert.equal(next.route, "follow-up-change");
  assert.equal(next.prompt, "Address the requested changes on https://github.com/acme/api/pull/7");
  assert.equal(deliveryStatusNext("cart", [{ url: URL, route: "ready-to-merge" }]).command, undefined);
  assert.equal(deliveryStatusNext("cart", [{ url: URL, route: "wait-ci" }]).checkCommand,
    "cloop deliver status cart");
  assert.equal(deliveryStatusNext("cart", []).route, "not-delivered");
});

test("single and multi-repository receipts both list their pull requests", () => {
  assert.deepEqual(receiptPullRequests({ commit: HEAD, pullRequest: { url: URL, headCommit: HEAD } })
    .map((row) => row.repositoryId), ["root"]);
  assert.deepEqual(receiptPullRequests({ multiRepository: true, repositories: {
    api: { commit: HEAD, pullRequest: { url: URL } } } }).map((row) => row.delivered), [[HEAD]]);
  assert.deepEqual(receiptPullRequests(null), []);
});

function fakeGh(answers) {
  const calls = [];
  const run = (executable, args) => {
    calls.push([executable, ...args]);
    assert.equal(executable, "gh");
    const key = args[0] === "api" ? "threads" : args[1];
    const answer = answers[key];
    if (answer instanceof Error) return { status: 1, stdout: "", stderr: answer.message };
    return { status: key === "checks" && answers.checksExit ? 8 : 0, stdout: JSON.stringify(answer), stderr: "" };
  };
  return { run, calls };
}

test("status reads the provider without any write command", () => {
  const { run, calls } = fakeGh({
    view: openView(), checks: [{ name: "test", bucket: "fail" }], checksExit: true,
    threads: { data: { repository: { pullRequest: { reviewThreads: { nodes: [thread()] } } } } }
  });
  const runtime = createDeliveryStatus({ run, root: "/repo",
    readReceipt: () => ({ commit: HEAD, pullRequest: { url: URL, headCommit: HEAD } }) });
  const value = runtime.status("cart");
  assert.equal(value.readOnly, true);
  assert.equal(value.pullRequests[0].route, "follow-up-change");
  assert.equal(value.pullRequests[0].review.unresolved.length, 1);
  assert.equal(value.next.prompt, `Address the requested changes on ${URL}`);
  const verbs = calls.map((call) => call.slice(1, 3).join(" "));
  assert.deepEqual(verbs, ["pr view", "pr checks", "api graphql"]);
  for (const call of calls)
    assert.doesNotMatch(call.join(" "), /\b(merge|comment|review --|close|edit|push)\b/);
});

test("an unavailable provider or disallowed host waits instead of passing", () => {
  const { run } = fakeGh({ view: new Error("HTTP 401") });
  const runtime = createDeliveryStatus({ run, root: "/repo",
    readReceipt: () => ({ commit: HEAD, pullRequest: { url: URL } }) });
  assert.equal(runtime.status("cart").next.route, "provider-unavailable");
  const enterprise = createDeliveryStatus({ run: () => assert.fail("no provider call"), root: "/repo",
    readReceipt: () => ({ commit: HEAD, pullRequest: { url: "https://git.corp.example/a/b/pull/1" } }) });
  assert.match(enterprise.status("cart").pullRequests[0].reason, /not allowed by delivery policy/);
  const none = createDeliveryStatus({ run: () => assert.fail("no provider call"), root: "/repo",
    readReceipt: () => null });
  assert.equal(none.status("cart").next.route, "not-delivered");
});

test("unreadable checks and threads never read as passing", () => {
  const { run } = fakeGh({ view: openView(), checks: new Error("boom"), threads: new Error("boom") });
  const runtime = createDeliveryStatus({ run, root: "/repo",
    readReceipt: () => ({ commit: HEAD, pullRequest: { url: URL } }),
    policy: () => ({ deliver: { merge: "after-checks" } }) });
  const [entry] = runtime.status("cart").pullRequests;
  assert.equal(entry.route, "wait-ci");
  assert.equal(entry.checks, null);
  assert.equal(entry.review.unresolved, null);
});

test("the receipt store reads only verified receipts and collects follow-up heads", (t) => {
  const store = mkdtempSync(join(tmpdir(), "delivery-status-"));
  t.after(() => rmSync(store, { recursive: true, force: true }));
  const write = (id, receipt) => {
    mkdirSync(join(store, id), { recursive: true });
    writeFileSync(join(store, id, "receipt.json"), typeof receipt === "string" ? receipt : JSON.stringify(receipt));
  };
  write("cart", { version: 1, changeId: "cart", commit: HEAD, pullRequest: { url: URL } });
  write("cart-fix", { version: 1, changeId: "cart-fix", commit: "c".repeat(40), pullRequest: { url: `${URL}/files` } });
  write("other", { version: 1, changeId: "wrong-id", commit: "d".repeat(40), pullRequest: { url: URL } });
  write("broken", "{not json");
  const { readReceipt, followUpHeads } = deliveryReceiptStore(store);
  assert.equal(readReceipt("cart").commit, HEAD);
  assert.equal(readReceipt("other"), null);
  assert.equal(readReceipt("broken"), null);
  assert.equal(readReceipt("missing"), null);
  assert.deepEqual(followUpHeads(URL).sort(), [HEAD, "c".repeat(40)].sort());
  assert.deepEqual(deliveryReceiptStore(join(store, "absent")).followUpHeads(URL), []);
});
