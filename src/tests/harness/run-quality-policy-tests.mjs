import assert from "node:assert/strict";
import {
  DEFAULT_CONSUMER_QUALITY_POLICY, capabilityRequirement, defaultConsumerQualityConfig,
  validateConsumerQualityConfig
} from "../../harness/runtime/quality/quality-policy.mjs";
import {
  aggregateQualityLanes, classifyMutationSurfaces, crapRegressed, evaluateCrapRatchet,
  evaluateMutationRatchet, matchBaselineFunctions, pathMatches
} from "../../harness/runtime/quality/quality-evaluator.mjs";
import { preflightFailures } from "../../harness/runtime/quality/quality-preflight.mjs";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  changedLineRanges, parseUnifiedZeroDiff, rangesTouch
} from "../../harness/runtime/quality/changed-lines.mjs";

const policy = structuredClone(DEFAULT_CONSUMER_QUALITY_POLICY);
const config = defaultConsumerQualityConfig([{ id: "root", profiles: ["application-js-ts"] }]);
assert.equal(validateConsumerQualityConfig(config), config);
const optionalRequiredProfile = structuredClone(config);
optionalRequiredProfile.repositories[0].providers.test = {
  kind: "command", command: ["npm", "test"], required: false
};
assert.throws(() => validateConsumerQualityConfig(optionalRequiredProfile),
  /cannot make profile capability 'test' optional/);
assert.throws(() => validateConsumerQualityConfig({ ...config, policy: {
  ...policy, unsupportedCapability: { default: "report", neverAssumePass: false, neverAssumeZero: true }
} }), /never assume pass or zero/);
assert.throws(() => validateConsumerQualityConfig({ ...config, exceptions: [{
  id: "QEX-1", repository: "root", target: "src/**", metric: "crap",
  reason: "fixture", risk: "weak test", compensatingEvidence: ["case-1"],
  owner: "team", approvedBy: "reviewer", expires: "2099-01-01", trackingIssue: "Q-1"
}] }), /more than 90 days|not a glob/);
assert.equal(capabilityRequirement({ status: "unsupported", capability: "crap", impact: "high", policy }).blocking, true);
assert.equal(capabilityRequirement({ status: "unsupported", capability: "crap", impact: "low", policy }).assurance, "reduced");

assert.equal(pathMatches("src/auth/index.ts", ["src/auth/**"]), true);
assert.equal(pathMatches("src/payment/pay.ts", ["src/auth/**"]), false);

const tool = { name: "fixture", version: "1", adapterVersion: "1", configDigest: `sha256:${"a".repeat(64)}` };
const baseFunction = { id: "authorize", path: "src/auth.ts", line: 1, endLine: 4,
  complexity: 10, coverageKind: "branch", coveragePercent: 50, crap: 22.5, mapping: "exact" };
const evaluated = evaluateCrapRatchet({
  current: { protocol: "foundation-crap-v1", repository: "root", language: "typescript", tool,
    functions: [{ ...baseFunction, coveragePercent: 40, crap: 31.6 }] },
  baseline: { repository: "root", language: "typescript", tool, functions: [baseFunction] },
  changedPaths: new Set(["src/auth.ts"]), policy
});
assert.equal(evaluated.summary.fail, 1);
assert.match(evaluated.changedFunctions[0].reasons.join(" "), /regressed/);
assert.match(evaluated.changedFunctions[0].reasons.join(" "), /coverage 40% is below 80%/);
const legacy = evaluateCrapRatchet({
  current: { repository: "root", functions: [{ ...baseFunction, path: "src/legacy.ts", crap: 100 }] },
  baseline: { functions: [] }, changedPaths: new Set(["src/auth.ts"]), policy
});
assert.equal(legacy.summary.total, 0, "unrelated legacy debt must not block a change");

// Only functions whose lines the change edited meet the floors; an untouched
// function of the same file below a floor that did not regress is debt.
const legacyLow = { id: "legacyLow", path: "src/auth.ts", line: 20, endLine: 30, complexity: 7,
  coverageClass: "unit", coveragePercent: 0, crap: 56, mapping: "exact" };
const edited = { id: "edited", path: "src/auth.ts", line: 1, endLine: 10, complexity: 2,
  coverageClass: "unit", coveragePercent: 50, crap: 2.5, mapping: "exact" };
const lineScoped = (ranges, current = [edited, legacyLow]) => evaluateCrapRatchet({
  current: { repository: "root", language: "typescript", tool, functions: current },
  baseline: { repository: "root", language: "typescript", tool, functions: [edited, legacyLow] },
  changedPaths: new Set(["src/auth.ts"]), changedLines: new Map([["src/auth.ts", ranges]]), policy
});
const scoped = lineScoped([[4, 5]]);
assert.equal(scoped.summary.fail, 1, "the edited function still meets the coverage floor");
assert.equal(scoped.changedFunctions.find((fn) => fn.id === "edited").status, "fail");
const untouched = scoped.changedFunctions.find((fn) => fn.id === "legacyLow");
assert.equal(untouched.status, "debt");
assert.match(untouched.debt.join(" "), /coverage 0% is below 80%/);
assert.equal(scoped.summary.debt, 1);
assert.equal(lineScoped([[25, 25]]).changedFunctions.find((fn) => fn.id === "legacyLow").status, "fail",
  "touching a legacy function makes it meet the floor");
