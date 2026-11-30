# Design

## Work type

feature

## เส้นทางผู้ใช้

agent รู้ว่าบริเวณโค้ดที่จะแก้เคยพังด้วยเหตุอะไร

```mermaid
flowchart TD
  A[advance ส่ง EDIT/REPAIR] --> B[ไฟล์ของ task]
  B --> C[review attempts ที่ fail ของ change ที่ archived]
  C --> D{finding blocker/major ที่ไฟล์เดียวกันหรือโฟลเดอร์เดียวกัน และไฟล์ยังอยู่?}
  D -- ไม่ --> E[priorFailures ว่าง]
  D -- ใช่ --> F[เรียงไฟล์เดียวกันก่อน แล้วล่าสุดก่อน สูงสุด 3]
  F --> G[change, path:line, code, สรุปสั้น]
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
| ยังไม่ archived | priorFailures ไม่มีรายการนั้น | No separate step; the outcome is the handling | prior-failures |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/observability/repair-memory.mjs` (add), `.claude/harness/runtime/composition/delivery-wiring.mjs`, `.claude/harness/tests/repair-memory.test.mjs` (add), `.claude/harness/lifecycle/change.md`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── harness/
│   │   ├── lifecycle/
│   │   │   └── ~ change.md
│   │   ├── runtime/
│   │   │   ├── composition/
│   │   │   │   └── ~ delivery-wiring.mjs
│   │   │   └── observability/
│   │   │       └── + repair-memory.mjs
│   │   └── tests/
│   │       └── + repair-memory.test.mjs
│   └── tests/
│       ├── ~ README.md
│       └── ~ run-all.sh
└── ~ CHANGELOG.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| ไฟล์เดียวกัน; ยังไม่ archived; ไฟล์ถูกลบ; เกิน 3 | task check | `node --test .claude/harness/tests/repair-memory.test.mjs` | T001 |
