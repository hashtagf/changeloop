---
name: onboard
description: "Use when a project, with or without Change Loop installed, needs setting up for agents: quality lanes and baselines, the feature map, module boundaries (ตั้งค่าโปรเจกต์ให้พร้อมใช้ Change Loop). Skip installing files (cloop init) and agent guides (claude-md)."
---

# Onboard a project

The harness reports missing setup; you draft what needs judgment; the
user decides what becomes binding.

## Steps

1. Run `cloop doctor --json`; run the next command of each non-`ok` `setup` row.
2. Quality: `cloop quality discover`, then `cloop quality init --write` when the
   config is missing (`references/multi-repository.md`); offer
   `test-commands`, or `test-setup` via `/change`.
3. Baselines: `cloop quality run`; ask once to baseline today's findings;
   on yes run
   `cloop quality baseline --write --decision-ref <answer> --reason <why>`.
4. Feature map: draft 5–20 user-facing features per
   `references/feature-map-guide.md`; the user edits them.
5. Codebase, static, verification (`references/codebase-guide.md`):
   domains, SDKs, boundaries, tool lanes, journeys, test environment.
6. Lessons: offer each `adoption.draft`; fill each Enforced by cell.
7. Guides (`references/guides.md`): agent guide, `REVIEW.md` risk levels,
   `SECURITY.md`, ADRs, runbooks.
8. Rules: draft `quality/rule-enforcement.json` per
   `references/rule-registry-guide.md`; the user confirms each layer.
9. UI and `verify` rows: `references/ui-readiness-guide.md`,
   `references/verify.md`.
10. Check: `cloop features --strict`, `cloop quality doctor` (offer hints;
    slow lanes per `references/fast-checks.md`), `cloop quality readiness --pretty`.

## Harness

Writes only `quality/foundation-quality.json`, `quality/baselines/**` (after the user's decision), `quality/rule-enforcement.json`, `openspec/feature-map.json`, and confirmed `REVIEW.md`/`SECURITY.md`.
Never edits product code, reruns `cloop init` unasked, wires evidence (`advance` does), commits, or pushes.
Without `cloop init`: skip doctor and lessons; Prove enforces nothing until init.

## References

- `references/feature-map-guide.md` — features and JSON shape.
- `playbook/engineering-playbook.md` — team playbook (Thai `.th.md`).
- `references/guides.md`, `references/verify.md`.
- `references/rule-registry-guide.md` — pyramid layers, registry.
- `references/ui-readiness-guide.md` — UI rows.
- `references/multi-repository.md` — many repositories.
- `references/fast-checks.md` — fast checks.
