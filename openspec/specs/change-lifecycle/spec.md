# change-lifecycle Specification

## Purpose
Amendment ที่เอา test path ออกจาก task ต้องเอา path นั้นออกจาก scenario binding ด้วย.
## Requirements
### Requirement: binding-drops-removed-paths

เมื่อ amendment แก้ paths ของ task, binding row ของแต่ละ claim ที่ task นั้นถือ SHALL ไม่มี test path ที่ task เดิมประกาศแต่ task ที่ amend แล้วไม่ประกาศ และ SHALL คง file จาก testMap กับ path ที่ยังประกาศอยู่

#### Scenario: เอาเทสต์ออก

- **GIVEN** task ถือ claim c และ paths มี a.test.mjs, b.test.mjs
- **WHEN** amend paths เหลือ a.test.mjs
- **THEN** binding ของ c มีแค่ a.test.mjs

#### Scenario: testMap คงอยู่

- **GIVEN** binding ของ c มี m.test.mjs จาก testMap
- **WHEN** amend paths ของ task
- **THEN** m.test.mjs ยังอยู่

#### Scenario: ไม่มี task เดิม

- **GIVEN** ไม่ส่ง task เดิมมา
- **WHEN** amend
- **THEN** binding เพิ่มอย่างเดียวเหมือนเดิม
