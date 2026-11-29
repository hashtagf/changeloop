# Change: blocker ที่เป็นการเรียกคำสั่งด้วย flag ที่ไม่รองรับ ถูกจัดเป็น usage-invalid แทน authority-required และ blocker ที่การปฏิเสธของ CLI เองคือการบังคับใช้ (usage-invalid, unknown-change) นับว่ามี check แล้ว

- **Change:** `lesson-blocker-truth` · **Lane:** standard (impact or coupling above the rapid limit)
- **Review:** medium tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

usage error ไม่ถูกนับเป็นการขาด authority และการปฏิเสธที่บอกทางแก้นับว่ามี check

## เหตุผล

[Data] authority-required 11 ครั้งใน 6 changes; 5 ครั้งคือ 'does not support --flag' (repo-layer-scores x3, debt-test-duplication-2, allowlist-find-git); unknown-change 4 changes ทุกครั้ง CLI ปฏิเสธและบอก change start

## User story

- **P1** ในฐานะ ผู้ดูแล ฉันต้องการ lessons นับความผิดพลาดถูกชนิด เพื่อ ลงแรงแก้ถูกจุด Requirement: usage-invalid-kind, self-enforced-refusals.

## เกณฑ์ความสำเร็จ

- ข้อความ does not support --x ได้ usage-invalid
- แถว authority-required เก่าที่เป็น usage error ถูกจัดใหม่
- usage-invalid และ unknown-change ไม่ถูกนับว่าไม่มี check

## ขอบเขต

- **อยู่ในขอบเขต (`runtime-observability`):** BLOCKER_KINDS มี usage-invalid ก่อน authority; reclassifiedBlockerCode จัดแถวเก่า; SELF_ENFORCED_BLOCKERS
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยนข้อความ error ของ CLI
- ไม่จัดใหม่ code ที่ผู้เรียกประกาศ

## ผลกระทบและความเสี่ยง

ความเสี่ยงปานกลาง: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** medium
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

cloop lessons ไม่นับการเรียกคำสั่งด้วย flag ที่ไม่รองรับเป็นปัญหา authority อีก

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/observability/command-telemetry.mjs`, `.claude/harness/runtime/observability/lessons-runtime.mjs`, `.claude/harness/tests/telemetry-append.test.mjs`, `.claude/harness/tests/outcomes-lessons.test.mjs`, `openspec/specs/runtime-observability/spec.md`, `CHANGELOG.md`

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| usage-invalid-kind | บันทึกใหม่ | success | T001 | test: `.claude/harness/tests/telemetry-append.test.mjs`, `.claude/harness/tests/outcomes-lessons.test.mjs` | — |
|  | แถวเก่า | success | T001 |  |  |
|  | authority จริง | boundary | T001 |  |  |
|  | code ประกาศ | boundary | T001 |  |  |
| self-enforced-refusals | self-enforced | success | T001 | test: `.claude/harness/tests/telemetry-append.test.mjs`, `.claude/harness/tests/outcomes-lessons.test.mjs` | — |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (5).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (medium tier, standard model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | usage-invalid-kind |  |  |
| failure-path | covered | usage-invalid-kind |  |  |
| non-goals | covered | self-enforced-refusals |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for usage-invalid-kind, self-enforced-refusals.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | f1: USAGE_ERROR includes the alternative `\brequires a value for --`. The agreement names only '<command> does not support --<flag>'. The only 'requires a value' refusal in the runtime is `flag --${key} requires a value` (core/cli-flags.mjs:67), which the pattern does not match. The alternative is therefore dead and untested. A missing-value usage error is still recorded as policy-guard or whatever its text matches. Drop the alternative, or match the real message and add a test. (root/.claude/harness/runtime/observability/command-telemetry.mjs:11) | minor | ยังเปิดอยู่ | claude-opus |
| 1 | f2: The change adds its entry under a new `### Fixed` heading and leaves a second `### Fixed` directly below it, which holds the run-all entry. Unreleased now has two adjacent Fixed sections. Merge the new entry into the existing Fixed list. (root/CHANGELOG.md:28) | minor | ยังเปิดอยู่ | claude-opus |
| 2 | f1: `USAGE_ERROR` still includes the alternative `\brequires a value for --`. The agreement names only '<command> does not support --<flag>'. The only 'requires a value' refusal I know of is `flag --${key} requires a value` (core/cli-flags.mjs:67), which the pattern does not match, and no test covers the alternative. It is dead, speculative scope, and a missing-value usage error is still not classified as usage-invalid. Drop the alternative, or match the real message and add a test. (root/.claude/harness/runtime/observability/command-telemetry.mjs:11) | minor | ยังเปิดอยู่ | claude-opus |
| 2 | f2: The new entry sits under its own `### Fixed` heading, directly above the existing `### Fixed` heading that holds the run-all entry. Unreleased now has two adjacent Fixed sections. Merge the entry into the existing list. (root/CHANGELOG.md:28) | minor | ยังเปิดอยู่ | claude-opus |
| 2 | f3: The test is renamed to 'a recorded code other than the policy guard is regrouped only from a usage error', but its body is unchanged. It still records `contract-invalid` with a quality-gate reason and asserts the code is kept. It never records a usage-error reason, so it does not exercise the rule its title states. The lessons-level regroup of an old authority-required row is covered only by the new test at line 369. (root/.claude/harness/tests/outcomes-lessons.test.mjs:400) | minor | ยังเปิดอยู่ | claude-opus |
| 2 | f4: `reclassifiedBlockerCode` rewrites every recorded code that appears in `BLOCKER_KINDS` (quality-gate, unknown-change, workspace-boundary and others, not only authority-required) to usage-invalid when the reason matches `USAGE_ERROR`. `blockerKind` lets a caller-declared code win for any `BLOCKER_KINDS` entry, so a row recorded with a declared code from that list is rewritten if its reason merely contains 'does not support --'. The spec says declared codes are not touched, and only `decision-required` and `execution-indeterminate` are covered by a test (decision-required in telemetry-append.test.mjs:229). The impact is small, but the rewrite is wider than the stated intent of regrouping rows whose code came from text matching, and no test covers it. (root/.claude/harness/runtime/observability/command-telemetry.mjs:130) | minor | ยังเปิดอยู่ | claude-opus |
