# quality-tooling

## MODIFIED Requirements

### Requirement: default-gate-skips-slow-upgrade

wrapper risk-tiered review contract SHALL ไม่รัน upgrade compat เมื่อรันผ่าน run-all ทุก tier เพราะ suite upgrade compatibility รันสคริปต์เดียวกัน และ SHALL รันทุกเคสเมื่อรันตรง

#### Scenario: tier ค่าเริ่มต้น

- **WHEN** รัน run-all.sh โดยไม่มี --full
- **THEN** wrapper ไม่เรียก run-upgrade-compat-tests.sh และรายงาน CASE-UPGRADE-COMPAT เป็น deferred

#### Scenario: tier full

- **WHEN** รัน run-all.sh --full
- **THEN** wrapper ไม่เรียก run-upgrade-compat-tests.sh และ suite upgrade compatibility อยู่ในรายการ --full

#### Scenario: รัน wrapper ตรง

- **WHEN** รัน run-risk-tiered-review-tests.mjs เองโดยไม่ผ่าน run-all
- **THEN** รันทุกเคสรวม upgrade compat
