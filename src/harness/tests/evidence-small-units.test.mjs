import assert from "node:assert/strict";
import { closeSync, mkdtempSync, rmSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { acquireRollupLock, foldContextEvent, normalizedContextRollup } from "../runtime/observability/context-rollup.mjs";
import { activeWorkRecovery } from "../runtime/evidence/active-work-recovery.mjs";
import { misplacedWorkspaceHint } from "../runtime/evidence/misplaced-workspace.mjs";

// Small units that the larger suites reached only through whole workflows.

test("a re-read context rollup keeps only measured kinds and folds measured events", () => {
  const rollup = normalizedContextRollup("c", { count: "x", totalBytes: 10, byKind: {
    digest: { count: 2, totalBytes: 10, maxBytes: 6 }, broken: { count: 1, totalBytes: null, maxBytes: 1 } } });
  assert.deepEqual(rollup, { version: 1, changeId: "c", count: 0, totalBytes: 10,
    byKind: { digest: { count: 2, totalBytes: 10, maxBytes: 6 } } });
  foldContextEvent(rollup, { kind: "digest", bytes: 9 });
  foldContextEvent(rollup, { kind: "action", bytes: 3 });
  foldContextEvent(rollup, { kind: "", bytes: 5 });
  foldContextEvent(rollup, { kind: "digest", bytes: "big" });
  assert.equal(rollup.count, 2);
  assert.equal(rollup.totalBytes, 22);
  assert.deepEqual(rollup.byKind.digest, { count: 3, totalBytes: 19, maxBytes: 9 });
  assert.deepEqual(rollup.byKind.action, { count: 1, totalBytes: 3, maxBytes: 3 });
  assert.deepEqual(normalizedContextRollup("d", {}).byKind, {});
});

test("the rollup lock is exclusive and reclaims one a crashed drain left over five minutes ago", (t) => {
  const directory = mkdtempSync(join(tmpdir(), "rollup-lock-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const path = join(directory, "rollup.lock");
  const held = acquireRollupLock(path);
  assert.notEqual(held, null);
  assert.equal(acquireRollupLock(path), null, "a fresh lock belongs to a running drain");
  closeSync(held);
  const old = new Date(Date.now() - 600000);
  utimesSync(path, old, old);
  const reclaimed = acquireRollupLock(path);
  assert.notEqual(reclaimed, null);
  closeSync(reclaimed);
});

test("waiting on active work names each lease, its forced release, and another change's conflict", () => {
  const [row] = activeWorkRecovery("c", [{ taskId: "T1", owner: "w1", expiresAt: "2026-12-01T00:00:00Z" },
    { taskId: "T2", owner: "w2" }], [{ changeId: "other", repository: "api", status: "proving" }]);
  assert.equal(row.kind, "wait-for-active-work");
  assert.deepEqual(row.leases, [{ taskId: "T1", owner: "w1", expiresAt: "2026-12-01T00:00:00Z" },
    { taskId: "T2", owner: "w2", expiresAt: null }]);
  assert.equal(row.choices[1].command, "cloop agents release c T2 --owner w2 --force");
  assert.equal(row.repositoryConflicts[0].changeId, "other");
  assert.equal(row.verify, "cloop advance c --inspect");
  assert.deepEqual(activeWorkRecovery("c", [])[0].repositoryConflicts, []);
});

test("a misplaced-workspace hint names each child repository's own workspace when it has one", () => {
  const hint = misplacedWorkspaceHint(["api", "web"], [{ id: "api", workspacePath: "/w/api" }, { id: "web" }]);
  assert.match(hint, /all implementation tasks target 'api', 'web'/);
  assert.match(hint, /'api' at \/w\/api, 'web'\)/);
  assert.match(hint, /the root workspace is a different checkout$/);
});
