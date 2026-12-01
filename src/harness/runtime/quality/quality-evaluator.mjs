import { mutationSummary } from "./quality-protocol.mjs";
import { globRegExp } from "../core/path-glob.mjs";
import { rangesTouch } from "./changed-lines.mjs";

export const DEFAULT_CRAP_REGRESSION_TOLERANCE = Object.freeze({ points: 1, percent: 10 });

// An adapter names an anonymous function by its line (`anonymous@83`); the
// line moves whenever code above it changes, so it is not part of identity.
function stableId(id) { return String(id ?? "").replace(/@\d+/g, "@"); }
const byLine = (left, right) => (left.line ?? 0) - (right.line ?? 0);

// Pairs each current function with its baseline function. Within one path and
// line-free id, equal counts pair by order in the file (code above moved);
// otherwise each takes the nearest unused baseline function by line. Keying by
// id alone collapsed repeated ids such as `map()` onto one baseline row.
export function matchBaselineFunctions(currentFunctions, baselineFunctions) {
  const group = (rows) => {
    const groups = new Map();
    for (const fn of rows) {
      const key = `${fn.path}\0${stableId(fn.id)}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(fn);
    }
    for (const rows of groups.values()) rows.sort(byLine);
    return groups;
  };
  const bases = group(baselineFunctions || []);
  const matched = new Map();
  for (const [key, current] of group(currentFunctions)) {
    const base = bases.get(key) || [];
    if (current.length === base.length) {
      current.forEach((fn, index) => matched.set(fn, base[index]));
      continue;
    }
    // Closest pairs first, so the result does not depend on scan order.
    const pairs = current.flatMap((fn) => base.map((candidate) =>
      [Math.abs((candidate.line ?? 0) - (fn.line ?? 0)), fn, candidate]))
      .sort((left, right) => left[0] - right[0]);
    const used = new Set();
    for (const [, fn, candidate] of pairs) {
      if (matched.has(fn) || used.has(candidate)) continue;
      matched.set(fn, candidate);
      used.add(candidate);
    }
    for (const fn of current) if (!matched.has(fn)) matched.set(fn, null);
  }
  return matched;
}

// The lines a function spans. An adapter that reports only a start line
// (endLine <= line, as go-complexity-cover does) spans to the line before the
// next function of its file.
function functionSpans(functions) {
  const spans = new Map();
  const byPath = new Map();
  for (const fn of functions) {
    if (!byPath.has(fn.path)) byPath.set(fn.path, []);
    byPath.get(fn.path).push(fn);
  }
  for (const rows of byPath.values()) {
    const starts = [...new Set(rows.map((fn) => fn.line).filter(Number.isFinite))].sort((a, b) => a - b);
    for (const fn of rows) {
      if (Number.isFinite(fn.endLine) && fn.endLine > fn.line) { spans.set(fn, [fn.line, fn.endLine]); continue; }
      const next = starts.find((start) => start > fn.line);
      spans.set(fn, [fn.line, next === undefined ? Number.POSITIVE_INFINITY : next - 1]);
    }
  }
  return spans;
}

// A regression is a rise beyond max(points, percent of the baseline), or any
// rise that carries the function across the warning threshold. A rise of
// 1 -> 1.02 is coverage noise, not a worse function.
export function crapRegressed(base, current, crapPolicy = {}) {
  if (current === null || base === null || current === undefined || base === undefined) return false;
  const tolerance = { ...DEFAULT_CRAP_REGRESSION_TOLERANCE, ...(crapPolicy.regressionTolerance || {}) };
  if (current <= base + 0.01) return false;
  if (current > base + Math.max(tolerance.points, base * tolerance.percent / 100)) return true;
  return Number.isFinite(crapPolicy.warning) && base < crapPolicy.warning && current >= crapPolicy.warning;
}

export function compatibleQualityBaseline(current, baseline) {
  if (!baseline) return false;
  return current.repository === baseline.repository && current.language === baseline.language &&
    current.tool?.name === baseline.tool?.name &&
    current.tool?.version === baseline.tool?.version &&
    current.tool?.adapterVersion === baseline.tool?.adapterVersion &&
    current.tool?.configDigest === baseline.tool?.configDigest;
}

export function pathMatches(path, patterns = []) {
  return patterns.some((pattern) => globRegExp(pattern).test(path));
}

function exceptionFor(exceptions, repository, target, metric, now = new Date()) {
  return exceptions.find((entry) => entry.repository === repository &&
    entry.target === target && entry.metric === metric &&
    (!entry.expires || new Date(`${entry.expires}T23:59:59.999Z`) >= now));
}

// Every function of an edited file is checked for regression against its
// baseline. The coverage, complexity, and new-function floors hold only the
// functions the change touched (`changedLines`, or every function of the file
// when the lines are unknown) and new functions; an untouched function below a
// floor that did not regress is reported as debt and does not fail.
export function evaluateCrapRatchet({ current, baseline = null, changedPaths, changedLines = null, policy, exceptions = [] }) {
  const baselineCompatible = compatibleQualityBaseline(current, baseline);
  const inScope = current.functions.filter((fn) => changedPaths.has(fn.path));
  const matches = matchBaselineFunctions(inScope, baseline?.functions || []);
  const spans = functionSpans(current.functions);
  const changed = inScope.map((fn) => {
    const base = matches.get(fn) || null;
    const [start, end] = spans.get(fn) || [fn.line, fn.endLine];
    const touched = !changedLines || (Boolean(baseline) && !base) ||
      rangesTouch(changedLines.get(fn.path), start, end);
    const reasons = [];
    const floors = [];
    const target = `${fn.path}:${fn.id}`;
    const floorByClass = {
      unit: policy.coverage.unitChangedMinimum,
      integration: policy.coverage.integrationChangedMinimum,
      "critical-journey": policy.coverage.criticalJourneyMinimum
    };
    const coverageFloor = floorByClass[fn.coverageClass || "unit"];
    if (baseline && !baselineCompatible) reasons.push("quality baseline tool or configuration is incompatible");
    if (fn.coveragePercent === null && !exceptionFor(exceptions, current.repository, target, "coverage"))
      floors.push("coverage is unmapped");
    if (fn.coveragePercent !== null && fn.coveragePercent < coverageFloor &&
        !exceptionFor(exceptions, current.repository, target, "coverage"))
      floors.push(`${fn.coverageClass || "unit"} coverage ${fn.coveragePercent}% is below ${coverageFloor}%`);
    if (fn.complexity > policy.complexity.maximumChanged &&
        !exceptionFor(exceptions, current.repository, target, "complexity"))
      floors.push(`complexity ${fn.complexity} exceeds ${policy.complexity.maximumChanged}`);
    if (!base && fn.crap !== null && fn.crap >= policy.crap.maximumNew &&
        !exceptionFor(exceptions, current.repository, target, "crap"))
      reasons.push(`new function CRAP ${fn.crap} is at or above ${policy.crap.maximumNew}`);
    if (base && policy.crap.rejectRegression && crapRegressed(base.crap, fn.crap, policy.crap) &&
        !exceptionFor(exceptions, current.repository, target, "crap"))
      reasons.push(`CRAP regressed from ${base.crap} to ${fn.crap}`);
    if (touched) reasons.push(...floors);
    const debt = touched ? [] : floors;
    return { ...fn, changeKind: base ? "existing" : baseline ? "new" : "unknown", baseline: base,
      touched, reasons, ...(debt.length ? { debt } : {}),
      status: reasons.length ? "fail" : debt.length ? "debt" : "pass" };
  });
  return {
    repository: current.repository,
    baselineAvailable: Boolean(baseline),
    baselineCompatible,
    changedLines: changedLines ? "resolved" : "file",
    changedFunctions: changed,
    summary: { total: changed.length, pass: changed.filter((fn) => fn.status === "pass").length,
      fail: changed.filter((fn) => fn.status === "fail").length,
      debt: changed.filter((fn) => fn.status === "debt").length }
  };
}

export function classifyMutationSurfaces(report, changedPaths, dependencyPaths = new Set()) {
  return {
    ...report,
    mutants: report.mutants.map((mutant) => ({
      ...mutant,
      changedSurface: mutant.changedSurface === "semantic-required" ? "semantic-required" :
        changedPaths.has(mutant.path) ? "changed-relevant" :
          dependencyPaths.has(mutant.path) ? "dependency-relevant" : "legacy-unrelated"
    }))
  };
}

export function evaluateMutationRatchet({ current, baseline = null, policy, exceptions = [] }) {
  const effective = { ...current, mutants: current.mutants.map((mutant) =>
    exceptionFor(exceptions, current.repository, mutant.id, "mutation")
      ? { ...mutant, status: "ignored-equivalent", killedBy: [] } : mutant) };
  const currentSummary = mutationSummary(effective);
  const relevantPaths = new Set(effective.mutants.filter((mutant) =>
    ["changed-relevant", "dependency-relevant", "semantic-required"]
      .includes(mutant.changedSurface)).map((mutant) => mutant.path));
  const relevantIds = new Set(effective.mutants.filter((mutant) =>
    ["changed-relevant", "dependency-relevant", "semantic-required"]
      .includes(mutant.changedSurface)).map((mutant) => mutant.id));
  const scopedBaseline = baseline ? { ...baseline, mutants: baseline.mutants
    .filter((mutant) => relevantPaths.has(mutant.path) || relevantIds.has(mutant.id))
    .map((mutant) => ({ ...mutant, changedSurface: "changed-relevant" })) } : null;
  const baselineSummary = scopedBaseline ? mutationSummary(scopedBaseline) : null;
  const reasons = [];
  if (!baseline) reasons.push("mutation baseline is missing");
  else if (!compatibleQualityBaseline(current, baseline))
    reasons.push("mutation baseline tool or configuration is incompatible");
  if (baselineSummary && policy.mutation.rejectNewNoCoverage &&
      currentSummary.noCoverage > baselineSummary.noCoverage)
    reasons.push(`NoCoverage increased from ${baselineSummary.noCoverage} to ${currentSummary.noCoverage}`);
  if (baselineSummary && policy.mutation.rejectScoreRegression &&
      currentSummary.score !== null && baselineSummary.score !== null &&
      currentSummary.score + 0.005 < baselineSummary.score)
    reasons.push(`mutation score regressed from ${baselineSummary.score}% to ${currentSummary.score}%`);
  const targetApplies = !baselineSummary || baselineSummary.score === null ||
    baselineSummary.score >= policy.mutation.changedCodeTarget;
  if (targetApplies && currentSummary.score !== null &&
      currentSummary.score < policy.mutation.changedCodeTarget)
    reasons.push(`changed-code mutation score ${currentSummary.score}% is below ${
      policy.mutation.changedCodeTarget}%`);
  const semantic = effective.mutants.filter((mutant) =>
    mutant.changedSurface === "semantic-required" && mutant.status !== "ignored-equivalent");
  const semanticKilled = semantic.filter((mutant) => mutant.status === "killed").length;
  const semanticScore = semantic.length ? Number((semanticKilled / semantic.length * 100).toFixed(2)) : null;
  if (semanticScore !== null && semanticScore < policy.mutation.semanticKillRate)
    reasons.push(`semantic mutation kill rate ${semanticScore}% is below ${
      policy.mutation.semanticKillRate}%`);
  const baselineMutants = new Map((baseline?.mutants || []).map((mutant) => [mutant.id, mutant]));
  for (const mutant of effective.mutants.filter((item) =>
    ["changed-relevant", "dependency-relevant", "semantic-required"].includes(item.changedSurface))) {
    const previous = baselineMutants.get(mutant.id);
    if (mutant.changedSurface === "semantic-required") {
      if (previous?.status === "killed" && mutant.status !== "killed")
        reasons.push(`${mutant.id} regressed from killed to ${mutant.status}`);
    } else if (!previous && !["killed", "ignored-equivalent"].includes(mutant.status))
      reasons.push(`${mutant.id} is a new ${mutant.status} mutant on ${mutant.changedSurface}`);
    else if (previous?.status === "killed" && mutant.status !== "killed")
      reasons.push(`${mutant.id} regressed from killed to ${mutant.status}`);
  }
  return {
    repository: current.repository,
    baselineAvailable: Boolean(baseline),
    baselineCompatible: compatibleQualityBaseline(current, baseline),
    current: currentSummary,
    baseline: baselineSummary,
    semanticScore,
    status: reasons.length ? "fail" : "pass",
    reasons
  };
}

export function aggregateQualityLanes(lanes) {
  const required = lanes.filter((lane) => lane.required !== false);
  const failed = required.filter((lane) => lane.status === "fail");
  const unavailable = required.filter((lane) => lane.status === "unavailable");
  // Reduced assurance is an aggregate posture, not a blocking requirement.
  // A non-blocking unsupported lane must still prevent the summary from
  // claiming full assurance.
  const reduced = lanes.filter((lane) => String(lane.assurance || "").startsWith("reduced"));
  const status = failed.length ? "fail" : unavailable.length ? "unavailable" : reduced.length ? "reduced" : "pass";
  return {
    protocol: "foundation-quality-summary-v1", status, lanes,
    summary: { total: lanes.length, required: required.length, failed: failed.length,
      unavailable: unavailable.length, reduced: reduced.length }
  };
}
