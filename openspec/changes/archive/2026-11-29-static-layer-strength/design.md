# Design

## สมมติฐาน

- report ที่ว่าง (empty) หรือ missing จากเครื่องมือเป็น error ของ lane ไม่ใช่ศูนย์ finding
- report ที่ malformed หรือ older shape ทำให้ lane เป็น error พร้อมข้อความ ไม่นับเป็น pass
- ไฟล์ที่ size เกิน limit 512 KiB หรือ binary ไม่ถูก secret-scan ตรวจ
- oasdiff report ที่มี change ชนิดไม่รู้จัก (unknown field) ยังเป็น finding ตาม id ของมัน; ระดับ info และ warning ไม่นับว่าไม่รองรับ (unsupported) แค่ไม่ใช่ breaking

## Work type

feature

## เส้นทางผู้ใช้

agent ดูชั้น Static แล้วตั้ง lane ที่ขาด

```mermaid
flowchart LR
  A["quality readiness"] --> B{"lane static ครบ?"}
  B -->|ไม่| C["next: onboard เสนอ lane จากเครื่องมือที่มี"]
  B -->|ใช่| D{"findings ว่าง?"}
  D -->|ไม่| E["next: แก้ตาม finding"]
  D -->|ใช่| F["Static 100%"]
```

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** secret-scan clear row ต้องเป็นศูนย์จึง met; baseline หยุดไม่ให้เพิ่มเท่านั้น
  - **Why:** secret ที่หลุดแล้วต้องหมุนกุญแจ ไม่ใช่หนี้ที่ค้างได้
  - **Rejected:** none
  - **Consequences:** โปรเจกต์ที่มี secret ในโค้ดจะไม่ได้ Static 100% จนกว่าจะลบ
- **Decision ID:** DEC-002
  - **Status:** accepted
  - **Decision:** ใช้ adapter อ่านผลเครื่องมือที่โปรเจกต์มี ยกเว้น secret-scan ที่มีตัวในตัว
  - **Why:** ผู้ใช้เลือกทุกภาษาแบบประมาณ + ใช้เครื่องมือถ้ามี
  - **Rejected:** none
  - **Consequences:** โปรเจกต์ที่ไม่มีเครื่องมือเห็นแถวเป็น no-lane พร้อมขั้นต่อไป
- **Decision ID:** DEC-CONTINUE-ALL
  - **Status:** accepted
  - **Context:** ยกระดับ pyramid ชั้นที่เหลือ
  - **Decision:** ทำต่อไปจนเสร็จทุกชั้น
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## ตารางความล้มเหลว

