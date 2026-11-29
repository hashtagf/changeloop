# Design

## สมมติฐาน

- openspec/lessons.md ที่ missing หรือ empty ทำให้ lesson-enforcement unmeasured
- ตาราง lessons ที่ malformed ไม่มีคอลัมน์ Enforced by นับว่าไม่ได้บังคับ
- repeat-mistakes ต้องมี archived change อย่างน้อย 6 (3 ต่อฝั่ง) ถ้าน้อยกว่าเป็น unmeasured; อัตราที่ไม่ใช่ตัวเลข (wrong type) ไม่นับ
- lessons.md ที่ size เกิน limit 512 KiB ไม่ถูกอ่าน แถวเป็น unmeasured

## Work type

feature

## เส้นทางผู้ใช้

agent ดูชั้น feedback แล้วเปลี่ยนความผิดพลาดเป็น guardrail

```mermaid
flowchart LR
  A["quality readiness"] --> B{"บทเรียนซ้ำมีตัวตรวจ?"}
  B -->|ไม่| C["next: cloop lessons --pretty"]
  B -->|ใช่| D{"ความผิดพลาดเดิมลดลง?"}
  D -->|ไม่| E["next: ย้ายบทเรียนเป็นตัวตรวจ"]
  D -->|ใช่| F["Feedback loop ครบ"]
```

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** Feedback loop เป็นชั้นที่ 6 แยก ย้าย lessons และ incident-regressions มา
  - **Why:** ผู้ใช้เลือกในคำตอบ 76b47764
  - **Rejected:** none
  - **Consequences:** เปอร์เซ็นต์ของชั้น prose และ review เปลี่ยนเพราะแถวย้ายออก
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
| บทเรียนไม่มีตัวบังคับ | unmet และนับจำนวน | No separate step; the outcome is the handling | lesson-enforcement |
| เพิ่มขึ้น | unmet พร้อม next ให้ใช้ cloop lessons | No separate step; the outcome is the handling | repeat-mistakes |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/quality/feedback-readiness.mjs` (add), `.claude/harness/runtime/quality/pyramid-readiness.mjs`, `.claude/harness/runtime/composition/pyramid-readiness-command.mjs`, `.claude/harness/tests/feedback-readiness.test.mjs` (add), `.claude/harness/tests/pyramid-readiness.test.mjs`, `.claude/harness/tests/repository-onboarding.test.mjs`, `.claude/harness/tests/codebase-golden.test.mjs`, `.claude/harness/tests/fixtures/temp-project.mjs` |
| T002 | `scripts/quality/scorecard.mjs`, `scripts/quality/test/scorecard.test.mjs`, `docs/feature-map.json`, `docs/feature-map.md`, `openspec/feature-map.json`, `.claude/skills/onboard/playbook/`, `website/docs/src/content/docs/consumer-quality.md`, `website/docs/src/content/docs/th/consumer-quality.md`, `CHANGELOG.md`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `.claude/tests/harness/test-registration.test.mjs`, `.claude/tests/harness/test-readme-coverage.test.mjs`, `.claude/tests/docs/feature-map.test.mjs` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── harness/
│   │   ├── runtime/
│   │   │   ├── composition/
│   │   │   │   └── ~ pyramid-readiness-command.mjs
│   │   │   └── quality/
│   │   │       ├── + feedback-readiness.mjs
│   │   │       └── ~ pyramid-readiness.mjs
│   │   └── tests/
│   │       ├── ~ codebase-golden.test.mjs
│   │       ├── + feedback-readiness.test.mjs
│   │       ├── fixtures/
│   │       │   └── ~ temp-project.mjs
│   │       ├── ~ pyramid-readiness.test.mjs
│   │       └── ~ repository-onboarding.test.mjs
│   ├── skills/
│   │   └── onboard/
│   │       └── ~ playbook/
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
| ชั้นที่ 6; ข้อความ pretty; ทุกบทเรียนชี้ไฟล์ที่มี; บทเรียนไม่มีตัวบังคับ; ไม่มี lessons.md; ลดลง; เพิ่มขึ้น; งานน้อย | task check | `node --test .claude/harness/tests/feedback-readiness.test.mjs .claude/harness/tests/pyramid-readiness.test.mjs .claude/harness/tests/repository-onboarding.test.mjs` | T001 |
| ชั้นที่ 6; ข้อความ pretty | task check | `node --test scripts/quality/test/scorecard.test.mjs .claude/tests/harness/test-registration.test.mjs .claude/tests/harness/test-readme-coverage.test.mjs .claude/tests/docs/feature-map.test.mjs` | T002 |
