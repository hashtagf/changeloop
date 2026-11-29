# repository-quality

## ADDED Requirements

### Requirement: scorecard-once

เทสต์ scorecard ของ repo SHALL คำนวณ scorecard ทั้ง repo ครั้งเดียวต่อไฟล์และใช้ผลที่แช่แข็งร่วมกัน

#### Scenario: คำนวณครั้งเดียว

- **GIVEN** หลายเทสต์อ่าน scorecard ของ repo
- **WHEN** รันไฟล์เทสต์
- **THEN** scorecard ถูกคำนวณครั้งเดียว

#### Scenario: แก้ค่าที่ใช้ร่วม

- **GIVEN** ผลที่ใช้ร่วมถูกแช่แข็ง
- **WHEN** เทสต์พยายามแก้
- **THEN** เกิด error

### Requirement: in-shell-membership

run-all.sh SHALL decide a suite's tier membership without starting a process per check, and list exactly the same suites for every tier, shard, and changed-file promotion

#### Scenario: same listings

- **GIVEN** the default, quick, full, release, and skip-mutation tiers and four full shards
- **WHEN** run-all.sh --list runs
- **THEN** each list matches the one before the change

#### Scenario: label that only prefixes another

- **GIVEN** a list holding 'lint ratchet'
- **WHEN** named_in checks 'lint'
- **THEN** it is not a member
