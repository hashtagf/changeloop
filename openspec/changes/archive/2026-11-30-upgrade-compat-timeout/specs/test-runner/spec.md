# test-runner

## ADDED Requirements

### Requirement: upgrade-compat-timeout

run-all.sh SHALL ให้ suite upgrade compatibility เพดานเวลา 600 วินาทีเมื่อไม่ได้ตั้ง FOUNDATION_SUITE_TIMEOUT_SECONDS และ SHALL คงค่า 300 วินาทีของ suite ทั่วไป

#### Scenario: upgrade compatibility

- **GIVEN** ไม่ได้ตั้ง FOUNDATION_SUITE_TIMEOUT_SECONDS
- **WHEN** ถามเพดานของ upgrade compatibility
- **THEN** 600

#### Scenario: suite ทั่วไป

- **GIVEN** ไม่ได้ตั้ง FOUNDATION_SUITE_TIMEOUT_SECONDS
- **WHEN** ถามเพดานของ runtime syntax
- **THEN** 300
