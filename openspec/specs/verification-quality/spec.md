# verification-quality Specification

## Purpose
พิสูจน์ว่าซอฟต์แวร์ทำงานตามที่ต้องการ: เทสต์เร็วและผลคงที่, รันของจริงได้, ทุก feature ที่เป็น critical journey มีเทสต์ end-to-end, test environment ทำซ้ำได้, และกฎธุรกิจมีเทสต์แบบ property
## Requirements
### Requirement: critical-journeys

readiness SHALL นับแถว critical-journeys ว่าผ่านเฉพาะเมื่อมี journey ที่ critical อย่างน้อยหนึ่งตัว และทุกตัวระบุ outcomes และไฟล์ e2e ที่มีอยู่จริง

- feature.journey: { critical, preconditions: [], outcomes: [], e2e: [path|glob] }
- ไม่มี journey ที่ critical: unmet พร้อม next ให้ onboard ร่าง
- detail บอกชื่อ journey ที่ขาด e2e หรือ outcomes

#### Scenario: ทุก journey มี e2e

- **GIVEN** feature withdraw มี journey critical, outcomes และ e2e ชี้ไฟล์ที่มี
- **WHEN** readiness ประเมิน
- **THEN** แถว critical-journeys met

#### Scenario: journey ไม่มี e2e

- **GIVEN** journey critical ของ withdraw มี e2e ว่าง
- **WHEN** readiness ประเมิน
- **THEN** แถว unmet และ detail ชื่อ withdraw

#### Scenario: e2e ชี้ไฟล์ที่ไม่มี

- **GIVEN** e2e ชี้ tests/e2e/gone.spec.ts
- **WHEN** readiness ประเมิน
- **THEN** แถว unmet

#### Scenario: ไม่มี journey

- **GIVEN** ไม่มี feature ใดระบุ journey
- **WHEN** readiness ประเมิน
- **THEN** แถว unmet พร้อม next ให้ onboard ร่าง journey

### Requirement: test-environment

readiness SHALL นับแถว test-environment ว่าผ่านเมื่อโปรเจกต์มีวิธีเปิด environment สำหรับเทสต์ที่ทำซ้ำได้

- ยอมรับ: docker-compose.test.yml, compose.test.yaml, testcontainers ใน dependency, script test:env หรือ db:test, หรือ .devcontainer

#### Scenario: มี compose สำหรับเทสต์

- **GIVEN** repo มี docker-compose.test.yml
- **WHEN** readiness ประเมิน
- **THEN** แถว test-environment met

#### Scenario: มี testcontainers

- **GIVEN** package.json มี testcontainers
- **WHEN** readiness ประเมิน
- **THEN** met

#### Scenario: ไม่มีอะไรเลย

- **GIVEN** repo ไม่มีไฟล์หรือ dependency เหล่านั้น
- **WHEN** readiness ประเมิน
- **THEN** แถว unmet พร้อม next

### Requirement: invariant-properties

readiness SHALL นับแถว invariant-properties ว่าผ่านเมื่อทุก invariant ของ domain ชี้เทสต์อย่างน้อยหนึ่งไฟล์ที่ใช้ property-based testing

#### Scenario: ใช้ fast-check

- **GIVEN** invariant balance-never-negative ชี้ไฟล์ที่ import fast-check
- **WHEN** readiness ประเมิน
- **THEN** แถว met

#### Scenario: เทสต์ตัวอย่างเดียว

- **GIVEN** invariant ชี้ไฟล์ที่ไม่ใช้ property library
- **WHEN** readiness ประเมิน
- **THEN** แถว unmet และ detail ชื่อ invariant นั้น

#### Scenario: ไม่มี invariant

- **GIVEN** ไม่มี domain invariant
- **WHEN** readiness ประเมิน
- **THEN** แถว unmeasured

### Requirement: repository-static-scorecard

scorecard ของ repo Change Loop SHALL อ่านสถานะและ finding ของ lane ชั้น static ที่ตั้งไว้ใน quality config เหมือน lane ชั้น codebase

#### Scenario: secret-scan ตั้งไว้

- **GIVEN** quality config มี lane secret-scan และ baseline
- **WHEN** รัน scorecard
- **THEN** แถว secret-scan เป็น met

### Requirement: glob-scan-limit

การตรวจ path แบบ glob ใน readiness SHALL ไม่ตัดผลเงียบ: สแกนเริ่มจากโฟลเดอร์คงที่ของ pattern, การถามว่ามีไฟล์หรือไม่หยุดที่ไฟล์แรก และสแกนเกินขีดโดยยังไม่ได้คำตอบทำให้แถวนั้น unmeasured

- ใช้กับ critical-journeys (e2e), invariant-properties (tests) และ risk-levels (paths ใน REVIEW.md)

#### Scenario: ไฟล์อยู่ลึกหลังขีด

- **GIVEN** repo มี entry เกินขีดนอกโฟลเดอร์ tests/e2e และมี tests/e2e/a.spec.ts
- **WHEN** ตรวจ glob tests/e2e/**
- **THEN** เจอไฟล์

#### Scenario: เกินขีดและยังไม่เจอ

- **GIVEN** pattern **/*.spec.ts และ repo มี entry เกินขีดโดยไม่มีไฟล์ที่ตรง
- **WHEN** readiness ประเมิน critical-journeys
- **THEN** unmeasured พร้อมเหตุผลว่าสแกนเกินขีด

#### Scenario: repo ปกติ

- **GIVEN** repo เล็กมี e2e test ตาม journey
- **WHEN** readiness ประเมิน
- **THEN** met เหมือนเดิม
