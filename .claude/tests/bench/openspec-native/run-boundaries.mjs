// Decision and authority boundaries read from the host's output and the
// change's proof readiness. Split from run.mjs (file-size ceiling).
import { existsSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { digest } from "./scorecard.mjs";

// Typed `advance` ASK_USER decisions only the user may answer. They carry no
// external-authority budget, so readiness alone would not stop the host.
export const ADVANCE_USER_DECISIONS = { "visual-drift": "visual" };

export function advanceDecisionBoundary(value, detectionSource) {
  const kind = value?.decision?.kind;
  if (value?.action !== "ASK_USER" || !Object.hasOwn(ADVANCE_USER_DECISIONS, kind)) return null;
  const options = Array.isArray(value.decision.options)
    ? value.decision.options.map((option) => option?.id).filter(Boolean).sort() : [];
  const provider = ADVANCE_USER_DECISIONS[kind];
  return {
    provider, kind,
    fingerprint: digest({ action: "ASK_USER", provider, kind, options,
      decision: value.decision.fingerprint || null }),
    recommended: value.decision.recommended || null,
    options,
    reason: value.reason || value.decision.summary || null,
    workflowStatus: null,
    pendingTasks: null,
    detectionSource
  };
}

export function boundaryFromReadiness(readiness, detectionSource = "readiness-json") {
  const typed = advanceDecisionBoundary(readiness, detectionSource);
  if (typed) return typed;
  if (readiness?.status !== "NEEDS_USER_DECISION") return null;
  const next = Array.isArray(readiness.next) ? readiness.next : [];
  const boundary = next.find((item) => item?.kind === "user-decision");
  const externalBudget = readiness?.budget?.class === "external-authority";
  if (!externalBudget && !boundary) return null;
  const selected = boundary || next[0] || {};
  const decision = selected?.decision && typeof selected.decision === "object"
    ? selected.decision : {};
  const options = Array.isArray(decision.options)
    ? decision.options.map((option) => option?.id).filter(Boolean).sort() : [];
  const identity = {
    status: readiness.status,
    budgetClass: "external-authority",
    provider: selected.provider || null,
    kind: decision.kind || "external-authority",
    options
  };
  return {
    provider: identity.provider,
    kind: identity.kind,
    fingerprint: digest(identity),
    recommended: decision.recommended || null,
    options,
    reason: readiness?.budget?.reason || null,
    workflowStatus: null,
    pendingTasks: Array.isArray(readiness.pendingTasks)
      ? readiness.pendingTasks.length : null,
    detectionSource
  };
}

export function balancedJsonAt(value, start) {
  const opening = value[start];
  const closing = opening === "{" ? "}" : opening === "[" ? "]" : null;
  if (!closing) return null;
  let depth = 0;
  let quoted = false;
  let escaped = false;
  for (let index = start; index < value.length; index += 1) {
    const character = value[index];
    if (quoted) {
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === '"') quoted = false;
      continue;
    }
    if (character === '"') quoted = true;
    else if (character === opening) depth += 1;
    else if (character === closing && --depth === 0) return value.slice(start, index + 1);
  }
  return null;
}

export function readinessCandidates(value) {
  const candidates = [];
  const trimmed = String(value || "").trim();
  if (!trimmed) return candidates;
  try { candidates.push({ value: JSON.parse(trimmed), source: "exact-json" }); }
  catch { /* prefixed, fenced, or summarized output */ }
  for (let index = 0; index < trimmed.length; index += 1) {
    if (!["{", "["].includes(trimmed[index])) continue;
    const segment = balancedJsonAt(trimmed, index);
    if (!segment) continue;
    try {
      candidates.push({ value: JSON.parse(segment), source: "embedded-json" });
      index += segment.length - 1;
    } catch { /* keep scanning */ }
  }
  if (/\bstatus\s*=\s*["']NEEDS_USER_DECISION["']/.test(trimmed)) {
    const nextMatch = /\bnext\s*=\s*/.exec(trimmed);
    if (nextMatch) {
      const start = trimmed.indexOf("[", nextMatch.index + nextMatch[0].length);
      const segment = start >= 0 ? balancedJsonAt(trimmed, start) : null;
      if (segment) {
        try {
          candidates.push({
            value: { status: "NEEDS_USER_DECISION", next: JSON.parse(segment) },
            source: "readiness-summary"
          });
        } catch { /* malformed summary is not a boundary */ }
      }
    }
  }
  return candidates;
}

export function toolResultValues(row) {
  if (!row || typeof row !== "object") return [];
  const values = [];
  const queue = [row];
  while (queue.length) {
    const candidate = queue.shift();
    if (!candidate || typeof candidate !== "object") continue;
    if (candidate.type === "tool_result") {
      values.push(candidate.content);
      continue;
    }
    if (Array.isArray(candidate)) queue.push(...candidate);
    else queue.push(...Object.values(candidate));
  }
  return values;
}

export function externalAuthorityBoundary(value) {
  const streamRow = value && typeof value === "object" && typeof value.type === "string";
  const queue = streamRow ? toolResultValues(value) : [value];
  while (queue.length) {
    const candidate = queue.shift();
    if (typeof candidate === "string") {
      for (const parsed of readinessCandidates(candidate)) {
        const boundary = boundaryFromReadiness(parsed.value, parsed.source);
        if (boundary) return boundary;
      }
      continue;
    }
    if (!candidate || typeof candidate !== "object") continue;
    const boundary = boundaryFromReadiness(candidate);
    if (boundary) return boundary;
    if (Array.isArray(candidate)) queue.push(...candidate);
    else queue.push(...Object.values(candidate));
  }
  return null;
}

export function proofDecisionBoundary(project, changeId) {
  if (!changeId) return null;
  const harness = join(project, ".claude/harness/foundation.mjs");
  if (!existsSync(harness)) return null;
  const result = spawnSync(process.execPath, [harness, "proof-readiness", changeId], {
    cwd: project, encoding: "utf8",
    env: { ...process.env, FOUNDATION_TELEMETRY: "0" },
    maxBuffer: 10 * 1024 * 1024
  });
  try { return boundaryFromReadiness(JSON.parse(String(result.stdout || "").trim())); }
  catch { return null; }
}

export function provenLandReady(project, changeId) {
  if (!changeId) return false;
  const harness = join(project, ".claude/harness/foundation.mjs");
  if (!existsSync(harness)) return false;
  const result = spawnSync(process.execPath, [harness, "land-check", changeId], {
    cwd: project, encoding: "utf8",
    env: { ...process.env, FOUNDATION_TELEMETRY: "0" },
    maxBuffer: 10 * 1024 * 1024
  });
  return result.status === 0;
}
