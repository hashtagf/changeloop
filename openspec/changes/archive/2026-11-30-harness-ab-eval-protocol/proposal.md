# Change: ผู้ดูแลเทียบ harness สองเวอร์ชันจากผล lab ที่รันซ้ำได้ด้วยคำตัดสิน improved, regressed หรือ inconclusive ที่มีช่วงความเชื่อมั่น และประเมินงบก่อนรัน A/B

- **Change:** `harness-ab-eval-protocol` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-29

## สรุป

เครื่องมือ lab ตัดสิน A/B ด้วยช่วงความเชื่อมั่นและประเมินงบก่อนรัน

## เหตุผล

[Plan] docs/reports/agent-speed-accuracy-plan-2026-11-30.md change 3: smoke ทุกรอบเป็น n=1 และผล "within noise" จึงตัดสินไม่ได้ว่า change ด้านความเร็วช่วยจริงไหม

## User story

- **P1** ในฐานะ ผู้ดูแล ฉันต้องการ คำตัดสินที่บอกว่าความต่างของเวลาเกินสัญญาณรบกวนหรือไม่ เพื่อ ไม่เคลมว่าเร็วขึ้นจากผล n=1 Requirement: ab-verdict, ab-budget.

## เกณฑ์ความสำเร็จ

- n น้อยกว่า 3 ต่อฝั่งได้ inconclusive เสมอ
- run ที่ oracle ไม่ผ่านไม่เข้าการคำนวณเวลา
- ผลเหมือนเดิมทุกครั้งที่รันด้วยข้อมูลเดิม

## ขอบเขต

- **อยู่ในขอบเขต (`packet-benchmarks`):** สคริปต์ใหม่ .claude/tests/bench/openspec-native/ab.mjs: compare และ plan; npm script bench:openspec-native:ab
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่รัน paid scenario เอง
- ไม่ติดตั้งให้ consumer (repository-only)
- ไม่แยกหมวดเวลาภายใน lab run

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

เครื่องมือ lab เปรียบเทียบ A/B ด้วยช่วงความเชื่อมั่นและประเมินงบก่อนรัน (repository-only)

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/tests/bench/openspec-native/ab.mjs`, `.claude/tests/bench/tests/openspec-native-ab.test.mjs`, `.claude/tests/bench/openspec-native/README.md`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `package.json`, … +1 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| ab-verdict | เร็วขึ้นชัด | success | T001 | test: `.claude/tests/bench/openspec-native/ab.mjs`, `.claude/tests/bench/tests/openspec-native-ab.test.mjs`, `.claude/tests/run-all.sh` | — |
|  | n=1 | boundary | T001 |  |  |
|  | oracle fail ไม่ถูกนับ | boundary | T001 |  |  |
|  | ช้าลงชัด | failure | T001 |  |  |
| ab-budget | อยู่ในงบ | success | T001 | test: `.claude/tests/bench/openspec-native/ab.mjs`, `.claude/tests/bench/tests/openspec-native-ab.test.mjs`, `.claude/tests/run-all.sh` | — |
|  | เกินงบ | failure | T001 |  |  |
|  | ไม่ระบุงบ | failure | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (7).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | ab-verdict |  |  |
| failure-path | covered | ab-budget |  |  |
| non-goals | covered | ab-verdict |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Failure matrix:** read from the failure scenarios (3); recovery is "No separate step; the outcome is the handling" where unstated.
- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for ab-verdict, ab-budget.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | f-oracle-test-weak: The oracle-fail test adds one 10 ms failing run to a 5-run arm and asserts wallMs stays inconclusive. The old and new data are otherwise identical, so that assertion would likely hold even if oracle-failed runs were counted in the median. The exclusion claim is not proven by this test. Use enough fast failing runs to flip the verdict if they were counted, or assert on abMetric directly. (root/.claude/tests/bench/tests/openspec-native-ab.test.mjs:63) | minor | ยังเปิดอยู่ | claude-opus |
