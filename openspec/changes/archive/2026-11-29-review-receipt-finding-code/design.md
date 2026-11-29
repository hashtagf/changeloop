# Design

## สมมติฐาน

- code ที่ไม่อยู่ในรายการ ผิดรูป หรือว่าง ถูกตัดทั้งสองฝั่งเหมือนกัน

## Work type

bugfix

## Bugfix analysis

| ส่วน | รายละเอียด |
|---|---|
| วิธีทำให้เกิดซ้ำ | AI review คืน finding ที่มี code จากรายการ แล้ว cloop advance --through proven ได้ REPAIR review evidence does not match its dispatched reviewer, workspace, request, or scope ซ้ำทุกรอบ |
| สาเหตุที่แท้จริง | normalizeReviewCompletionFindings (attempt) เก็บ code แต่ normalizedReviewFinding (receipt) ไม่เก็บ; version23FindingsMatch เทียบ stableHash ของ findings สองฝั่งจึงไม่ตรง |
| หลักฐาน regression | review-finding-codes.test.mjs: finding ที่มีรหัสได้ row เท่ากันทั้งสองฝั่ง |

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** กฎรับรหัสอยู่ที่ contracts/review-finding-codes.mjs และทั้ง attempt กับ receipt ใช้ตัวเดียว
  - **Why:** กฎสองชุดทำให้ digest แยกกันอีก
  - **Rejected:** none
  - **Consequences:** เพิ่มกฎรหัสที่เดียว
- **Decision ID:** DEC-LAND-ALL
  - **Status:** accepted
  - **Context:** Land/push งานใหม่
  - **Decision:** Land และ push main ทุกงาน
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## ตารางความล้มเหลว

| Failure | User sees | Recovery | Covers |
|---|---|---|---|
| รหัสนอกรายการ | ทั้งสองฝั่งไม่มี code | No separate step; the outcome is the handling | receipt-finding-code |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/contracts/review-finding-codes.mjs`, `.claude/harness/runtime/evidence/review-attempt-values.mjs`, `.claude/harness/runtime/evidence/review-closure-receipts.mjs`, `.claude/harness/tests/review-finding-codes.test.mjs`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   └── harness/
│       ├── runtime/
│       │   ├── contracts/
│       │   │   └── ~ review-finding-codes.mjs
│       │   └── evidence/
│       │       ├── ~ review-attempt-values.mjs
│       │       └── ~ review-closure-receipts.mjs
│       └── tests/
│           └── ~ review-finding-codes.test.mjs
└── ~ CHANGELOG.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| finding มีรหัสในรายการ; finding ไม่มีรหัส; รหัสนอกรายการ | task check | `node --test .claude/harness/tests/review-finding-codes.test.mjs` | T001 |
