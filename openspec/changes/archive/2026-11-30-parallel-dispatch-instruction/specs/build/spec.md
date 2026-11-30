# build

## ADDED Requirements

### Requirement: group-instructions

EDIT แบบ parallel SHALL มี instructions ให้เริ่ม worker ทุกตัวในเทิร์นเดียวก่อนรอ พร้อมตัวอย่างเครื่องมือ worker ของ host (Task ของ Claude Code, agent_spawn ของ Pi) และ SHALL ห้าม parent แก้ไฟล์ของ task ในกลุ่มเอง

#### Scenario: group

- **GIVEN** advance ส่ง group ที่มี 2 workers
- **WHEN** harness ออก EDIT
- **THEN** instructions มีคำสั่งเริ่มทุก worker ในเทิร์นเดียว ชื่อ Task และ agent_spawn และคำห้ามแก้ไฟล์ของ task เอง

#### Scenario: session

- **GIVEN** EDIT แบบ session
- **WHEN** harness ออก EDIT
- **THEN** ไม่มีคำสั่งเรื่อง worker
