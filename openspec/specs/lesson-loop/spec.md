# lesson-loop Specification

## Purpose
review finding มีรหัสให้ cloop lessons นับว่าเรื่องใดเกิดซ้ำ, ข้อผิดพลาดของข้อตกลงที่เกิดซ้ำถูกจับตั้งแต่ตอนร่าง และบทเรียนที่ได้ถูกบันทึกพร้อมตัวตรวจ
## Requirements
### Requirement: review-finding-codes

AI review SHALL ระบุรหัสหมวดของทุก finding จากรายการคงที่ และ cloop lessons SHALL นับรหัสนั้นข้ามงาน

- รหัส: missing-failure-path, silent-pass, test-cannot-fail, scope-drift, contract-drift, docs-drift, boundary-violation, security, data-integrity, concurrency, performance, other
- schema: code เป็นค่าใน enum หรือ null และอยู่ใน required ตามข้อกำหนด structured output

#### Scenario: schema ขอรหัส

- **WHEN** อ่าน REVIEW_SCHEMA
- **THEN** finding มี code ที่เป็น enum ของ 12 รหัสหรือ null

#### Scenario: finding มีรหัสถูกนับ

- **GIVEN** 3 งานมี review finding code silent-pass
- **WHEN** รัน lessons
- **THEN** มีบทเรียน review silent-pass ใน 3 งาน

#### Scenario: reviewer เก่าไม่ส่งรหัส

- **GIVEN** finding ไม่มี field code
- **WHEN** ตรวจผล review
- **THEN** ผ่านการตรวจและนับเป็น uncoded

#### Scenario: รหัสนอกรายการ

- **GIVEN** finding code เป็น Made Up
- **WHEN** บันทึก attempt
- **THEN** code ถูกตัดทิ้งและนับเป็น uncoded

### Requirement: decisions-prose-at-intake

การโหลด draft folder SHALL รายงาน design.md ที่มีหัวข้อ Decisions เป็นข้อความที่ไม่ใช่ Decision ID block ขณะที่ change.json มี decisions[] เป็น draft issue ก่อน compile

- ถ้า change.json ไม่มี decisions[] ข้อความใต้ Decisions ถูก compile เป็นหัวข้อนั้นตามเดิมและผ่าน validation

#### Scenario: Decisions เป็นข้อความคู่กับ decisions[]

- **GIVEN** change.json มี decisions[] และ design.md มี ## Decisions เป็น bullet ธรรมดา
- **WHEN** โหลด draft folder
- **THEN** มี issue บอกให้ย้ายไป decisions[] ใน change.json

#### Scenario: หัวข้อภาษาไทยคู่กับ decisions[]

- **GIVEN** change.json มี decisions[] และ design.md มี ## การตัดสินใจ เป็นข้อความ
- **WHEN** โหลด draft folder
- **THEN** มี issue เดียวกัน

#### Scenario: ข้อความโดยไม่มี decisions[]

- **GIVEN** change.json ไม่มี decisions[] และ design.md มี ## Decisions เป็นข้อความ
- **WHEN** โหลด draft folder
- **THEN** ไม่มี issue นี้

### Requirement: added-preexisting-at-intake

semantic draft SHALL รายงาน requirement ที่ operation added แต่ canonical spec ของ capability นั้นมีชื่อเดียวกันอยู่แล้ว เป็น draft issue ที่บอกให้ใช้ modified

#### Scenario: ชื่อซ้ำกับ spec เดิม

- **GIVEN** canonical spec ของ docs มี requirement docs
- **WHEN** draft เพิ่ม requirement docs เป็น added
- **THEN** มี issue บอกให้ตั้ง operation modified

#### Scenario: ชื่อใหม่

- **GIVEN** canonical spec ไม่มีชื่อนั้น
- **WHEN** draft เพิ่ม requirement ใหม่
- **THEN** ไม่มี issue นี้

### Requirement: lessons-recorded

openspec/lessons.md SHALL มีบทเรียนของ contract-invalid, ตัวตรวจที่ไม่ได้รันต้องไม่นับว่าผ่าน, glob กับ path ตรงต้องให้ผลเดียวกัน และเทสต์ต้อง fail ได้ แต่ละข้อมี Enforced by ที่มีอยู่จริงหรือ judgment

#### Scenario: contract-invalid ถูกบังคับ

- **GIVEN** lessons.md มีแถวที่ระบุ contract-invalid และเทสต์ draft
- **WHEN** รัน cloop lessons
- **THEN** contract-invalid สถานะ enforced

#### Scenario: ทุกบทเรียนมีตัวบังคับ

- **WHEN** รัน scorecard
- **THEN** lesson-enforcement met

### Requirement: lessons-reach-repairs

REPAIR SHALL แนบบทเรียนจาก openspec/lessons.md ไม่เกิน 2 ข้อ เฉพาะข้อที่ระบุไฟล์ที่กำลังซ่อม หรือรหัสตรงกับ finding หรือ quality lane ที่ล้ม และ EDIT SHALL ไม่แนบบทเรียนชุดนี้

- บทเรียนเป็นคำแนะนำ ไม่เป็น gate และไฟล์ที่อ่านไม่ได้ต้องบอกสถานะ ไม่ทำให้ขั้นตอนล้ม

