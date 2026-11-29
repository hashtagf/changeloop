# lesson-loop

## ADDED Requirements

### Requirement: receipt-finding-code

review receipt SHALL เก็บ code ของ finding ด้วยกฎเดียวกับ review attempt เพื่อให้ finding ของทั้งสองฝั่งมี digest เท่ากัน

#### Scenario: finding มีรหัสในรายการ

- **GIVEN** AI review ส่ง finding code missing-failure-path
- **WHEN** normalize ฝั่ง attempt และฝั่ง receipt
- **THEN** row เท่ากันและมี code

#### Scenario: finding ไม่มีรหัส

- **GIVEN** finding ไม่มี code
- **WHEN** normalize ฝั่ง receipt
- **THEN** row ไม่มี key code เหมือนก่อนแก้

#### Scenario: รหัสนอกรายการ

- **GIVEN** finding code made-up
- **WHEN** normalize ทั้งสองฝั่ง
- **THEN** ทั้งสองฝั่งไม่มี code
