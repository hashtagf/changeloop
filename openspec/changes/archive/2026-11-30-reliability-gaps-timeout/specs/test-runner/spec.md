# test-runner

## ADDED Requirements

### Requirement: reliability-timeout

run-all.sh SHALL ให้ suite harness reliability gaps เพดานเวลา 600 วินาทีเมื่อไม่ได้ตั้ง FOUNDATION_SUITE_TIMEOUT_SECONDS เท่ากับ suite apply conflict

#### Scenario: reliability gaps

- **GIVEN** ไม่ได้ตั้ง FOUNDATION_SUITE_TIMEOUT_SECONDS
- **WHEN** ถามเพดานของ harness reliability gaps
- **THEN** 600

#### Scenario: suite ทั่วไป

- **GIVEN** ไม่ได้ตั้ง FOUNDATION_SUITE_TIMEOUT_SECONDS
- **WHEN** ถามเพดานของ scratch router
- **THEN** 300
