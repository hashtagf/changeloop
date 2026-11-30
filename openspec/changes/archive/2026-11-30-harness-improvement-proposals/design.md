# Design

## Work type

feature

## เส้นทางผู้ใช้

ผู้ดูแลรู้ว่าควรปรับ harness ตรงไหนก่อนจากหลักฐาน

```mermaid
flowchart TD
  A[cloop outcomes] --> B[change ที่ archived พร้อมสัดส่วนเวลา TTVO, repair, first-proof, tier]
  B --> C{วัดได้ >= 5 change?}
  C -- ไม่ --> D[proposals.status insufficient-data]
  C -- ใช่ --> E[กติกา: prove share, agent share, repair rounds, first-proof, tier gap]
  E --> F[proposals เรียงตามผลกระทบ: area, evidence, suggestion, draftSeed]
  F --> G[ผู้ดูแลเริ่ม change ปกติ; ไม่มีการแก้ harness อัตโนมัติ]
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
| ข้อมูลไม่พอ | proposals.status เป็น insufficient-data และไม่มี proposal | No separate step; the outcome is the handling | improvement-proposals |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/observability/improvement-proposals.mjs` (add), `.claude/harness/runtime/observability/outcomes-runtime.mjs`, `.claude/harness/tests/improvement-proposals.test.mjs` (add), `.claude/harness/README.md`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── harness/
│   │   ├── ~ README.md
│   │   ├── runtime/
│   │   │   └── observability/
│   │   │       ├── + improvement-proposals.mjs
│   │   │       └── ~ outcomes-runtime.mjs
│   │   └── tests/
│   │       └── + improvement-proposals.test.mjs
│   └── tests/
│       ├── ~ README.md
│       └── ~ run-all.sh
└── ~ CHANGELOG.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| prove กินเวลา; ข้อมูลไม่พอ; ต่ำกว่าเกณฑ์ | task check | `node --test .claude/harness/tests/improvement-proposals.test.mjs` | T001 |
