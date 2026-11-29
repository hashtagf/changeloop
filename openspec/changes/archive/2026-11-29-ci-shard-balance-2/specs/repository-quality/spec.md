# repository-quality

## ADDED Requirements

### Requirement: measured-shards

run-all SHALL จัดลำดับ pool และแบ่ง --shard K/N ตามเวลา suite ที่บันทึกใน .claude/tests/suite-durations.tsv (longest-first ลง shard ที่งานรวมน้อยสุด) และ suite ที่ไม่มีเวลาใช้ค่าตั้งต้น; scripts/quality/suite-durations.mjs SHALL สร้างไฟล์นี้จาก log CI

#### Scenario: union เท่าเดิม

- **GIVEN** --full
- **WHEN** list ทุก shard 1..4
- **THEN** ไม่ซ้ำ และรวมกันเท่า --full

#### Scenario: สมดุล

- **GIVEN** ไฟล์เวลา
- **WHEN** แบ่ง 4 shard
- **THEN** สี่ suite ที่นานที่สุดอยู่คนละ shard

#### Scenario: ไม่มีเวลา

- **GIVEN** suite ใหม่ไม่อยู่ในไฟล์
- **WHEN** แบ่ง shard
- **THEN** ยังถูกเลือกในหนึ่ง shard

#### Scenario: ดึงจาก log

- **GIVEN** log CI มีบรรทัด ▶ label (Ns) ซ้ำหลาย shard
- **WHEN** รันสคริปต์
- **THEN** ได้เวลาสูงสุดต่อ label เรียงมากไปน้อย

### Requirement: cross-cutting-default-gate

run-all --affected SHALL select, for a cross-cutting edit, the default gate's suites (no SLOW-tier and no RELEASE_ONLY suite added by the cross-cutting rule); a SLOW suite SHALL still be selected when a rule or its registered runner names a changed file

#### Scenario: cross-cutting

- **GIVEN** a changed file under .claude/tests/lib/
- **WHEN** run-all --affected --list
- **THEN** no SLOW-tier suite is listed unless a rule names it

#### Scenario: owned slow suite

- **GIVEN** a changed file a rule maps to a SLOW suite
- **WHEN** run-all --affected --list
- **THEN** that SLOW suite is listed
