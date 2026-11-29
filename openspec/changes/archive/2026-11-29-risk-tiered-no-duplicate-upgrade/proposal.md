# Change: risk-tiered review contract ไม่รัน upgrade compat ซ้ำกับ suite upgrade compatibility

- **Change:** `risk-tiered-no-duplicate-upgrade` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

CI ไม่รัน upgrade compatibility ซ้ำสองครั้ง ชุด risk-tiered review contract จึงไม่เกิน timeout 300 วินาที

## เหตุผล

[Data] 2 จาก 3 push ล่าสุดล้มเพราะ risk-tiered review contract เกิน 300 วินาที; ใน CI ชุดนี้ใช้ 203-301 วินาทีเพราะรัน upgrade compat (~130 วินาที) ซ้ำกับ suite upgrade compatibility

## เกณฑ์ความสำเร็จ

- risk-tiered ใน --full ไม่เรียก run-upgrade-compat-tests.sh
- upgrade compatibility ยังอยู่ใน --full

## ขอบเขต

- **อยู่ในขอบเขต (`quality-tooling`):** deferredInTier เลื่อนเคส slow ในทุก tier ของ run-all
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยน timeout ของ suite

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

CI ไม่รัน upgrade compatibility ซ้ำสองครั้ง ชุด risk-tiered review contract จึงไม่เกิน timeout อีก

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/tests/harness/run-risk-tiered-review-tests.mjs`, `.claude/tests/harness/risk-tiered-review-tier.test.mjs`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `CHANGELOG.md`

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| default-gate-skips-slow-upgrade | tier ค่าเริ่มต้น | success | T001 | test: `.claude/tests/harness/run-risk-tiered-review-tests.mjs`, `.claude/tests/harness/risk-tiered-review-tier.test.mjs`, `.claude/tests/run-all.sh` | — |
|  | tier full | success | T001 |  |  |
|  | รัน wrapper ตรง | boundary | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (3).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | no-duplicate-upgrade |  |  |
| compatibility | covered | no-duplicate-upgrade |  |  |
| non-goals | covered | no-duplicate-upgrade |  |  |
| input-boundary | covered | no-duplicate-upgrade |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for no-duplicate-upgrade.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | ไม่มีข้อค้นพบ | — | — | claude-opus |
