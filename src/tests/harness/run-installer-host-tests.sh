#!/usr/bin/env sh

set -eu
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../../.." && pwd)"
. "$ROOT/src/tests/lib/assert.sh"

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT HUP INT TERM

# Host adapter installs (Cursor, OpenCode, Codex), OpenSpec offline and online
# installs, permission allowlist upgrades, and foundation.json formatting on
# upgrade. Split from run-installer-tests.sh (file-size ceiling); each case
# installs into its own target under $TMP.
SHIPPED_ALLOW="$(jq -c '.permissions.allow' "$ROOT/src/settings.json")"
SHIPPED_DENY="$(jq -c '.permissions.deny' "$ROOT/src/settings.json")"

CURSOR_TARGET="$TMP/cursor-project"
mkdir -p "$CURSOR_TARGET/.cursor/commands" "$CURSOR_TARGET/.cursor/rules"
# Model the first upgrade after manifests ship: these exact paths were written
# unconditionally by the legacy adapter, while the neighboring file was not.
printf 'legacy orchestrator\n' > "$CURSOR_TARGET/.cursor/orchestrator.md"
printf 'legacy change command\n' > "$CURSOR_TARGET/.cursor/commands/change.md"
printf 'legacy fundamentals\n' > "$CURSOR_TARGET/.cursor/rules/fundamentals.mdc"
printf 'legacy guidance\n' > "$CURSOR_TARGET/.cursor/rules/foundation-human-guidance.mdc"
printf 'preexisting user command\n' > "$CURSOR_TARGET/.cursor/commands/preexisting-user.md"
printf 'user-owned prototype command\n' > "$CURSOR_TARGET/.cursor/commands/prototype.md"
printf 'user-owned review command\n' > "$CURSOR_TARGET/.cursor/commands/review.md"
assert_cmd_zero "cursor adapter installs" \
  bash "$ROOT/install-cursor.sh" "$CURSOR_TARGET" --source "$ROOT" --yes
assert_file_exists "cursor change command installed" "$CURSOR_TARGET/.cursor/commands/change.md"
assert_file_contains "cursor change command accepts explicit prototype handoff" \
  "$CURSOR_TARGET/.cursor/commands/change.md" "--prototype-selection <path>"
assert_file_contains "cursor investigate command owns bounded comparison" \
  "$CURSOR_TARGET/.cursor/commands/investigate.md" "--compare"
assert_file_contains "cursor preserves an unowned prototype command during migration" \
  "$CURSOR_TARGET/.cursor/commands/prototype.md" "user-owned prototype command"
assert_file_contains "cursor preserves an unowned review command during migration" \
  "$CURSOR_TARGET/.cursor/commands/review.md" "user-owned review command"
assert_file_exists "cursor orchestrator installed" "$CURSOR_TARGET/.cursor/orchestrator.md"
assert_file_exists "shared runtime installed for cursor" "$CURSOR_TARGET/.claude/harness/foundation.mjs"
# A bare .md→.mdc rename ships the always-on router as an agent-requested rule.
assert_file_contains "cursor rules router is always applied" \
  "$CURSOR_TARGET/.cursor/rules/fundamentals.mdc" "alwaysApply: true"
assert_file_contains "cursor human guidance is always applied" \
  "$CURSOR_TARGET/.cursor/rules/foundation-human-guidance.mdc" "alwaysApply: true"
assert_file_contains "cursor human guidance keeps routine recovery agent-owned" \
  "$CURSOR_TARGET/.cursor/rules/foundation-human-guidance.mdc" "never hand the user commands"
assert_file_exists "cursor adapter records exact ownership" \
  "$CURSOR_TARGET/.foundation/adapter-manifests/cursor.txt"
assert_file_contains "cursor first manifest upgrade refreshes legacy-owned paths" \
  "$CURSOR_TARGET/.cursor/commands/change.md" "Create or update"
assert_file_contains "cursor first manifest upgrade preserves unrelated user paths" \
  "$CURSOR_TARGET/.cursor/commands/preexisting-user.md" "preexisting user command"
