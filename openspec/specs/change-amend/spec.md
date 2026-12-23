# change-amend Specification

## Purpose
ทำให้ทางตัน CONTRACT_DECISION_REQUIRED หลัง amendment บอกทางต่อที่มีอยู่จริง และเตือนตั้งแต่ตอน amend.
## Requirements
### Requirement: amend-decision-notice

ระบบ SHALL ให้ change amend แสดงว่าต้องมี Decision Sheet revision พร้อมคำสั่งเดียวกับที่ advance ระบุ เมื่อ amendment เปลี่ยน contract หลัง delta รอบสุดท้ายที่ล้ม

#### Scenario: amend หลัง delta ที่ล้ม

- **GIVEN** delta รอบสุดท้ายล้มและ amendment เปลี่ยน contract fingerprint
- **WHEN** agent รัน change amend
- **THEN** output ระบุว่าต้องมี Decision Sheet revision และมีคำสั่งตามชนิดของ change

#### Scenario: amend ที่ไม่มี review ล้ม

- **GIVEN** ไม่มี delta ที่ล้ม
- **WHEN** agent รัน change amend
- **THEN** output ไม่มีข้อความเตือนนี้และผลของ amend เหมือนเดิม

#### Scenario: amend ที่ไม่เปลี่ยน contract

- **GIVEN** delta ล้มอยู่แต่ amendment เป็น task-only และ fingerprint คงเดิม
- **WHEN** agent รัน change amend
- **THEN** output ไม่มีข้อความเตือนนี้

### Requirement: amend-several-repositories

change amend SHALL ให้ amendment เดียวเปลี่ยน requirement ในหลาย repository ได้ โดยแต่ละ claim ใช้ provider เดิมของ repository ที่ task ของ claim นั้นอยู่ และไม่สร้าง provider ซ้ำ

- provider ที่ระบุรายการ claims เองได้ claim ใหม่ของ repository ตัวเองเพิ่ม
- เมื่อ repository ของ claim ไม่มี provider ที่ตรงเพียงตัวเดียว ข้อความปฏิเสธระบุ claim, repository และทางแก้ที่ระบบรับจริง

#### Scenario: แก้สาม repository พร้อมกัน

- **GIVEN** backend, sdk และ web มี provider ทดสอบของตัวเอง
- **WHEN** amendment เดียวเปลี่ยน requirement ของทั้งสาม
- **THEN** amend ผ่านและจำนวน provider เท่าเดิม

#### Scenario: repository ที่ไม่มี provider

- **GIVEN** task ใหม่อยู่ใน repository docs ที่ไม่มี provider ทดสอบ
- **WHEN** amend
- **THEN** ข้อความระบุ claim, docs และให้ย้าย task หรือประกาศ provider ใน execution.yaml

### Requirement: amend-derives-outcome

change amend SHALL เติม outcome จาก scenario หรือ description เมื่อ requirement ที่เพิ่มหรือแก้ไม่ระบุ เหมือน draft เต็ม

#### Scenario: ใช้แบบฟอร์มที่ระบบพิมพ์

- **GIVEN** แบบฟอร์ม revisedRequirement จาก change amend --template ที่กรอกช่องว่างครบ
- **WHEN** amend
- **THEN** ไม่มีข้อผิดพลาดเรื่อง outcome
