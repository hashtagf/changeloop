# build

## ADDED Requirements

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
