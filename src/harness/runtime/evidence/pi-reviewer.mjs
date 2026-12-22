// The `pi-cli` reviewer adapter: a configured reviewer (AI review, spec
// review, the visual reviewer) that runs on Pi instead of Claude Code or
// Codex, so a team on Pi alone gets independent review. One ephemeral Pi run
// in JSON print mode, read-only tools only (read, grep, find, ls; no MCP,
// skills, prompt templates, context files, or project-local resources). Pi
// has no JSON-schema flag, so the prompt asks for the object the schema
// describes and the caller validates it exactly as it validates the other
// adapters' results. The result is shaped like the Claude Code envelope
// (session_id, result, structured_output, usage, total_cost_usd) so receipts,
// usage rows, and session-independence checks read every adapter the same way.
import { REVIEW_SCHEMA, diagnostic, parseJson, text } from "./review-result-validation.mjs";
import { reviewerEnvironment } from "../core/reviewer-env.mjs";

export const PI_READ_ONLY_TOOLS = "read,grep,find,ls";
// The flags a Pi CLI must offer to run a read-only, ephemeral, JSON review.
export const PI_REQUIRED_FLAGS = Object.freeze(["--print", "--mode", "--no-session", "--tools", "--thinking",
  "--model", "--no-mcp", "--no-context-files", "--no-approve"]);

const list = (value) => Array.isArray(value) ? value.map(text).filter(Boolean) : [];

// The instructions travel on stdin (Pi prepends piped input to the first
// prompt), so a large review packet never meets an argument-length limit.
export function piReviewInput(prompt, schema) {
  return `${prompt}\n\nUse only the read tools; never change a file. When you are done, answer with only one ` +
    `JSON object that matches this JSON Schema, with no prose before or after it and no code fence:\n` +
    JSON.stringify(schema);
}

export function piReviewerArguments(config) {
  return [
    "--print", "--mode", "json", "--no-session", "--no-mcp", "--no-skills", "--no-context-files",
    "--no-prompt-templates", "--no-approve", "--tools", PI_READ_ONLY_TOOLS,
    "--thinking", text(config.reasoningEffort) || "high",
    ...(text(config.provider) ? ["--provider", text(config.provider)] : []),
    "--model", config.modelId,
    ...list(config.extensions).flatMap((path) => ["-e", path]),
    "--", "Answer with only the JSON object the instructions above require."
  ];
}

// The JSON object in a reply: the whole reply, a fenced block, or the span
// from the first "{" to the last "}".
export function piReplyObject(reply) {
  const body = text(reply).replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const whole = parseJson(body);
  if (whole && typeof whole === "object" && !Array.isArray(whole)) return whole;
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  const span = start >= 0 && end > start ? parseJson(body.slice(start, end + 1)) : null;
  return span && typeof span === "object" && !Array.isArray(span) ? span : null;
}

