# runtime-observability

## ADDED Requirements

### Requirement: ttvo-breakdown

cloop metrics <change> SHALL รายงาน ttvo ที่มี timeToProvenMs, timeToArchivedMs, เวลาต่อหมวด และ provider ที่ช้าที่สุดไม่เกิน 3 ตัว โดยช่วงที่ซ้อนกันนับครั้งเดียว และค่าที่วัดไม่ได้เป็น null

- หมวด: user-wait, prove, land, build, change, agent-checks, harness-other, between-commands
- หน้าต่างเวลาเริ่มที่ createdAt ของ change และจบที่ archivedAt หรือ operation สุดท้าย
- provenAt คือ createdAt ของ proof.json ที่ status pass

#### Scenario: ช่วงซ้อนกัน

- **GIVEN** operation quality-run 10 วินาทีอยู่ภายในช่วง prove ของ advance
- **WHEN** คำนวณ ttvo
- **THEN** prove นับ 10 วินาทีครั้งเดียว และผลรวมทุกหมวดเท่ากับความยาวหน้าต่าง

#### Scenario: ยังไม่ proven

- **GIVEN** ไม่มี proof.json ที่ pass
- **WHEN** คำนวณ ttvo
- **THEN** timeToProvenMs และ timeToArchivedMs เป็น null

#### Scenario: archived

- **GIVEN** change archived มี createdAt, proof pass และ archivedAt
- **WHEN** cloop metrics
- **THEN** timeToProvenMs = proof createdAt − createdAt และ timeToArchivedMs = archivedAt − createdAt

#### Scenario: ไม่มี log

- **GIVEN** ไม่มี operations
- **WHEN** คำนวณ ttvo
- **THEN** categories เป็น null และ measurement เป็น unavailable

### Requirement: ttvo-outcomes

cloop outcomes SHALL แสดง timeToProvenMs และ timeToArchivedMs ของทุก change ที่ archived และค่าเฉลี่ยที่รู้ค่าต่อ cohort โดยนับ change ที่ไม่รู้ค่าแยก

#### Scenario: cohort mean

- **GIVEN** cohort มีสอง change รู้ค่า 60000 และ 120000 และหนึ่ง change ไม่รู้ค่า
- **WHEN** cloop outcomes
- **THEN** timeToArchivedMs mean 90000 denominator 2 unknownCount 1
