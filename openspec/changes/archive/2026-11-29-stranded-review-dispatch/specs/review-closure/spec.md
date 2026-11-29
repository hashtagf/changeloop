# review-closure

## ADDED Requirements

### Requirement: superseded-dispatch-not-live

ระบบ SHALL ถือว่า AI review attempt ที่ dispatched ยังรันอยู่เฉพาะเมื่อเป็น attempt หัวสายของประวัติ review

#### Scenario: attempt ถูกทับแล้วขอรอบเพิ่ม

- **GIVEN** AI attempt 2 ค้าง dispatched และ attempt 3 ถูกบันทึกต่อท้ายแล้วจบเป็น fail จน cap หมด
- **WHEN** เรียก grantExtraAiWave ด้วย decision ใหม่
- **THEN** ได้ grant และ maxAiAttempts เพิ่มหนึ่ง

#### Scenario: attempt หัวสายยังรันอยู่

- **GIVEN** AI attempt หัวสายมีสถานะ dispatched
- **WHEN** เรียก grantExtraAiWave หรือ acknowledgeInfrastructureAttempts
- **THEN** ถูกปฏิเสธด้วยข้อความ still dispatched พร้อมคำสั่ง abort ของ request นั้น

#### Scenario: reset-infra ข้าม attempt ที่ถูกทับ

- **GIVEN** AI attempt ที่ถูกทับค้าง dispatched และ attempt หัวสายจบเป็น error
- **WHEN** เรียก acknowledgeInfrastructureAttempts
- **THEN** ไม่ถูกปฏิเสธว่า still dispatched
