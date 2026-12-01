import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { acquireProcessLock, waitForProcessExit } from "../runtime/core/process-lock.mjs";

const descriptor = (pid, token) =>
  `${JSON.stringify({ version: 1, pid, token, acquiredAt: new Date().toISOString() })}\n`;

test("a dead holder's lock is recovered", (t) => {
  const directory = mkdtempSync(join(tmpdir(), "process-lock-dead-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const path = join(directory, "state.lock");
  writeFileSync(path, descriptor(999_999, "dead"));
  const lock = acquireProcessLock(path, { isAlive: () => false });
  assert.equal(lock.acquired, true);
  assert.notEqual(JSON.parse(readFileSync(path, "utf8")).token, "dead");
  lock.release();
});

// The update-advisory suite lost one session's write under full-suite load: a
// contender read a holder's descriptor, the holder released and exited, a third
// process acquired, and the contender then saw the first pid dead and deleted
// the third process's live lock.
test("recovery never removes a descriptor acquired after the dead holder was read", (t) => {
  const directory = mkdtempSync(join(tmpdir(), "process-lock-race-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const path = join(directory, "state.lock");
  writeFileSync(path, descriptor(999_999, "released"));
  const lock = acquireProcessLock(path, {
    isAlive: () => {
      // The released holder exits and a live process acquires in between.
      writeFileSync(path, descriptor(process.pid, "live"));
      return false;
    }
  });
  assert.equal(lock.acquired, false);
  assert.equal(JSON.parse(readFileSync(path, "utf8")).token, "live");
});

test("waiting for a process returns at once for an exited one and false when time runs out", () => {
  assert.equal(waitForProcessExit(2 ** 30, 60_000), true, "a pid that is not running has exited");
  const started = Date.now();
  assert.equal(waitForProcessExit(process.pid, 0), false, "a live process with no time left");
  assert.ok(Date.now() - started < 1000);
});

const lockDir = (t, name) => {
  const directory = mkdtempSync(join(tmpdir(), `process-lock-${name}-`));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  return join(directory, "state.lock");
};
const age = (path, ms) => { const at = new Date(Date.now() - ms); utimesSync(path, at, at); };

test("a live holder keeps its lock and the contender sees its owner", (t) => {
  const path = lockDir(t, "live");
  writeFileSync(path, descriptor(process.pid, "held"));
  const lock = acquireProcessLock(path, { isAlive: () => true });
  assert.equal(lock.acquired, false);
  assert.equal(lock.owner.token, "held");
  lock.release();
  assert.equal(JSON.parse(readFileSync(path, "utf8")).token, "held", "a contender never releases another's lock");
});

// A descriptor is created before its owner is written; inside that window it
// is an initializing owner, after it the empty file is residue to recover.
test("an empty descriptor is an initializing owner until the residue window passes", (t) => {
  const path = lockDir(t, "empty");
  writeFileSync(path, "");
  const fresh = acquireProcessLock(path, { residueMs: 60_000 });
  assert.equal(fresh.acquired, false);
  assert.equal(fresh.owner.state, "initializing");
  assert.ok(fresh.owner.retryAfterMs > 0 && Date.parse(fresh.owner.recoverableAfter) > Date.now());
  age(path, 120_000);
  const recovered = acquireProcessLock(path, { residueMs: 60_000 });
  assert.equal(recovered.acquired, true);
  recovered.release();
  assert.equal(existsSync(path), false);
});

// A reaper sidecar left by a killed contender would block recovery forever.
test("a stale reaper sidecar is cleared so a dead holder can still be recovered", (t) => {
  const path = lockDir(t, "reaper");
  writeFileSync(path, descriptor(999_999, "dead"));
  writeFileSync(`${path}.reap`, "");
  const blocked = acquireProcessLock(path, { isAlive: () => false, reaperStaleMs: 60_000 });
  assert.equal(blocked.acquired, false, "a fresh sidecar means another contender is reaping");
  age(`${path}.reap`, 120_000);
  const lock = acquireProcessLock(path, { isAlive: () => false, reaperStaleMs: 60_000 });
  assert.equal(lock.acquired, true);
  assert.equal(existsSync(`${path}.reap`), false);
  lock.release();
});
