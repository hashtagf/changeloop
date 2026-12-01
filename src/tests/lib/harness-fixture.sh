#!/usr/bin/env sh
# harness-fixture.sh — install the runtime into a temp project atomically.
#
# `cp foundation.mjs` followed by `cp -R runtime` is two copies with a window
# between them. A write landing in that window produces a fixture holding
# foundation.mjs at one revision and runtime/** at another, and the resulting
# failure surfaces at whichever call site first touches the mismatched pair —
# typically deep in Land, which reads as a flake rather than as a torn copy.
#
# Copy from `git archive HEAD` when the tree is a clean checkout of a git
# repository, so the fixture is a committed revision rather than whatever the
# developer is editing. Otherwise stage into a sibling directory and rename it
# into place, which at least makes the pair atomic.
#
# Usage: install_harness_fixture <source-root> <target-project>

install_harness_fixture() {
  fixture_source="$1"
  fixture_target="$2"
  fixture_stage="$fixture_target/.claude/.harness-staging.$$"

  rm -rf "$fixture_stage"
  mkdir -p "$fixture_stage" "$fixture_target/.claude"

  if git -C "$fixture_source" rev-parse --git-dir >/dev/null 2>&1 &&
     [ -z "$(git -C "$fixture_source" status --porcelain -- src/harness 2>/dev/null)" ]; then
    # Committed revision: one consistent snapshot by construction.
    git -C "$fixture_source" archive HEAD -- src/harness |
      tar -x -C "$fixture_stage" 2>/dev/null || fixture_stage_failed=1
    # Only tar's status reaches that `||`, and bsdtar (macOS) exits 0 on empty
    # input — so a failed `git archive` reads as a successful extraction and
    # skips the working-tree fallback. Check that the payload actually landed.
    [ -d "$fixture_stage/src/harness" ] || fixture_stage_failed=1
  else
    fixture_stage_failed=1
  fi

  if [ "${fixture_stage_failed:-0}" = 1 ]; then
    # Working tree (the normal case while developing): stage both halves, then
    # publish them with a single rename.
    unset fixture_stage_failed
    mkdir -p "$fixture_stage/src/harness"
    cp -R "$fixture_source/src/harness/." "$fixture_stage/src/harness/"
  fi

  rm -rf "$fixture_target/.claude/harness"
  # The source keeps the package in src/; a fixture project installs it as .claude/.
  mv "$fixture_stage/src/harness" "$fixture_target/.claude/harness"
  rm -rf "$fixture_stage"
}

# Change fixtures the evidence contracts repeat, kept byte-identical to the
# files they wrote inline. Run from the fixture project root.

# A rapid, resolved low-impact change: rapid_change '<title>' <id>
rapid_change() {
  node .claude/harness/foundation.mjs new "$1" --rapid >/dev/null
  node .claude/harness/foundation.mjs resolve "$2" \
    --impact low --coupling isolated >/dev/null
}

# Tick every task of a change: complete_tasks <id>
complete_tasks() {
  sed -i.bak 's/- \[ \]/- [x]/g' "openspec/changes/$1/tasks.md"
  rm "openspec/changes/$1/tasks.md.bak"
}

# An executable provider that counts its runs in .foundation/<counter> and
# prints <report>: counting_provider <script> <counter> '<report json>'
counting_provider() {
  _report="$(printf '%s' "$3" | sed 's/["\\]/\\&/g')"
  printf '%s\n' '#!/usr/bin/env sh' \
    'count=0' \
    "[ ! -f .foundation/$2 ] || count=\"\$(cat .foundation/$2)\"" \
    'count=$((count + 1))' \
    "printf \"%s\\\\n\" \"\$count\" > .foundation/$2" \
    "printf \"%s\\\\n\" \"$_report\"" > "$1"
  chmod +x "$1"
}

# A version-2 evidence file with one claim:
# evidence_v2 <id> '<claim json>' '<provider entry>'...
evidence_v2() {
  _change="$1"; _claim="$2"; shift 2
  {
    printf '%s\n' '{' '  "version": 2,' '  "providers": {'
    while [ "$#" -gt 1 ]; do printf '    %s,\n' "$1"; shift; done
    printf '    %s\n' "$1"
    printf '%s\n' '  },' '  "claims": [' "    $_claim" '  ]' '}'
  } > "openspec/changes/$_change/evidence.yaml"
}
