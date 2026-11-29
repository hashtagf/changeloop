# Design

## สมมติฐาน

- tasks.md ก่อน amend อ่านได้ตอน amend

## Work type

bugfix

## Bugfix analysis

| ส่วน | รายละเอียด |
|---|---|
| วิธีทำให้เกิดซ้ำ | amend updateTasks {key, reopen, paths} removing a test path from a task; runtime scenarioTestBinding still lists it, and Prove reports 'test file(s) bound to scenarios do not exist' (ci-shard-balance, .claude/tests/lib/suite-order.awk) |
| สาเหตุที่แท้จริง | amendedScenarioTestBinding keeps prior rows and only unions in current task test paths, so a path removed from a task is never removed from its claim's row |
| หลักฐาน regression | scenario-test-binding.test.mjs: an amended task without b.test.mjs drops it from the claim's row; testMap files stay |

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** ลบเฉพาะ path ที่เป็นเทสต์ของ task เดิมที่ถือ claim นั้น แต่ไม่อยู่ใน task ใหม่
  - **Why:** แยก path จาก task ออกจาก path จาก testMap ได้แม่นยำ
  - **Rejected:** none
  - **Consequences:** testMap file ไม่ถูกลบ
- **Decision ID:** DEC-BUG
  - **Status:** accepted
  - **Context:** แก้บั๊ก binding ที่ทำให้ต้องทิ้ง ci-shard-balance
  - **Decision:** แก้
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## ตารางความล้มเหลว

| Failure | User sees | Recovery |
|---|---|---|
| อ่าน tasks.md เดิมไม่ได้ | binding เพิ่มอย่างเดียวเหมือนเดิม | ไม่มีอะไรหาย |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/workflow/validation/scenario-test-binding.mjs`, `.claude/harness/runtime/workflow/change/change-amendment.mjs`, `.claude/harness/tests/scenario-test-binding.test.mjs`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   └── harness/
│       ├── runtime/
│       │   └── workflow/
│       │       ├── change/
│       │       │   └── ~ change-amendment.mjs
│       │       └── validation/
│       │           └── ~ scenario-test-binding.mjs
│       └── tests/
│           └── ~ scenario-test-binding.test.mjs
└── ~ CHANGELOG.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| เอาเทสต์ออก; testMap คงอยู่; ไม่มี task เดิม | task check | `node --test .claude/harness/tests/scenario-test-binding.test.mjs` | T001 |
