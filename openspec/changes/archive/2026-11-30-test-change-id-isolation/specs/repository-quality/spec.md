# repository-quality

## ADDED Requirements

### Requirement: child-env-isolated

checks-outside-the-change.test.mjs SHALL รัน quality-run ลูกโดยไม่มี FOUNDATION_CHANGE_ID ของผู้เรียก และ SHALL ผ่านไม่ว่าผู้เรียกจะตั้งค่านี้หรือไม่

#### Scenario: ผู้เรียกอยู่ใน change

- **GIVEN** FOUNDATION_CHANGE_ID=x
- **WHEN** รันเทสต์
- **THEN** ผ่าน