#### Scenario: ซ่อมไฟล์ที่เคยมีบทเรียน

- **GIVEN** บทเรียนระบุ src/pay/** พร้อม Worked
- **WHEN** REPAIR แตะ src/pay/refund.js
- **THEN** envelope มีบทเรียนนั้นพร้อมวิธีที่แก้ได้

#### Scenario: ไม่มีข้อที่ตรง

- **GIVEN** ไม่มีบทเรียนที่ตรงไฟล์หรือรหัส
- **WHEN** ได้ REPAIR
- **THEN** ไม่มี field lessons

### Requirement: unhelpful-lesson-hidden

REPAIR SHALL ไม่แสดงบทเรียนที่ตรงกับ finding ของรีวิวที่ไม่ผ่านรอบก่อนใน change เดียวกัน หรือของ quality lane ที่ล้มสองรอบติดกัน และ SHALL บอกจำนวนที่ซ่อนพร้อมวิธีปลด

#### Scenario: ซ่อมตามแล้วยังไม่ผ่าน

- **GIVEN** รีวิวรอบก่อนและรอบนี้ไม่ผ่านด้วยรหัสเดียวกัน
- **WHEN** ได้ REPAIR รอบนี้
- **THEN** บทเรียนของรหัสนั้นถูกซ่อน และ change อื่นยังเห็น

### Requirement: repeated-failure-premise-check

REPAIR SHALL แนบ premiseCheck เมื่อ finding ที่กำลังซ่อมซ้ำไฟล์หรือรหัสกับ finding ระดับ blocker หรือ major ของรีวิวที่ไม่ผ่านรอบก่อนใน change เดียวกัน หรือ quality lane เดิมล้มสองรอบติดกัน โดยขอความเชื่อที่การซ่อมก่อนหน้าใช้ร่วมกันและการทดลองที่หักล้างได้

- เป็นคำแนะนำ ไม่เป็น gate และทำงานแม้ไม่มี openspec/lessons.md

#### Scenario: ไม่ผ่านซ้ำจุดเดิม

- **GIVEN** รีวิวรอบก่อนและรอบนี้ไม่ผ่านที่ไฟล์เดียวกัน
- **WHEN** ได้ REPAIR รอบนี้
- **THEN** premiseCheck ระบุไฟล์ที่ซ้ำ

#### Scenario: ไม่ผ่านครั้งแรกหรือเป็นปัญหาใหม่

- **GIVEN** ไม่มีรอบก่อนที่ไม่ผ่านด้วยไฟล์หรือรหัสเดียวกัน
- **WHEN** ได้ REPAIR
- **THEN** ไม่มี premiseCheck

### Requirement: lessons-never-stop-intake

intake SHALL ทำงานต่อได้ไม่ว่า openspec/lessons.md จะใหญ่เท่าใด โดยไฟล์ที่เกิน 32 KiB ไม่ถูกใช้เป็น grounding

#### Scenario: ไฟล์ใหญ่กว่าเพดานการอ่าน

- **GIVEN** lessons.md ใหญ่ 300 KiB
- **WHEN** เริ่ม change ใหม่
- **THEN** ไม่มี issue จากไฟล์นี้ และ REPAIR ยังค้นบทเรียนได้

### Requirement: lessons-retire

cloop lessons retire SHALL ย้ายบทเรียนหนึ่งข้อพร้อมเหตุผลไป openspec/lessons-archive.md โดยไม่ลบและไม่แก้แถวอื่น และ harness SHALL ไม่ปลดบทเรียนเอง

#### Scenario: ปลดข้อที่ผิด

- **WHEN** รัน lessons retire ด้วย id ที่มีอยู่และเหตุผล
- **THEN** แถวย้ายไปไฟล์ประวัติและ REPAIR ไม่แสดงอีก

### Requirement: lesson-offered-after-delivery

ผล archived SHALL เสนอ lessonDraft ไม่เกินหนึ่งข้อ เมื่อ finding ระดับ major ขึ้นไปใช้รีวิวที่ไม่ผ่านตั้งแต่สองรอบ หรือซ้ำกับ change ก่อนหน้าโดยยังไม่มีบทเรียนของรหัสนั้น และ SHALL ไม่เปลี่ยนผลการส่งมอบ

#### Scenario: finding ธรรมดาครั้งเดียว

- **WHEN** change มี finding major หนึ่งข้อที่ไม่เคยเกิดมาก่อนและซ่อมในรอบเดียว
- **THEN** ไม่มี lessonDraft

### Requirement: lessons-add-verified

cloop lessons add SHALL เพิ่มหนึ่งแถวเมื่อ change ถูกบันทึกไว้จริง ข้อความไม่ใช่ตัวอย่าง ไฟล์มีอยู่จริง และมีตัวตรวจหรือ judgment และ SHALL ไม่แก้แถวเดิม

#### Scenario: ข้อความตัวอย่าง

- **WHEN** --lesson ยังเป็น <...>
- **THEN** คำสั่งปฏิเสธและไฟล์ไม่เปลี่ยน

#### Scenario: รันซ้ำ

- **WHEN** รันด้วย change และรหัสเดิม
- **THEN** ได้ already-recorded และไม่มีแถวเพิ่ม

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
