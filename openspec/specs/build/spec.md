# build Specification

## Purpose
TBD - created by archiving change optimize-graph-execution-and-lifecycle-latency. Update Purpose after archive.
## Requirements
### Requirement: dependency-aware-parallel-build

The system SHALL The harness dispatches them concurrently up to available configured capacity while conflicting, unknown-scope, and dependent tasks remain serialized.

#### Scenario: Multiple ready Build tasks have disjoint declared paths and no dependency or shared external resource

- **WHEN** Multiple ready Build tasks have disjoint declared paths and no dependency or shared external resource
- **THEN** The harness dispatches them concurrently up to available configured capacity while conflicting, unknown-scope, and dependent tasks remain serialized

### Requirement: related-files

envelope EDIT และ REPAIR SHALL มี relatedFiles ไม่เกิน 12 รายการของไฟล์ใน workspace ที่ import ไฟล์ของ task หรือถูกไฟล์ของ task import โดยเรียง covering-test ก่อน imports-target และ imported-by-target แต่ละรายการมี path แบบ absolute, reason, via และ symbols และ SHALL ส่ง relatedFiles ว่างพร้อม relatedFilesStatus เมื่อสร้างไม่ได้หรือเกินงบเวลา

- ไฟล์ของ task เองไม่อยู่ใน relatedFiles
- relatedFiles ไม่ขยาย allowedPaths

#### Scenario: test ครอบ

- **GIVEN** task แก้ src/a.mjs ที่ test/a.test.mjs และ src/b.mjs import และ src/a.mjs import src/c.mjs
- **WHEN** advance ส่ง EDIT
- **THEN** relatedFiles เรียง test/a.test.mjs (covering-test), src/b.mjs (imports-target), src/c.mjs (imported-by-target)

#### Scenario: เกิน 12

- **GIVEN** มี 20 ไฟล์ที่ import ไฟล์ของ task
- **WHEN** advance ส่ง EDIT
- **THEN** relatedFiles มี 12 รายการ

#### Scenario: เกินงบเวลา

- **GIVEN** การสร้าง graph ใช้เวลาเกินงบ
- **WHEN** advance ส่ง EDIT
- **THEN** relatedFiles ว่างและ relatedFilesStatus เป็น skipped-budget

#### Scenario: ไม่มีไฟล์ task ที่มีอยู่

- **GIVEN** task สร้างไฟล์ใหม่ทั้งหมด
- **WHEN** advance ส่ง EDIT
- **THEN** relatedFiles ว่างและ relatedFilesStatus เป็น no-existing-files

### Requirement: context-query

cloop context <change> SHALL รับ query หนึ่งอย่างจาก --symbol, --dependents, --tests-for หรือ --rules-for แล้วคืน JSON จาก workspace ของ change: ตำแหน่ง path:line ที่ประกาศ symbol, ไฟล์ที่ import path, test ที่ import path, หรือ task และ scenario ของ change ที่ paths ครอบ path และ SHALL คืนรายการว่างพร้อม reason เมื่อไม่พบ โดยไม่เขียน state

#### Scenario: symbol

- **GIVEN** workspace มี src/a.mjs ประกาศ export function createThing ที่บรรทัด 3
- **WHEN** cloop context c --symbol createThing
- **THEN** matches มี src/a.mjs:3

#### Scenario: dependents และ tests

- **GIVEN** src/b.mjs และ test/a.test.mjs import src/a.mjs
- **WHEN** cloop context c --dependents src/a.mjs และ --tests-for src/a.mjs
- **THEN** dependents มีทั้งสองไฟล์และ tests มีแค่ test/a.test.mjs

#### Scenario: ไม่มี test

- **GIVEN** ไม่มี test import src/c.mjs
- **WHEN** cloop context c --tests-for src/c.mjs
- **THEN** matches ว่างและ reason เป็น no-covering-test

#### Scenario: rules

- **GIVEN** task T001 ของ change มี paths src/a.mjs และ claims ผูก scenario
- **WHEN** cloop context c --rules-for src/a.mjs
- **THEN** คืน T001 พร้อม requirementKey และชื่อ scenario

#### Scenario: query ไม่ครบ

- **GIVEN** ไม่ระบุ query หรือระบุสองอย่าง
- **WHEN** cloop context c
- **THEN** exit ไม่เป็นศูนย์พร้อม usage

### Requirement: prior-failures

envelope EDIT และ REPAIR SHALL มี priorFailures ไม่เกิน 3 รายการจาก finding ระดับ blocker หรือ major ของ review attempt ที่ fail ใน change ที่ archived ซึ่งชี้ไฟล์เดียวกับไฟล์ของ task หรือไฟล์ในโฟลเดอร์เดียวกันที่ยังมีอยู่ใน workspace โดยเรียงไฟล์เดียวกันก่อนแล้วล่าสุดก่อน และ SHALL ไม่รวม change ที่ยังไม่ archived

#### Scenario: ไฟล์เดียวกัน

- **GIVEN** change A ที่ archived มี review fail ที่ finding major ชี้ src/pay/x.mjs:10
- **WHEN** task ของ change B แก้ src/pay/x.mjs
- **THEN** priorFailures มี change A, src/pay/x.mjs, line 10 และ code ของ finding

#### Scenario: ยังไม่ archived

- **GIVEN** finding เดียวกันมาจาก change ที่ยังไม่ archived
- **WHEN** advance ส่ง EDIT
- **THEN** priorFailures ไม่มีรายการนั้น

#### Scenario: ไฟล์ถูกลบ

- **GIVEN** ไฟล์ที่ finding ชี้ไม่มีใน workspace แล้ว
- **WHEN** advance ส่ง EDIT
- **THEN** ไม่แสดงรายการนั้น

