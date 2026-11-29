# quality-tooling

## ADDED Requirements

### Requirement: affected-in-prove

quality run ภายใน change ที่ไม่ได้สั่ง --full SHALL รันคำสั่ง affected แทนคำสั่งเต็มของ test lane ที่ประกาศ affected และเก็บผลใต้ key test:affected; preflight ก่อน Prove SHALL รันเฉพาะ findings lane

#### Scenario: lane ประกาศ affected

- **GIVEN** test lane มี command และ affected
- **WHEN** quality run --change โดยไม่มี --full
- **THEN** รันคำสั่ง affected และผลอยู่ใต้ test:affected

#### Scenario: ไม่ประกาศ affected

- **GIVEN** test lane ไม่มี affected
- **WHEN** quality run --change
- **THEN** รันคำสั่งเต็มเหมือนเดิม

#### Scenario: --full

- **GIVEN** test lane ประกาศ affected
- **WHEN** quality run --change --full
- **THEN** รันคำสั่งเต็ม

#### Scenario: preflight

- **GIVEN** test lane ประกาศ affected
- **WHEN** advance --through proven
- **THEN** preflight รันแค่ findings lane

### Requirement: full-gate-before-land

ก่อน Land apply, advance SHALL รัน test lane เต็มของ change ที่มี test lane ประกาศ affected หนึ่งครั้งต่อเนื้อหา และคืน REPAIR ที่ระบุชุดที่ล้มโดยไม่ apply

#### Scenario: ชุดเต็มล้ม

- **GIVEN** test lane เต็มล้มที่ suite x
- **WHEN** advance --through archived
- **THEN** REPAIR ระบุ suite x และไม่ apply

#### Scenario: ชุดเต็มผ่าน

- **GIVEN** test lane เต็มผ่าน
- **WHEN** advance --through archived
- **THEN** Land ดำเนินต่อ และ marker บันทึกผ่านคู่กับ hash เนื้อหา

#### Scenario: เนื้อหาเดิม

- **GIVEN** gate ผ่านแล้วสำหรับเนื้อหานี้
- **WHEN** advance --through archived อีกครั้ง
- **THEN** ไม่รันชุดเต็มซ้ำ

#### Scenario: ไม่ประกาศ affected

- **GIVEN** ไม่มี test lane ที่ประกาศ affected
- **WHEN** advance --through archived
- **THEN** ไม่มี gate เพิ่ม
