# Lessons

**Audience:** agents and maintainers starting an investigation or change in
this project. Change Loop reads this file as grounding before investigations
and changes, and shows the one or two lessons that fit when a repair touches
their files or fails with their code. It is project-owned: Change Loop seeds
it once and never rewrites it; `cloop lessons add` only adds a row.

Write a row so it can be found: open with the finding code, say what went
wrong, then `Worked:` with what fixed it, then `Files:` with the paths or globs
it applies to, each in backticks. Keep about 50: `cloop lessons --pretty`
suggests what to retire, and `cloop lessons retire <id> --reason <why>` moves a
wrong or outdated row to `lessons-archive.md`.

Each lesson is a durable rule learned from an incident in
[incidents/](incidents/). Keep one line per lesson, newest first, and link its
incident. When a lesson becomes a rule, a check, or a test, say where in
"Enforced by" and keep the line as history: a project file (`test/refund.test.js`,
`eslint.config.js`) or a quality lane (`quality:duplication`). Prose such as a
note in AGENTS.md does not count; when no check can catch it, write
`judgment: <why>`. `cloop lessons` and `cloop doctor` list recurring lessons
that still lack a check.

| Date | Lesson | Incident | Enforced by |
|---|---|---|---|
