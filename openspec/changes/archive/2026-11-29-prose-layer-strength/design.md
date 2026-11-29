# Design

## สมมติฐาน

- ลิงก์ http(s) และ anchor ภายในไฟล์ไม่ถูกตรวจ ตรวจเฉพาะ path ในเครื่องที่ว่าง (empty) หรือหาย (missing)
- guide ที่ไม่มี (missing) ให้แถว guide-map unmet
- SECURITY.md ที่ว่างหรือมีแต่หัวข้อนับว่าไม่มี
- summary ของ domain ไม่มี size limit สูงสุด; ไฟล์ markdown ที่ใหญ่เกิน 512 KiB ไม่ถูกตรวจลิงก์

## Work type

feature

## เส้นทางผู้ใช้

agent ดูชั้น Prose แล้วเติมเอกสารที่ขาด

```mermaid
flowchart LR
  A["quality readiness"] --> B{"guide เป็นแผนที่และลิงก์ถูก?"}
  B -->|ไม่| C["next: skill claude-md"]
  B -->|ใช่| D{"มี decision record และ security guide?"}
  D -->|ไม่| E["next: onboard ร่าง"]
  D -->|ใช่| F["Prose ครบ"]
```

## Decisions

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
| ลิงก์เสีย | แถว unmet และ detail ชื่อ docs/gone.md | No separate step; the outcome is the handling | guide-map |
| guide ยาวเกิน | แถว unmet | No separate step; the outcome is the handling | guide-map |
| domain ไม่มี summary | unmet และ detail ชื่อ billing | No separate step; the outcome is the handling | domain-language |
| ไม่มีเลย | unmet พร้อม next | No separate step; the outcome is the handling | decision-records |
| มีแต่หัวข้อ | unmet | No separate step; the outcome is the handling | security-guide |
| deploy แต่ไม่มี runbook | unmet | No separate step; the outcome is the handling | runbooks |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/quality/prose-readiness.mjs` (add), `.claude/harness/runtime/quality/pyramid-readiness.mjs`, `.claude/harness/runtime/composition/pyramid-readiness-command.mjs`, `.claude/harness/tests/prose-readiness.test.mjs` (add), `.claude/harness/tests/pyramid-readiness.test.mjs`, `.claude/harness/tests/repository-onboarding.test.mjs` |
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
│   │   │       ├── + prose-readiness.mjs
│   │   │       └── ~ pyramid-readiness.mjs
│   │   └── tests/
│   │       ├── + prose-readiness.test.mjs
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
| guide สั้นและลิงก์ถูก; ลิงก์เสีย; guide ยาวเกิน; ไม่มี guide; ทุก domain มีคำอธิบาย; domain ไม่มี summary; ไม่มี domain; มี ADR; มี rationale ใน spec; ไม่มีเลย; มี SECURITY.md; มีแต่หัวข้อ; deploy และมี runbook; deploy แต่ไม่มี runbook; ไม่ deploy | task check | `node --test .claude/harness/tests/prose-readiness.test.mjs .claude/harness/tests/pyramid-readiness.test.mjs .claude/harness/tests/repository-onboarding.test.mjs` | T001 |
| guide สั้นและลิงก์ถูก; ลิงก์เสีย; guide ยาวเกิน; ไม่มี guide | task check | `node --test scripts/quality/test/scorecard.test.mjs .claude/tests/harness/test-registration.test.mjs .claude/tests/harness/test-readme-coverage.test.mjs .claude/tests/docs/feature-map.test.mjs` | T002 |
