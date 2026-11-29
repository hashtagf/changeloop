# Change: run-all ส่ง FOUNDATION_COVERAGE_SPLIT ถึง suite coverage เพื่อให้ shard ไม่วัด coverage ซ้ำ

- **Change:** `ci-coverage-split-env` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

run-all ส่ง FOUNDATION_COVERAGE_SPLIT ถึง suite

## เหตุผล

[Data] CI 46289028451: shard 2/8 276s; harness coverage ratchet ยังวัด 258s แม้ตั้ง env; run-all.sh บรรทัด 31-37 ลบ FOUNDATION_* ที่ไม่อยู่ในรายการ

## User story

- **P1** ในฐานะ ผู้ดูแล ฉันต้องการ CI ไม่วัด coverage สองที่ เพื่อ เร็วขึ้น Requirement: split-env-survives.

## เกณฑ์ความสำเร็จ

- shard ไม่รัน coverage 258s

## ขอบเขต

- **อยู่ในขอบเขต (`repository-quality`):** รายการ env ที่ run-all เก็บไว้
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยนการล้าง env อื่น

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

ไม่มีผลกับผู้ใช้: CI shard ไม่วัด coverage ซ้ำ

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/tests/run-all.sh`, `scripts/quality/test/coverage-ratchet.test.mjs`, `CHANGELOG.md`

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| split-env-survives | split | success | T001 | test: `.claude/tests/run-all.sh`, `scripts/quality/test/coverage-ratchet.test.mjs` | — |
|  | ตัวอื่นยังถูกลบ | boundary | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (2).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | split-env-survives |  |  |
| non-goals | covered | split-env-survives |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for split-env-survives.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | f1: No test in this diff checks that other FOUNDATION_* variables (for example FOUNDATION_CHANGE_ID) are still removed. The negative scenario relies only on the unchanged `*) unset` branch. If the allowlist were widened to a glob, nothing here would catch it. (root/scripts/quality/test/coverage-ratchet.test.mjs:121) | minor | ยังเปิดอยู่ | claude-opus |
| 1 | f2: The spawnSync call has no timeout. If the fix regresses, the suite measures coverage for about 258s before the test fails. Also, if the suites() table lookup fails, the index falls back silently to a nearby value. Only the later assert.ok(index > 0) guards the findIndex miss, not a missing `suites() {` line. (root/scripts/quality/test/coverage-ratchet.test.mjs:131) | minor | ยังเปิดอยู่ | claude-opus |