// Pi JSON-mode events -> a Claude-style result envelope. A model request that
// failed ends the last assistant message with stopReason "error".
/** @returns {any} */
export function piResultEnvelope(stdout) {
  const events = String(stdout || "").split(/\r?\n/).filter(Boolean).map(parseJson).filter(Boolean);
  if (!events.length) return null;
  const session = events.find((event) => event.type === "session");
  const usage = { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
  let cost = 0, priced = false, reply = "", error = null, assistant = 0;
  for (const event of events) {
    if (event.type !== "message_end" || event.message?.role !== "assistant") continue;
    const message = event.message;
    assistant += 1;
    usage.input_tokens += Number(message.usage?.input) || 0;
    usage.output_tokens += Number(message.usage?.output) || 0;
    usage.cache_read_input_tokens += Number(message.usage?.cacheRead) || 0;
    usage.cache_creation_input_tokens += Number(message.usage?.cacheWrite) || 0;
    const total = message.usage?.cost?.total;
    if (Number.isFinite(total)) { cost += total; priced = true; }
    const said = (message.content || []).filter((part) => part?.type === "text").map((part) => part.text).join("\n");
    if (text(said)) reply = said;
    error = message.stopReason === "error" ? text(message.errorMessage) || "model request failed" : null;
  }
  if (!session && !assistant) return { envelopeError: "missing-session" };
  const structured = error ? null : piReplyObject(reply);
  return {
    type: "result", session_id: text(session?.id) || null, is_error: Boolean(error) || !assistant,
    result: error || reply, usage, total_cost_usd: priced ? cost : null,
    ...(structured ? { structured_output: structured } : {})
  };
}

export function piReviewerFailure(result, envelope, sessionId) {
  if (envelope?.envelopeError)
    return { status: "error", sessionId: sessionId || null,
      summary: `Pi reviewer returned no session (${envelope.envelopeError})` };
  if (result.error || result.status !== 0 || !envelope || envelope.is_error)
    return { status: "error", sessionId: sessionId || null,
      summary: `Pi reviewer failed: ${envelope?.is_error && text(envelope.result) ? text(envelope.result) : diagnostic(result)}` };
  return null;
}

export function piReviewerEnvironment(env, changeId, envFrom = []) {
  return { ...reviewerEnvironment(env, changeId, envFrom), PI_SKIP_VERSION_CHECK: "1" };
}

// One spawn step (the caller drives it synchronously or asynchronously):
// returns { envelope, sessionId, failure }.
export function* piReviewSteps(config, { prompt, schema, workspace, env, changeId, timeoutMs }) {
  const result = yield [config.executable, piReviewerArguments(config), {
    cwd: workspace, encoding: "utf8", input: piReviewInput(prompt, schema),
    timeout: Number(timeoutMs || config.timeoutMs || 30 * 60 * 1000),
    maxBuffer: 64 * 1024 * 1024, env: piReviewerEnvironment(env, changeId, config.envFrom)
  }];
  const envelope = piResultEnvelope(result.stdout);
  const sessionId = text(envelope?.session_id) || null;
  return { envelope, sessionId, failure: piReviewerFailure(result, envelope, sessionId) };
}

// The configured review on Pi. `context` carries persist, normalizeReview,
// and recordUsage from the configured-reviewer runtime; `prompt` is its
// review prompt for this packet.
export function* runPiReviewSteps(context, config, changeId, workspace, packet, forbiddenSessionIds, prompt) {
  const { envelope, sessionId, failure } = yield* piReviewSteps(config, { prompt, schema: REVIEW_SCHEMA, workspace,
    env: context.env, changeId, timeoutMs: config.timeoutMs });
  const forbidden = Boolean(sessionId) && forbiddenSessionIds.some((value) =>
    text(value).toLowerCase() === sessionId.toLowerCase());
  if (envelope && !envelope.envelopeError && sessionId && !forbidden)
    context.recordUsage?.(config, changeId, sessionId, envelope);
  if (failure) return context.persist(config, changeId, workspace, failure);
  if (!sessionId) return context.persist(config, changeId, workspace, {
    status: "error", sessionId: null, summary: "Pi reviewer did not return an actual fresh session ID" });
  return context.normalizeReview(config, changeId, workspace, envelope.structured_output || null,
    sessionId, forbiddenSessionIds, packet);
}

// Readiness without a paid request: the CLI offers the required flags, and
// `pi auth check` reports the provider's credential ready. A provider an
// extension registers is unknown to `auth check` (it loads no extensions), so
// that answer is soft and the credential is proved on dispatch, like a Codex
// on an API key; `auth: "skip"` skips the probe.
export function* piStatusSteps(config, root) {
  const surface = yield [config.executable, ["--help"], {
    cwd: root, encoding: "utf8", timeout: 15_000, maxBuffer: 8 * 1024 * 1024
  }];
  const help = `${surface.stdout || ""}\n${surface.stderr || ""}`;
  if (surface.error || surface.status !== 0 || !PI_REQUIRED_FLAGS.every((flag) => help.includes(flag)))
    return { ok: false, reviewer: config.identity, check: "cli-contract",
      detail: "Pi lacks the print/JSON/read-only/session flags required by Foundation; run 'pi update self'" };
  if (config.auth === "skip") return null;
  const auth = yield [config.executable, ["auth", "check", "--json",
    ...(text(config.provider) ? ["--provider", text(config.provider)] : ["--model", config.modelId])], {
    cwd: root, encoding: "utf8", timeout: 30_000, maxBuffer: 4 * 1024 * 1024
  }];
  const state = parseJson(text(auth.stdout));
  if (!auth.error && (auth.status === 0 || state?.reason === "provider_not_found")) return null;
  const provider = text(config.provider) || "<provider>";
  return { ok: false, reviewer: config.identity, check: "authentication",
    detail: `Pi has no ready credential for ${text(config.provider) || config.modelId} (${
      state?.status ? `${state.status}${state.reason ? `: ${state.reason}` : ""}` : diagnostic(auth)}); ` +
      `run 'pi auth login ${provider}'` };
}

// The visual reviewer on Pi: same contract as the Claude runner
// ({ prompt, schema, workspace } -> review object or { error }).
export function piVisualRunner({ config, env = process.env, spawn, timeoutMs = 30 * 60 * 1000 }) {
  return ({ prompt, schema, workspace }) => {
    const steps = piReviewSteps(config, { prompt, schema, workspace, env,
      changeId: env.FOUNDATION_CHANGE_ID || "", timeoutMs });
    /** @type {any} */
    let step = steps.next();
    while (!step.done) step = steps.next(spawn(...step.value));
    const { envelope, failure } = step.value;
    if (failure) return { error: failure.summary };
    return envelope.structured_output || { error: "Pi reviewer returned no JSON object" };
  };
}
