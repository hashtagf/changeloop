# repository-quality

## ADDED Requirements

### Requirement: intake-checks-split

intakeIssues SHALL ให้รายการ issue เดิมทุกข้อความและลำดับ สำหรับ intake ใดๆ และ SHALL ไม่มี finding cognitive-complexity หรือ function-size ของ intakeIssues

#### Scenario: ผลเท่าเดิม

- **GIVEN** ชุด intake ตัวอย่างหลายแบบรวมที่ผิดทุกส่วน
- **WHEN** เทียบผลก่อนและหลัง
- **THEN** รายการ issue เท่ากันทุกตัว

#### Scenario: ไม่ซับซ้อน

- **GIVEN** แยกแล้ว
- **WHEN** วัด cognitive-complexity
- **THEN** ไม่มี finding ของ intakeIssues
