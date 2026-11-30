# build

## ADDED Requirements

### Requirement: parallel-plan

agents plan SHALL จัด task ใน repository เดียวกันที่ไม่ใช่ repo-wide และไม่มี path หรือ contract key ทับกันไว้ในรอบเดียวกันเมื่อ execution.parallelSharedWorkspace เป็น true และ SHALL คงการทำทีละตัวเมื่อเป็น false

#### Scenario: เปิดใช้

- **GIVEN** T001 paths src/a.mjs และ T002 paths src/b.mjs ไม่มี dependency และเปิด parallelSharedWorkspace
- **WHEN** agents plan
- **THEN** รอบแรกมีทั้ง T001 และ T002

#### Scenario: ค่าเริ่มต้น

- **GIVEN** task ชุดเดียวกันโดยไม่ได้เปิด
- **WHEN** agents plan
- **THEN** T001 และ T002 อยู่คนละรอบ

#### Scenario: paths ทับกัน

- **GIVEN** เปิดใช้ และทั้งสอง task มี paths src/a.mjs
- **WHEN** agents plan
- **THEN** อยู่คนละรอบ

### Requirement: parallel-lease

เมื่อ task ไม่ถือ workspace resource lease ของ task SHALL ได้พร้อมกับ lease ของ task อื่นใน workspace เดียวกันที่ path ไม่ทับ และการ release SHALL ไม่นับไฟล์ที่อยู่ในขอบเขต paths ของ lease อื่นที่ยังถืออยู่ของ change เดียวกันเป็นงานของ task ที่ release

#### Scenario: lease พร้อมกัน

- **GIVEN** T001 และ T002 path-scoped ไม่ทับกัน
- **WHEN** acquire ทั้งสอง
- **THEN** ทั้งสองได้ lease

#### Scenario: release ข้างเคียง

- **GIVEN** T001 และ T002 ถือ lease และ T002 แก้ src/b.mjs แล้ว
- **WHEN** T001 release
- **THEN** สำเร็จและ observedWrites ของ T001 ไม่มี src/b.mjs

#### Scenario: workspace ทั้งก้อน

- **GIVEN** T001 ถือ workspace resource
- **WHEN** T002 acquire
- **THEN** ต้องรอเหมือนเดิม