assert.equal(lineScoped("all").summary.fail, 2, "a file new to the base holds every function");
const regressedUntouched = lineScoped([[4, 5]], [edited, { ...legacyLow, crap: 72 }]);
assert.match(regressedUntouched.changedFunctions.find((fn) => fn.id === "legacyLow").reasons.join(" "),
  /regressed from 56 to 72/, "an untouched function that regressed (a test was deleted) still fails");
// A start-line-only adapter (go-complexity-cover) spans to the next function.
const goLike = lineScoped([[25, 25]], [{ ...edited, endLine: 1 }, { ...legacyLow, endLine: 20 }]);
assert.equal(goLike.changedFunctions.find((fn) => fn.id === "legacyLow").status, "fail");
assert.equal(lineScoped([[15, 15]], [{ ...edited, endLine: 1 }, { ...legacyLow, endLine: 20 }])
  .changedFunctions.find((fn) => fn.id === "edited").status, "fail", "line 15 lies inside the first function");

// Regression tolerance: max(1 point, 10%) or crossing the warning threshold.
assert.equal(crapRegressed(1, 1.02, policy.crap), false);
assert.equal(crapRegressed(2, 2.5, policy.crap), false);
assert.equal(crapRegressed(2, 6, policy.crap), true);
assert.equal(crapRegressed(13.67, 14.91, policy.crap), false, "1.24 is within max(1, 10% of 13.67)");
assert.equal(crapRegressed(30, 32, policy.crap), false, "within 10% of 30");
assert.equal(crapRegressed(30, 33.5, policy.crap), true);
assert.equal(crapRegressed(19.5, 20.1, policy.crap), true, "crossing the warning threshold regresses");
assert.equal(crapRegressed(2, 2.5, { ...policy.crap, regressionTolerance: { points: 0, percent: 0 } }), true);
assert.throws(() => validateConsumerQualityConfig({ ...config, policy: { ...policy,
  crap: { ...policy.crap, regressionTolerance: { points: -1 } } } }), /regressionTolerance/);

// Line-numbered ids pair with their baseline by order, not by the moved line.
const anonBase = [{ id: "anonymous@83", path: "a.ts", line: 83 }, { id: "map()", path: "a.ts", line: 84 },
  { id: "map()", path: "a.ts", line: 90 }];
const anonCurrent = [{ id: "anonymous@88", path: "a.ts", line: 88 }, { id: "map()", path: "a.ts", line: 89 },
  { id: "map()", path: "a.ts", line: 95 }];
const paired = matchBaselineFunctions(anonCurrent, anonBase);
assert.equal(paired.get(anonCurrent[0]), anonBase[0]);
assert.equal(paired.get(anonCurrent[1]), anonBase[1]);
assert.equal(paired.get(anonCurrent[2]), anonBase[2], "repeated ids keep their own baseline rows");
const removedOne = [{ id: "map()", path: "a.ts", line: 85 }, { id: "map()", path: "a.ts", line: 91 }];
const nearest = matchBaselineFunctions(removedOne, [...anonBase, { id: "map()", path: "a.ts", line: 140 }]);
assert.equal(nearest.get(removedOne[0]), anonBase[1]);
assert.equal(nearest.get(removedOne[1]), anonBase[2], "unequal counts pair by nearest line");

// Changed lines come from `git diff -U0` against the sandbox base.
assert.deepEqual([...parseUnifiedZeroDiff(["+++ b/x.ts", "@@ -3,0 +4,2 @@", "@@ -9 +10,0 @@", "@@ -20 +21 @@"].join("\n"))],
  [["x.ts", [[4, 5], [10, 11], [21, 21]]]]);