| Failure | User sees | Recovery | Covers |
|---|---|---|---|
| AWS key ในโค้ด | มี finding secret/aws-access-key ที่บรรทัดนั้น | No separate step; the outcome is the handling | secret-scan |
| npm audit | มี finding vuln/lodash/<id> ระดับ high | No separate step; the outcome is the handling | dependency-vulnerabilities |
| govulncheck | มี finding ต่อ OSV id | No separate step; the outcome is the handling | dependency-vulnerabilities |
| semgrep | มี finding security/<check_id> ที่ path และบรรทัดนั้น | No separate step; the outcome is the handling | security-scan |
| bandit | มี finding security/bandit-<test_id> | No separate step; the outcome is the handling | security-scan |
| prettier | มี finding format/unformatted 2 รายการ | No separate step; the outcome is the handling | formatting |
| ruff format | มี finding ที่ a.py | No separate step; the outcome is the handling | formatting |
| ลบ endpoint | มี finding contract/api-path-removed | No separate step; the outcome is the handling | api-compatibility |
| ไม่มี lane secret | แถว secret-scan unmet พร้อม next ให้เพิ่ม lane ในตัว | No separate step; the outcome is the handling | static-readiness |
| secret ค้างใน baseline | secret-scan-clear unmet | No separate step; the outcome is the handling | static-readiness |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/quality/secret-scan.mjs` (add), `.claude/harness/tests/secret-scan.test.mjs` (add) |
| T001; T002 | `.claude/harness/runtime/quality/findings-ratchet.mjs` |
| T002 | `.claude/harness/runtime/quality/static-adapters.mjs` (add), `.claude/harness/tests/static-adapters.test.mjs` (add) |
| T003 | `.claude/harness/runtime/quality/pyramid-readiness.mjs`, `.claude/harness/runtime/quality/quality-discovery.mjs`, `.claude/harness/runtime/composition/pyramid-readiness-command.mjs`, `.claude/harness/tests/static-readiness.test.mjs` (add), `.claude/harness/tests/pyramid-readiness.test.mjs`, `.claude/harness/tests/repository-onboarding.test.mjs`, `.claude/harness/tests/codebase-golden.test.mjs` (add) |
| T004 | `quality/foundation-quality.json`, `scripts/quality/repository-findings.mjs`, `scripts/quality/test/repository-findings.test.mjs`, `scripts/quality/scorecard.mjs`, `.claude/skills/onboard/playbook/` (add), `.claude/skills/onboard/references/codebase-guide.md` (add), `website/docs/src/content/docs/consumer-quality.md`, `website/docs/src/content/docs/th/consumer-quality.md`, `docs/feature-map.json`, `docs/feature-map.md`, `openspec/feature-map.json`, `CHANGELOG.md`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `.claude/tests/harness/test-registration.test.mjs`, `.claude/tests/harness/test-readme-coverage.test.mjs` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── harness/
│   │   ├── runtime/
│   │   │   ├── composition/
│   │   │   │   └── ~ pyramid-readiness-command.mjs
│   │   │   └── quality/
│   │   │       ├── ~ findings-ratchet.mjs
│   │   │       ├── ~ pyramid-readiness.mjs
│   │   │       ├── ~ quality-discovery.mjs
│   │   │       ├── + secret-scan.mjs
│   │   │       └── + static-adapters.mjs
│   │   └── tests/
│   │       ├── + codebase-golden.test.mjs
│   │       ├── ~ pyramid-readiness.test.mjs
│   │       ├── ~ repository-onboarding.test.mjs
│   │       ├── + secret-scan.test.mjs
│   │       ├── + static-adapters.test.mjs
│   │       └── + static-readiness.test.mjs
│   ├── skills/
│   │   └── onboard/
│   │       ├── + playbook/
│   │       └── references/
│   │           └── + codebase-guide.md
│   └── tests/
│       ├── harness/
│       │   ├── ~ test-readme-coverage.test.mjs
│       │   └── ~ test-registration.test.mjs
│       ├── ~ README.md
│       └── ~ run-all.sh
├── ~ CHANGELOG.md
├── docs/
│   ├── ~ feature-map.json
│   └── ~ feature-map.md
├── openspec/
│   └── ~ feature-map.json
├── quality/
│   └── ~ foundation-quality.json
├── scripts/
│   └── quality/
│       ├── ~ repository-findings.mjs
│       ├── ~ scorecard.mjs
│       └── test/
│           └── ~ repository-findings.test.mjs
└── website/
    └── docs/
        └── src/
            └── content/
                └── docs/
                    ├── ~ consumer-quality.md
                    └── th/
                        └── ~ consumer-quality.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| AWS key ในโค้ด; placeholder; ผล gitleaks | task check | `node --test .claude/harness/tests/secret-scan.test.mjs` | T001 |
| npm audit; govulncheck; ไม่มีช่องโหว่; semgrep; bandit; prettier; ruff format; ลบ endpoint | task check | `node --test .claude/harness/tests/static-adapters.test.mjs` | T002 |
| ไม่มี lane secret; secret ค้างใน baseline; ไม่มีสัญญา API | task check | `node --test .claude/harness/tests/static-readiness.test.mjs .claude/harness/tests/pyramid-readiness.test.mjs .claude/harness/tests/repository-onboarding.test.mjs` | T003 |
| ไม่มี lane secret; secret ค้างใน baseline; ไม่มีสัญญา API; AWS key ในโค้ด; placeholder; ผล gitleaks | task check | `node --test scripts/quality/test/repository-findings.test.mjs .claude/tests/harness/test-registration.test.mjs .claude/tests/harness/test-readme-coverage.test.mjs` | T004 |
