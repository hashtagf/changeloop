# build

## ADDED Requirements

### Requirement: related-files

envelope EDIT และ REPAIR SHALL มี relatedFiles ไม่เกิน 12 รายการของไฟล์ใน workspace ที่ import ไฟล์ของ task หรือถูกไฟล์ของ task import โดยเรียง covering-test ก่อน imports-target และ imported-by-target แต่ละรายการมี path แบบ absolute, reason, via และ symbols และ SHALL ส่ง relatedFiles ว่างพร้อม relatedFilesStatus เมื่อสร้างไม่ได้หรือเกินงบเวลา

- ไฟล์ของ task เองไม่อยู่ใน relatedFiles
- relatedFiles ไม่ขยาย allowedPaths

#### Scenario: test ครอบ

- **GIVEN** task แก้ src/a.mjs ที่ test/a.test.mjs และ src/b.mjs import และ src/a.mjs import src/c.mjs
- **WHEN** advance ส่ง EDIT
- **THEN** relatedFiles เรียง test/a.test.mjs (covering-test), src/b.mjs (imports-target), src/c.mjs (imported-by-target)

#### Scenario: เกิน 12

- **GIVEN** มี 20 ไฟล์ที่ import ไฟล์ของ task
- **WHEN** advance ส่ง EDIT
- **THEN** relatedFiles มี 12 รายการ

#### Scenario: เกินงบเวลา

- **GIVEN** การสร้าง graph ใช้เวลาเกินงบ
- **WHEN** advance ส่ง EDIT
- **THEN** relatedFiles ว่างและ relatedFilesStatus เป็น skipped-budget

#### Scenario: ไม่มีไฟล์ task ที่มีอยู่

- **GIVEN** task สร้างไฟล์ใหม่ทั้งหมด
- **WHEN** advance ส่ง EDIT
- **THEN** relatedFiles ว่างและ relatedFilesStatus เป็น no-existing-files