assert.equal(rangesTouch([[4, 5]], 6, 9), false);
assert.equal(rangesTouch([[4, 5]], 5, 9), true);
assert.equal(rangesTouch("all", 1, 2), true);
const repo = mkdtempSync(join(tmpdir(), "changed-lines-"));
try {
  const run = (args) => spawnSync("git", args, { cwd: repo, encoding: "utf8" });
  run(["init", "-q"]);
  writeFileSync(join(repo, "kept.ts"), "a\nb\nc\nd\n");
  writeFileSync(join(repo, "same.ts"), "x\n");
  run(["add", "."]);
  run(["-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "base"]);
  const base = run(["rev-parse", "HEAD"]).stdout.trim();
  writeFileSync(join(repo, "kept.ts"), "a\nB\nc\nd\n");
  writeFileSync(join(repo, "fresh.ts"), "new\n");
  const ranges = changedLineRanges({ git: (args, cwd) => spawnSync("git", args, { cwd, encoding: "utf8" }),
    cwd: repo, baseHead: base, paths: ["kept.ts", "fresh.ts", "same.ts"] });
  assert.deepEqual(ranges.get("kept.ts"), [[2, 2]]);
  assert.equal(ranges.get("fresh.ts"), "all");
  assert.deepEqual(ranges.get("same.ts"), []);
  assert.equal(changedLineRanges({ git: () => ({ status: 128, stdout: "" }), cwd: repo, baseHead: base,
    paths: ["kept.ts"] }), null, "an unreadable diff falls back to whole files");
  assert.equal(changedLineRanges({ git: () => ({ status: 0, stdout: "" }), cwd: repo, baseHead: null,
    paths: ["kept.ts"] }), null);
} finally { rmSync(repo, { recursive: true, force: true }); }

// A CRAP failure names the functions to fix.
assert.match(preflightFailures([{ lanes: [{ repository: "root", capability: "crap", status: "fail",
  reason: "quality ratchet failed", evaluation: { changedFunctions: [{ ...edited, status: "fail",
    reasons: ["unit coverage 50% is below 80%"] }] } }] }])[0], /src\/auth\.ts:1 edited \(unit coverage 50%/);

const mutationBase = {
  repository: "root", language: "typescript", tool,
  mutants: [{ id: "m1", path: "src/auth.ts", status: "killed", changedSurface: "changed-relevant" }]
};
const mutationCurrent = classifyMutationSurfaces({
  repository: "root", language: "typescript", tool,
  mutants: [
    { id: "m1", path: "src/auth.ts", status: "survived", changedSurface: "unknown" },
    { id: "old", path: "src/legacy.ts", status: "survived", changedSurface: "unknown" }
  ]
}, new Set(["src/auth.ts"]));
const mutationResult = evaluateMutationRatchet({ current: mutationCurrent, baseline: mutationBase, policy });
assert.equal(mutationResult.status, "fail");
assert.equal(mutationResult.current.total, 1, "legacy-unrelated mutants are debt, not the current gate");
assert.equal(evaluateMutationRatchet({ current: mutationCurrent,
  baseline: { ...mutationBase, mutants: [{ ...mutationBase.mutants[0], status: "survived" }] }, policy
}).status, "pass", "an unchanged legacy survivor remains debt rather than blocking the touched scope");
assert.match(evaluateMutationRatchet({ current: mutationCurrent,
  baseline: { ...mutationBase, tool: { ...tool, version: "2" } }, policy
}).reasons.join(" "), /incompatible/);
const timedOut = { ...mutationCurrent, mutants: [{ ...mutationCurrent.mutants[0],
  id: "new-timeout", status: "timeout" }] };
assert.equal(evaluateMutationRatchet({ current: timedOut, baseline: mutationBase, policy }).status,
  "fail", "a timeout is not a behavioral kill");
const differentSurfaceBaseline = { ...mutationBase, mutants: [{ id: "old-only",
  path: "src/old.ts", status: "survived", changedSurface: "changed-relevant" }] };
const killedNewSurface = { ...mutationCurrent, mutants: [{ ...mutationCurrent.mutants[0],
  id: "new-killed", status: "killed" }] };
assert.equal(evaluateMutationRatchet({ current: killedNewSurface,
  baseline: differentSurfaceBaseline, policy }).status, "pass",
"mutation scores from different changed surfaces must not be compared");
const semanticPolicy = structuredClone(policy);
semanticPolicy.mutation.semanticKillRate = 50;
semanticPolicy.mutation.changedCodeTarget = 0;
const semanticCurrent = { ...mutationCurrent, mutants: [
  { ...mutationCurrent.mutants[0], id: "semantic-killed", status: "killed",
    changedSurface: "semantic-required" },
  { ...mutationCurrent.mutants[0], id: "semantic-survived", status: "survived",
    changedSurface: "semantic-required" }
] };
const semanticAtTarget = evaluateMutationRatchet({ current: semanticCurrent,
  baseline: { ...mutationBase, mutants: [] }, policy: semanticPolicy });
assert.equal(semanticAtTarget.semanticScore, 50);
assert.equal(semanticAtTarget.status, "pass");
semanticPolicy.mutation.semanticKillRate = 51;
assert.match(evaluateMutationRatchet({ current: semanticCurrent,
  baseline: { ...mutationBase, mutants: [] }, policy: semanticPolicy }).reasons.join(" "),
/semantic mutation kill rate 50% is below 51%/);
assert.equal(evaluateMutationRatchet({ current: mutationCurrent, baseline: mutationBase, policy,
  exceptions: [{ repository: "root", target: "m1", metric: "mutation", expires: "2099-01-01" }]
}).reasons.some((reason) => reason.includes("m1 survived")), false);

assert.equal(aggregateQualityLanes([
  { repository: "web", status: "pass", assurance: "full" },
  { repository: "api", status: "pass", assurance: "reduced", required: false }
]).status, "reduced");
assert.equal(aggregateQualityLanes([
  { repository: "web", status: "pass" }, { repository: "api", status: "fail" }
]).status, "fail", "one repository failure must not be hidden by aggregation");

console.log("consumer quality policy tests: ok");
