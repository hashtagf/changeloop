# prove

## ADDED Requirements

### Requirement: collection-digest

REPAIR ที่เกิดจาก evidence collection failed SHALL มี details.failureDigests ของ provider ที่ล้มซึ่งมี command log ที่อ่านได้ ไม่ว่า error นั้นจะมี owner หรือไม่

#### Scenario: ไม่มี owner

- **GIVEN** การเก็บหลักฐานล้มด้วย error ที่มี details.failureDigests แต่ไม่มี owner
- **WHEN** Prove หยุดด้วย REPAIR
- **THEN** error ที่ die() โยนมี details.failureDigests เดิม

#### Scenario: die ส่ง details

- **GIVEN** die ถูกเรียกพร้อม details
- **WHEN** อยู่ภายใต้ trapFailures
- **THEN** error ที่โยนมี details ที่ส่งมา
