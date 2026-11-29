# Design

## สมมติฐาน

- finding ที่ไม่มี code (missing/null) หรือ code ผิดรูป (wrong type) ยังผ่านการตรวจและนับเป็น uncoded
- รายการรหัสเป็น enum คงที่; reviewer ที่ส่งค่านอกรายการถูกตัดค่าทิ้งไม่ปฏิเสธผล
- canonical spec ที่ missing หรือ corrupt ทำให้ข้ามการตรวจ added-preexisting
- หัวข้อ Decisions ที่ว่าง (empty) หรือเขียน none ไม่เป็น issue; requirement ที่ชื่อว่างใช้ key แทน
- design.md ไม่มี size limit ใหม่ ใช้ข้อจำกัดเดิมของ draft folder

## Work type

feature

## เส้นทางผู้ใช้

ความผิดพลาดกลายเป็นตัวตรวจ

```mermaid
flowchart LR
  A["AI review finding พร้อมรหัส"] --> B["cloop lessons นับข้ามงาน"]
  B --> C{"เกิดซ้ำ ≥3 งาน?"}
  C -->|ใช่| D["ร่างตัวตรวจผ่าน /change"]
  D --> E["lessons.md บันทึก Enforced by"]
```

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** code เป็น field เพิ่ม (string ใน enum หรือ null) ไม่ขยับ reviewProtocol
  - **Why:** attempt record เก็บ code แบบ optional อยู่แล้ว และการขยับ pin ทำให้ receipt review เดิมเสียทั้งหมด
  - **Rejected:** none
  - **Consequences:** reviewer เก่าที่ไม่ส่ง code ยังใช้ได้
- **Decision ID:** DEC-002
  - **Status:** accepted
  - **Decision:** รายการรหัสคงที่ 12 ค่า
  - **Why:** รหัสอิสระจะไม่ซ้ำกันข้ามงาน ทำให้นับเกิดซ้ำไม่ได้
  - **Rejected:** none
  - **Consequences:** ปัญหาใหม่ที่ไม่เข้าหมวดใช้ other จนกว่าจะเพิ่มหมวด
- **Decision ID:** DEC-DO-123
  - **Status:** accepted
  - **Context:** ทำขั้นต่อไปข้อไหน
  - **Decision:** ทำ 1 2 3
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## ตารางความล้มเหลว

| Failure | User sees | Recovery | Covers |
|---|---|---|---|
| รหัสนอกรายการ | code ถูกตัดทิ้งและนับเป็น uncoded | No separate step; the outcome is the handling | review-finding-codes |
| Decisions เป็นข้อความ | มี issue บอกให้ย้ายไป decisions[] ใน change.json | No separate step; the outcome is the handling | decisions-prose-at-intake |
| หัวข้อภาษาไทย | มี issue เดียวกัน | No separate step; the outcome is the handling | decisions-prose-at-intake |
| ชื่อซ้ำกับ spec เดิม | มี issue บอกให้ตั้ง operation modified | No separate step; the outcome is the handling | added-preexisting-at-intake |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/evidence/review-result-validation.mjs`, `.claude/harness/runtime/evidence/configured-reviewer.mjs`, `.claude/harness/runtime/evidence/review-finding-codes.mjs` (add), `.claude/harness/runtime/observability/lessons-runtime.mjs`, `.claude/harness/tests/review-finding-codes.test.mjs` (add), `.claude/harness/tests/configured-reviewer.test.mjs`, `.claude/harness/tests/claude-review-operation.test.mjs`, `.claude/harness/tests/authority-fingerprint.test.mjs` |
| T002 | `.claude/harness/runtime/workflow/draft/draft-folder.mjs`, `.claude/harness/runtime/workflow/draft/semantic-draft.mjs`, `.claude/harness/tests/draft-intake-contract.test.mjs` (add), `.claude/harness/tests/draft-folder.test.mjs` |
| T003 | `openspec/lessons.md`, `CHANGELOG.md`, `.claude/harness/EVIDENCE.md`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `.claude/tests/harness/test-registration.test.mjs`, `.claude/tests/harness/test-readme-coverage.test.mjs`, `scripts/quality/test/scorecard.test.mjs` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── harness/
│   │   ├── ~ EVIDENCE.md
│   │   ├── runtime/
│   │   │   ├── evidence/
│   │   │   │   ├── ~ configured-reviewer.mjs
│   │   │   │   ├── + review-finding-codes.mjs
│   │   │   │   └── ~ review-result-validation.mjs
│   │   │   ├── observability/
│   │   │   │   └── ~ lessons-runtime.mjs
│   │   │   └── workflow/
│   │   │       └── draft/
│   │   │           ├── ~ draft-folder.mjs
│   │   │           └── ~ semantic-draft.mjs
│   │   └── tests/
│   │       ├── ~ authority-fingerprint.test.mjs
│   │       ├── ~ claude-review-operation.test.mjs
│   │       ├── ~ configured-reviewer.test.mjs
│   │       ├── ~ draft-folder.test.mjs
│   │       ├── + draft-intake-contract.test.mjs
│   │       └── + review-finding-codes.test.mjs
│   └── tests/
│       ├── harness/
│       │   ├── ~ test-readme-coverage.test.mjs
│       │   └── ~ test-registration.test.mjs
│       ├── ~ README.md
│       └── ~ run-all.sh
├── ~ CHANGELOG.md
├── openspec/
│   └── ~ lessons.md
└── scripts/
    └── quality/
        └── test/
            └── ~ scorecard.test.mjs
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| schema ขอรหัส; finding มีรหัสถูกนับ; reviewer เก่าไม่ส่งรหัส; รหัสนอกรายการ | task check | `node --test .claude/harness/tests/review-finding-codes.test.mjs .claude/harness/tests/configured-reviewer.test.mjs .claude/harness/tests/claude-review-operation.test.mjs` | T001 |
| Decisions เป็นข้อความ; หัวข้อภาษาไทย; ไม่มีหัวข้อ Decisions; ชื่อซ้ำกับ spec เดิม; ชื่อใหม่ | task check | `node --test .claude/harness/tests/draft-intake-contract.test.mjs .claude/harness/tests/draft-folder.test.mjs` | T002 |
| contract-invalid ถูกบังคับ; ทุกบทเรียนมีตัวบังคับ | task check | `node --test scripts/quality/test/scorecard.test.mjs .claude/tests/harness/test-registration.test.mjs .claude/tests/harness/test-readme-coverage.test.mjs` | T003 |
