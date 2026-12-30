import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  assertArchived, buildRepositoryChange, cleanup, editRepositorySandbox, landTrail, proveRepositoryChange,
  repositoriesWorld, replaceLine, singleRepositoryChange, stackedPair, startRepositoryChange, status
} from "./fixtures/concurrent-repositories.mjs";

// Stacked changes in a multi-repository consumer: the later change branched
// before the earlier one landed (uncommitted) in the same repository.
// Split from concurrent-repositories.test.mjs so the gate runs these slow
// real-Git cases in parallel; every test builds its own temporary world.
const line = (text, n) => text.split("\n")[n - 1];

// alpha lands two edits: line 3 (nobody else touches it) and line 10 (bravo
// rewrites it too, so only line 10 conflicts).
const alphaEdits = { "shared.txt": (body) => replaceLine(10, "alpha-edit")(replaceLine(3, "alpha-three")(body)) };

test("the agent decides the lines both changes rewrote while the other landed edits stay", () => {
  const w = repositoriesWorld();
  try {
    const sandboxes = stackedPair(w, "backend", alphaEdits, { "shared.txt": replaceLine(10, "bravo-edit") });
    assertArchived(w, "alpha", landTrail(w, "alpha"));
    const synced = w.cli("sandbox", "sync", "bravo");
    assert.match(synced.stdout, /CONFLICT backend:shared\.txt/);
    // bravo's version of line 10 wins; alpha's line 3 is carried unchanged.
    assert.equal(line(readFileSync(join(sandboxes.bravo, "shared.txt"), "utf8"), 3), "shared line 3",
      "a conflicted replay never writes the sandbox");
    editRepositorySandbox(sandboxes.bravo, "bravo",
      { "shared.txt": replaceLine(3, "alpha-three") });
    assertArchived(w, "bravo", landTrail(w, "bravo"));
    const landed = w.read("backend/shared.txt");
    assert.equal(line(landed, 3), "alpha-three");
    assert.equal(line(landed, 10), "bravo-edit");
  } finally { cleanup(w); }
});

test("a merge that drops a landed edit outside the conflicting lines stops Land and keeps the landed bytes", () => {
  const w = repositoriesWorld();
  try {
    const sandboxes = stackedPair(w, "backend", alphaEdits, { "shared.txt": replaceLine(10, "bravo-edit") });
    assertArchived(w, "alpha", landTrail(w, "alpha"));
    const landed = w.read("backend/shared.txt");
    assert.match(w.cli("sandbox", "sync", "bravo").stdout, /CONFLICT backend:shared\.txt/);
    // The agent decides line 10 but leaves alpha's line 3 at its base text.
    editRepositorySandbox(sandboxes.bravo, "bravo", { "shared.txt": replaceLine(10, "bravo-edit only") });
    const stop = landTrail(w, "bravo").at(-1);
    assert.notEqual(stop.action, "DONE", JSON.stringify(stop));
    assert.equal(stop.actor, "agent");
    assert.equal(stop.boundary, "conflict");
    assert.deepEqual(stop.details.conflicts.map((row) => [row.repository, row.path, row.landedBy]),
      [["backend", "shared.txt", w.ids.alpha]], "the stop names the repository, the path and the landed change");
    assert.equal(stop.resume, `cloop advance ${w.ids.bravo} --through archived`);
    assert.equal(w.read("backend/shared.txt"), landed, "the landed bytes are untouched");
    assert.notEqual(status(w, "bravo"), "archived");
  } finally { cleanup(w); }
});

const FILES = ["shared.txt", "other.txt", "lib.txt"];
// alpha edits a file bravo edits too, edits one bravo never opens, and adds one.
const alphaFiles = {
  "shared.txt": replaceLine(3, "alpha uses lib"),
  "other.txt": () => "alpha other\n",
  "lib.txt": () => "alpha lib\n"
};
const recordOf = (w, label) => JSON.parse(readFileSync(
  join(w.project, ".foundation/runtime", `${w.ids[label]}.json`), "utf8")).repositories.backend;

