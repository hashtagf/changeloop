# Evidence and proof contracts, shard c: the Playwright browser adapter,
# telemetry, and waivers. Sourced at the end of evidence-proof.sh (file-size
# ceiling), so it shares that file's environment, helpers, and shard choice.
[ -n "${TMP:-}" ] && command -v shard_selected >/dev/null 2>&1 || {
  echo "contract fragment: run it through .claude/tests/harness/run-harness-tests.sh" >&2
  exit 2
}

# The Playwright adapter requires structured claim annotations. A deterministic
# fake reporter pins parsing without downloading browser binaries in unit CI.
if shard_selected all c c-browser; then
rapid_change 'Browser adapter' browser-adapter
printf '%s\n' '#!/usr/bin/env sh' \
  'printf "%s\\n" "{\"suites\":[{\"specs\":[{\"tests\":[{\"annotations\":[{\"type\":\"claim\",\"description\":\"browser-outcome\"}],\"results\":[{\"status\":\"passed\"}]}]}]}]}"' \
  > fake-playwright.sh
chmod +x fake-playwright.sh
evidence_v2 browser-adapter '{"id":"browser-outcome","scenario":"Rendered behavior passes","impact":"low","capabilities":["browser"]}' \
  '"browser": {"adapter":"playwright","command":["sh","fake-playwright.sh"],"project":"chromium","inputMode":"browser-automation"}'
complete_tasks browser-adapter
node .claude/harness/foundation.mjs doctor --stage change \
  --change browser-adapter > "$TMP/change-doctor.txt" 2>&1 || true
assert_file_contains "change-stage doctor treats future project dependencies as planned" \
  "$TMP/change-doctor.txt" "playwright:package: install and lock @playwright/test"
if node .claude/harness/foundation.mjs doctor \
  --change browser-adapter > "$TMP/browser-doctor.txt" 2>&1; then
  fail "doctor catches missing project-owned Playwright dependency"
else
  pass "doctor catches missing project-owned Playwright dependency"
fi
assert_file_contains "doctor gives Playwright dependency action" \
  "$TMP/browser-doctor.txt" "install and lock @playwright/test"
printf '%s\n' '{"devDependencies":{"@playwright/test":"1.0.0"}}' > package.json
mkdir -p node_modules/.bin
cp fake-playwright.sh node_modules/.bin/playwright
chmod +x node_modules/.bin/playwright
assert_cmd_zero "Playwright adapter maps annotated claims" \
  node .claude/harness/foundation.mjs proof-execute browser-adapter
assert_file_contains "browser receipt records automation input mode" \
  .foundation/receipts/browser-adapter/browser.json '"inputMode": "browser-automation"'
sed -i.bak 's/browser-outcome/browser-missing-annotation/g' \
  openspec/changes/browser-adapter/evidence.yaml
rm openspec/changes/browser-adapter/evidence.yaml.bak
if node .claude/harness/foundation.mjs proof-execute browser-adapter >/dev/null 2>&1; then
  fail "Playwright adapter rejects missing claim annotations"
else
  pass "Playwright adapter rejects missing claim annotations"
fi
assert_file_contains "missing browser claim is inconclusive, not guessed pass" \
  .foundation/receipts/browser-adapter/browser.json '"status": "inconclusive"'

fi

if shard_selected all c c-telemetry; then
output="$(node .claude/harness/foundation.mjs new 'Tiny copy edit' --rapid)"
assert_contains "creates rapid change" "$output" "foundation-rapid"
node .claude/harness/foundation.mjs resolve tiny-copy-edit --impact low --coupling isolated --security auth >/dev/null
schema="$(jq -r '.schema' .foundation/runtime/tiny-copy-edit.json 2>/dev/null || true)"
assert_eq "semantic security upgrades rapid lane" "foundation-standard" "$schema"
sed -i.bak \
  's/"capabilities": \["test"\]/"capabilities": ["browser", "mutation"]/' \
  openspec/changes/tiny-copy-edit/evidence.yaml
rm openspec/changes/tiny-copy-edit/evidence.yaml.bak

if node .claude/harness/foundation.mjs receipt tiny-copy-edit browser pass \
  --foreground-required yes --foreground-available no --input-mode os-input \
  --observed "fixture browser evidence" --source harness-test --artifact app.txt >/dev/null 2>&1; then
  fail "browser foreground mismatch cannot pass"
else
  pass "browser foreground mismatch cannot pass"
fi

