# Design

## Work type

feature

## เส้นทางผู้ใช้

เลือก model tier จากหลักฐาน และยกระดับเมื่อ tier ปัจจุบันซ่อมไม่ได้

```mermaid
flowchart TD
  A[cloop outcomes] --> B[phase-context: actualModel ต่อ change]
  B --> C{family ของ tier ใดอยู่ในชื่อ model?}
  C -- ไม่ --> D[tier unknown]
  C -- ใช่ --> E[tier นั้น]
  D --> F[byTier: first-proof, repair rounds, TTVO ต่อ tier]
  E --> F
  G[REPAIR ที่ไม่คืบหน้า] --> H{tier ปัจจุบันมีขั้นสูงกว่า?}
  H -- มี --> I[modelEscalation from/to/reason]
  H -- ไม่ --> J[ไม่มี modelEscalation]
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
| ไม่รู้ model | tier ของ change เป็น unknown และนับใน byTier unknown | No separate step; the outcome is the handling | tier-outcomes |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/observability/model-tiers.mjs` (add), `.claude/harness/runtime/observability/outcomes-runtime.mjs`, `.claude/harness/runtime/workflow/advance/advance-actions.mjs`, `.claude/harness/runtime/composition/delivery-wiring.mjs`, `.claude/harness/runtime/composition/lifecycle-wiring.mjs`, `.claude/harness/tests/model-tiers.test.mjs` (add), `.claude/harness/README.md`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── harness/
│   │   ├── ~ README.md
│   │   ├── runtime/
│   │   │   ├── composition/
│   │   │   │   ├── ~ delivery-wiring.mjs
│   │   │   │   └── ~ lifecycle-wiring.mjs
│   │   │   ├── observability/
│   │   │   │   ├── + model-tiers.mjs
│   │   │   │   └── ~ outcomes-runtime.mjs
│   │   │   └── workflow/
│   │   │       └── advance/
│   │   │           └── ~ advance-actions.mjs
│   │   └── tests/
│   │       └── + model-tiers.test.mjs
│   └── tests/
│       ├── ~ README.md
│       └── ~ run-all.sh
└── ~ CHANGELOG.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| แยก tier; ไม่รู้ model; ไม่คืบหน้า; ยังคืบหน้า; deep แล้ว | task check | `node --test .claude/harness/tests/model-tiers.test.mjs` | T001 |
