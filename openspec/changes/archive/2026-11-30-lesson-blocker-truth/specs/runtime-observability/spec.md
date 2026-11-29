# runtime-observability

## ADDED Requirements

### Requirement: usage-invalid-kind

command telemetry SHALL จัด blocker ที่ข้อความว่า '<command> does not support --<flag>' เป็น usage-invalid (classification input) ก่อนชนิดอื่นที่จับจากข้อความ และ reclassifiedBlockerCode SHALL จัดแถวเก่าที่ code มาจากการจับข้อความและ reason เป็น usage error เป็น usage-invalid โดยไม่แตะ code ที่ผู้เรียกประกาศ

#### Scenario: บันทึกใหม่

- **GIVEN** reason 'quality baseline does not support --change supported: --decision-ref <value>'
- **WHEN** บันทึก blocker
- **THEN** code usage-invalid

#### Scenario: แถวเก่า

- **GIVEN** แถว code authority-required reason เดียวกัน
- **WHEN** reclassifiedBlockerCode
- **THEN** usage-invalid

#### Scenario: authority จริง

- **GIVEN** แถว authority-required reason 'an AI review attempt is still dispatched'
- **WHEN** reclassifiedBlockerCode
- **THEN** authority-required

#### Scenario: code ประกาศ

- **GIVEN** แถว decision-required reason usage error
- **WHEN** reclassifiedBlockerCode
- **THEN** decision-required

### Requirement: self-enforced-refusals

cloop lessons SHALL นับ blocker usage-invalid และ unknown-change ที่เกิดซ้ำเป็น enforced โดยการปฏิเสธของ CLI เอง

#### Scenario: self-enforced

- **GIVEN** unknown-change และ usage-invalid เกิดใน 3 changes
- **WHEN** cloop lessons
- **THEN** ทั้งสอง status enforced และ enforcedBy ระบุการปฏิเสธ
