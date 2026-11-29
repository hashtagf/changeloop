# ชั้น Static ของ pyramid readiness

## Purpose

เครื่องมือจับข้อผิดพลาดก่อนรันแอป: lint, type, formatting, secret, ช่องโหว่ใน dependency, security scan และความเข้ากันได้ของสัญญา API แต่ละอย่างเป็น lane ที่ ratchet และ readiness วัดทั้งการหยุดไม่ให้เพิ่มและการเคลียร์ของเดิม

## ADDED Requirements

### Requirement: secret-scan

lane secret-scan SHALL รายงานบรรทัดที่มี secret รูปแบบที่รู้จักในไฟล์ของโปรเจกต์ โดยไม่ต้องติดตั้งเครื่องมือ และ adapter gitleaks-json SHALL อ่านผล gitleaks

- รูปแบบ: AWS access key, private key block, GitHub/GitLab token, Slack token, Stripe secret key, Google API key, JWT, และการกำหนดค่า secret/password/token ที่เป็นสตริงยาวและ entropy สูง
- ข้อความ finding ไม่พิมพ์ค่า secret
- ข้าม placeholder (example, xxx, changeme, <...>, ${...}) และไฟล์ fixture/testdata

#### Scenario: AWS key ในโค้ด

- **GIVEN** ไฟล์ src/config.js มี AKIA ตามด้วย 16 ตัวอักษร
- **WHEN** รัน lane secret-scan
- **THEN** มี finding secret/aws-access-key ที่บรรทัดนั้น
- **AND** message ไม่มีค่า key

#### Scenario: placeholder

- **GIVEN** ไฟล์มี password = "changeme"
- **WHEN** รัน lane secret-scan
- **THEN** ไม่มี finding

#### Scenario: ผล gitleaks

- **GIVEN** report gitleaks มี 2 leak
- **WHEN** รัน adapter gitleaks-json
- **THEN** มี finding 2 รายการ

### Requirement: dependency-vulnerabilities

lane dependency-vulnerabilities SHALL อ่านผล npm audit, osv-scanner, govulncheck และ pip-audit เป็น finding ต่อแพ็กเกจและช่องโหว่

#### Scenario: npm audit

- **GIVEN** report npm audit --json มี lodash high
- **WHEN** รัน adapter npm-audit-json
- **THEN** มี finding vuln/lodash/<id> ระดับ high

#### Scenario: govulncheck

- **GIVEN** govulncheck -json มี finding ที่เรียกถึง
- **WHEN** รัน adapter govulncheck-json
- **THEN** มี finding ต่อ OSV id

#### Scenario: ไม่มีช่องโหว่

- **GIVEN** report npm audit ว่าง vulnerabilities
- **WHEN** รัน adapter
- **THEN** ไม่มี finding

### Requirement: security-scan

lane security-scan SHALL อ่านผล semgrep, gosec และ bandit เป็น finding ต่อไฟล์และกฎ

#### Scenario: semgrep

- **GIVEN** semgrep --json มี result 1 รายการ
- **WHEN** รัน adapter semgrep-json
- **THEN** มี finding security/<check_id> ที่ path และบรรทัดนั้น

#### Scenario: bandit

- **GIVEN** bandit -f json มี issue
- **WHEN** รัน adapter bandit-json
- **THEN** มี finding security/bandit-<test_id>

### Requirement: formatting

lane formatting SHALL อ่านรายชื่อไฟล์ที่ format ไม่ตรงจาก prettier --list-different, gofmt -l หรือ ruff format --check เป็น finding ต่อไฟล์

#### Scenario: prettier

- **GIVEN** prettier --list-different พิมพ์ 2 ไฟล์
- **WHEN** รัน adapter format-list
- **THEN** มี finding format/unformatted 2 รายการ

#### Scenario: ruff format

- **GIVEN** ruff format --check พิมพ์ Would reformat: a.py
- **WHEN** รัน adapter format-list
- **THEN** มี finding ที่ a.py

### Requirement: api-compatibility

lane api-compatibility SHALL อ่านผล oasdiff breaking เป็น finding ต่อการเปลี่ยนที่ทำให้ client พัง

#### Scenario: ลบ endpoint

- **GIVEN** oasdiff breaking --format json มี api-path-removed
- **WHEN** รัน adapter oasdiff-json
- **THEN** มี finding contract/api-path-removed

### Requirement: static-readiness

readiness ชั้น Static SHALL มีแถว ratchet และ clear ของ formatting, secret-scan, dependency-vulnerabilities, security-scan และแถว api-compatibility เมื่อโปรเจกต์มีสัญญา API

- api-compatibility ไม่เกี่ยวข้อง (not-applicable) เมื่อไม่มีไฟล์ OpenAPI และไม่มี domain contract
- discovery เสนอ lane จากเครื่องมือที่ติดตั้ง: prettier/eslint ใน package.json, go.mod, ruff, gitleaks config, semgrep config, osv-scanner

#### Scenario: ไม่มี lane secret

- **GIVEN** quality config ไม่มี secret-scan
- **WHEN** readiness ประเมินชั้น static
- **THEN** แถว secret-scan unmet พร้อม next ให้เพิ่ม lane ในตัว

#### Scenario: secret ค้างใน baseline

- **GIVEN** secret-scan ratchet และมี 1 finding
- **WHEN** readiness ประเมิน
- **THEN** secret-scan-clear unmet

#### Scenario: ไม่มีสัญญา API

- **GIVEN** repo ไม่มี openapi และไม่มี domain contract
- **WHEN** readiness ประเมิน
- **THEN** api-compatibility not-applicable
