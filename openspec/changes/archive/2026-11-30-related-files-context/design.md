# Design

## Work type

feature

## เส้นทางผู้ใช้

agent ได้ไฟล์ที่ต้องอ่านจาก envelope แทนการค้นทั้ง repo

```mermaid
flowchart TD
  A[advance ส่ง EDIT/REPAIR] --> B[ไฟล์ของ task ที่มีอยู่]
  B --> C[import graph ของ workspace]
  C --> D{ใช้เวลาเกินงบ 2 วินาที?}
  D -- เกิน --> E[relatedFiles ว่าง, relatedFilesStatus skipped-budget]
  D -- ไม่เกิน --> F[test ที่ import > ไฟล์ที่ import > ไฟล์ที่ถูก import]
  F --> G[สูงสุด 12 ไฟล์ พร้อม reason และ symbols]
```

## Decisions

- **Decision ID:** DEC-PLAN
  - **Status:** accepted
  - **Context:** ทำแผน 12 changes ลด Time to Verified Outcome
  - **Decision:** อนุมัติ ทำให้เสร็จทั้งหมด
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## ตารางความล้มเหลว

| Failure | User sees | Recovery | Covers |
|---|---|---|---|
| เกินงบเวลา | relatedFiles ว่างและ relatedFilesStatus เป็น skipped-budget | No separate step; the outcome is the handling | related-files |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/quality/symbol-index.mjs` (add), `.claude/harness/runtime/workflow/advance/related-files.mjs` (add), `.claude/harness/runtime/workflow/advance/advance-envelope.mjs`, `.claude/harness/tests/related-files.test.mjs` (add), `.claude/harness/lifecycle/build.md`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── harness/
│   │   ├── lifecycle/
│   │   │   └── ~ build.md
│   │   ├── runtime/
│   │   │   ├── quality/
│   │   │   │   └── + symbol-index.mjs
│   │   │   └── workflow/
│   │   │       └── advance/
│   │   │           ├── ~ advance-envelope.mjs
│   │   │           └── + related-files.mjs
│   │   └── tests/
│   │       └── + related-files.test.mjs
│   └── tests/
│       ├── ~ README.md
│       └── ~ run-all.sh
└── ~ CHANGELOG.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| test ครอบ; เกิน 12; เกินงบเวลา; ไม่มีไฟล์ task ที่มีอยู่ | task check | `node --test .claude/harness/tests/related-files.test.mjs` | T001 |
