# Design

## Work type

feature

## เส้นทางผู้ใช้

agent ถามเรื่องโค้ดแบบเจาะจงแทนการ grep ทั้ง repo

```mermaid
flowchart TD
  A[cloop context change --symbol/--dependents/--tests-for/--rules-for] --> B{ระบุ query ครบหนึ่งอย่าง?}
  B -- ไม่ --> C[usage error]
  B -- ใช่ --> D[workspace ของ change]
  D --> E[import graph / symbol / tasks.md + evidence.yaml]
  E --> F[JSON สั้น: ตำแหน่ง, ไฟล์, test, task และ scenario]
  F --> G{ว่าง?}
  G -- ใช่ --> H[ผลว่างพร้อม reason]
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
| ไม่มี test | matches ว่างและ reason เป็น no-covering-test | No separate step; the outcome is the handling | context-query |
| query ไม่ครบ | exit ไม่เป็นศูนย์พร้อม usage | No separate step; the outcome is the handling | context-query |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/quality/context-query.mjs` (add), `.claude/harness/runtime/core/cli-router.mjs`, `.claude/harness/runtime/composition/delivery-wiring.mjs`, `.claude/harness/runtime/composition/lifecycle-wiring.mjs`, `.claude/harness/foundation.mjs`, `.claude/harness/commands.json`, `.claude/harness/README.md`, `.claude/harness/tests/context-query.test.mjs` (add), `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── harness/
│   │   ├── ~ commands.json
│   │   ├── ~ foundation.mjs
│   │   ├── ~ README.md
│   │   ├── runtime/
│   │   │   ├── composition/
│   │   │   │   ├── ~ delivery-wiring.mjs
│   │   │   │   └── ~ lifecycle-wiring.mjs
│   │   │   ├── core/
│   │   │   │   └── ~ cli-router.mjs
│   │   │   └── quality/
│   │   │       └── + context-query.mjs
│   │   └── tests/
│   │       └── + context-query.test.mjs
│   └── tests/
│       ├── ~ README.md
│       └── ~ run-all.sh
└── ~ CHANGELOG.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| symbol; dependents และ tests; ไม่มี test; rules; query ไม่ครบ | task check | `node --test .claude/harness/tests/context-query.test.mjs` | T001 |