if node .claude/harness/foundation.mjs receipt tiny-copy-edit mutation pass \
  --classification crash --observed "fixture mutation evidence" \
  --source harness-test --artifact app.txt >/dev/null 2>&1; then
  fail "mutation crash cannot pass"
else
  pass "mutation crash cannot pass"
fi

event="$(node .claude/harness/foundation.mjs event tiny-copy-edit --request req-1 --operation build)"
assert_contains "watchdog records request" "$event" "BUDGET tiny-copy-edit"
assert_file_exists "event ledger created" ".foundation/logs/tiny-copy-edit/events.jsonl"
node .claude/harness/foundation.mjs event tiny-copy-edit --request req-2 \
  --operation build --model sonnet --repo root --task T001 \
  --input 10 --output 2 >/dev/null
if node .claude/harness/foundation.mjs event tiny-copy-edit \
  --request req-1 --operation build >/dev/null 2>&1; then
  fail "watchdog rejects duplicate request identity"
else
  pass "watchdog rejects duplicate request identity"
fi
printf '%s\n' \
  '{"request_id":"host-1","model":"codex","usage":{"input_tokens":120,"output_tokens":30,"cache_read_input_tokens":20}}' \
  > "$TMP/codex-events.jsonl"
telemetry="$(node .claude/harness/foundation.mjs telemetry-import tiny-copy-edit \
  "$TMP/codex-events.jsonl" --format codex)"
assert_contains "host telemetry adapter imports authoritative usage" \
  "$telemetry" "imported 1"
metrics="$(node .claude/harness/foundation.mjs metrics tiny-copy-edit)"
assert_contains "metrics combine host telemetry with observed operations" \
  "$metrics" '"measurement": "operations-and-host-events"'
assert_contains "host telemetry contributes input tokens" \
  "$metrics" '"inputTokens": 130'
assert_contains "metrics attribute usage by model" \
  "$metrics" '"sonnet":'
assert_contains "metrics attribute usage by repository" \
  "$metrics" '"root":'
# 10+2 local, 120+30 host. The host row's 20 cache-read tokens are context
# re-read, not new work, so they are deliberately absent from this total.
assert_eq "watchdog accumulates known request tokens" "162" \
  "$(jq -r '.budget.usedTokens' .foundation/runtime/tiny-copy-edit.json)"
assert_eq "watchdog uses the current budget state schema" "4" \
  "$(jq -r '.budget.version' .foundation/runtime/tiny-copy-edit.json)"
# Targets derive from policy on every read, so over-budget is forced the honest
# way: a tiny policy budget plus real ingested usage that crosses it.
tiny_copy_policy_backup=""
if [ -f foundation.json ]; then
  cp foundation.json "$TMP/tiny-copy-policy-backup.json"
  tiny_copy_policy_backup=1
fi
printf '{"version":1,"execution":{"tokenBudgets":{"rapid":10000,"standard":10000}}}\n' \
  > foundation.json
auto_event="$(node .claude/harness/foundation.mjs event tiny-copy-edit \
  --request req-token-auto --operation build --input 19838)"
assert_not_contains "first exhaustion auto-continues without asking the user" \
  "$auto_event" "ASK_USER"
assert_eq "harness records its automatic continuation" "harness" \
  "$(jq -r '.budget.autoContinuation.owner // empty' .foundation/runtime/tiny-copy-edit.json)"
budget_event="$(node .claude/harness/foundation.mjs event tiny-copy-edit \
  --request req-token-limit --operation build --input 20001)"
assert_not_contains "a second exhaustion also auto-continues" \
  "$budget_event" "ASK_USER"
assert_not_contains "the event never names a budget user decision" \
  "$budget_event" "NEEDS_USER_DECISION"
assert_file_contains "over-budget request remains auditable" \
  ".foundation/logs/tiny-copy-edit/events.jsonl" '"requestId":"req-token-limit"'
budget_status="$(node .claude/harness/foundation.mjs metrics tiny-copy-edit)"
assert_not_contains "metrics never exposes an operator decision mode" \
  "$budget_status" '"mode": "operator-required"'
if budget_continue_output="$(node .claude/harness/foundation.mjs budget-continue \
  tiny-copy-edit --reason "finish required proof" --run tiny-copy-edit \
  --decision-ref fixture://user/continue-required-work 2>&1)"; then
  pass "operator can open an audited continuation window"
else
  fail "operator can open an audited continuation window — $budget_continue_output"