#### Scenario: เกิน 3

- **GIVEN** มี 5 finding ที่ตรง
- **WHEN** advance ส่ง EDIT
- **THEN** priorFailures มี 3 รายการ ไฟล์เดียวกันก่อน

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

### Requirement: unchanged-task-files

envelope EDIT และ REPAIR SHALL ระบุ unchangedFiles เป็นไฟล์ของ task ใน workspace หลักที่ byte ตรงกับไฟล์เดียวกันของโปรเจกต์ พร้อมคำแนะนำว่าไฟล์ที่อ่านจากโปรเจกต์แล้วแก้ที่ path ใน workspace ได้โดยไม่ต้องอ่านซ้ำ

- เป็นคำแนะนำ ไฟล์ยังอยู่ใน contextFiles และไม่มี field นี้เมื่อไม่มีไฟล์ที่ตรงกัน

#### Scenario: เริ่ม Build

- **GIVEN** workspace เพิ่งสร้างและ task มีไฟล์เดิมสองไฟล์กับไฟล์ใหม่หนึ่งไฟล์
- **WHEN** advance ส่ง EDIT
- **THEN** unchangedFiles มีสองไฟล์เดิมและไม่มีไฟล์ใหม่

#### Scenario: แก้ไฟล์แล้ว

- **GIVEN** ไฟล์หนึ่งใน workspace ถูกแก้โดยขนาดเท่าเดิม
- **WHEN** advance ส่ง EDIT อีกครั้ง
- **THEN** unchangedFiles ไม่มีไฟล์นั้น

### Requirement: self-check

envelope EDIT SHALL มี selfCheck ไม่เกิน 3 ข้อ แต่ละข้อมี code, check และ seen (จำนวน finding blocker หรือ major ที่มีรหัสนั้นใน review ที่ fail ของ change ที่ archived) เรียงจากพบบ่อยไปน้อยเฉพาะรหัสที่มีคำแนะนำ และ SHALL ใช้ test-cannot-fail, silent-pass และ missing-failure-path ที่ seen เป็น 0 เมื่อไม่มีรหัสที่รู้จักในประวัติ

#### Scenario: จากประวัติ

- **GIVEN** review ที่ fail ใน change ที่ archived มี silent-pass 3 ครั้ง data-integrity 2 ครั้ง และ style 5 ครั้ง
- **WHEN** advance ส่ง EDIT
- **THEN** selfCheck เรียง silent-pass แล้ว data-integrity และไม่มี style

#### Scenario: ไม่มีประวัติ

- **GIVEN** ไม่มี change ที่ archived
- **WHEN** advance ส่ง EDIT
- **THEN** selfCheck เป็นชุดมาตรฐาน 3 ข้อที่ seen 0

#### Scenario: change ที่ยังไม่จบ

- **GIVEN** finding มาจาก change ที่ยังไม่ archived
- **WHEN** advance ส่ง EDIT
- **THEN** ไม่ถูกนับ

### Requirement: envelope-gaps

EDIT และ REPAIR SHALL มี invariantGaps: สูงสุด 3 รายการ { invariant, statement, tests, library } ของ invariant ใน openspec/feature-map.json ของ workspace ที่ domain มี paths ตรงกับไฟล์ของ task และยังไม่มี test ที่ใช้ property library; ไม่มีรายการเมื่อไม่มี feature map, domain ไม่ตรง หรือทุก invariant มี property test; อ่านไม่ได้ให้รายการว่างพร้อม invariantGapsStatus

#### Scenario: แตะไฟล์ใน domain ที่ขาด

- **GIVEN** domain wallet มี paths src/wallet/** และ invariant balance-never-negative มี test แบบตัวอย่างเดียว
- **WHEN** task ได้ไฟล์ src/wallet/pay.ts
- **THEN** invariantGaps มี wallet/balance-never-negative พร้อม statement และ tests

#### Scenario: มี property test แล้ว

- **GIVEN** invariant มี test ที่ import fast-check
- **WHEN** task แตะไฟล์ใน domain
- **THEN** invariantGaps ว่าง

#### Scenario: ไฟล์นอก domain

- **GIVEN** task ได้ไฟล์ docs/readme.md
- **WHEN** สร้าง envelope
- **THEN** invariantGaps ว่าง

#### Scenario: feature map เสีย

- **GIVEN** openspec/feature-map.json เป็น JSON ไม่ถูกต้อง
- **WHEN** สร้าง envelope
- **THEN** invariantGaps ว่างและ invariantGapsStatus ขึ้นต้นด้วย unavailable

### Requirement: library-hint

library ของแต่ละรายการ SHALL เป็น { name, installed } จาก ecosystem ของ workspace: fast-check (package.json), hypothesis (pyproject.toml/requirements), pgregory.net/rapid (go.mod), proptest (Cargo.toml), jqwik (pom.xml/build.gradle); installed เป็น true เมื่อ manifest อ้างถึง library นั้นแล้ว และ library เป็น null เมื่อไม่รู้ ecosystem

#### Scenario: node ที่ติดตั้งแล้ว

- **GIVEN** package.json มี devDependencies fast-check
- **WHEN** สร้างรายการ
- **THEN** library เป็น { name: fast-check, installed: true }

#### Scenario: python ที่ยังไม่ติดตั้ง

- **GIVEN** มีแค่ pyproject.toml ที่ไม่อ้าง hypothesis
- **WHEN** สร้างรายการ
- **THEN** library เป็น { name: hypothesis, installed: false }

#### Scenario: ไม่รู้ ecosystem

- **GIVEN** ไม่มี manifest ที่รู้จัก
- **WHEN** สร้างรายการ
- **THEN** library เป็น null
