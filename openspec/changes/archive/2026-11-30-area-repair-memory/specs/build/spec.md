# build

## ADDED Requirements

### Requirement: prior-failures

envelope EDIT และ REPAIR SHALL มี priorFailures ไม่เกิน 3 รายการจาก finding ระดับ blocker หรือ major ของ review attempt ที่ fail ใน change ที่ archived ซึ่งชี้ไฟล์เดียวกับไฟล์ของ task หรือไฟล์ในโฟลเดอร์เดียวกันที่ยังมีอยู่ใน workspace โดยเรียงไฟล์เดียวกันก่อนแล้วล่าสุดก่อน และ SHALL ไม่รวม change ที่ยังไม่ archived

#### Scenario: ไฟล์เดียวกัน

- **GIVEN** change A ที่ archived มี review fail ที่ finding major ชี้ src/pay/x.mjs:10
- **WHEN** task ของ change B แก้ src/pay/x.mjs
- **THEN** priorFailures มี change A, src/pay/x.mjs, line 10 และ code ของ finding

#### Scenario: ยังไม่ archived

- **GIVEN** finding เดียวกันมาจาก change ที่ยังไม่ archived
- **WHEN** advance ส่ง EDIT
- **THEN** priorFailures ไม่มีรายการนั้น

#### Scenario: ไฟล์ถูกลบ

- **GIVEN** ไฟล์ที่ finding ชี้ไม่มีใน workspace แล้ว
- **WHEN** advance ส่ง EDIT
- **THEN** ไม่แสดงรายการนั้น

#### Scenario: เกิน 3

- **GIVEN** มี 5 finding ที่ตรง
- **WHEN** advance ส่ง EDIT
- **THEN** priorFailures มี 3 รายการ ไฟล์เดียวกันก่อน