fi
assert_file_contains "budget continuation is audited" \
  ".foundation/logs/tiny-copy-edit/budget-events.jsonl" '"action":"continue"'
assert_eq "continuation preserves lifetime usage" "5" \
  "$(jq -r '.budget.lifetime.usedRequests' .foundation/runtime/tiny-copy-edit.json)"
assert_eq "continuation resets only the active window" "0" \
  "$(jq -r '.budget.window.usedRequests' .foundation/runtime/tiny-copy-edit.json)"
node .claude/harness/foundation.mjs event tiny-copy-edit \
  --request req-second-limit --operation build --input 20001 >/dev/null
if node .claude/harness/foundation.mjs budget-continue tiny-copy-edit \
  --reason "second required attempt" --run tiny-copy-edit \
  --decision-ref fixture://user/continue-second-attempt >/dev/null 2>&1; then
  pass "active run can extend its budget twice with separate operator approval"
else
  fail "active run can extend its budget twice with separate operator approval"
fi
node .claude/harness/foundation.mjs event tiny-copy-edit \
  --request req-third-limit --operation build --input 20001 >/dev/null
if node .claude/harness/foundation.mjs budget-continue tiny-copy-edit \
  --reason "third required attempt" --run tiny-copy-edit \
  --decision-ref fixture://user/continue-third-attempt >/dev/null 2>&1; then
  pass "active run can use the configured third continuation"
else
  fail "active run can use the configured third continuation"
fi
node .claude/harness/foundation.mjs event tiny-copy-edit \
  --request req-continuation-ceiling --operation build --input 20001 >/dev/null
if node .claude/harness/foundation.mjs budget-continue tiny-copy-edit \
  --reason "fourth required attempt" --run tiny-copy-edit \
  --decision-ref fixture://user/continue-fourth-attempt >/dev/null 2>&1; then
  fail "active run stops at the configured continuation ceiling"
else
  pass "active run stops at the configured continuation ceiling"
fi

# Claude usage belongs to assistant requests in the session transcript, not to
# PostToolUse. Native import reads the nested schema, imports subagents once,
# keeps cache classes separate, and never copies prompt text.
CLAUDE_TRANSCRIPT="$TMP/claude-native.jsonl"
mkdir -p "$TMP/claude-native/subagents"
printf '%s\n' \
  '{"type":"user","sessionId":"claude-native","timestamp":"2026-07-30T00:00:10.000Z","message":{"role":"user","content":"DO-NOT-COPY-PRIVATE-PROMPT"}}' \
  '{"type":"assistant","requestId":"claude-main-1","sessionId":"claude-native","timestamp":"2026-07-30T00:00:00.000Z","message":{"id":"msg-main-1","role":"assistant","model":"claude-test","usage":{"input_tokens":100,"output_tokens":25,"cache_creation_input_tokens":40,"cache_read_input_tokens":60}}}' \
  > "$CLAUDE_TRANSCRIPT"
printf '%s\n' \
  '{"type":"assistant","agentId":"worker-1","sessionId":"claude-native","timestamp":"2026-07-30T00:00:01.000Z","message":{"id":"msg-worker-1","role":"assistant","model":"claude-test","usage":{"input_tokens":20,"output_tokens":5,"cache_creation_input_tokens":2,"cache_read_input_tokens":3}}}' \
  > "$TMP/claude-native/subagents/agent-worker-1.jsonl"
claude_sync="$(node .claude/harness/foundation.mjs telemetry-sync tiny-copy-edit \
  "$CLAUDE_TRANSCRIPT")"
assert_contains "native Claude transcript sync imports main and subagent requests" \
  "$claude_sync" "imported 2"
assert_file_not_contains "telemetry never copies prompt content" \
  ".foundation/logs/tiny-copy-edit/events.jsonl" "DO-NOT-COPY-PRIVATE-PROMPT"
assert_file_not_contains "transition timing never copies prompt content" \
  ".foundation/logs/tiny-copy-edit/user-transitions.jsonl" "DO-NOT-COPY-PRIVATE-PROMPT"
assert_file_contains "Claude cache creation tokens remain distinct" \
  ".foundation/logs/tiny-copy-edit/events.jsonl" '"cacheCreationTokens":40'
assert_file_contains "Claude cache read tokens remain distinct" \
  ".foundation/logs/tiny-copy-edit/events.jsonl" '"cacheReadTokens":60'
claude_sync="$(node .claude/harness/foundation.mjs telemetry-sync tiny-copy-edit \
  "$CLAUDE_TRANSCRIPT")"
