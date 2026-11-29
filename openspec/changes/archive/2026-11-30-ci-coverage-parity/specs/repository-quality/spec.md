# repository-quality

## ADDED Requirements

### Requirement: coverage-env-parity

ทุก job ใน workflow-tests.yml ที่รันเทสต์ harness (deterministic, coverage-part) SHALL เพิ่ม node_modules/.bin ลง GITHUB_PATH และติดตั้ง jq ก่อนรันเทสต์

#### Scenario: parity

- **GIVEN** workflow-tests.yml
- **WHEN** อ่าน job deterministic และ coverage-part
- **THEN** ทั้งสองมี node_modules/.bin ลง GITHUB_PATH และขั้น jq
