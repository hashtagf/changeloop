# repository-quality

## ADDED Requirements

### Requirement: declared-lane-applies

readiness SHALL ไม่ตัดแถว api-compatibility เป็น not-applicable เมื่อ quality config ของ repository นั้นประกาศ lane api-compatibility

#### Scenario: ไม่มี OpenAPI แต่ประกาศ lane

- **GIVEN** repo ไม่มี OpenAPI และ quality config มี lane api-compatibility
- **WHEN** readiness ประเมิน
- **THEN** แถว api-compatibility ไม่เป็น not-applicable

#### Scenario: ไม่มี OpenAPI และไม่มี lane

- **GIVEN** repo ไม่มี OpenAPI และไม่มี lane
- **WHEN** readiness ประเมิน
- **THEN** แถว api-compatibility เป็น not-applicable เหมือนเดิม

### Requirement: exact-rate

แถว first-proof pass SHALL แสดงร้อยละทศนิยมหนึ่งตำแหน่งเมื่อค่าไม่ลงตัว เพื่อไม่ให้ค่าที่ต่ำกว่าเป้าแสดงเท่าเป้า

#### Scenario: 69.9%

- **GIVEN** 72 จาก 103 งานผ่านรอบแรก
- **WHEN** readiness ประเมิน
- **THEN** detail เป็น 69.9% first-proof pass (target 70%)

#### Scenario: ค่าลงตัว

- **GIVEN** 7 จาก 10
- **WHEN** readiness ประเมิน
- **THEN** detail เป็น 70% first-proof pass

### Requirement: scorecard-matches-readiness

scorecard ของ repo SHALL ประเมินแถว lessons, tests-fast และ coverage จากแหล่งเดียวกับ cloop quality readiness

#### Scenario: ทุกแถวตรงกัน

- **GIVEN** checkout ที่มี .foundation
- **WHEN** เทียบ scorecard กับ readiness
- **THEN** สถานะทุกแถวเท่ากัน

#### Scenario: ไม่มี store

- **GIVEN** checkout ไม่มี .foundation
- **WHEN** scorecard ประเมิน lessons
- **THEN** unmeasured ไม่ใช่ met