assert_contains "incremental Claude sync does not recount requests" \
  "$claude_sync" "imported 0"
claude_wait_metrics="$(node .claude/harness/foundation.mjs metrics tiny-copy-edit)"
assert_contains "user transcript timestamps measure human wait" \
  "$claude_wait_metrics" '"humanWaitMs": 10000'

# An automatically bound session begins at the current byte offset, so earlier
# unrelated conversation is not attributed to the change. Later checkpoints
# consume only new request records under the phase established by packet.
BOUND_TRANSCRIPT="$TMP/bound-session.jsonl"
printf '%s\n' \
  '{"type":"assistant","requestId":"before-change","message":{"id":"before","role":"assistant","model":"claude-test","usage":{"input_tokens":999,"output_tokens":999}}}' \
  > "$BOUND_TRANSCRIPT"
FOUNDATION_CLAUDE_SESSION_ID=bound-session \
FOUNDATION_CLAUDE_TRANSCRIPT_PATH="$BOUND_TRANSCRIPT" \
  node .claude/harness/foundation.mjs sandbox create tiny-copy-edit >/dev/null
FOUNDATION_CLAUDE_SESSION_ID=bound-session \
FOUNDATION_CLAUDE_TRANSCRIPT_PATH="$BOUND_TRANSCRIPT" \
  node .claude/harness/foundation.mjs packet tiny-copy-edit --phase build >/dev/null
printf '%s\n' \
  '{"type":"assistant","requestId":"during-build","message":{"id":"during","role":"assistant","model":"claude-test","usage":{"input_tokens":11,"output_tokens":7}}}' \
  >> "$BOUND_TRANSCRIPT"
FOUNDATION_CLAUDE_SESSION_ID=bound-session \
FOUNDATION_CLAUDE_TRANSCRIPT_PATH="$BOUND_TRANSCRIPT" \
  node .claude/harness/foundation.mjs metrics tiny-copy-edit >/dev/null
assert_file_not_contains "session binding excludes pre-change transcript history" \
  ".foundation/logs/tiny-copy-edit/events.jsonl" '"requestId":"before-change"'
assert_file_contains "checkpoint sync attributes new requests to the active phase" \
  ".foundation/logs/tiny-copy-edit/events.jsonl" \
  '"operationId":"build","agentId":"orchestrator","modelId":"claude-test","requestId":"during-build"'
assert_eq "new host session opens a fresh budget window" "bound-session" \
  "$(jq -r '.budget.window.id' .foundation/runtime/tiny-copy-edit.json)"
assert_eq "session rollover preserves lifetime but resets run usage" "1" \
  "$(jq -r '.budget.window.usedRequests' .foundation/runtime/tiny-copy-edit.json)"

# Crossing a model budget must stop further exploration, not lock deterministic
# lifecycle commands. Telemetry is ingested and warns while the requested
# packet/readiness/proof command remains resumable and can reuse prior evidence.
printf '%s\n' \
  '{"type":"assistant","requestId":"over-budget-before-prove","message":{"id":"over-budget","role":"assistant","model":"claude-test","usage":{"input_tokens":20011,"output_tokens":7}}}' \
  >> "$BOUND_TRANSCRIPT"
resume_packet="$(FOUNDATION_CLAUDE_SESSION_ID=bound-session \
  FOUNDATION_CLAUDE_TRANSCRIPT_PATH="$BOUND_TRANSCRIPT" \
  node .claude/harness/foundation.mjs packet tiny-copy-edit --phase prove \
  2>"$TMP/over-budget-resume.err")"
assert_contains "over-budget telemetry does not block lifecycle resume" \
  "$resume_packet" '"packetType":"global"'
# Budget is advisory: even after every optional continuation is spent, the
# exhausted window auto-continues and the packet never asks the operator.
assert_not_contains "over-budget packet never requires an operator" \
  "$resume_packet" '"mode":"operator-required"'
assert_file_not_contains "over-budget lifecycle resume never asks the user" \
  "$TMP/over-budget-resume.err" "ASK_USER"
if [ -n "$tiny_copy_policy_backup" ]; then
  cp "$TMP/tiny-copy-policy-backup.json" foundation.json
else
  rm -f foundation.json
fi

fi

