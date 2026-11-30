# build

## ADDED Requirements

### Requirement: self-check

envelope EDIT SHALL มี selfCheck ไม่เกิน 3 ข้อ แต่ละข้อมี code, check และ seen (จำนวน finding blocker หรือ major ที่มีรหัสนั้นใน review ที่ fail ของ change ที่ archived) เรียงจากพบบ่อยไปน้อยเฉพาะรหัสที่มีคำแนะนำ และ SHALL ใช้ test-cannot-fail, silent-pass และ missing-failure-path ที่ seen เป็น 0 เมื่อไม่มีรหัสที่รู้จักในประวัติ

#### Scenario: จากประวัติ

- **GIVEN** review ที่ fail ใน change ที่ archived มี silent-pass 3 ครั้ง data-integrity 2 ครั้ง และ style 5 ครั้ง
- **WHEN** advance ส่ง EDIT
- **THEN** selfCheck เรียง silent-pass แล้ว data-integrity และไม่มี style

#### Scenario: ไม่มีประวัติ

- **GIVEN** ไม่มี change ที่ archived
- **WHEN** advance ส่ง EDIT
- **THEN** selfCheck เป็นชุดมาตรฐาน 3 ข้อที่ seen 0

#### Scenario: change ที่ยังไม่จบ

- **GIVEN** finding มาจาก change ที่ยังไม่ archived
- **WHEN** advance ส่ง EDIT
- **THEN** ไม่ถูกนับ
