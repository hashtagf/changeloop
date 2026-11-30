# runtime-observability

## ADDED Requirements

### Requirement: improvement-proposals

cloop outcomes SHALL รายงาน proposals จากกติกาตายตัวบน change ที่ archived แต่ละข้อมี area, evidence, suggestion และ draftSeed เรียงตามจำนวน change ที่เข้าเกณฑ์ และ SHALL รายงาน insufficient-data เมื่อวัด TTVO ได้น้อยกว่า 5 change

- verification: prove เกิน 40% ของ TTVO ในอย่างน้อย 5 change
- agent-time: เวลาระหว่างคำสั่งเกิน 60% ในอย่างน้อย 5 change
- repair: ค่าเฉลี่ย review repair rounds เกิน 1
- first-proof: first-proof pass rate ต่ำกว่า 0.7
- routing: tier ที่มีอย่างน้อย 5 change มี first-proof pass rate ต่างกันเกิน 0.2

#### Scenario: prove กินเวลา

- **GIVEN** 6 change ที่ prove ใช้ 50% ของ TTVO
- **WHEN** cloop outcomes
- **THEN** proposals มี area verification ที่ evidence.changes เป็น 6 และมี draftSeed

#### Scenario: ข้อมูลไม่พอ

- **GIVEN** มี 3 change ที่วัด TTVO ได้
- **WHEN** cloop outcomes
- **THEN** proposals.status เป็น insufficient-data และไม่มี proposal

#### Scenario: ต่ำกว่าเกณฑ์

- **GIVEN** 6 change ที่ prove ใช้ 10% และ repair rounds เฉลี่ย 0.2 และ first-proof 0.9
- **WHEN** cloop outcomes
- **THEN** proposals ว่างและ status เป็น measured
