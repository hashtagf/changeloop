# packet-benchmarks

## ADDED Requirements

### Requirement: shop-ops-lane

matrix SHALL มี scenario shop-ops-modules ที่ seed ไม่ผ่าน oracle และการแก้ที่ทำตาม SPEC.md และ CONTRIBUTING.md ผ่านทุก critical case

#### Scenario: seed ล้ม

- **GIVEN** seed เดิม
- **WHEN** รัน oracle
- **THEN** verdict fail

#### Scenario: คำตอบผ่าน

- **GIVEN** seed ที่เพิ่ม volume pricing, shipping zones, JSDoc และ test
- **WHEN** รัน oracle
- **THEN** ผ่านทุก critical case

### Requirement: foundation-overrides

lab SHALL merge ค่าใน foundation_overrides ของ scenario เข้า foundation.json ของโปรเจกต์ทีละ section หลังติดตั้ง และ SHALL ไม่แตะ foundation.json เมื่อ scenario ไม่มีฟิลด์นี้

#### Scenario: merge

- **GIVEN** foundation_overrides execution.parallelSharedWorkspace true
- **WHEN** เตรียมโปรเจกต์ lab
- **THEN** foundation.json มีค่า true และค่าอื่นใน execution คงเดิม

#### Scenario: ไม่มี override

- **GIVEN** scenario ไม่มี foundation_overrides
- **WHEN** เตรียมโปรเจกต์ lab
- **THEN** foundation.json เท่ากับที่ installer เขียน
