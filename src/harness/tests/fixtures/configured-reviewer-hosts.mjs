// Fake reviewer hosts for configured-reviewer.test.mjs: a Claude CLI and a
// Codex CLI that answer their status probes and emit one review whose shape
// FAKE_CLAUDE_* / FAKE_CODEX_* environment variables select. Moved out of the
// test file (file-size ceiling); the scripts are byte-identical.
import { chmodSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const FAKE_CLAUDE = `#!/usr/bin/env node
const fs = require("node:fs");
const path = require("node:path");
const args = process.argv.slice(2);
if (args[0] === "auth" && args[1] === "status") {
  fs.appendFileSync(path.join(process.cwd(), "claude-status-probes.txt"), "auth\\n");
  if (process.env.CLAUDE_CODE_FAKE_CLAUDE_AUTH_FAIL === "1") process.exit(1);
  process.stdout.write(JSON.stringify({ loggedIn: true }));
  process.exit(0);
}
if (args[0] === "--help") {
  process.stdout.write("--print --output-format --json-schema --model --effort --permission-mode --tools --safe-mode --session-id --no-session-persistence");
  process.exit(0);
}
const emit = (value) => process.stdout.write(JSON.stringify([{
  type: "system", subtype: "init", session_id: value.session_id
}, value]));
const sessionId = args[args.indexOf("--session-id") + 1];
const countPath = path.join(process.cwd(), "claude-invocations.txt");
fs.appendFileSync(countPath, "review\\n");
const schema = JSON.parse(args[args.indexOf("--json-schema") + 1]);
fs.writeFileSync(path.join(process.cwd(), "claude-capture.json"), JSON.stringify({
  args, cwd: process.cwd(), changeId: process.env.FOUNDATION_CHANGE_ID,
  schemaRequired: schema.required, claudeCode: process.env.CLAUDECODE || null
}));
const review = process.env.CLAUDE_CODE_FAKE_CLAUDE_INVALID === "1"
  ? { status: "pass" }
  : process.env.CLAUDE_CODE_FAKE_CLAUDE_EMPTY_FAIL === "1"
    ? { status: "fail", summary: "failed without evidence", findings: [], verifiedFindingIds: [] }
  : process.env.CLAUDE_CODE_FAKE_CLAUDE_MINOR_FAIL === "1"
    ? { status: "fail", summary: "advisory only", verifiedFindingIds: [], findings: [
        { id: "F-MINOR", severity: "minor", path: "a.mjs", line: 1, message: "advisory", claimIds: [], verificationCaseIds: [] }
      ] }
  : process.env.CLAUDE_CODE_FAKE_CLAUDE_SPEC_GAPS === "1"
    ? { status: "pass", summary: "covered, with gaps", findings: [], verifiedFindingIds: [],
        scenarioCoverage: [], specGaps: [
          { scenario: "fractional count", reason: "lastN(items, 0.4) is not named" },
          { scenario: "fractional count", reason: "duplicate" },
          { scenario: "  ", reason: "blank" }
        ] }
  : process.env.CLAUDE_CODE_FAKE_CLAUDE_DUPLICATE === "1"
    ? { status: "pass", summary: "duplicate ids", findings: [], verifiedFindingIds: ["F1", " F1"] }
    : process.env.CLAUDE_CODE_FAKE_CLAUDE_DUPLICATE_FINDINGS === "1"
      ? { status: "fail", summary: "duplicate finding ids", verifiedFindingIds: [], findings: [
          { id: "F2", severity: "minor", path: "a.mjs", line: 1, message: "one", claimIds: ["c"], verificationCaseIds: ["v"] },
          { id: " F2", severity: "minor", path: "a.mjs", line: 2, message: "two", claimIds: ["c"], verificationCaseIds: ["v"] }
        ] }
      : { status: "pass", summary: "same-family fresh review passed", findings: [], verifiedFindingIds: [] };
emit({
  type: "result", subtype: "success", is_error: false,
  session_id: process.env.CLAUDE_CODE_FAKE_CLAUDE_SESSION || sessionId,
  usage: { input_tokens: 120, output_tokens: 35, cache_creation_input_tokens: 8, cache_read_input_tokens: 90 },
  total_cost_usd: 0.125, duration_ms: 1234,
  structured_output: review
});
`;

const FAKE_CODEX = `#!/usr/bin/env node
const fs = require("node:fs");
const args = process.argv.slice(2);
if (args[0] === "login" && args[1] === "status") process.exit(process.env.CLAUDE_CODE_FAKE_CODEX_LOGIN_FAIL === "1" ? 1 : 0);
if (args[0] === "doctor") process.exit(0);
if (args[0] === "exec" && args[1] === "--help") {
  process.stdout.write("--output-schema --ephemeral --sandbox --model --cd");
  process.exit(0);
}
const outputPath = args[args.indexOf("-o") + 1];
fs.writeFileSync(outputPath, JSON.stringify({
  status: "pass", summary: "fresh codex review passed",
  findings: [], verifiedFindingIds: []
}));
process.stdout.write(JSON.stringify({
  type: "thread.started", thread_id: "codex-review-session"
}) + "\\n");
process.stdout.write(JSON.stringify({ type: "turn.completed", usage: {
  input_tokens: 40, cached_input_tokens: 10, output_tokens: 5
} }) + "\\n");
`;

/** Writes both executables into `dir`; returns their paths. */
export function writeFakeReviewerHosts(dir) {
  const executable = join(dir, "fake-claude.cjs");
  const codexExecutable = join(dir, "fake-codex.cjs");
  writeFileSync(executable, FAKE_CLAUDE);
  writeFileSync(codexExecutable, FAKE_CODEX);
  chmodSync(executable, 0o755);
  chmodSync(codexExecutable, 0o755);
  return { executable, codexExecutable };
}
