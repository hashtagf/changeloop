# Design

## Work type

feature

## เส้นทางผู้ใช้

รู้ว่ามีโอกาสทำงานขนานที่ไม่ได้ใช้มากแค่ไหน

```mermaid
flowchart TD
  A[cloop outcomes] --> B[schedulerEvents build-task-plan ของ change]
  B --> C{มี event?}
  C -- ไม่มี --> D[buildParallelism null]
  C -- มี --> E[maxReadyTasks และ serializedWaves ไม่นับซ้ำ]
  E --> F{serializedWaves > 0 ใน >= 5 change?}
  F -- ใช่ --> G[proposal parallelism]
  F -- ไม่ --> H[ไม่มี proposal]
```

## Decisions

- **Decision ID:** DEC-PLAN
  - **Status:** accepted
  - **Context:** ทำแผน 12 changes ลด Time to Verified Outcome
  - **Decision:** อนุมัติ ทำให้เสร็จทั้งหมด; ทำต่อเลย
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## ตารางความล้มเหลว

| Failure | User sees | Recovery | Covers |
|---|---|---|---|
| ไม่มี event | buildParallelism เป็น null | No separate step; the outcome is the handling | build-parallelism |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/observability/improvement-proposals.mjs`, `.claude/harness/runtime/observability/outcomes-runtime.mjs`, `.claude/harness/tests/improvement-proposals.test.mjs`, `.claude/harness/README.md`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   └── harness/
│       ├── ~ README.md
│       ├── runtime/
│       │   └── observability/
│       │       ├── ~ improvement-proposals.mjs
│       │       └── ~ outcomes-runtime.mjs
│       └── tests/
│           └── ~ improvement-proposals.test.mjs
└── ~ CHANGELOG.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| รอบถูกทำทีละตัว; ไม่มี event; เกณฑ์ proposal | task check | `node --test .claude/harness/tests/improvement-proposals.test.mjs` | T001 |