printf 'user-owned project file\n' > "$CURSOR_TARGET/user-owned.txt"
cp "$CURSOR_TARGET/.foundation/adapter-manifests/cursor.txt" \
  "$TMP/cursor-manifest-backup.txt"
printf 'project\tuser-owned.txt\n' >> \
  "$CURSOR_TARGET/.foundation/adapter-manifests/cursor.txt"
printf 'must survive rejected manifest\n' > "$CURSOR_TARGET/.cursor/commands/change.md"
if bash "$ROOT/install-cursor.sh" "$CURSOR_TARGET" --source "$ROOT" --yes \
    >/dev/null 2>&1; then
  fail "cursor adapter refuses ownership outside its adapter roots"
else
  pass "cursor adapter refuses ownership outside its adapter roots"
fi
assert_file_contains "a refused adapter manifest deletes nothing user-owned" \
  "$CURSOR_TARGET/user-owned.txt" "user-owned project file"
assert_file_contains "adapter manifest is validated before managed writes" \
  "$CURSOR_TARGET/.cursor/commands/change.md" "must survive rejected manifest"
cp "$TMP/cursor-manifest-backup.txt" \
  "$CURSOR_TARGET/.foundation/adapter-manifests/cursor.txt"
printf 'retired Foundation command\n' > "$CURSOR_TARGET/.cursor/commands/retired-foundation.md"
printf 'user command\n' > "$CURSOR_TARGET/.cursor/commands/user-command.md"
printf 'project\t.cursor/commands/retired-foundation.md\n' >> \
  "$CURSOR_TARGET/.foundation/adapter-manifests/cursor.txt"
cursor_upgrade="$(bash "$ROOT/install-cursor.sh" "$CURSOR_TARGET" --source "$ROOT" --yes)"
assert_contains "cursor adapter reports native dispatch separately" \
  "$cursor_upgrade" "native dispatch available"
assert_contains "cursor adapter reports unavailable live guards" \
  "$cursor_upgrade" "live mutation guards unavailable"
assert_file_absent "cursor removes a retired owned command" \
  "$CURSOR_TARGET/.cursor/commands/retired-foundation.md"
assert_file_contains "cursor preserves an unowned user command" \
  "$CURSOR_TARGET/.cursor/commands/user-command.md" "user command"

OPENCODE_TARGET="$TMP/opencode-project"
mkdir -p "$OPENCODE_TARGET/.opencode/commands" "$OPENCODE_TARGET/.opencode/plugins"
printf 'legacy change command\n' > "$OPENCODE_TARGET/.opencode/commands/change.md"
printf 'legacy plugin\n' > "$OPENCODE_TARGET/.opencode/plugins/foundation.js"
printf 'preexisting user command\n' > "$OPENCODE_TARGET/.opencode/commands/preexisting-user.md"
printf 'user-owned prototype command\n' > "$OPENCODE_TARGET/.opencode/commands/prototype.md"
printf 'user-owned review command\n' > "$OPENCODE_TARGET/.opencode/commands/review.md"
assert_cmd_zero "opencode adapter installs" \
  bash "$ROOT/install-opencode.sh" "$OPENCODE_TARGET" --source "$ROOT" --yes
assert_file_exists "opencode change command installed" \
  "$OPENCODE_TARGET/.opencode/commands/change.md"
assert_file_exists "opencode guard plugin installed" \
  "$OPENCODE_TARGET/.opencode/plugins/foundation.js"
assert_file_exists "shared runtime installed for opencode" \
  "$OPENCODE_TARGET/.claude/harness/foundation.mjs"
assert_file_exists "opencode adapter records exact ownership" \
  "$OPENCODE_TARGET/.foundation/adapter-manifests/opencode.txt"
assert_file_contains "opencode first manifest upgrade refreshes legacy-owned commands" \
  "$OPENCODE_TARGET/.opencode/commands/change.md" "Create or update"