// From the paid runs of 2026-12-28 and 2026-12-29: the shared file arrived with
// imports of landed files the repository sandbox did not have, so its tests
// failed and the agent copied the earlier change's work in by hand.
test("a repository sandbox receives every file the earlier change landed, not only the shared one", () => {
  const w = repositoriesWorld();
  try {
    const sandboxes = stackedPair(w, "backend", alphaFiles, { "shared.txt": replaceLine(20, "bravo-edit") }, FILES);
    assertArchived(w, "alpha", landTrail(w, "alpha"));
    const synced = w.cli("sandbox", "sync", "bravo");
    assert.equal(synced.status, 0, synced.stderr || synced.stdout);
    assert.match(synced.stdout, /REPLAYED backend:shared\.txt/);
    assert.match(synced.stdout, /CARRIED LANDED backend:lib\.txt/);
    const sandboxed = (file) => readFileSync(join(sandboxes.bravo, file), "utf8");
    assert.equal(line(sandboxed("shared.txt"), 3), "alpha uses lib");
    assert.equal(sandboxed("other.txt"), "alpha other\n");
    assert.equal(sandboxed("lib.txt"), "alpha lib\n");
    assert.deepEqual(Object.keys(recordOf(w, "bravo").landedCarried).sort(),
      ["lib.txt", "other.txt", "test/alpha.test.js"]);
    // Edited after the landing: Land must not project the carried copy over it.
    writeFileSync(join(w.project, "backend/other.txt"), "user edit after alpha\n");
    assertArchived(w, "bravo", landTrail(w, "bravo"));
    assert.equal(w.read("backend/other.txt"), "user edit after alpha\n");
    assert.equal(w.read("backend/lib.txt"), "alpha lib\n");
    const landed = w.read("backend/shared.txt");
    assert.equal(line(landed, 3), "alpha uses lib");
    assert.equal(line(landed, 20), "bravo-edit");
  } finally { cleanup(w); }
});

test("a change started after the landing builds on it from the first edit", () => {
  const w = repositoriesWorld();
  try {
    singleRepositoryChange(w, "alpha", "backend", alphaFiles, FILES);
    assertArchived(w, "alpha", landTrail(w, "alpha"));
    startRepositoryChange(w, "bravo", "backend", ["shared.txt"]);
    const sandbox = buildRepositoryChange(w, "bravo", "backend");
    assert.ok(existsSync(join(sandbox, "lib.txt")), "the landed file is there before Build starts");
    editRepositorySandbox(sandbox, "bravo", { "shared.txt": replaceLine(4, "bravo beside alpha") });
    proveRepositoryChange(w, "bravo");
    assertArchived(w, "bravo", landTrail(w, "bravo"));
    const landed = w.read("backend/shared.txt");
    assert.deepEqual([line(landed, 3), line(landed, 4)], ["alpha uses lib", "bravo beside alpha"]);
  } finally { cleanup(w); }
});

test("a landed edit already merged into the sandbox copy is never merged in again", () => {
  const w = repositoriesWorld();
  try {
    const sandboxes = stackedPair(w, "backend", alphaFiles, { "shared.txt": replaceLine(20, "bravo-edit") }, FILES);
    assertArchived(w, "alpha", landTrail(w, "alpha"));
    assert.match(w.cli("sandbox", "sync", "bravo").stdout, /REPLAYED backend:shared\.txt/);
    // The agent continues on the merged copy, right beside the landed line.
    editRepositorySandbox(sandboxes.bravo, "bravo", { "shared.txt": replaceLine(4, "bravo beside alpha") });
    const edited = readFileSync(join(sandboxes.bravo, "shared.txt"), "utf8");
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const synced = w.cli("sandbox", "sync", "bravo");
      assert.equal(synced.status, 0, synced.stderr || synced.stdout);
      assert.doesNotMatch(synced.stdout, /CONFLICT|REPLAYED/, synced.stdout);
      assert.equal(readFileSync(join(sandboxes.bravo, "shared.txt"), "utf8"), edited);
    }
    assertArchived(w, "bravo", landTrail(w, "bravo"));
    assert.equal(w.read("backend/shared.txt"), edited);
  } finally { cleanup(w); }
});
