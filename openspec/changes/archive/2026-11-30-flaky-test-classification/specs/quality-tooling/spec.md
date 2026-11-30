# quality-tooling

## ADDED Requirements

### Requirement: flaky-rerun

quality run SHALL รัน lane ที่ล้มซ้ำหนึ่งครั้งเมื่อ history ของ lane มีผล pass ที่ workspaceDigest เท่ากับรอบนี้ และ SHALL รายงาน pass พร้อม flaky ที่มีเวลาและผลของทั้งสองรอบเมื่อรอบซ้ำผ่าน หรือ fail พร้อม nondeterministic เมื่อรอบซ้ำล้ม

#### Scenario: ล้มแล้วผ่าน

- **GIVEN** lane เคยผ่านบน workspace D และรอบนี้บน D ล้มครั้งแรกแต่ผ่านเมื่อรันซ้ำ
- **WHEN** quality run
- **THEN** lane เป็น pass มี flaky.firstStatus fail และ rerunStatus pass และคำสั่งรันสองครั้ง

#### Scenario: ล้มสองครั้ง

- **GIVEN** lane เคยผ่านบน workspace D และรอบนี้บน D ล้มทั้งสองครั้ง
- **WHEN** quality run
- **THEN** lane เป็น fail มี nondeterministic.passedAt

#### Scenario: โค้ดใหม่

- **GIVEN** lane ไม่เคยผ่านบน workspace ของรอบนี้
- **WHEN** lane ล้ม
- **THEN** ไม่รันซ้ำและเป็น fail ปกติ

### Requirement: flaky-record

lane ที่ได้ป้าย flaky SHALL ถูกบันทึกหนึ่งแถวใน .foundation/quality/flaky.jsonl ที่มี repository, lane, change, workspaceDigest และเวลา

#### Scenario: บันทึก

- **GIVEN** lane ได้ป้าย flaky
- **WHEN** quality run จบ
- **THEN** flaky.jsonl มีแถวของ lane นั้น
