# Design

## สมมติฐาน

- journey ที่ไม่มี field critical (missing) ถือว่าไม่ critical
- e2e path ที่เป็น glob ต้องตรงอย่างน้อยหนึ่งไฟล์ ถ้าว่าง (empty) ถือว่าหาย
- feature map ที่ corrupt หรือ older shape ยังเป็น issue ของ feature map ไม่ใช่ error ของ readiness
- test environment ที่ไฟล์ compose ใหญ่เกิน limit ยังนับว่ามีถ้าชื่อไฟล์ตรง
- invariant tests ที่ไม่ใช่ list (wrong type) เป็น issue ของ feature map และแถว invariant-properties นับว่าไม่ผ่านสำหรับ invariant นั้น

## Work type

feature

## เส้นทางผู้ใช้

agent ดูชั้น Verification แล้วเติม journey ที่ขาด

```mermaid
flowchart LR
  A["quality readiness"] --> B{"critical journey มี e2e?"}
  B -->|ไม่| C["next: เพิ่ม e2e ให้ journey"]
  B -->|ใช่| D{"test env ทำซ้ำได้?"}
  D -->|ไม่| E["next: เพิ่ม compose หรือ testcontainers"]
  D -->|ใช่| F["Verification ครบ"]
```

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** journey อยู่ใน feature ของ feature map: { critical, preconditions, outcomes, e2e }
  - **Why:** ต่อจาก domains ใน feature map เดียว agent เห็น feature → domain → journey → เทสต์
  - **Rejected:** none
  - **Consequences:** feature map เดิมยังใช้ได้; feature ที่ไม่มี journey ไม่ถูกนับ
- **Decision ID:** DEC-002
  - **Status:** accepted
  - **Decision:** invariant-properties ผ่านเมื่อทุก invariant ของ domain ชี้เทสต์ที่ใช้ property library (fast-check, hypothesis, rapid, jqwik, proptest) หรือ property-based ของ Go testing/quick
  - **Why:** Playbook ให้ตรวจ logic สำคัญด้วย input หลากหลาย และ invariants มีอยู่แล้วจากชั้น Codebase
  - **Rejected:** none
  - **Consequences:** โปรเจกต์ที่ไม่มี invariant เห็นแถวเป็น unmeasured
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
| journey ไม่มี e2e | แถว unmet และ detail ชื่อ withdraw | No separate step; the outcome is the handling | critical-journeys |
| e2e ชี้ไฟล์ที่ไม่มี | แถว unmet | No separate step; the outcome is the handling | critical-journeys |
| ไม่มีอะไรเลย | แถว unmet พร้อม next | No separate step; the outcome is the handling | test-environment |
| เทสต์ตัวอย่างเดียว | แถว unmet และ detail ชื่อ invariant นั้น | No separate step; the outcome is the handling | invariant-properties |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/workflow/validation/project-feature-map.mjs`, `.claude/harness/tests/verification-readiness.test.mjs` (add), `.claude/harness/tests/pyramid-readiness.test.mjs` |
| T001; T002 | `.claude/harness/runtime/quality/verification-readiness.mjs` (add), `.claude/harness/runtime/quality/pyramid-readiness.mjs`, `.claude/harness/runtime/composition/pyramid-readiness-command.mjs` |
| T002 | `.claude/harness/tests/verification-properties.test.mjs` (add), `.claude/harness/tests/repository-onboarding.test.mjs` |
| T003 | `scripts/quality/scorecard.mjs`, `scripts/quality/test/scorecard.test.mjs`, `scripts/docs/feature-map.mjs`, `docs/feature-map.json`, `docs/feature-map.md`, `openspec/feature-map.json`, `.claude/skills/onboard/playbook/`, `.claude/skills/onboard/references/codebase-guide.md`, `website/docs/src/content/docs/consumer-quality.md`, `website/docs/src/content/docs/th/consumer-quality.md`, `CHANGELOG.md`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `.claude/tests/harness/test-registration.test.mjs`, `.claude/tests/harness/test-readme-coverage.test.mjs`, `.claude/tests/docs/feature-map.test.mjs` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── harness/
│   │   ├── runtime/
│   │   │   ├── composition/
│   │   │   │   └── ~ pyramid-readiness-command.mjs
│   │   │   ├── quality/
│   │   │   │   ├── ~ pyramid-readiness.mjs
│   │   │   │   └── + verification-readiness.mjs
│   │   │   └── workflow/
│   │   │       └── validation/
│   │   │           └── ~ project-feature-map.mjs
│   │   └── tests/
│   │       ├── ~ pyramid-readiness.test.mjs
│   │       ├── ~ repository-onboarding.test.mjs
│   │       ├── + verification-properties.test.mjs
│   │       └── + verification-readiness.test.mjs
│   ├── skills/
│   │   └── onboard/
│   │       ├── ~ playbook/
│   │       └── references/
│   │           └── ~ codebase-guide.md
│   └── tests/
│       ├── docs/
│       │   └── ~ feature-map.test.mjs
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
├── scripts/
│   ├── docs/
│   │   └── ~ feature-map.mjs
│   └── quality/
│       ├── ~ scorecard.mjs
│       └── test/
│           └── ~ scorecard.test.mjs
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
| ทุก journey มี e2e; journey ไม่มี e2e; e2e ชี้ไฟล์ที่ไม่มี; ไม่มี journey | task check | `node --test .claude/harness/tests/verification-readiness.test.mjs .claude/harness/tests/pyramid-readiness.test.mjs` | T001 |
| มี compose สำหรับเทสต์; มี testcontainers; ไม่มีอะไรเลย; ใช้ fast-check; เทสต์ตัวอย่างเดียว; ไม่มี invariant | task check | `node --test .claude/harness/tests/verification-properties.test.mjs .claude/harness/tests/repository-onboarding.test.mjs` | T002 |
| secret-scan ตั้งไว้ | task check | `node --test scripts/quality/test/scorecard.test.mjs .claude/tests/harness/test-registration.test.mjs .claude/tests/harness/test-readme-coverage.test.mjs .claude/tests/docs/feature-map.test.mjs` | T003 |
