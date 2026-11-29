# repository-quality

## ADDED Requirements

### Requirement: no-deep-nesting

โค้ดใน repo SHALL ไม่มี block ซ้อนเกิน 5 ชั้น และ baseline nesting-depth SHALL ไม่มี finding

#### Scenario: ไม่มี finding

- **GIVEN** refactor แล้ว
- **WHEN** วัด nesting-depth
- **THEN** ได้ 0 finding

#### Scenario: พฤติกรรมเดิม

- **GIVEN** refactor แล้ว
- **WHEN** รันเทสต์ของไฟล์ที่แตะ
- **THEN** ผ่านเท่าเดิม
