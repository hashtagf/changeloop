# ชั้น Human Review ของ pyramid readiness

## Purpose

คนตรวจเฉพาะเรื่องที่สำคัญ: โปรเจกต์ประกาศระดับความเสี่ยงของพื้นที่ในโค้ด, นโยบายอนุมัติตามระดับ, ผู้อนุมัติที่ระบุชื่อและแผน rollback สำหรับพื้นที่ critical

## ADDED Requirements

### Requirement: risk-levels

readiness SHALL นับแถว risk-levels ว่าผ่านเมื่อ REVIEW.md มีตาราง Risk levels ที่ระบุอย่างน้อยระดับ high หรือ critical พร้อม path ของพื้นที่นั้นที่มีอยู่จริง

- ระดับ: low, medium, high, critical
- คอลัมน์: Level, Paths (glob คั่นด้วยจุลภาค), Approval

#### Scenario: มีระดับ high และ path ตรงไฟล์

- **GIVEN** REVIEW.md ระบุ high: src/payments/** และมีไฟล์ใน src/payments
- **WHEN** readiness ประเมิน
- **THEN** แถว risk-levels met

#### Scenario: path ไม่ตรงไฟล์ใด

- **GIVEN** ระดับ critical ระบุ src/ledger/** ที่ไม่มีไฟล์
- **WHEN** readiness ประเมิน
- **THEN** unmet และ detail ชื่อ path นั้น

#### Scenario: ไม่มีตาราง

- **GIVEN** REVIEW.md ไม่มีหัวข้อ Risk levels
- **WHEN** readiness ประเมิน
- **THEN** unmet พร้อม next

### Requirement: review-policy

readiness SHALL นับแถว review-policy ว่าผ่านเมื่อทุกระดับในตารางมีคำอธิบายการอนุมัติ

#### Scenario: ทุกระดับมี approval

- **GIVEN** ทุกแถวมี Approval
- **WHEN** readiness ประเมิน
- **THEN** met

#### Scenario: ระดับไม่มี approval

- **GIVEN** แถว high มี Approval ว่าง
- **WHEN** readiness ประเมิน
- **THEN** unmet และ detail ชื่อ high

### Requirement: critical-approval

readiness SHALL นับแถว critical-approval ว่าผ่านเมื่อระดับ critical ระบุผู้อนุมัติด้วย @ชื่อ หรือ CODEOWNERS ครอบ path นั้น และระบุ rollback

#### Scenario: มีผู้อนุมัติและ rollback

- **GIVEN** critical approval คือ @alice + rollback plan
- **WHEN** readiness ประเมิน
- **THEN** met

#### Scenario: ไม่มี rollback

- **GIVEN** critical approval คือ @alice
- **WHEN** readiness ประเมิน
- **THEN** unmet

#### Scenario: ไม่มีระดับ critical

- **GIVEN** ตารางมีแค่ low ถึง high
- **WHEN** readiness ประเมิน
- **THEN** not-applicable

### Requirement: guide-map-accuracy

แถว guide-map SHALL นับบรรทัดโดยไม่นับ newline ท้ายไฟล์ และนับ guide ที่ใหญ่เกิน 512 KiB ว่าไม่ผ่าน

#### Scenario: 200 บรรทัดพอดี

- **GIVEN** CLAUDE.md 200 บรรทัดลงท้าย newline
- **WHEN** readiness ประเมิน
- **THEN** guide-map met

#### Scenario: ไฟล์ใหญ่เกินอ่าน

- **GIVEN** CLAUDE.md ใหญ่กว่า 512 KiB
- **WHEN** readiness ประเมิน
- **THEN** guide-map unmet
