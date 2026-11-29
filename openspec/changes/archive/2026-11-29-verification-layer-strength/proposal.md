# Change: ชั้น Verification วัด journey, test env และ property test

- **Change:** `verification-layer-strength` · **Lane:** standard (impact or coupling above the rapid limit)
- **Review:** medium tier · **Owner:** unassigned · **Created:** 2026-11-28

## สรุป

ชั้น Verification ของ quality readiness จะบอกได้ว่า critical journey ทุกตัวมีเทสต์ end-to-end, เปิด test environment ได้ซ้ำ และกฎธุรกิจถูกทดสอบด้วย input หลากหลาย ตาม Engineering Playbook

## เหตุผล

[Data] ชั้น Verification ตอนนี้ไม่รู้ว่า feature ใดเป็น critical journey และไม่ตรวจ test environment หรือ property test; scorecard ของ repo นี้ยังไม่อ่าน lane ชั้น static ที่เพิ่งเพิ่ม ผู้ใช้สั่งให้ยกระดับทุกชั้นจนเสร็จ

## User story

- **P1** ในฐานะ PM และ Tester ฉันต้องการ รู้ว่า critical journey ทุกตัวมีเทสต์ end-to-end ที่มีอยู่จริง เพื่อ AI ประกาศว่าเสร็จไม่ได้ถ้าข้าม journey Requirement: critical-journeys.
- **P2** ในฐานะ coding agent ฉันต้องการ เปิด test environment และรันเทสต์ property ของกฎธุรกิจได้เอง เพื่อ พิสูจน์งานโดยไม่ต้องรอคน Requirement: test-environment, invariant-properties.
- **P3** ในฐานะ ผู้ดูแล Change Loop ฉันต้องการ scorecard ของ repo นี้วัดชั้น static ตามจริง เพื่อ เครื่องมือพิสูจน์ตัวเอง Requirement: repository-static-scorecard.

## เกณฑ์ความสำเร็จ

- golden fixture มี journey, environment และ property ครบ และการลบแต่ละอย่างทำให้แถวของมันเท่านั้น unmet
- scorecard ของ repo นี้แสดง secret-scan และ dependency-vulnerabilities จาก lane จริง

## ขอบเขต

- **อยู่ในขอบเขต (`verification-quality`):** feature map รับ journey ต่อ feature; readiness ชั้น verification เพิ่ม critical-journeys, test-environment, invariant-properties; scorecard repo อ่าน lane static ที่ตั้งไว้
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่รัน e2e หรือ test environment ในตัวเอง readiness ตรวจว่ามีและผูกไว้
- ไม่สร้าง property test ให้ผู้ใช้อัตโนมัติ
- ไม่แก้ชั้น Prose, Review

## ผลกระทบและความเสี่ยง

ความเสี่ยงปานกลาง: แตะส่วนที่ฟีเจอร์อื่นใช้ร่วม จึงต้องตรวจส่วนนั้นด้วย

- **Impact:** medium
- **Coupling:** coupled
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

