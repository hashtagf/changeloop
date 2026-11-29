# Change: job coverage ใน CI ตั้ง environment เหมือน job deterministic (node_modules/.bin บน PATH และ jq)

- **Change:** `ci-coverage-parity` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

job coverage ใน CI ตั้ง environment เหมือน shard

## เหตุผล

[Data] CI 46289028451: coverage part 4/4 ล้มที่ rapid-fast-path-seam; job นั้นไม่มี node_modules/.bin บน PATH; wall 278s

## User story

- **P1** ในฐานะ ผู้ดูแล ฉันต้องการ CI coverage ผ่าน เพื่อ CI เขียว Requirement: coverage-env-parity.

## เกณฑ์ความสำเร็จ

- coverage part ทั้ง 4 ผ่านใน CI

## ขอบเขต

- **อยู่ในขอบเขต (`repository-quality`):** ขั้นติดตั้งใน coverage job
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่แก้เทสต์ rapid-fast-path-seam

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

ไม่มีผลกับผู้ใช้: แก้ job coverage ของ CI

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.github/workflows/workflow-tests.yml`, `scripts/quality/test/coverage-ratchet.test.mjs`, `CHANGELOG.md`

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| coverage-env-parity | parity | success | T001 | test: `scripts/quality/test/coverage-ratchet.test.mjs` | — |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (1).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | coverage-env-parity |  |  |
| non-goals | covered | coverage-env-parity |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for coverage-env-parity.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | ไม่มีข้อค้นพบ | — | — | claude-opus |
