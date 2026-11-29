# Design

## สมมติฐาน

- REVIEW.md ที่ missing หรือ empty ให้ทุกแถว unmet
- ตาราง risk level ที่ malformed (ไม่มีคอลัมน์ Paths) นับว่าไม่ประกาศ path
- guide ที่ size เกิน limit 512 KiB นับว่าไม่ผ่าน guide-map

## Work type

feature

## เส้นทางผู้ใช้

agent ดูชั้น Review แล้วเติมนโยบายที่ขาด

```mermaid
flowchart LR
  A["quality readiness"] --> B{"REVIEW.md มีระดับความเสี่ยง?"}
  B -->|ไม่| C["next: onboard ร่างระดับจากพื้นที่อ่อนไหว"]
  B -->|ใช่| D{"critical มีผู้อนุมัติและ rollback?"}
  D -->|ไม่| E["next: ระบุผู้อนุมัติและ rollback"]
  D -->|ใช่| F["Review ครบ"]
```

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** ระดับความเสี่ยงและนโยบายอยู่ใน REVIEW.md หัวข้อ Risk levels เป็นตาราง Level | Paths | Approval
  - **Why:** REVIEW.md เป็นไฟล์ของโปรเจกต์ที่ installer seed ให้อยู่แล้ว และคนอ่านได้
  - **Rejected:** none
  - **Consequences:** readiness อ่าน markdown แบบตาราง; ตารางผิดรูปแบบนับว่าไม่ประกาศ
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
| path ไม่ตรงไฟล์ใด | unmet และ detail ชื่อ path นั้น | No separate step; the outcome is the handling | risk-levels |
| ไม่มีตาราง | unmet พร้อม next | No separate step; the outcome is the handling | risk-levels |
| ระดับไม่มี approval | unmet และ detail ชื่อ high | No separate step; the outcome is the handling | review-policy |
| ไม่มี rollback | unmet | No separate step; the outcome is the handling | critical-approval |
| ไฟล์ใหญ่เกินอ่าน | guide-map unmet | No separate step; the outcome is the handling | guide-map-accuracy |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/quality/review-readiness.mjs` (add), `.claude/harness/runtime/quality/prose-readiness.mjs`, `.claude/harness/runtime/quality/pyramid-readiness.mjs`, `.claude/harness/runtime/composition/pyramid-readiness-command.mjs`, `.claude/harness/tests/review-readiness.test.mjs` (add), `.claude/harness/tests/prose-readiness.test.mjs`, `.claude/harness/tests/pyramid-readiness.test.mjs`, `.claude/harness/tests/repository-onboarding.test.mjs`, `.claude/harness/tests/fixtures/temp-project.mjs` |
| T002 | `REVIEW.md`, `.claude/harness/templates/`, `scripts/quality/scorecard.mjs`, `scripts/quality/test/scorecard.test.mjs`, `docs/feature-map.json`, `docs/feature-map.md`, `openspec/feature-map.json`, `.claude/skills/onboard/playbook/`, `.claude/skills/onboard/references/guides.md`, `website/docs/src/content/docs/consumer-quality.md`, `website/docs/src/content/docs/th/consumer-quality.md`, `CHANGELOG.md`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `.claude/tests/harness/test-registration.test.mjs`, `.claude/tests/harness/test-readme-coverage.test.mjs`, `.claude/tests/docs/feature-map.test.mjs` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── harness/
│   │   ├── runtime/
│   │   │   ├── composition/
│   │   │   │   └── ~ pyramid-readiness-command.mjs
│   │   │   └── quality/
│   │   │       ├── ~ prose-readiness.mjs
│   │   │       ├── ~ pyramid-readiness.mjs
│   │   │       └── + review-readiness.mjs
│   │   ├── ~ templates/
│   │   └── tests/
│   │       ├── fixtures/
│   │       │   └── ~ temp-project.mjs
│   │       ├── ~ prose-readiness.test.mjs
│   │       ├── ~ pyramid-readiness.test.mjs
│   │       ├── ~ repository-onboarding.test.mjs
│   │       └── + review-readiness.test.mjs
│   ├── skills/
│   │   └── onboard/
│   │       ├── ~ playbook/
│   │       └── references/
│   │           └── ~ guides.md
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
├── ~ REVIEW.md
├── scripts/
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
| มีระดับ high และ path ตรงไฟล์; path ไม่ตรงไฟล์ใด; ไม่มีตาราง; ทุกระดับมี approval; ระดับไม่มี approval; มีผู้อนุมัติและ rollback; ไม่มี rollback; ไม่มีระดับ critical; 200 บรรทัดพอดี; ไฟล์ใหญ่เกินอ่าน | task check | `node --test .claude/harness/tests/review-readiness.test.mjs .claude/harness/tests/prose-readiness.test.mjs .claude/harness/tests/pyramid-readiness.test.mjs .claude/harness/tests/repository-onboarding.test.mjs` | T001 |
| มีระดับ high และ path ตรงไฟล์; path ไม่ตรงไฟล์ใด; ไม่มีตาราง; มีผู้อนุมัติและ rollback; ไม่มี rollback; ไม่มีระดับ critical | task check | `node --test scripts/quality/test/scorecard.test.mjs .claude/tests/harness/test-registration.test.mjs .claude/tests/harness/test-readme-coverage.test.mjs .claude/tests/docs/feature-map.test.mjs` | T002 |
