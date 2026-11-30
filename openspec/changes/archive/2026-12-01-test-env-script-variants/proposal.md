# Change: cloop quality readiness นับ script ที่เปิด test environment แบบมีคำต่อท้าย เช่น test:env:up และ Supabase local stack (supabase/config.toml) ว่าเป็น test environment

- **Change:** `test-env-script-variants` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-30

## สรุป

readiness นับ script แบบ test:env:up และ Supabase local stack เป็น test environment

## เหตุผล

[Data] finance-company มี `test:env:up` ที่เปิด Supabase local อยู่แล้ว แต่ `cloop quality readiness` รายงานว่าไม่มี test environment เพราะเทียบชื่อ script แบบตรงตัว

## User story

- **P1** ในฐานะ เจ้าของโปรเจกต์ ฉันต้องการ readiness เห็น test environment ที่ผมมีอยู่แล้ว เพื่อ ไม่ได้คำแนะนำให้สร้างของที่มีแล้ว Requirement: env-variants.

## เกณฑ์ความสำเร็จ

- finance-company ผ่านเกณฑ์ test-environment

## ขอบเขต

- **อยู่ในขอบเขต (`project-quality`):** ยอมรับคำต่อท้าย :up/:start ของชื่อ script เดิม; ยอมรับ supabase/config.toml
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่รัน script เพื่อตรวจว่าเปิดได้จริง

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

readiness นับ script แบบ test:env:up และ Supabase local stack เป็น test environment

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/quality/verification-readiness.mjs`, `.claude/harness/runtime/quality/pyramid-readiness.mjs`, `.claude/harness/tests/verification-properties.test.mjs`, `CHANGELOG.md`

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| env-variants | script มีคำต่อท้าย | success | T001 | test: `.claude/harness/tests/verification-properties.test.mjs` | — |
|  | Supabase local | success | T001 |  |  |
|  | ชื่อใกล้เคียงแต่ไม่ใช่ | failure | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (3).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | env-variants |  |  |
| failure-path | covered | env-variants |  |  |
| non-goals | covered | env-variants |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Failure matrix:** read from the failure scenarios (1); recovery is "No separate step; the outcome is the handling" where unstated.
- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for env-variants.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | ไม่มีข้อค้นพบ | — | — | claude-opus |
