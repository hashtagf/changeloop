# runtime-observability

## ADDED Requirements

### Requirement: tier-outcomes

cloop outcomes SHALL ระบุ tier ของแต่ละ change ที่ archived จาก actualModel ที่พบบ่อยที่สุดใน phase-context โดยเทียบชื่อ family ของ tier ใน model config และ SHALL รายงาน byTier ที่มีจำนวน change, first-proof pass rate, ค่าเฉลี่ย review repair rounds และค่าเฉลี่ย timeToArchivedMs ต่อ tier โดย change ที่ไม่รู้ model อยู่ใน unknown

#### Scenario: แยก tier

- **GIVEN** change หนึ่งใช้ claude-opus-5-5 และอีกหนึ่งใช้ claude-sonnet-5 โดย config deep=opus standard=sonnet
- **WHEN** cloop outcomes
- **THEN** byTier มี deep 1 change และ standard 1 change

#### Scenario: ไม่รู้ model

- **GIVEN** change ไม่มี actualModel
- **WHEN** cloop outcomes
- **THEN** tier ของ change เป็น unknown และนับใน byTier unknown

### Requirement: tier-escalation

REPAIR ที่ harness บันทึกว่าไม่คืบหน้า (noProgress) SHALL มี modelEscalation ที่มี from, to และ reason โดย to เป็น tier ถัดไปของ tier ที่แนะนำสำหรับ phase นั้น (fast ไป standard, standard ไป deep) และ SHALL ไม่มี modelEscalation เมื่อ tier เป็น deep แล้วหรือการซ่อมยังคืบหน้า

#### Scenario: ไม่คืบหน้า

- **GIVEN** REPAIR ใน Prove ที่ findings และ inputs เหมือนรอบก่อน
- **WHEN** advance ส่ง REPAIR
- **THEN** modelEscalation from fast to standard

#### Scenario: ยังคืบหน้า

- **GIVEN** REPAIR ที่ findings เปลี่ยน
- **WHEN** advance ส่ง REPAIR
- **THEN** ไม่มี modelEscalation

#### Scenario: deep แล้ว

- **GIVEN** tier ปัจจุบันเป็น deep
- **WHEN** คำนวณ escalation
- **THEN** ไม่มีขั้นถัดไป
