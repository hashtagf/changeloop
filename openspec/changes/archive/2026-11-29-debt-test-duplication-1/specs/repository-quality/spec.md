# repository-quality

## ADDED Requirements

### Requirement: shared-fixture-helpers

contract evidence ของ harness SHALL สร้าง rapid change, provider นับรอบ และติ๊ก tasks ผ่าน helper กลางใน harness-fixture.sh โดยจำนวน assertion ที่ผ่านเท่าเดิม

#### Scenario: assertion เท่าเดิม

- **GIVEN** harness contracts ก่อนและหลังแก้
- **WHEN** รัน evidence-proof
- **THEN** จำนวน PASS เท่ากันและไม่มี FAIL

#### Scenario: provider นับรอบ

- **GIVEN** counting_provider กับไฟล์นับรอบ
- **WHEN** เรียก provider สองครั้ง
- **THEN** ไฟล์นับเป็น 2 และพิมพ์รายงานที่ส่งให้

#### Scenario: ratchet ลดลง

- **GIVEN** baseline duplication ที่บันทึกใหม่
- **WHEN** test-fixture-helpers เทียบ duplication lane กับ baseline
- **THEN** ไม่มี finding เกิน baseline และ evidence-proof.sh ไม่เกิน 3