# A gate that executed and failed has a recorded exit: `change waive` withdraws
# the capability on an explicit host-recorded user decision, the receipts
# already earned stay valid, and the proof record carries the waiver. It is
# never a force-land — proof still has to end "pass", just over the reduced
# required set — and review/acceptance keep their own documented routes.
if shard_selected all c c-waive; then
rapid_change 'Waivable gate' waivable-gate
counting_provider waive-pass.sh waive-pass-count.txt '{"numTotalTests":1}'
printf '%s\n' '#!/usr/bin/env sh' 'exit 1' > waive-fail.sh
chmod +x waive-pass.sh waive-fail.sh
evidence_v2 waivable-gate '{"id":"waive-outcome","scenario":"A failing gate can be withdrawn on record","impact":"low","capabilities":["test","static-analysis"]}' \
  '"test": {"adapter":"test-discovery","command":["sh","waive-pass.sh"],"minimum":1,"inputs":["waive-pass.sh"]}' \
  '"static-analysis": {"adapter":"command","command":["sh","waive-fail.sh"],"inputs":["waive-fail.sh"]}'
complete_tasks waivable-gate
# The aggregate c/all lane ran the browser block above, which deliberately
# leaves activeProofRun behind. A standalone c-waive shard has no such state.
if [ -f .foundation/runtime/browser-adapter.json ]; then
  jq 'del(.activeProofRun)' .foundation/runtime/browser-adapter.json > "$TMP/waive-clear-run.json"
  cp "$TMP/waive-clear-run.json" .foundation/runtime/browser-adapter.json
fi
node .claude/harness/foundation.mjs proof-execute waivable-gate >/dev/null 2>&1 || true
assert_eq "the failing provider recorded a fail receipt" "fail" \
  "$(jq -r '.status' .foundation/receipts/waivable-gate/static-analysis.json)"
if prove_fail_output="$(node .claude/harness/foundation.mjs prove waivable-gate 2>&1)"; then
  fail "a failing gate must block finalize"
else
  assert_contains "a failed gate names the waive route beside the blocker" \
    "$prove_fail_output" "change waive waivable-gate"
fi
assert_cmd_fails_with "waive requires a host-recorded decision reference" \
  "requires --decision-ref" \
  node .claude/harness/foundation.mjs waive waivable-gate \
    --capability static-analysis --reason "vendor linter broken"
assert_cmd_fails_with "waive requires a reason" "requires --reason" \
  node .claude/harness/foundation.mjs waive waivable-gate \
    --capability static-analysis --decision-ref fixture://user/waive-static
assert_cmd_fails_with "review waiver requires review to be required" \
  "not required" \
  node .claude/harness/foundation.mjs waive waivable-gate \
    --capability review --reason "no reviewer" --decision-ref fixture://user/waive-review
assert_cmd_fails_with "acceptance keeps its withdrawal route" \
  "acceptance cannot be waived here" \
  node .claude/harness/foundation.mjs waive waivable-gate \
    --capability acceptance --reason "no acceptor" --decision-ref fixture://user/waive-acceptance
assert_cmd_fails_with "a capability that is not required cannot be waived" \
  "not required" \
  node .claude/harness/foundation.mjs waive waivable-gate \
    --capability deployment --reason "unused" --decision-ref fixture://user/waive-deployment
assert_cmd_zero "a failing gate is waived on user authority" \
  node .claude/harness/foundation.mjs waive waivable-gate \
    --capability static-analysis --reason "vendor linter broken upstream" \
    --decision-ref fixture://user/waive-static
waive_pass_runs="$(tr -d '\n' < .foundation/waive-pass-count.txt)"
assert_cmd_zero "proof run passes over the reduced required set" \
  node .claude/harness/foundation.mjs proof-run waivable-gate
assert_eq "the waive re-prove executed no providers" "$waive_pass_runs" \
  "$(tr -d '\n' < .foundation/waive-pass-count.txt)"
assert_cmd_zero "the proof record carries the waiver as an advisory" \
  jq -e '.advisories[] | select(.capability == "static-analysis" and .reason == "user-waived" and .authority.reference == "fixture://user/waive-static")' \
  .foundation/receipts/waivable-gate/proof.json
assert_cmd_zero "the waived provider left the proof provider set" \
  jq -e '.providers | index("static-analysis") | not' \
  .foundation/receipts/waivable-gate/proof.json
assert_cmd_zero "the waiver revokes on the same authority" \
  node .claude/harness/foundation.mjs waive waivable-gate \
    --capability static-analysis --revoke --decision-ref fixture://user/restore-static
assert_cmd_fails_with "a revoked waiver blocks finalize again" "static-analysis" \
  node .claude/harness/foundation.mjs prove waivable-gate
fi
