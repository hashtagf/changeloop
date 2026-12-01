import assert from "node:assert/strict";
import {
  chmodSync, existsSync, mkdtempSync, readFileSync, readlinkSync, rmSync, symlinkSync
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { deliveryTreeEntries } from "../runtime/workflow/transaction/delivery-integrity.mjs";
import { createPullRequestRuntime } from "../runtime/workflow/delivery/pull-request-runtime.mjs";
import {
  classifyPullRequest, containsSecretMaterial, deliveryEvidenceAssessment, markdownSection, parseGitHubRemote, pullRequestNarrative, renderPullRequestBody
} from "../runtime/workflow/delivery/pull-request-body.mjs";
import { deliveryBranchName, deliveryCommitSubject, deliveryNamingValues, deliveryPolicy } from "../runtime/workflow/delivery/delivery-naming.mjs";
import { deliveryProjection, repositoryDeliveryProjection } from "../runtime/workflow/delivery/delivery-projection.mjs";
import { hash, pathIdentity, write, writeJson, readJson, git, checkedGit } from "./fixtures/pull-request-runtime-fixture.mjs";

test("PR policy, remote parsing, branch naming, and secret guards are fail-closed", () => {
  assert.equal(deliveryPolicy({}).missingPresentationEvidence, "draft");
  assert.equal(deliveryPolicy({ deliver: { allowForcePush: true } }).allowForcePush, false);
  assert.equal(deliveryBranchName("change/{changeId}", "Booking UI!!!"), "change/booking-ui");
  assert.deepEqual(parseGitHubRemote("git@github.com:acme/app.git"), {
    host: "github.com", owner: "acme", repository: "app", slug: "acme/app"
  });
  assert.deepEqual(parseGitHubRemote("https://github.com/acme/app.git"), {
    host: "github.com", owner: "acme", repository: "app", slug: "acme/app"
  });
  assert.equal(parseGitHubRemote("/local/repository"), null);
  assert.equal(containsSecretMaterial("API key: abcdefghijklmnop"), true);
  assert.equal(containsSecretMaterial("API key: redacted"), false);
  assert.equal(containsSecretMaterial("Authorization: Bearer abcdefghijklmnop"), true);
});

test("delivery naming templates keep the default and refuse invalid output", () => {
  const narrative = { title: "Add booking flow", type: "feature-frontend", why: "Requested in BOOK-42." };
  const plain = deliveryNamingValues({ changeId: "booking-flow", narrative });
  const policy = deliveryPolicy({});
  assert.equal(policy.commitSubject, "{commitType}: {title}");
  assert.equal(policy.branchPattern, "change/{changeId}");
  assert.equal(deliveryCommitSubject(policy.commitSubject, plain), "feat: Add booking flow");
  assert.equal(deliveryCommitSubject(policy.commitSubject,
    deliveryNamingValues({ changeId: "x", narrative: { title: "Fix count" } })), "fix: Fix count");
  assert.equal(deliveryBranchName(policy.branchPattern, "booking-flow", plain), "change/booking-flow");
  assert.equal(deliveryBranchName("Change/{changeId}", "Booking UI!!!"), "change/booking-ui",
    "a {changeId}-only pattern keeps its historical normalization");

  const ticketed = deliveryNamingValues({ changeId: "booking-flow", narrative, ticketPattern: "[A-Z]+-\\d+" });
  assert.equal(ticketed.ticket, "BOOK-42");
  assert.equal(deliveryNamingValues({ changeId: "proj-7-booking", narrative,
    ticketPattern: "^(proj-\\d+)" }).ticket, "proj-7", "capture group 1 wins; the change id is searched first");
  assert.equal(deliveryCommitSubject("{commitType}({prType}): {ticket} {title} [{changeId}]", ticketed),
    "feat(feature-frontend): BOOK-42 Add booking flow [booking-flow]");
  assert.equal(deliveryBranchName("feature/{ticket}-{title}", "booking-flow", ticketed),
    "feature/BOOK-42-add-booking-flow");
  const longId = `booking-${"x".repeat(70)}-v2`;
  assert.equal(deliveryBranchName("feature/{ticket}-{changeId}", longId, ticketed),
    `feature/BOOK-42-${longId}`, "a mixed pattern keeps the whole change id, never truncated");

  const refused = (fn, pattern) => assert.throws(fn, (error) =>
    error.code === "DELIVERY_NAMING_INVALID" && pattern.test(error.message) &&
      /foundation\.json/.test(error.message));
  refused(() => deliveryCommitSubject("{type}: {title}", plain), /unknown placeholder \{type\}/);
  refused(() => deliveryCommitSubject("{title", plain), /unbalanced brace/);
  refused(() => deliveryCommitSubject("{title}\nBody", plain), /single-line/);
  refused(() => deliveryCommitSubject(`${"x".repeat(170)} {title}`, plain), /limit 180/);
  refused(() => deliveryCommitSubject("{ticket}: {title}", plain), /ticketPattern is not configured/);
  refused(() => deliveryCommitSubject("{ticket}: {title}",
    deliveryNamingValues({ changeId: "booking-flow", narrative, ticketPattern: "JIRA-\\d+" })), /no match/);
  refused(() => deliveryNamingValues({ changeId: "x", narrative, ticketPattern: "(" }), /not a valid regular expression/);
  refused(() => deliveryBranchName("feature {title}", "booking-flow", plain), /invalid branch/);
  refused(() => deliveryBranchName("{title}.lock", "booking-flow", plain), /invalid branch/);
  refused(() => deliveryBranchName("feature/{title}/", "booking-flow", plain), /invalid branch/);
  refused(() => deliveryBranchName("feature/{changeID}", "booking-flow", plain), /unknown placeholder/);
});

test("classifier covers the eight company PR types with risk-first precedence", () => {
  const fixtures = [
    ["security-hotfix", "Fix IDOR incident in authorization", ["api/user.js"]],
    ["database-migration", "Add database migration and index", ["db/migrate.sql"]],
    ["infrastructure-devops", "Update Terraform Kubernetes service", ["infra/main.tf"]],
    ["performance", "Improve P95 latency benchmark", ["api/query.js"]],
    ["bug-fix", "Bug root cause and regression fix", ["src/count.js"]],
    ["refactor-technical-debt", "Refactor complexity and CRAP score", ["src/pay.js"]],
    ["feature-frontend", "Add booking flow", ["web/components/Booking.tsx"]],
    ["feature-backend", "Add booking endpoint", ["api/booking.js"]]
  ];
  for (const [expected, text, paths] of fixtures)
    assert.equal(classifyPullRequest({ text, paths }), expected, text);
  assert.equal(classifyPullRequest({
    text: "Performance fix for an authorization vulnerability", paths: []
  }), "security-hotfix");
});

test("renderer uses archived sources and labels plans without inventing observed results", () => {
  const proposal = [
    "# Change: booking", "", "## Why", "", "Reduce operator work.", "",
    "## What changes", "", "- Add booking API", "- Emit analytics", "",
    "## Non-goals", "", "- Payment processing"
  ].join("\n");
  const design = "# Design\n\n## Monitoring\n\nAfter deploy, watch booking_error_rate.\n";
  assert.equal(markdownSection(proposal, "Why"), "Reduce operator work.");
  const narrative = pullRequestNarrative({
    changeId: "booking", state: { intent: "booking", impact: "medium", coupling: "isolated" },
    proposal, design, tasks: "", paths: ["api/booking.js"],
    proof: { receipts: [{ provider: "test", path: "proof/test.json", sha256: "a".repeat(64) }] }
  });
  const body = renderPullRequestBody(narrative);
  for (const heading of ["Summary", "Why", "Related Work", "Type", "Scope",
    "Test & Evidence", "Risk", "Rollback", "Monitoring", "API contract"])
    assert.match(body, new RegExp(`## ${heading}`));
  assert.match(body, /After deploy, watch booking_error_rate/);
  assert.match(body, /proof\/test\.json/);
  assert.doesNotMatch(body, /production monitoring passed/i);
});

// The current layout states requirement titles once, in Scope; an archived
// older proposal still lists them under "What changes".
test("the narrative reads included work from Scope or from an older What changes", () => {
  const base = { changeId: "booking", state: { intent: "booking" }, design: "",
    tasks: "- [ ] **T001** Task title", paths: ["api/booking.js"], proof: { receipts: [] } };
  const current = pullRequestNarrative({ ...base, proposal: [
    "# Change: booking", "", "## Scope", "",
    "- **In scope (`booking`):** Add booking API; Emit analytics",
    "- **Out of scope:** edits outside `api/booking.js`", "", "## Impact"].join("\n") });
  assert.deepEqual(current.included, ["Add booking API", "Emit analytics"]);
  const older = pullRequestNarrative({ ...base, proposal:
    "# Change\n\n## What changes\n\n- Legacy item\n\n## Scope\n\n- **In scope:** Ignored\n" });
  assert.deepEqual(older.included, ["Legacy item"]);
  assert.deepEqual(pullRequestNarrative({ ...base, proposal: "# Change\n" }).included, ["T001 — Task title"]);
});

test("delivery evidence separates required proof from type-specific presentation", (t) => {
  const root = mkdtempSync(join(tmpdir(), "foundation-delivery-evidence-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const receipt = ".foundation/proof/frontend.json";
  writeJson(join(root, receipt), {
    observed: "Playwright passed", artifacts: [{ type: "screenshot", path: "after.png" }]
  });
  const proof = { status: "pass", proofRunId: "proof-1", receipts: [{
    provider: "browser", path: receipt, sha256: pathIdentity(join(root, receipt))
  }] };
  const assessment = deliveryEvidenceAssessment({
    root, lifecycle: { land: { proofRunId: "proof-1" } }, proof,
    narrative: { type: "feature-frontend", summary: "UI", why: "Need it",
      paths: ["web/app.tsx"], risk: "low", rollback: "revert", monitoring: "errors" },
    readJson
  });
  assert.equal(assessment.requiredComplete, true);
  assert.equal(assessment.presentationComplete, true);
  assert.equal(assessment.quality.score, 100);
  write(join(root, receipt), "changed\n");
  assert.equal(deliveryEvidenceAssessment({
    root, lifecycle: { land: { proofRunId: "proof-1" } }, proof,
    narrative: { type: "feature-frontend", summary: "UI", why: "Need it",
      paths: ["web/app.tsx"], risk: "low", rollback: "revert", monitoring: "errors" },
    readJson
  }).requiredComplete, false);
});

test("projection binds committed Land paths and rejects post-Land drift", (t) => {
  const root = mkdtempSync(join(tmpdir(), "foundation-delivery-projection-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const id = "booking";
  write(join(root, "src", "booking.js"), "export const booking = true;\n");
  write(join(root, "openspec", "changes", "archive", "2026-09-16-booking", "proposal.md"), "# Change\n");
  write(join(root, "openspec", "changes", "archive", "2026-09-16-booking", "specs", "booking", "spec.md"), "## ADDED\n");
  write(join(root, "openspec", "specs", "booking", "spec.md"), "# Booking\n");
  const journal = join(root, ".foundation", "transactions", id, "tx", "journal.json");
  writeJson(journal, {
    status: "committed",
    projectionHash: "projection",
    entries: [
      { path: "src/booking.js", before: "before", after: pathIdentity(join(root, "src", "booking.js")), afterMode: 0o644 },
      { path: `openspec/changes/${id}`, before: null, after: "directory:old" }
    ]
  });
  const state = {
    id, status: "archived", archivedChangePath: "openspec/changes/archive/2026-09-16-booking",
    deliveryIntegrity: { version: 2, entries: deliveryTreeEntries(root,
      ["openspec/changes/archive/2026-09-16-booking", "openspec/specs/booking/spec.md"], pathIdentity) },
    workspace: { baseHead: "base", apply: { transactionId: "tx", projectionHash: "projection" } }
  };
  const projection = deliveryProjection({
    root, state, readJson,
    transactionJournalPath: () => journal,
    pathIdentity
  });
  assert(projection.entries.some((entry) => entry.path === "src/booking.js"));
  assert(projection.entries.some((entry) => entry.path.endsWith("2026-09-16-booking/proposal.md")));
  assert(projection.entries.some((entry) => entry.path === "openspec/specs/booking/spec.md"));

  write(join(root, "src", "booking.js"), "drift\n");
  assert.throws(() => deliveryProjection({
    root, state, readJson, transactionJournalPath: () => journal, pathIdentity
  }), /proven path changed after Land/);

  write(join(root, "src", "booking.js"), "export const booking = true;\n");
  write(join(root, "openspec", "specs", "booking", "spec.md"), "drift\n");
  assert.throws(() => deliveryProjection({
    root, state, readJson, transactionJournalPath: () => journal, pathIdentity
  }), /archived delivery input changed after Land/);
});

test("child repository projection is bound to its verified Land journal", (t) => {
  const base = mkdtempSync(join(tmpdir(), "foundation-child-delivery-"));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const repository = { id: "api", path: join(base, "api") };
  const transactions = join(base, ".foundation", "transactions");
  write(join(repository.path, "src", "api.js"), "export const api = true;\n");
  const lifecycle = {
    id: "booking", repositories: { api: {
      baseHead: "base-api", delivery: { transactionId: "tx-api", projectionHash: "projection-api" }
    } }
  };
  const journal = join(transactions, "repository-delivery", "api", "booking",
    "tx-api", "journal.json");
  writeJson(journal, { status: "verified", entries: [{
    path: "src/api.js", before: "before",
    after: pathIdentity(join(repository.path, "src", "api.js")), afterMode: 0o644
  }] });
  const projection = repositoryDeliveryProjection({
    repository, lifecycle, transactions, readJson, pathIdentity
  });
  assert.equal(projection.baseHead, "base-api");
  assert.deepEqual(projection.roots, ["src/api.js"]);
  chmodSync(join(repository.path, "src/api.js"), 0o755);
  assert.throws(() => repositoryDeliveryProjection({
    repository, lifecycle, transactions, readJson, pathIdentity
  }), /proven file mode changed after Land/);
  chmodSync(join(repository.path, "src/api.js"), 0o644);
  const modeJournal = readJson(journal);
  modeJournal.entries[0].before = modeJournal.entries[0].after;
  modeJournal.entries[0].beforeMode = 0o644;
  modeJournal.entries[0].afterMode = 0o755;
  writeJson(journal, modeJournal);
  chmodSync(join(repository.path, "src/api.js"), 0o755);
  const modeOnly = repositoryDeliveryProjection({
    repository, lifecycle, transactions, readJson, pathIdentity
  });
  assert.deepEqual(modeOnly.roots, ["src/api.js"], "mode-only changes are not omitted as byte-identical no-ops");
  assert.equal(modeOnly.entries[0].mode, "100755");
  write(join(repository.path, "src", "api.js"), "drift\n");
  assert.throws(() => repositoryDeliveryProjection({
    repository, lifecycle, transactions, readJson, pathIdentity
  }), /proven path changed after Land in 'api'/);
});

for (const scenario of ["normal", "mixed-files", "resume-edit", "resume-mode", "commit-hook",
  "hook-extra-path", "recovered-commit", "unrelated-base", "remote-base-moved",
  "push-url", "push-repository", "push-multiple", "push-rewrite", "push-resume",
  "default-branch", "dangling-link", "post-land-mode", "archive-mode", "legacy-mode",
  "crlf", "autocrlf", "conversion-resume", "custom-filter", "reserved-filter",
  "encoding", "legacy-archive-mode", "post-land-mode-remove", "non-main-default",
  "unknown-default", "stale-default", "modified-links", "head-advanced", "push-forbidden",
  "naming-template", "naming-invalid", "merge-green", "merge-pending", "merge-failed",
  "merge-none", "merge-refused", "merge-draft", "merge-invalid-policy"])
test(`delivery verifies publication boundaries: ${scenario}`, async (t) => {
  const root = mkdtempSync(join(tmpdir(), "foundation-delivery-e2e-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  checkedGit(["init", "-b", "main"], root);
  checkedGit(["config", "user.name", "Foundation Test"], root);
  checkedGit(["config", "user.email", "foundation@example.test"], root);
  write(join(root, ".gitignore"), ".foundation/\n");
  write(join(root, "src", "booking.js"), "export const booking = false;\n");
  if (["crlf", "conversion-resume"].includes(scenario))
    write(join(root, ".gitattributes"), "*.js text eol=crlf\n");
  if (scenario === "autocrlf") checkedGit(["config", "core.autocrlf", "true"], root);
  if (scenario === "mixed-files") write(join(root, "obsolete.txt"), "remove me\n");
  if (scenario === "modified-links") symlinkSync("old-missing-target", join(root, "link"));
  checkedGit(["add", "."], root);
  checkedGit(["commit", "-m", "chore: baseline"], root);
  const remoteBase = checkedGit(["rev-parse", "HEAD"], root);
  if (scenario === "unrelated-base") {
    checkedGit(["switch", "-c", "other-feature"], root);
    write(join(root, "unrelated.txt"), "unrelated committed work\n");
    checkedGit(["add", "unrelated.txt"], root);
    checkedGit(["commit", "-m", "feat: unrelated work"], root);
  }
  const baseHead = checkedGit(["rev-parse", "HEAD"], root);
  checkedGit(["remote", "add", "origin", "https://github.com/acme/booking.git"], root);

  const id = "booking-flow";
  const expectedBranch = scenario === "naming-template" ? "feature/BOOK-42-add-booking-flow" : `change/${id}`;
  const archive = `openspec/changes/archive/2026-09-16-${id}`;
  write(join(root, "src", "booking.js"), ["crlf", "autocrlf", "conversion-resume"].includes(scenario)
    ? "export const booking = true;\r\n" : "export const booking = true;\n");
  if (scenario === "post-land-mode-remove") chmodSync(join(root, "src/booking.js"), 0o755);
  write(join(root, archive, "proposal.md"), [
    "# Change: booking", "", "## Why", "", scenario === "naming-template"
      ? "Let users book directly (BOOK-42)." : "Let users book directly.", "",
    "## What changes", "", "- Add booking flow", "", "## Non-goals", "", "- Payment"
  ].join("\n"));
  write(join(root, archive, "design.md"), "# Design\n\n## Monitoring\n\nWatch booking errors after deploy.\n");
  write(join(root, archive, "tasks.md"), "- [x] **T001** Add booking flow\n");
  write(join(root, archive, "specs", "booking", "spec.md"), "## ADDED Requirements\n");
  write(join(root, "openspec", "specs", "booking", "spec.md"), "# Booking Specification\n");

  const transaction = join(root, ".foundation", "transactions", id, "tx", "journal.json");
  const extraEntries = [];
  if (scenario === "modified-links") {
    rmSync(join(root, "link"));
    symlinkSync("new-missing-target", join(root, "link"));
    write(join(root, ".foundation/external-target"), "external bytes must survive\n");
    symlinkSync(join(root, ".foundation/external-target"), join(root, "external-link"));
    symlinkSync("src/booking.js", join(root, "valid-link"));
    for (const path of ["link", "external-link", "valid-link"])
      extraEntries.push({ path, before: path === "link" ? "symlink:old-missing-target" : null,
        after: pathIdentity(join(root, path)) });
  }
  if (scenario === "dangling-link") {
    symlinkSync("missing-target", join(root, "link"));
    extraEntries.push({ path: "link", before: null, after: "symlink:missing-target" });
  }
  if (scenario === "mixed-files") {
    rmSync(join(root, "obsolete.txt"));
    write(join(root, "data.bin"), Buffer.from([0, 255, 128, 10, 13, 0]));
    write(join(root, "run.sh"), "#!/bin/sh\nexit 0\n");
    chmodSync(join(root, "run.sh"), 0o755);
    for (const path of ["obsolete.txt", "data.bin", "run.sh"])
      extraEntries.push({ path, before: "before", after: pathIdentity(join(root, path)),
        afterMode: path === "run.sh" ? 0o755 : path === "obsolete.txt" ? null : 0o644 });
  }
  writeJson(transaction, {
    status: "committed", projectionHash: "source-projection",
    entries: [{
      path: "src/booking.js", before: "before",
      after: pathIdentity(join(root, "src", "booking.js")),
      ...(scenario === "legacy-mode" ? {} : { afterMode: scenario === "post-land-mode-remove" ? 0o755 : 0o644 })
    }, {
      path: `openspec/changes/${id}`, before: null, after: "directory:old"
    }, ...extraEntries]
  });
  const proofPath = join(root, ".foundation", "receipts", id, "proof.json");
  const durableReceipt = join(root, ".foundation", "proof-runs", id, "proof-1", "receipts", "test.json");
  writeJson(durableReceipt, {
    observed: "API request and response integration test passed",
    artifacts: [{ type: "command-log", path: ".foundation/evidence/test.log" }]
  });
  writeJson(proofPath, {
    status: "pass", proofRunId: "proof-1", receipts: [{
      provider: "test", path: relative(root, durableReceipt).replaceAll("\\", "/"),
      sha256: pathIdentity(durableReceipt)
    }]
  });
  const lifecycle = {
    id, status: "archived", intent: "Add booking flow", impact: "medium", coupling: "isolated",
    archivedAt: "2026-09-16T00:00:00.000Z", archivedChangePath: archive,
    deliveryIntegrity: { version: 2, entries: deliveryTreeEntries(root,
      [archive, "openspec/specs/booking/spec.md"], pathIdentity) },
    preArchiveWorkspaceHash: "workspace", land: { proofRunId: "proof-1" },
    workspace: { baseHead, apply: { transactionId: "tx", projectionHash: "source-projection" } }
  };
  const deliveries = join(root, ".foundation", "deliveries");
  if (scenario === "legacy-archive-mode") lifecycle.deliveryIntegrity.version = 1;
  let commit = null;
  let creates = 0;
  let pushes = 0;
  let failPushOnce = true;
  let failCommitOnce = ["resume-edit", "resume-mode", "recovered-commit"].includes(scenario);
  let fetchedBase = remoteBase;
  let pullRequest = null;
  let merges = 0;
  let checkRows = scenario === "merge-pending" ? [{ name: "test", bucket: "pending" }]
    : scenario === "merge-failed" ? [{ name: "test", bucket: "fail" }, { name: "lint", bucket: "pass" }]
      : scenario === "merge-none" ? [] : [{ name: "test", bucket: "pass" }, { name: "docs", bucket: "skipping" }];
  let actualDefault = scenario === "non-main-default" ? "trunk" : "main";
  let defaultAvailable = scenario !== "unknown-default";
  const run = (executable, args, options) => {
    if (executable === "git" && args[0] === "ls-remote")
      return { status: 0, stdout: defaultAvailable ? `ref: refs/heads/${actualDefault}\tHEAD\n${remoteBase}\tHEAD\n` : "", stderr: "" };
    if (executable === "git" && args[0] === "fetch") {
      return spawnSync("git", ["fetch", "--no-tags", root, fetchedBase], options);
    }
    if (executable === "git" && args[0] === "push") {
      assert.equal(args.at(-1), `${commit}:refs/heads/${expectedBranch}`);
      pushes += 1;
      if (scenario === "push-forbidden") return { status: 128, stdout: "",
        stderr: "remote: Permission to acme/booking.git denied to bot.\n" +
          "fatal: unable to access 'https://github.com/acme/booking.git/': The requested URL returned error: 403" };
      if (failPushOnce) {
        failPushOnce = false;
        return { status: 1, stdout: "", stderr: "authentication temporarily unavailable" };
      }
      return { status: 0, stdout: "pushed\n", stderr: "" };
    }
    if (executable === "git") {
      if (args[0] === "commit" && failCommitOnce) {
        failCommitOnce = false;
        return { status: 1, stdout: "", stderr: "temporary local commit failure" };
      }
      const result = spawnSync(executable, args, options);
      if (args[0] === "commit" && result.status === 0)
        commit = checkedGit(["rev-parse", "HEAD"], options.cwd);
      return result;
    }
    assert.equal(executable, "gh");
    if (args[1] === "list")
      return { status: 0, stdout: JSON.stringify(pullRequest ? [pullRequest] : []), stderr: "" };
    if (args[1] === "create") {
      creates += 1;
      pullRequest = {
        number: 42, url: "https://github.com/acme/booking/pull/42", state: "OPEN",
        isDraft: false, headRefOid: commit, headRefName: expectedBranch, baseRefName: "main"
      };
      if (scenario === "merge-draft") pullRequest.isDraft = true;
      return { status: 0, stdout: `${pullRequest.url}\n`, stderr: "" };
    }
    if (args[1] === "view")
      return { status: 0, stdout: JSON.stringify(pullRequest), stderr: "" };
    if (args[1] === "checks")
      return checkRows.length
        ? { status: checkRows.some((row) => row.bucket === "pending") ? 8 : 0, stdout: JSON.stringify(checkRows), stderr: "" }
        : { status: 1, stdout: "", stderr: "no checks reported on the 'change/booking-flow' branch" };
    if (args[1] === "merge") {
      merges += 1;
      assert.equal(args.includes("--admin"), false, "Deliver never bypasses branch protection");
      assert.equal(args.includes("--auto"), false);
      assert.equal(args[args.indexOf("--match-head-commit") + 1], commit);
      assert(args.includes("--squash"));
      if (scenario === "merge-refused")
        return { status: 1, stdout: "", stderr: "Pull request is not mergeable: review required" };
      pullRequest = { ...pullRequest, state: "MERGED", mergeCommit: { oid: "merged-sha" },
        mergedAt: "2026-09-16T02:00:00Z" };
      return { status: 0, stdout: "merged\n", stderr: "" };
    }
    return { status: 1, stdout: "", stderr: "unexpected gh command" };
  };
  const runtime = createPullRequestRuntime({
    root, deliveriesRoot: deliveries,
    loadRuntime: () => lifecycle,
    activeChangePath: () => join(root, archive),
    proofPath: () => proofPath,
    transactionJournalPath: () => transaction,
    pathIdentity, readJson, writeJson,
    stableHash: (value) => hash(JSON.stringify(value)),
    git,
    foundationPolicy: () => ({ deliver: {
      defaultBaseBranch: scenario === "default-branch" ? "release" : "main",
      branchPattern: scenario === "default-branch" ? "main"
        : scenario === "non-main-default" ? "trunk"
          : scenario === "naming-template" ? "feature/{ticket}-{title}" : "change/{changeId}",
      ...(scenario === "naming-template" ? {
        ticketPattern: "[A-Z]+-\\d+", commitSubject: "{commitType}({ticket}): {title} [{changeId}]"
      } : {}),
      ...(scenario === "naming-invalid" ? { commitSubject: "{commitType}: {summary}" } : {}),
      ...(scenario === "merge-invalid-policy" ? { merge: "always" }
        : scenario.startsWith("merge-") ? { merge: "after-checks" } : {})
    } }),
    now: () => "2026-09-16T01:00:00.000Z",
    run,
    fail: (message) => { throw new Error(message); }
  });

  if (scenario === "head-advanced") {
    // The user commits other work after Land; the Land base stays an ancestor
    // and the proven change is still the uncommitted target diff.
    write(join(root, "notes.txt"), "unrelated committed work\n");
    checkedGit(["add", "notes.txt"], root);
    checkedGit(["commit", "-m", "docs: unrelated work after Land"], root);
  }
  const originalHead = checkedGit(["rev-parse", "HEAD"], root);
  const originalIndex = checkedGit(["diff", "--cached"], root);
  if (scenario === "post-land-mode") chmodSync(join(root, "src/booking.js"), 0o755);
  if (scenario === "post-land-mode-remove") chmodSync(join(root, "src/booking.js"), 0o644);
  if (scenario === "archive-mode") chmodSync(join(root, archive, "proposal.md"), 0o755);
  if (["custom-filter", "reserved-filter"].includes(scenario)) {
    const driver = scenario === "reserved-filter" ? "unset" : "lfs";
    write(join(root, ".git/info/attributes"), `*.js filter=${driver}\n`);
    checkedGit(["config", `filter.${driver}.clean`, "touch filter-was-executed; cat"], root);
  }
  if (scenario === "encoding") write(join(root, ".git/info/attributes"), "*.js working-tree-encoding=UTF-16\n");
  if (scenario === "stale-default") {
    // Cached origin/HEAD incorrectly calls our ordinary feature branch default.
    checkedGit(["update-ref", `refs/remotes/origin/change/${id}`, baseHead], root);
    checkedGit(["symbolic-ref", "refs/remotes/origin/HEAD", `refs/remotes/origin/change/${id}`], root);
  }
  if (["push-url", "push-repository", "push-multiple"].includes(scenario)) {
    if (scenario === "push-multiple")
      checkedGit(["remote", "set-url", "--add", "--push", "origin", "https://github.com/acme/booking.git"], root);
    checkedGit(["remote", "set-url", "--add", "--push", "origin",
      scenario === "push-repository" ? "https://github.com/acme/other.git" : "https://unapproved.example/acme/booking.git"], root);
  }
  if (scenario === "push-rewrite")
    checkedGit(["config", "url.https://unapproved.example/.pushInsteadOf", "https://github.com/"], root);
  if (scenario === "default-branch") {
    checkedGit(["branch", "-m", "main", "operator"], root);
    checkedGit(["update-ref", "refs/remotes/origin/main", baseHead], root);
    checkedGit(["symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/main"], root);
  }
  if (["commit-hook", "hook-extra-path"].includes(scenario)) {
    const hook = join(root, ".git/hooks/pre-commit");
    const path = scenario === "hook-extra-path" ? "outside-projection.txt" : "src/booking.js";
    write(hook, `#!/bin/sh\nprintf "unproven hook edit\\n" > ${path}\ngit add ${path}\n`);
    chmodSync(hook, 0o755);
  }
  if (["resume-edit", "resume-mode", "recovered-commit"].includes(scenario)) {
    await assert.rejects(runtime.advance(id), /temporary local commit failure/);
    const workspace = runtime.workspacePath(id);
    if (scenario === "resume-mode") chmodSync(join(workspace, "src/booking.js"), 0o755);
    else write(join(workspace, "src/booking.js"), "unproven edit after interruption\n");
    if (scenario === "recovered-commit") {
      checkedGit(["add", "src/booking.js"], workspace);
      checkedGit(["commit", "-m", "feat: unproven recovery"], workspace);
    }
  }
  let interrupted = await runtime.advance(id);
  if (scenario === "naming-invalid") {
    // A project naming setting that cannot produce a valid subject is refused
    // before any workspace, commit, push, or pull request exists.
    assert.equal(interrupted.action, "WAIT");
    assert.equal(interrupted.boundary, "delivery-policy");
    assert.match(interrupted.reason, /unknown placeholder \{summary\}.*foundation\.json/);
    assert.equal(interrupted.resumeCommand, `cloop deliver advance ${id}`);
    assert.equal(existsSync(runtime.workspacePath(id)), false);
    assert.equal(commit, null);
    assert.equal(pushes, 0);
    assert.equal(creates, 0);
    assert.equal(checkedGit(["rev-parse", "HEAD"], root), originalHead);
    return;
  }
  if (scenario === "merge-invalid-policy") {
    assert.equal(interrupted.action, "WAIT");
    assert.equal(interrupted.boundary, "delivery-policy");
    assert.match(interrupted.reason, /deliver\.merge must be one of never, after-checks; found 'always'/);
    assert.equal(pushes, 0);
    assert.equal(creates, 0);
    assert.equal(merges, 0);
    return;
  }
  if (["custom-filter", "reserved-filter", "encoding"].includes(scenario)) {
    assert.equal(interrupted.action, "ASK_USER");
    assert.equal(interrupted.boundary, "git-conversion");
    assert.equal(pushes, 0);
    assert.equal(creates, 0);
    assert.equal(existsSync(join(root, "filter-was-executed")), false);
    assert.equal(existsSync(join(runtime.workspacePath(id), "filter-was-executed")), false);
    assert.equal(checkedGit(["rev-parse", "HEAD"], root), originalHead);
    assert.equal(checkedGit(["diff", "--cached"], root), originalIndex);
    return;
  }
  if (["legacy-mode", "legacy-archive-mode"].includes(scenario)) {
    assert.equal(interrupted.action, "ASK_USER");
    assert.equal(interrupted.boundary, "legacy-mode-evidence");
    assert(interrupted.options.includes("review-current-diff-for-separate-git-publication"));
    assert.equal(pushes, 0);
    return;
  }
  if (scenario === "unknown-default") {
    assert.equal(interrupted.action, "WAIT");
    assert.equal(pushes, 0);
    defaultAvailable = true;
    interrupted = await runtime.advance(id);
  }
  if (["push-url", "push-repository", "push-multiple", "push-rewrite", "default-branch", "non-main-default"].includes(scenario)) {
    assert.equal(interrupted.action, "WAIT");
    assert.equal(pushes, 0);
    assert.equal(creates, 0);
    assert.equal(checkedGit(["diff", "--cached"], root), originalIndex);
    return;
  }
  if (["resume-edit", "resume-mode", "recovered-commit"].includes(scenario)) {
    // Drift in the unpublished harness workspace is rebuilt in place, once,
    // from the Land-bound projection; it never becomes a new-change question.
    const state = readJson(runtime.statePath(id));
    assert.match(state.workspaceRebuilt.reason, /delivery|proven/);
    assert.equal(interrupted.action, "WAIT", "the rebuilt workspace reaches the first push attempt");
    assert.equal(checkedGit(["show", `${commit}:src/booking.js`], root),
      "export const booking = true;");
  }
  if (["commit-hook", "hook-extra-path"].includes(scenario)) {
    assert.equal(interrupted.action, "ASK_USER");
    assert.equal(interrupted.boundary, "delivery-workspace");
    assert.equal(interrupted.options.some((option) => /new-change/.test(option)), false);
    assert.equal(interrupted.resumeCommand, `cloop deliver advance ${id}`);
    assert.equal(pushes, 0);
    assert.equal(creates, 0);
    assert.equal(checkedGit(["rev-parse", "HEAD"], root), originalHead);
    assert.equal(checkedGit(["diff", "--cached"], root), originalIndex);
    return;
  }
  if (["unrelated-base", "post-land-mode", "post-land-mode-remove", "archive-mode"].includes(scenario)) {
    assert.equal(interrupted.action, "ASK_USER");
    assert.equal(interrupted.boundary, "content-identity");
    assert.deepEqual(interrupted.options,
      ["restore-the-proven-content-and-retry-deliver", "leave-archived-without-deliver"]);
    assert.equal(interrupted.decision.recommended, "restore-the-proven-content-and-retry-deliver");
    assert.deepEqual(interrupted.decision.options.map((option) => option.id),
      [...interrupted.options, "pause"]);
    assert.equal(pushes, 0);
    assert.equal(creates, 0);
    assert.equal(checkedGit(["rev-parse", "HEAD"], root), originalHead);
    assert.equal(checkedGit(["diff", "--cached"], root), originalIndex);
    return;
  }
  if (scenario === "push-forbidden") {
    // A rejected credential is the user's to clear: asked once with the exact
    // cause, never an open-ended operator wait.
    assert.equal(interrupted.action, "ASK_USER");
    assert.equal(interrupted.boundary, "user-environment");
    assert.equal(interrupted.decision.category, "credential");
    assert.equal(interrupted.decision.cause, "remote-permission");
    assert.match(interrupted.reason, /returned error: 403/);
    assert.equal(interrupted.decision.options[0].command, `cloop deliver advance ${id}`);
    assert.equal(pushes, 1);
    assert.equal(creates, 0);
    return;
  }
  assert.equal(interrupted.action, "WAIT");
  assert.equal(interrupted.wait.owner, "repository-operator");
  assert.match(interrupted.wait.condition, /authentication temporarily unavailable/);
  assert.equal(interrupted.wait.checkCommand, `cloop deliver advance ${id}`);
  assert.equal(readJson(runtime.statePath(id)).status, "commit-created");
  if (scenario === "conversion-resume") {
    checkedGit(["config", "core.autocrlf", "input"], root);
    const stopped = await runtime.advance(id);
    assert.equal(stopped.action, "WAIT");
    assert.equal(pushes, 1);
    checkedGit(["config", "--unset", "core.autocrlf"], root);
  }
  if (scenario === "push-resume") {
    checkedGit(["remote", "set-url", "origin", "https://github.com/acme/other.git"], root);
    assert.equal((await runtime.advance(id)).action, "WAIT");
    assert.equal(pushes, 1, "a changed destination cannot reuse publication authority");
    checkedGit(["remote", "set-url", "origin", "https://github.com/acme/booking.git"], root);
  }

  if (scenario === "remote-base-moved") {
    // A force-moved remote no longer contains the proven Land base.
    const emptyTree = checkedGit(["mktree"], root);
    fetchedBase = checkedGit(["commit-tree", emptyTree, "-m", "unrelated remote history"], root);
    const resumed = await runtime.advance(id);
    assert.equal(resumed.action, "ASK_USER");
    assert.equal(resumed.boundary, "content-identity");
    assert.equal(pushes, 1, "resume must not push to an incompatible PR base");
    assert.equal(creates, 0);
    return;
  }

  const first = await runtime.advance(id);
  if (scenario.startsWith("merge-")) {
    assert.equal(creates, 1);
    assert.equal(checkedGit(["rev-parse", "HEAD"], root), originalHead);
    if (["merge-failed", "merge-none", "merge-draft"].includes(scenario)) {
      assert.equal(first.action, "ASK_USER");
      assert.equal(first.boundary, "merge-gate");
      if (scenario === "merge-failed") assert.match(first.reason, /checks failed: test/);
      assert.equal(merges, 0);
      return;
    }
    if (scenario === "merge-refused") {
      assert.equal(first.action, "WAIT");
      assert.equal(first.boundary, "branch-protection");
      assert.equal(first.wait.owner, "repository-reviewer");
      assert.match(first.reason, /review required/);
      assert.equal(merges, 1);
      assert.equal(readJson(runtime.receiptPath(id)).merge, undefined);
      return;
    }
    if (scenario === "merge-pending") {
      assert.equal(first.action, "WAIT");
      assert.equal(first.boundary, "ci-checks");
      assert.equal(first.resumeCommand, `cloop deliver advance ${id}`);
      assert.equal(merges, 0);
      checkRows = [{ name: "test", bucket: "pass" }];
    }
    const merged = scenario === "merge-pending" ? await runtime.advance(id) : first;
    assert.equal(merged.action, "DONE");
    assert.equal(merged.reached, "merged");
    assert.deepEqual(merged.merge, { method: "squash", commit: "merged-sha", mergedAt: "2026-09-16T02:00:00Z" });
    assert.equal(readJson(runtime.receiptPath(id)).merge.commit, "merged-sha");
    assert.equal(merges, 1);
    const again = await runtime.advance(id);
    assert.equal(again.reached, "merged");
    assert.equal(again.reused, true);
    assert.equal(merges, 1, "a repeated Deliver never merges twice");
    assert.equal(creates, 1);
    return;
  }
  assert.equal(merges, 0, "without deliver.merge Deliver never merges");
  assert.equal(first.action, "DONE");
  assert.equal(first.reached, "pr-opened");
  assert.equal(first.pullRequests[0].url, "https://github.com/acme/booking/pull/42");
  assert.equal(creates, 1);
  assert.equal(pushes, 2);
  assert.equal(checkedGit(["rev-parse", "HEAD"], root), originalHead);
  assert.equal(checkedGit(["diff", "--cached"], root), originalIndex);
  assert.equal(existsSync(runtime.receiptPath(id)), true);
  if (scenario === "normal")
    assert.equal(checkedGit(["log", "-1", "--format=%s", commit], root), "feat: Add booking flow",
      "the default commit subject is unchanged");
  if (scenario === "naming-template") {
    assert.equal(checkedGit(["log", "-1", "--format=%s", commit], root),
      "feat(BOOK-42): Add booking flow [booking-flow]");
    assert.equal(readJson(runtime.receiptPath(id)).branch, expectedBranch);
  }
  if (["crlf", "autocrlf", "conversion-resume"].includes(scenario))
    assert.equal(spawnSync("git", ["show", `${commit}:src/booking.js`], { cwd: root, encoding: "utf8" }).stdout,
      "export const booking = true;\n");
  if (scenario === "dangling-link") {
    assert.match(checkedGit(["ls-tree", commit, "link"], root), /^120000 /);
    assert.equal(checkedGit(["show", `${commit}:link`], root), "missing-target");
  }
  if (scenario === "modified-links") {
    for (const path of ["link", "external-link", "valid-link"]) {
      assert.match(checkedGit(["ls-tree", commit, path], root), /^120000 /);
      assert.equal(checkedGit(["show", `${commit}:${path}`], root), readlinkSync(join(root, path)));
    }
    assert.equal(readFileSync(join(root, ".foundation/external-target"), "utf8"), "external bytes must survive\n");
  }
  if (scenario === "mixed-files") {
    assert.deepEqual(spawnSync("git", ["show", `${commit}:data.bin`], { cwd: root }).stdout,
      Buffer.from([0, 255, 128, 10, 13, 0]));
    assert.match(checkedGit(["ls-tree", commit, "run.sh"], root), /^100755 /);
    assert.equal(checkedGit(["ls-tree", commit, "obsolete.txt"], root), "");
  }

  const second = await runtime.advance(id);
  assert.equal(second.action, "DONE");
  assert.equal(second.reused, true);
  assert.equal(creates, 1);
  assert.equal(pushes, 2);
});
