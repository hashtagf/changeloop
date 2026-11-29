# repository-quality

## ADDED Requirements

### Requirement: static-lanes

quality config ของ repo SHALL มี lane dependency-vulnerabilities (npm audit), security-scan (semgrep ด้วย rules ใน repo) และ api-compatibility แบบ ratchet พร้อม baseline

#### Scenario: readiness ชั้น static

- **GIVEN** lane ทั้งสามมี baseline
- **WHEN** quality readiness
- **THEN** แถว no new vulnerable dependency, no new security finding และ no API change breaks a client เป็น met

#### Scenario: semgrep ไม่มี

- **GIVEN** เครื่องไม่มี semgrep
- **WHEN** รัน security-scan
- **THEN** lane เป็น unavailable ไม่ใช่ pass

### Requirement: cli-compatibility

api-compatibility ของ repo SHALL รายงานคำสั่งใน commands.json ที่ถูกลบหรือ usage ที่สูญเสีย flag เมื่อเทียบกับ HEAD เป็น finding

#### Scenario: ลบคำสั่ง

- **GIVEN** HEAD มีคำสั่ง x และ workspace ไม่มี
- **WHEN** รัน api-compatibility
- **THEN** finding cli/removed-command/x

#### Scenario: flag หาย

- **GIVEN** usage ของ x ที่ HEAD มี --y และ workspace ไม่มี
- **WHEN** รัน api-compatibility
- **THEN** finding cli/removed-flag/x/--y

#### Scenario: เพิ่มคำสั่ง

- **GIVEN** workspace มีคำสั่งใหม่
- **WHEN** รัน api-compatibility
- **THEN** ไม่มี finding

#### Scenario: ไม่มี HEAD

- **GIVEN** git ไม่มี commands.json ที่ HEAD
- **WHEN** รัน api-compatibility
- **THEN** ไม่มี finding และไม่ล้ม

### Requirement: invariant-properties

invariant ทั้ง 4 ใน feature map ของ repo SHALL มี property test ด้วย fast-check ที่สุ่ม input จำนวนมาก

#### Scenario: unmeasured ไม่ใช่ pass

- **GIVEN** facts สุ่ม
- **WHEN** pyramidReadiness
- **THEN** layer percent นับเฉพาะ measured และ unmeasured ไม่ถูกนับว่า met

#### Scenario: floor ตั้งหลวม

- **GIVEN** ค่าตั้งที่หลวมกว่า floor แบบสุ่ม
- **WHEN** pyramidReadiness
- **THEN** แถวนั้นไม่ met

#### Scenario: receipt เนื้อหาอื่น

- **GIVEN** receipt ที่ workspace hash ต่างจากปัจจุบันแบบสุ่ม
- **WHEN** receiptValidity
- **THEN** ไม่ valid

#### Scenario: Land drift

- **GIVEN** target ที่ต่างจากทั้ง before และ after แบบสุ่ม
- **WHEN** applyEntry
- **THEN** ปฏิเสธและ target ไม่เปลี่ยน

### Requirement: critical-journeys

feature map ของ repo SHALL ประกาศ critical journey ของการติดตั้ง, change จนถึง archived และการ Land พร้อม outcomes และ e2e test ที่มีอยู่จริง

#### Scenario: journey ครบ

- **GIVEN** 3 journey มี outcomes และ e2e ที่มีไฟล์
- **WHEN** quality readiness
- **THEN** critical-journeys เป็น met

### Requirement: test-environment

repo SHALL มี .devcontainer/devcontainer.json ที่ติดตั้ง Node รุ่นที่รองรับ, jq และ git

#### Scenario: มี devcontainer

- **GIVEN** มี .devcontainer/devcontainer.json
- **WHEN** quality readiness
- **THEN** test-environment เป็น met

### Requirement: fast-test-lane

the default gate SHALL parse every harness module in one process, start its longest suites first, and run run-all's process-control and suite-selection checks as separate suites, without dropping any check it runs

- the under-120-second target is tracked in the code-health debt work

#### Scenario: syntax error still caught

- **GIVEN** a module with a syntax error
- **WHEN** the parse check runs
- **THEN** it reports that module

#### Scenario: same suites

- **GIVEN** the default gate
- **WHEN** run-all.sh --skip-mutation runs
- **THEN** every suite passes and none is dropped

### Requirement: decision-records

repo SHALL มี ADR ใน docs/adr สำหรับการตัดสินใจหลักแต่ละเรื่องพร้อมบริบท ทางเลือก การตัดสินใจ และผลที่ตามมา

#### Scenario: มี ADR

- **GIVEN** docs/adr มี ADR
- **WHEN** quality readiness
- **THEN** decision-records เป็น met
