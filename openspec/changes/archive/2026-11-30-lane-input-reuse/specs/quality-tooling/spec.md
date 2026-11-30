# quality-tooling

## ADDED Requirements

### Requirement: lane-reuse

quality run ภายใน change ที่ไม่ใช่ --full SHALL รายงาน lane ที่ประกาศ paths เป็น pass assurance reused โดยไม่รัน เมื่อสถานะล่าสุดของ lane นั้นเป็น pass ของ change เดียวกันและ input digest (ไฟล์ทั้งหมดที่ตรง paths, คำสั่ง, cwd และ config ของ lane) ตรงกัน

#### Scenario: ไม่มีไฟล์เปลี่ยน

- **GIVEN** lane test:api ประกาศ paths api/** ผ่านในรอบก่อนของ change นี้ และรอบนี้แก้เฉพาะ web/x.js ที่ change แตะ api/** มาก่อน
- **WHEN** quality run --change
- **THEN** test:api เป็น pass assurance reused และคำสั่งของ lane ไม่ถูกรัน

#### Scenario: ไฟล์ใน paths เปลี่ยน

- **GIVEN** lane เดิมผ่านแล้ว และรอบนี้แก้ api/a.js
- **WHEN** quality run --change
- **THEN** lane รันจริงและบันทึก digest ใหม่

### Requirement: lane-reuse-limits

quality run SHALL รัน lane จริงเมื่อผลล่าสุดไม่ใช่ pass, มาจาก change อื่นหรือไม่มี change, lane ไม่ประกาศ paths, ใช้ --full, หรือ repository ตั้ง reuse เป็น false

#### Scenario: เคย fail

- **GIVEN** ผลล่าสุดของ lane เป็น fail ด้วย digest เดียวกัน
- **WHEN** quality run --change
- **THEN** lane รันจริง

#### Scenario: --full

- **GIVEN** ผลล่าสุดเป็น pass ด้วย digest เดียวกัน
- **WHEN** quality run --change --full
- **THEN** lane รันจริง

#### Scenario: change อื่น

- **GIVEN** ผล pass ที่ digest ตรงแต่บันทึกโดย change อื่น
- **WHEN** quality run --change
- **THEN** lane รันจริง

#### Scenario: ปิด reuse

- **GIVEN** repository ตั้ง reuse false
- **WHEN** quality run --change
- **THEN** lane รันจริง
