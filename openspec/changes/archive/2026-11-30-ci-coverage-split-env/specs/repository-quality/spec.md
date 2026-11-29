# repository-quality

## ADDED Requirements

### Requirement: split-env-survives

run-all.sh SHALL ส่ง FOUNDATION_COVERAGE_SPLIT ต่อให้ suite ที่รัน และยังลบ FOUNDATION_* อื่นที่ไม่อยู่ในรายการ

#### Scenario: split

- **GIVEN** FOUNDATION_COVERAGE_SPLIT=1
- **WHEN** run-all รัน suite harness coverage ratchet
- **THEN** suite พิมพ์ว่าวัดโดย job coverage และจบ 0 โดยไม่วัด

#### Scenario: ตัวอื่นยังถูกลบ

- **GIVEN** FOUNDATION_CHANGE_ID ตั้งไว้
- **WHEN** run-all รัน suite
- **THEN** suite ไม่เห็นค่านั้น
