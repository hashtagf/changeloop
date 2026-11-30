# Design

## Work type

bugfix

## Bugfix analysis

| ส่วน | รายละเอียด |
|---|---|
| วิธีทำให้เกิดซ้ำ | lab shop-ops-modules-parallel: advance ส่ง EXECUTE_TASK_GROUP ที่มี 2 workers แต่ agent แก้ทั้งสอง task เองตามลำดับ ไม่เรียก Task เลย แม้เครื่องมือมีให้; build-dispatch.md ยังเขียนว่า planner serialize task ใน workspace เดียวกันเสมอ |
| สาเหตุที่แท้จริง | instructions ของ group EDIT สั่งให้ spawn แต่ไม่ห้าม parent ทำงานเอง ไม่บอกว่าต้องเริ่มทุก worker ในเทิร์นเดียวเพื่อให้ทำพร้อมกัน และไม่บอกชื่อเครื่องมือ; คำห้ามอยู่แค่ใน build-dispatch.md ที่ agent ไม่ได้อ่าน |
| หลักฐาน regression | session-lease.test.mjs: instructions ของ parallel group มีคำห้ามแก้ไฟล์ของ task เอง คำสั่งเริ่มทุก worker ในเทิร์นเดียว และตัวอย่างเครื่องมือ Task และ agent_spawn |

## Decisions

- **Decision ID:** DEC-DO-A
  - **Status:** accepted
  - **Context:** ให้ agent สั่ง worker จริงเมื่อได้ task group แล้วรัน A/B ใหม่
  - **Decision:** ทำต่อเลย
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/workflow/authority/session-lease.mjs`, `.claude/harness/tests/session-lease.test.mjs`, `.claude/commands/references/build-dispatch.md`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── commands/
│   │   └── references/
│   │       └── ~ build-dispatch.md
│   └── harness/
│       ├── runtime/
│       │   └── workflow/
│       │       └── authority/
│       │           └── ~ session-lease.mjs
│       └── tests/
│           └── ~ session-lease.test.mjs
└── ~ CHANGELOG.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| group; session | task check | `node --test .claude/harness/tests/session-lease.test.mjs` | T001 |
