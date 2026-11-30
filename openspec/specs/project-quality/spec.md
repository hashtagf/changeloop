# project-quality Specification

## Purpose
Cloop quality readiness นับ script ที่เปิด test environment แบบมีคำต่อท้าย เช่น test:env:up และ Supabase local stack (supabase/config.toml) ว่าเป็น test environment.
## Requirements
### Requirement: env-variants

testEnvironment SHALL นับ package script ชื่อ test:env, test:up, env:test, db:test, test:db, services:up หรือ e2e:up ที่ตามด้วย :up หรือ :start ได้ และนับ supabase/config.toml เป็น test environment

#### Scenario: script มีคำต่อท้าย

- **GIVEN** package.json มี script test:env:up
- **WHEN** อ่าน test environment
- **THEN** source เป็น npm run test:env:up

#### Scenario: Supabase local

- **GIVEN** มี supabase/config.toml
- **WHEN** อ่าน test environment
- **THEN** source เป็น supabase/config.toml

#### Scenario: ชื่อใกล้เคียงแต่ไม่ใช่

- **GIVEN** package.json มีแค่ script test:envx
- **WHEN** อ่าน test environment
- **THEN** ไม่มี test environment
