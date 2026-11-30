# Design

## Work type

bugfix

## Bugfix analysis

| ส่วน | รายละเอียด |
|---|---|
| วิธีทำให้เกิดซ้ำ | digest-based-test-reuse: static-analysis ล้มเพราะ crap lane; REPAIR_PROVE_RUNTIME ได้ details null ทั้งที่ receipt มี command log และ failureDigests() คืน digest ได้ |
| สาเหตุที่แท้จริง | proof-execution-runtime ส่ง details ให้ die() เฉพาะเมื่อ error.owner มีค่า และ die() ใน operation-state คัดลอกแค่ decision, boundary, owner, code จึงทิ้ง details |
| หลักฐาน regression | operation-state.test.mjs และ failure-digest.test.mjs: error จาก die() ที่ได้ details ยังคงมี details; การเก็บหลักฐานล้มโดยไม่มี owner ส่ง failureDigests ถึง REPAIR envelope |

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
| ไม่มี owner | error ที่ die() โยนมี details.failureDigests เดิม | No separate step; the outcome is the handling | collection-digest |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/composition/operation-state.mjs`, `.claude/harness/runtime/evidence/proof-execution-runtime.mjs`, `.claude/harness/tests/operation-state.test.mjs`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   └── harness/
│       ├── runtime/
│       │   ├── composition/
│       │   │   └── ~ operation-state.mjs
│       │   └── evidence/
│       │       └── ~ proof-execution-runtime.mjs
│       └── tests/
│           └── ~ operation-state.test.mjs
└── ~ CHANGELOG.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| ไม่มี owner; die ส่ง details | task check | `node --test .claude/harness/tests/operation-state.test.mjs` | T001 |