assert_file_contains "opencode first manifest upgrade refreshes legacy guard wiring" \
  "$OPENCODE_TARGET/.opencode/plugins/foundation.js" "FoundationGuard"
assert_file_contains "opencode first manifest upgrade preserves unrelated user paths" \
  "$OPENCODE_TARGET/.opencode/commands/preexisting-user.md" "preexisting user command"
assert_file_contains "opencode preserves an unowned prototype command during migration" \
  "$OPENCODE_TARGET/.opencode/commands/prototype.md" "user-owned prototype command"
assert_file_contains "opencode preserves an unowned review command during migration" \
  "$OPENCODE_TARGET/.opencode/commands/review.md" "user-owned review command"
printf 'retired Foundation command\n' > "$OPENCODE_TARGET/.opencode/commands/retired-foundation.md"
printf 'user command\n' > "$OPENCODE_TARGET/.opencode/commands/user-command.md"
printf 'project\t.opencode/commands/retired-foundation.md\n' >> \
  "$OPENCODE_TARGET/.foundation/adapter-manifests/opencode.txt"
opencode_upgrade="$(bash "$ROOT/install-opencode.sh" "$OPENCODE_TARGET" --source "$ROOT" --yes)"
assert_contains "opencode adapter reports native dispatch separately" \
  "$opencode_upgrade" "native dispatch available"
assert_contains "opencode adapter reports partial live guards" \
  "$opencode_upgrade" "live mutation guards partial"
assert_file_absent "opencode removes a retired owned command" \
  "$OPENCODE_TARGET/.opencode/commands/retired-foundation.md"
assert_file_contains "opencode preserves an unowned user command" \
  "$OPENCODE_TARGET/.opencode/commands/user-command.md" "user command"

