# prove

## ADDED Requirements

### Requirement: failure-digest-content

failure digest ของ command log SHALL มี failures (ชื่อ test ที่ล้ม), locations (file:line ที่ไม่อยู่ใน node_modules หรือ runtime ภายใน), excerpt ของบรรทัดล้มที่รู้จักพร้อมบรรทัดตามหลัง หรือ tail เมื่อไม่พบ, ไม่เกิน 6000 ตัวอักษร, และ SHALL แทนบรรทัดที่มี secret ด้วยป้าย redacted

#### Scenario: node test ล้ม

- **GIVEN** log ของ node --test มีสอง test ล้มพร้อม AssertionError และ test at src/a.test.mjs:12:3
- **WHEN** สร้าง digest
- **THEN** failures มีชื่อทั้งสอง test, locations มี src/a.test.mjs:12 และ excerpt มี AssertionError

#### Scenario: รูปแบบที่ไม่รู้จัก

- **GIVEN** log ไม่มี marker ที่รู้จัก
- **WHEN** สร้าง digest
- **THEN** kind เป็น tail และ excerpt คือบรรทัดท้ายของ log

#### Scenario: log ใหญ่

- **GIVEN** log 1 MB ที่มีบรรทัดล้มหลายพันบรรทัด
- **WHEN** สร้าง digest
- **THEN** excerpt ไม่เกิน 6000 ตัวอักษรและ truncated มากกว่า 0

#### Scenario: secret

- **GIVEN** บรรทัดล้มมี GitHub token
- **WHEN** สร้าง digest
- **THEN** digest ไม่มี token นั้นและมีป้าย redacted

#### Scenario: stderr ใน JSON

- **GIVEN** log ของ quality-run เป็น JSON ที่มี stderr ของ suite ที่ล้มแบบ escape
- **WHEN** สร้าง digest
- **THEN** excerpt มีบรรทัด ✗ lint ratchet และ regression แบบไม่ escape

### Requirement: failure-digest-envelope

REPAIR ที่เกิดจาก provider ที่รันได้ล้ม SHALL มี failureDigests ต่อ provider ที่ล้มซึ่งอ่าน command log ใน receipt ได้ พร้อม logPath แบบ absolute และ SHALL ไม่เปลี่ยน repairPlan, progress fingerprint หรือผลตัดสินของ gate

#### Scenario: provider ล้ม

- **GIVEN** receipt ของ provider test ล้มและมี command log
- **WHEN** Prove ส่ง REPAIR
- **THEN** failureDigests มี provider test พร้อม logPath ที่มีอยู่จริง

#### Scenario: ไม่มี log

- **GIVEN** receipt ไม่มี command-log artifact
- **WHEN** Prove ส่ง REPAIR
- **THEN** failureDigests ไม่มีรายการของ provider นั้น
