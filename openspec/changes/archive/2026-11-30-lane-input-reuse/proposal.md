# Change: ภายใน change (ไม่ใช่ --full) quality lane ที่ประกาศ paths และเคยผ่านใน change นี้ด้วยไฟล์ใน paths, คำสั่ง และ config ชุดเดียวกัน ใช้ผลผ่านเดิมซ้ำแทนการรันใหม่ทุกรอบซ่อม; ผล fail ไม่ถูกใช้ซ้ำ และการรันเต็มก่อน Land รันจริงทุก lane

- **Change:** `lane-input-reuse` · **Lane:** standard (impact or coupling above the rapid limit)
- **Review:** medium tier · **Owner:** unassigned · **Created:** 2026-11-30

## สรุป

quality lane ที่ประกาศ paths และผ่านแล้วด้วยไฟล์เดิมใน change นี้ ไม่รันซ้ำในรอบซ่อม

## เหตุผล

[Data] ttvo ของ affected-prove-full-land: prove ใช้ 52% ของเวลาทั้งหมด (756 จาก 1457 วินาที) และ quality preflight รันทุก lane ใหม่ทุกรอบซ่อม แม้รอบนั้นแก้ไฟล์ที่ lane ไม่อ่าน ([Plan] change 5)

## User story

- **P1** ในฐานะ agent ที่ซ่อมงานใน Prove ฉันต้องการ ไม่รอ lane ที่ไม่มีไฟล์เปลี่ยนตั้งแต่รอบที่ผ่าน เพื่อ รอบซ่อมเร็วขึ้นโดยหลักฐานยังตรงกับโค้ด Requirement: lane-reuse, lane-reuse-limits.

## เกณฑ์ความสำเร็จ

- lane ที่ไฟล์ใน paths เปลี่ยนรันจริง
- ผล fail ไม่ถูกใช้ซ้ำ
- --full รันทุก lane
- ผลจาก change อื่นไม่ถูกใช้ซ้ำ

## ขอบเขต

- **อยู่ในขอบเขต (`quality-tooling`):** โมดูลใหม่ quality/lane-reuse.mjs คำนวณ input digest ของ lane; status ของ lane บันทึก inputDigest และ change; quality run ใน change ใช้ผลผ่านเดิมซ้ำเมื่อ digest ตรง
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่ reuse ระดับไฟล์ test ภายใน lane
- ไม่ reuse ข้ามเครื่องหรือข้าม change
- ไม่ reuse lane ที่ไม่ประกาศ paths

## ผลกระทบและความเสี่ยง

ความเสี่ยงปานกลาง: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** medium
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

ภายใน change quality lane ที่ประกาศ paths และผ่านแล้วด้วยไฟล์เดิม ไม่รันซ้ำในรอบซ่อม

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/quality/lane-reuse.mjs`, `.claude/harness/runtime/quality/quality-runtime.mjs`, `.claude/harness/tests/lane-reuse.test.mjs`, `.claude/harness/CONSUMER-QUALITY.md`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, … +1 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| lane-reuse | ไม่มีไฟล์เปลี่ยน | success | T001 | test: `.claude/harness/tests/lane-reuse.test.mjs`, `.claude/tests/run-all.sh` | — |
|  | ไฟล์ใน paths เปลี่ยน | boundary | T001 |  |  |
| lane-reuse-limits | --full | boundary | T001 | test: `.claude/harness/tests/lane-reuse.test.mjs`, `.claude/tests/run-all.sh` | — |
|  | ปิด reuse | boundary | T001 |  |  |
|  | เคย fail | failure | T001 |  |  |
|  | change อื่น | failure | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (6).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (medium tier, standard model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | lane-reuse |  |  |
| failure-path | covered | lane-reuse-limits |  |  |
| non-goals | covered | lane-reuse-limits |  |  |
| compatibility | covered | lane-reuse-limits |  |  |
| verification | covered | lane-reuse, lane-reuse-limits |  |  |
| operability | covered | lane-reuse |  |  |
| recoverability | covered | lane-reuse-limits |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for lane-reuse, lane-reuse-limits.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | f-other-change-test-vacuous: The "another change" case in the combined always-runs test cannot fail on the change comparison. The immediately preceding `run({ change, full: true })` overwrites the lane status with `inputDigest: null`. The `other` run therefore runs because the digest does not match, even if the `status.change !== change` check were deleted. The unit test only mutates `change` to `undefined`, never to a different change id. Add a case where a pass by change A with a matching digest is presented to change B, with no `--full` run in between. (root/.claude/harness/tests/lane-reuse.test.mjs:103) | minor | ยังเปิดอยู่ | claude-opus |
| 1 | f-digest-per-lane-cost: `laneInputDigest` runs `git ls-files -co` and reads and hashes every matching file once per lane on every non-full change run. This includes lanes that have no prior pass, and the file list is not shared between lanes. The extra work grows with lane count and repository size. It is not a correctness problem. (root/.claude/harness/runtime/quality/lane-reuse.mjs:23) | minor | ยังเปิดอยู่ | claude-opus |
