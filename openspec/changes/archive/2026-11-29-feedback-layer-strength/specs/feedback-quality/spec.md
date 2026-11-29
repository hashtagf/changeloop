# ชั้นที่ 6 Feedback loop ของ pyramid readiness

## Purpose

ทุกข้อผิดพลาดต้องทำให้ระบบแข็งแรงขึ้น: บทเรียนที่เกิดซ้ำมีตัวตรวจ, incident ที่ปิดแล้วมี regression test, บทเรียนทุกข้อระบุตัวบังคับที่มีอยู่จริง และความผิดพลาดเดิมเกิดซ้ำน้อยลง

## ADDED Requirements

### Requirement: feedback-layer

readiness SHALL มีชั้นที่ 6 ชื่อ feedback ซึ่งรวมแถว lessons และ incident-regressions

#### Scenario: ชั้นที่ 6

- **WHEN** readiness ประเมิน
- **THEN** layers มี 6 ชั้น ลำดับสุดท้ายคือ feedback
- **AND** แถว lessons และ incident-regressions อยู่ในชั้น feedback

#### Scenario: ข้อความ pretty

- **WHEN** readiness --pretty
- **THEN** มีบรรทัด 6 feedback

### Requirement: lesson-enforcement

readiness SHALL นับแถว lesson-enforcement ว่าผ่านเมื่อทุกแถวใน openspec/lessons.md มีคอลัมน์ Enforced by ที่ชี้ไฟล์ที่มีอยู่จริงหรือบันทึก judgment

#### Scenario: ทุกบทเรียนชี้ไฟล์ที่มี

- **GIVEN** lessons.md ทุกแถวชี้เทสต์ที่มีอยู่
- **WHEN** readiness ประเมิน
- **THEN** met

#### Scenario: บทเรียนไม่มีตัวบังคับ

- **GIVEN** แถวหนึ่ง Enforced by ว่าง
- **WHEN** readiness ประเมิน
- **THEN** unmet และนับจำนวน

#### Scenario: ไม่มี lessons.md

- **GIVEN** ไม่มีไฟล์
- **WHEN** readiness ประเมิน
- **THEN** unmeasured

### Requirement: repeat-mistakes

readiness SHALL นับแถว repeat-mistakes ว่าผ่านเมื่ออัตรา change ที่ต้องแก้หลัง review ในครึ่งหลังของงานที่ archived ไม่สูงกว่าครึ่งแรก

- อัตรา = สัดส่วน change ที่มี reviewRepairs > 0
- ต้องมีอย่างน้อย 3 change ต่อครึ่ง

#### Scenario: ลดลง

- **GIVEN** ครึ่งแรก 50% ครึ่งหลัง 20%
- **WHEN** readiness ประเมิน
- **THEN** met

#### Scenario: เพิ่มขึ้น

- **GIVEN** ครึ่งแรก 20% ครึ่งหลัง 50%
- **WHEN** readiness ประเมิน
- **THEN** unmet พร้อม next ให้ใช้ cloop lessons

#### Scenario: งานน้อย

- **GIVEN** มี 4 change
- **WHEN** readiness ประเมิน
- **THEN** unmeasured