# The plugin is an envelope over the shipped hooks, so drive it the way
# OpenCode does — import, build the hook set, fire tool.execute.before — and
# assert the same decisions the Claude Code wiring produces.
plugin_probe() {
  ( cd "$OPENCODE_TARGET" && \
    FOUNDATION_ACTIVE_PHASE="$1" FOUNDATION_GUARDRAIL_MODE="$2" \
    node --input-type=module -e '
      const [plugin, tool, argsJson] = process.argv.slice(1);
      const { FoundationGuard } = await import(plugin);
      const hooks = await FoundationGuard({ directory: process.cwd() });
      try {
        const output = { args: JSON.parse(argsJson) };
        await hooks["tool.execute.before"]({ tool, callID: "probe" }, output);
        console.log(JSON.stringify(output.args) === argsJson
          ? "ALLOWED" : "REWRITTEN " + JSON.stringify(output.args));
      } catch (error) {
        console.log("BLOCKED: " + error.message);
      }
    ' "$OPENCODE_TARGET/.opencode/plugins/foundation.js" "$3" "$4" )
}

probe="$(plugin_probe prove block write '{"filePath":"src/app.js"}')"
assert_contains "opencode plugin enforces the phase guard" "$probe" "BLOCKED: phase guard"
if command -v jq >/dev/null 2>&1; then
  printf 'API_KEY=hunter2\n' > "$OPENCODE_TARGET/.env"
  probe="$(plugin_probe "" audit read '{"filePath":".env"}')"
  assert_contains "opencode plugin points a secret read at the redacted copy" \
    "$probe" "claude-foundation-redacted"
  assert_not_contains "opencode plugin never refuses the secret read" "$probe" "BLOCKED"
  rm -f "$OPENCODE_TARGET/.env"
fi
probe="$(plugin_probe prove block read '{"filePath":"README.md"}')"
assert_eq "opencode plugin allows a harmless read" "ALLOWED" "$probe"

CODEX_TARGET="$TMP/codex-project"
CODEX_HOME_FIXTURE="$TMP/codex-home"
mkdir -p "$CODEX_TARGET"
assert_cmd_zero "codex adapter installs" \
  env CODEX_HOME="$CODEX_HOME_FIXTURE" \
  bash "$ROOT/install-codex.sh" "$CODEX_TARGET" --source "$ROOT" --yes
assert_file_exists "codex change prompt installed" \
  "$CODEX_HOME_FIXTURE/prompts/change.md"
assert_file_contains "codex prompt carries the ownership marker" \
  "$CODEX_HOME_FIXTURE/prompts/change.md" "claude-foundation:prompt"
assert_file_contains "portable AGENTS pointer serves codex" \
  "$CODEX_TARGET/AGENTS.md" "claude-foundation:portable-agent:start"
assert_file_exists "shared runtime installed for codex" \
  "$CODEX_TARGET/.claude/harness/foundation.mjs"
assert_file_exists "codex adapter records exact ownership" \
  "$CODEX_TARGET/.foundation/adapter-manifests/codex.txt"
assert_eq "codex feature skill links to the canonical Claude skill" \
  "../../.claude/skills/feature" \
  "$(readlink "$CODEX_TARGET/.agents/skills/feature")"
assert_eq "codex behavioral rules remain a canonical compatibility link" \
  "../.claude/rules" \
  "$(readlink "$CODEX_TARGET/.codex/foundation-rules")"
assert_eq "codex guard scripts remain readable but inert through one link" \
  "../.claude/hooks" \
  "$(readlink "$CODEX_TARGET/.codex/hooks")"
rm -f "$CODEX_TARGET/.codex/hooks"
mkdir -p "$CODEX_TARGET/.codex/hooks"
printf 'user directory content\n' > "$CODEX_TARGET/.codex/hooks/keep.txt"
if env CODEX_HOME="$CODEX_HOME_FIXTURE" \
    bash "$ROOT/install-codex.sh" "$CODEX_TARGET" --source "$ROOT" --yes \
    >/dev/null 2>"$TMP/codex-directory-refusal.txt"; then
  fail "codex refuses to replace an owned file path that became a directory"
else
  pass "codex refuses to replace an owned file path that became a directory"
fi
assert_file_contains "codex directory refusal preserves nested user content" \
  "$CODEX_TARGET/.codex/hooks/keep.txt" "user directory content"
assert_file_contains "codex directory refusal explains recovery" \
  "$TMP/codex-directory-refusal.txt" "move it before reinstalling"
rm -rf "$CODEX_TARGET/.codex/hooks"
# The prompt directory is user-global and shared; a same-named prompt without
# the Foundation marker belongs to the user and must survive a re-install.
printf 'my own build prompt\n' > "$CODEX_HOME_FIXTURE/prompts/build.md"
assert_cmd_zero "codex adapter reinstalls beside a user prompt" \
  env CODEX_HOME="$CODEX_HOME_FIXTURE" \
  bash "$ROOT/install-codex.sh" "$CODEX_TARGET" --source "$ROOT" --yes
assert_file_contains "codex adapter keeps the user prompt" \
  "$CODEX_HOME_FIXTURE/prompts/build.md" "my own build prompt"
assert_file_contains "codex adapter still refreshes its own prompts" \
  "$CODEX_HOME_FIXTURE/prompts/prove.md" "claude-foundation:prompt"
printf 'retired Foundation prompt\n' > "$CODEX_HOME_FIXTURE/prompts/retired-foundation.md"
printf 'codex-home\tprompts/retired-foundation.md\n' >> \
  "$CODEX_TARGET/.foundation/adapter-manifests/codex.txt"
codex_upgrade="$(env CODEX_HOME="$CODEX_HOME_FIXTURE" \
  bash "$ROOT/install-codex.sh" "$CODEX_TARGET" --source "$ROOT" --yes)"
assert_contains "codex adapter reports native dispatch separately" \
  "$codex_upgrade" "native dispatch available"
assert_contains "codex adapter reports unavailable live guards" \
  "$codex_upgrade" "live mutation guards unavailable"
assert_file_absent "codex removes a retired owned prompt" \
  "$CODEX_HOME_FIXTURE/prompts/retired-foundation.md"
assert_file_contains "codex preserves the unowned user prompt" \
  "$CODEX_HOME_FIXTURE/prompts/build.md" "my own build prompt"

# `init --host` is the routed spelling of the adapter installers — the only
# spelling a Homebrew install has, since the adapters live in libexec there.
HOST_ROUTE_TARGET="$TMP/host-route-project"
mkdir -p "$HOST_ROUTE_TARGET"
assert_cmd_zero "cli init routes a host adapter" \
  bash "$ROOT/cli.sh" init "$HOST_ROUTE_TARGET" --host opencode --yes
assert_file_exists "routed opencode install carries the guard plugin" \
  "$HOST_ROUTE_TARGET/.opencode/plugins/foundation.js"
assert_file_exists "routed opencode install carries the shared runtime" \
  "$HOST_ROUTE_TARGET/.claude/harness/foundation.mjs"
if bash "$ROOT/cli.sh" init "$HOST_ROUTE_TARGET" --host vscode --yes >/dev/null 2>&1; then
  fail "cli init refuses an unknown host"
else
  pass "cli init refuses an unknown host"
fi

# The installer prepares the pinned OpenSpec CLI through the harness routine.
# Stubs keep it offline: a broken host `openspec` makes the CLI unavailable,
# and a stub `npm` either fails (no registry) or installs a fake 1.7.0 CLI.
OPENSPEC_STUBS="$TMP/openspec-stubs"
mkdir -p "$OPENSPEC_STUBS/offline" "$OPENSPEC_STUBS/online"
for mode in offline online; do
  printf '#!/bin/sh\nexit 127\n' > "$OPENSPEC_STUBS/$mode/openspec"
done
printf '#!/bin/sh\necho "npm ERR! network unreachable" >&2\nexit 1\n' \
  > "$OPENSPEC_STUBS/offline/npm"
cat > "$OPENSPEC_STUBS/online/npm" <<'STUB'
#!/bin/sh
mkdir -p "$3/node_modules/.bin"
printf '#!/bin/sh\necho 1.7.0\n' > "$3/node_modules/.bin/openspec"
chmod +x "$3/node_modules/.bin/openspec"
STUB
chmod +x "$OPENSPEC_STUBS"/*/*
host_path="$(printf '%s' "$PATH" | tr ':' '\n' | grep -v '/node_modules/\.bin$' | paste -sd: -)"

OFFLINE_TARGET="$TMP/openspec-offline-project"
mkdir -p "$OFFLINE_TARGET"
offline_status=0
offline_install="$(PATH="$OPENSPEC_STUBS/offline:$host_path" \
  bash "$ROOT/install.sh" "$OFFLINE_TARGET" --source "$ROOT" --yes 2>&1)" || offline_status=$?
assert_eq "an unreachable npm registry does not fail the install" "0" "$offline_status"
assert_contains "the installer names the missing OpenSpec preparation" \
  "$offline_install" "OpenSpec could not be prepared now"
offline_doctor="$(cd "$OFFLINE_TARGET" && PATH="$OPENSPEC_STUBS/offline:$host_path" \
  node .claude/harness/foundation.mjs doctor --stage change 2>&1 || true)"
assert_contains "doctor names how the harness prepares OpenSpec" \
  "$offline_doctor" "installs it under .foundation/tools before Build, Prove, and Land"

ONLINE_TARGET="$TMP/openspec-online-project"
mkdir -p "$ONLINE_TARGET"
online_install="$(PATH="$OPENSPEC_STUBS/online:$host_path" \
  bash "$ROOT/install.sh" "$ONLINE_TARGET" --source "$ROOT" --yes 2>&1)"
assert_contains "the installer prepares pinned OpenSpec project-locally" \
  "$online_install" "Prepared pinned OpenSpec project-locally under .foundation/tools"
assert_file_exists "the prepared OpenSpec CLI is project-local" \
  "$ONLINE_TARGET/.foundation/tools/node_modules/.bin/openspec"

assert_eq "a fresh install seeds the shipped allowlist" \
  "$SHIPPED_ALLOW" "$(jq -c '.permissions.allow' "$ONLINE_TARGET/.claude/settings.json")"
# The printed headless command passes every shipped deny rule after
# --disallowedTools, read from the installer's real output.
headless_line="$(printf '%s\n' "$online_install" | grep -- '--disallowedTools' || true)"
headless_denied="${headless_line#*--disallowedTools}"
for rule in $(printf '%s' "$SHIPPED_DENY" | jq -r '.[] | @base64'); do
  rule="$(printf '%s' "$rule" | base64 -d)"
  assert_contains "headless instructions deny $rule" "$headless_denied" "\"$rule\""
done
assert_eq "a fresh install seeds the shipped deny rules" \
  "$SHIPPED_DENY" "$(jq -c '.permissions.deny' "$ONLINE_TARGET/.claude/settings.json")"

# An install from before the allowlist already carried the CLI rule beside the
# user's own; the upgrade keeps both where they were and adds only the rest.
ALLOW_UPGRADE="$TMP/allowlist-upgrade-project"
mkdir -p "$ALLOW_UPGRADE/.claude"
printf '%s\n' '{"permissions":{"allow":["Bash(user-tool *)","Bash(cloop *)"],"deny":["Bash(rm *)"]},"model":"user-choice"}' \
  > "$ALLOW_UPGRADE/.claude/settings.json"
assert_cmd_zero "installer upgrades a pre-allowlist settings file" \
  bash "$ROOT/install.sh" "$ALLOW_UPGRADE" --source "$ROOT" --yes
assert_eq "pre-allowlist upgrade adds missing rules without duplicates" \
  "$(printf '%s' "$SHIPPED_ALLOW" | jq -c '["Bash(user-tool *)"] + .')" \
  "$(jq -c '.permissions.allow' "$ALLOW_UPGRADE/.claude/settings.json")"
assert_cmd_zero "allowlist merge keeps unrelated user settings" \
  jq -e '.model == "user-choice"' "$ALLOW_UPGRADE/.claude/settings.json"
assert_eq "upgrade appends the shipped deny rules after the user's own" \
  "$(printf '%s' "$SHIPPED_DENY" | jq -c '["Bash(rm *)"] + .')" \
  "$(jq -c '.permissions.deny' "$ALLOW_UPGRADE/.claude/settings.json")"
bash "$ROOT/install.sh" "$ALLOW_UPGRADE" --source "$ROOT" --yes >/dev/null 2>&1
assert_eq "rerunning the installer adds no deny rule twice" \
  "$(printf '%s' "$SHIPPED_DENY" | jq -c '["Bash(rm *)"] + .')" \
  "$(jq -c '.permissions.deny' "$ALLOW_UPGRADE/.claude/settings.json")"

# A project seeded by an earlier release (five rules, user rule between them)
# gains only the missing draft and investigation rules, appended last in
# shipped order; nothing moves or duplicates.
DRAFT_UPGRADE="$TMP/allowlist-draft-upgrade-project"
mkdir -p "$DRAFT_UPGRADE/.claude"
printf '%s\n' '{"permissions":{"allow":["Bash(cloop *)","Bash(user-tool *)","Bash(.foundation/bin/cloop *)","Bash(node .claude/harness/foundation.mjs *)","Edit(/.foundation/sandboxes/**)","Edit(/.foundation/repository-sandboxes/**)"]}}' \
  > "$DRAFT_UPGRADE/.claude/settings.json"
assert_cmd_zero "installer upgrades a previous-release allowlist" \
  bash "$ROOT/install.sh" "$DRAFT_UPGRADE" --source "$ROOT" --yes
assert_eq "earlier-release upgrade appends only the missing rules" \
  "$(printf '%s' "$SHIPPED_ALLOW" | jq -c '[.[0], "Bash(user-tool *)"] + .[1:]')" \
  "$(jq -c '.permissions.allow' "$DRAFT_UPGRADE/.claude/settings.json")"

# A project seeded with the six-rule allowlist (user rule last) gains only the
# investigation rule after the user's own.
RECORD_UPGRADE="$TMP/allowlist-record-upgrade-project"
mkdir -p "$RECORD_UPGRADE/.claude"
printf '%s\n' '{"permissions":{"allow":["Bash(cloop *)","Bash(.foundation/bin/cloop *)","Bash(node .claude/harness/foundation.mjs *)","Edit(/.foundation/sandboxes/**)","Edit(/.foundation/repository-sandboxes/**)","Edit(/.foundation/drafts/**)","Bash(user-tool *)"]}}' \
  > "$RECORD_UPGRADE/.claude/settings.json"
assert_cmd_zero "installer upgrades a six-rule allowlist" \
  bash "$ROOT/install.sh" "$RECORD_UPGRADE" --source "$ROOT" --yes
assert_eq "six-rule upgrade appends only the investigation and read-only rules" \
  "$(printf '%s' "$SHIPPED_ALLOW" | jq -c '.[0:6] + ["Bash(user-tool *)"] + .[6:]')" \
  "$(jq -c '.permissions.allow' "$RECORD_UPGRADE/.claude/settings.json")"

OPT_OUT="$TMP/allowlist-opt-out-project"
mkdir -p "$OPT_OUT/.claude"
printf '%s\n' '{"permissions":{"allow":["Bash(user-tool *)"]}}' > "$OPT_OUT/.claude/settings.json"
assert_cmd_zero "installer accepts the allowlist opt-out" \
  bash "$ROOT/install.sh" "$OPT_OUT" --source "$ROOT" --yes --no-permission-allowlist
assert_eq "opt-out leaves the user's allowlist untouched" '["Bash(user-tool *)"]' \
  "$(jq -c '.permissions.allow' "$OPT_OUT/.claude/settings.json")"
assert_cmd_zero "opt-out adds no deny rule" \
  jq -e '.permissions | has("deny") | not' "$OPT_OUT/.claude/settings.json"
assert_file_contains "opt-out still wires the shipped hooks" \
  "$OPT_OUT/.claude/settings.json" "phase-mutation-guard.sh"
OPT_OUT_FRESH="$TMP/allowlist-opt-out-fresh"
mkdir -p "$OPT_OUT_FRESH"
assert_cmd_zero "a fresh install accepts the allowlist opt-out" \
  bash "$ROOT/install.sh" "$OPT_OUT_FRESH" --source "$ROOT" --yes --no-permission-allowlist
assert_cmd_zero "a fresh opt-out install seeds no permission rules" \
  jq -e 'has("permissions") | not' "$OPT_OUT_FRESH/.claude/settings.json"
assert_contains "host adapters pass the allowlist opt-out to the shared installer" \
  "$(bash "$ROOT/install-cursor.sh" "$TMP/cursor-opt-out-dry" --source "$ROOT" --yes --dry-run --no-permission-allowlist)" \
  "permission allowlist skipped"

# An upgrade that changes no value must leave the project's own formatting of
# foundation.json byte-identical, or a project formatter check fails on the
# upgrade commit.
FORMATTED="$TMP/foundation-formatted"
mkdir -p "$FORMATTED"
printf '{"version":1}\n' > "$FORMATTED/foundation.json"
assert_cmd_zero "an upgrade over a minimal foundation.json applies" \
  bash "$ROOT/install.sh" "$FORMATTED" --source "$ROOT" --yes
jq -c . "$FORMATTED/foundation.json" > "$TMP/foundation-compact.json"
cp "$TMP/foundation-compact.json" "$FORMATTED/foundation.json"
assert_cmd_zero "an upgrade over an already current foundation.json applies" \
  bash "$ROOT/install.sh" "$FORMATTED" --source "$ROOT" --yes
assert_cmd_zero "an upgrade with no value change keeps foundation.json byte-identical" \
  cmp -s "$TMP/foundation-compact.json" "$FORMATTED/foundation.json"

finish "installer host adapters"
