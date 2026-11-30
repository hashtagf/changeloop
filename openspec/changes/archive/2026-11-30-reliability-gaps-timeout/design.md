# Design

## Work type

bugfix

## Bugfix analysis

| ส่วน | รายละเอียด |
|---|---|
| วิธีทำให้เกิดซ้ำ | release run 46449555187: release gate (2/4) '✗ harness reliability gaps (timed out after 300s)' โดย run-apply-conflict-tests.mjs ถูก cancel ที่ 300150ms; suite apply conflict ที่รันไฟล์เดียวกันมีเพดาน 600 |
| สาเหตุที่แท้จริง | suite_timeout_seconds ให้ apply conflict 600 แต่ harness reliability gaps ที่เรียกไฟล์เดียวกันได้ 300; shard 2 ของ release gate รัน coverage ratchet, upgrade compatibility และ upgrade from 3.7.0 พร้อมกันจึงช้าลง |
| หลักฐาน regression | run-all-timeout.test.mjs: harness reliability gaps ได้ 600 |

## Decisions

- **Decision ID:** DEC-RELEASE
  - **Status:** accepted
  - **Context:** release v3.7.12
  - **Decision:** ทำเลย
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/tests/run-all.sh`, `.claude/harness/tests/run-all-timeout.test.mjs`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── harness/
│   │   └── tests/
│   │       └── ~ run-all-timeout.test.mjs
│   └── tests/
│       └── ~ run-all.sh
└── ~ CHANGELOG.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| reliability gaps; suite ทั่วไป | task check | `node --test .claude/harness/tests/run-all-timeout.test.mjs` | T001 |
