# Change: cloop outcomes แสดงต่อ change ว่า Build มีรอบที่ task พร้อมทำพร้อมกันมากกว่าหนึ่งตัวแต่ถูกทำทีละตัวกี่รอบ และเสนอให้ตรวจการทำงานขนานเมื่อเกิดใน 5 change ขึ้นไป เพื่อให้ตัดสินจากข้อมูลว่าการแยก agent ขนานคุ้มหรือไม่

- **Change:** `parallel-wave-measurement` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-30

## สรุป

cloop outcomes แสดงรอบ Build ที่ task พร้อมทำพร้อมกันแต่ถูกทำทีละตัว

## เหตุผล

[Data] schedulerEvents ของ build-task-plan: 62 จาก 131 change ใน repo นี้มีรอบที่ task พร้อม 2 ตัวขึ้นไปแต่ทำทีละตัว ([Plan] change 10) ยังไม่มีที่แสดงตัวเลขนี้ จึงตัดสินไม่ได้ว่าการทำขนานคุ้มหรือไม่

## User story

- **P2** ในฐานะ ผู้ดูแล ฉันต้องการ เห็นโอกาสทำงานขนานที่ไม่ได้ใช้ เพื่อ ตัดสินใจลงทุนกับ parallel dispatch จากข้อมูล Requirement: build-parallelism.

## เกณฑ์ความสำเร็จ

- event ที่บันทึกซ้ำต่อ advance ไม่นับซ้ำ
- change ที่ไม่มี event เป็น null

## ขอบเขต

- **อยู่ในขอบเขต (`runtime-observability`):** outcomes ต่อ change มี buildParallelism; proposal area parallelism
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยน planner หรือการ dispatch
- ไม่วัด token ส่วนเพิ่มของการทำขนาน

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

cloop outcomes แสดงรอบ Build ที่ task พร้อมทำพร้อมกันแต่ถูกทำทีละตัว

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/observability/improvement-proposals.mjs`, `.claude/harness/runtime/observability/outcomes-runtime.mjs`, `.claude/harness/tests/improvement-proposals.test.mjs`, `.claude/harness/README.md`, `CHANGELOG.md`

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| build-parallelism | รอบถูกทำทีละตัว | success | T001 | test: `.claude/harness/tests/improvement-proposals.test.mjs` | — |
|  | เกณฑ์ proposal | boundary | T001 |  |  |
|  | ไม่มี event | failure | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (3).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | build-parallelism |  |  |
| failure-path | covered | build-parallelism |  |  |
| non-goals | covered | build-parallelism |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Failure matrix:** read from the failure scenarios (1); recovery is "No separate step; the outcome is the handling" where unstated.
- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for build-parallelism.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | ไม่มีข้อค้นพบ | — | — | claude-opus |
