# 0003. Build in an isolated workspace; Land applies uncommitted diffs

**Status:** Accepted

## Context

Agents edit many files, sometimes wrongly, while the user may be editing the
same repository. Proof must describe exactly the bytes that will land, and a
failed apply must not corrupt the user's checkout or Git state.

## Decision

Build writes only inside a declared isolated workspace under
`.foundation/sandboxes/<change>`. Prove binds evidence to that workspace's
hash. Land prepares every writable repository first, checks that each target
still matches its baseline, applies the proven paths in dependency waves as
uncommitted working-tree changes with a backup and journal, and leaves every
Git HEAD and index unchanged. A conflict stops without overwriting the
user's edits; a failure rolls back.

## Consequences

- The user's checkout is untouched until Land, and recoverable after it.
- Proof is about the exact landed projection, not a moving target.
- The sandbox is not a security boundary: it protects apply integrity, not
  processes, network, or secrets.

## Alternatives considered

- **Edit the main checkout directly:** fastest, but unproven edits mix with
  the user's work and a bad change cannot be cleanly withdrawn.
- **Land as a commit or branch merge:** simple to revert, but it mutates
  HEAD and index, which Land must never do.