ชั้น Verification ของ quality readiness เพิ่มแถว critical journeys (feature map ระบุ journey พร้อม e2e test), test environment ที่ทำซ้ำได้ และ property test ของกฎธุรกิจ

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/workflow/validation/project-feature-map.mjs`, `.claude/harness/runtime/quality/verification-readiness.mjs`, `.claude/harness/runtime/quality/pyramid-readiness.mjs`, `.claude/harness/runtime/composition/pyramid-readiness-command.mjs`, `.claude/harness/tests/verification-readiness.test.mjs`, `.claude/harness/tests/pyramid-readiness.test.mjs`, … +18 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| critical-journeys | ทุก journey มี e2e | success | T001 | test: `.claude/harness/tests/verification-readiness.test.mjs`, `.claude/harness/tests/pyramid-readiness.test.mjs` | — |
|  | ไม่มี journey | boundary | T001 |  |  |
|  | journey ไม่มี e2e | failure | T001 |  |  |
|  | e2e ชี้ไฟล์ที่ไม่มี | failure | T001 |  |  |
| test-environment | มี compose สำหรับเทสต์ | success | T002 | test: `.claude/harness/tests/verification-properties.test.mjs`, `.claude/harness/tests/repository-onboarding.test.mjs` | — |
|  | มี testcontainers | success | T002 |  |  |
|  | ไม่มีอะไรเลย | failure | T002 |  |  |
| invariant-properties | ใช้ fast-check | success | T002 | test: `.claude/harness/tests/verification-properties.test.mjs`, `.claude/harness/tests/repository-onboarding.test.mjs` | — |
|  | ไม่มี invariant | boundary | T002 |  |  |
|  | เทสต์ตัวอย่างเดียว | failure | T002 |  |  |
| repository-static-scorecard | secret-scan ตั้งไว้ | success | T003 | test: `scripts/quality/test/scorecard.test.mjs`, `.claude/tests/run-all.sh`, `.claude/tests/harness/test-registration.test.mjs`, `.claude/tests/harness/test-readme-coverage.test.mjs` | — |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (11).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (medium tier, configured model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | critical-journeys |  |  |
| compatibility | covered | critical-journeys |  |  |
| non-goals | covered | critical-journeys |  |  |
| input-boundary | covered | critical-journeys, invariant-properties |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Failure matrix:** read from the failure scenarios (4); recovery is "No separate step; the outcome is the handling" where unstated.
- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for critical-journeys, test-environment, invariant-properties, repository-static-scorecard.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | F1: The repository-static-scorecard scenario requires the secret-scan row to be `met` when the quality config has a secret-scan lane and a baseline. The test only asserts `detail !== "secret-scan: no-lane"`. In `scorecard.mjs:144-149`, `laneState` returns `no-baseline` or `incompatible` (for example when the baseline's configDigest no longer matches the provider config). The row is then `unmet` with detail `secret-scan: incompatible`, and this test still passes. Nothing deterministic proves that the row is `met`. Assert `row("secret-scan").status === "met"` (and possibly test a fixture with a matching baseline). (root/scripts/quality/test/scorecard.test.mjs:80) | major | ยืนยันการแก้ในรอบ 2 | claude-opus |
| 1 | F2: Glob e2e and invariant test paths go through `sourceFiles`, which skips `.claude`, `dist`, `build`, `vendor`, `coverage` and gitignored folders. Literal paths go through `existsSync`, which skips nothing. So a glob such as `.claude/tests/e2e/*.test.mjs` (where this repository keeps its own e2e suite) is reported missing, while the same file named literally counts. Also, `sourceFiles` compares against `extname()`, which returns `.ts` for `x.cy.ts`, so the `.cy.ts` and `.spec.ts` entries can never match and are dead code. (root/.claude/harness/runtime/quality/verification-readiness.mjs:17) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F3: `PROPERTY_LIBRARY` wraps every alternative in `\b...\b`. For `@given\(` and `@Property\b`, the leading `\b` needs a word character right before `@`. A decorator at the start of a line or after spaces never has one, so these two alternatives never match. Hypothesis and jqwik are still detected only through their import lines. (root/.claude/harness/runtime/quality/verification-readiness.mjs:56) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F4: The environment file list includes a root-level `devcontainer.json`, which is not a standard location. It misses the standard root-level `.devcontainer.json` and named configs at `.devcontainer/<name>/devcontainer.json`. The spec accepts `.devcontainer`, so projects using those layouts are reported unmet. (root/.claude/harness/runtime/quality/verification-readiness.mjs:33) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F5: `detail.split(" ")[0] !== "journeys"` is always true for test-environment and invariant-properties, because their unread details start with 'test' and 'invariants'. `/invariant/` also matches the unread detail 'invariants not read'. So the test does not show that the scorecard measures the verification facts. (root/scripts/quality/test/scorecard.test.mjs:82) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F6: The English playbook adds an **Output** bullet (journeys, e2e tests, environment, property tests). The Thai playbook has no matching bullet, so the two pages drift apart. (root/.claude/skills/onboard/playbook/engineering-playbook.th.md:50) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 2 | D1: `globFiles` stops silently once it has seen 20000 entries (and the `try/catch` also hides read errors) and returns a partial list. Only `.git`, `node_modules` and `.foundation` are skipped, so build output or vendor trees count toward the limit. In a large repository an e2e or invariant glob whose files sit past the limit is then reported as missing (`withdraw (e2e)` unmet), with no hint that the scan was cut short. Consider reporting that the scan was truncated, or skipping the usual build-output folders for globs that do not name them. (root/.claude/harness/runtime/quality/verification-readiness.mjs:14) | minor | ยังเปิดอยู่ | claude-opus |
