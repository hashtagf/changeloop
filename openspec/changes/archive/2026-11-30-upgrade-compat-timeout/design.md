# Design

## Work type

bugfix

## Bugfix analysis

| ส่วน | รายละเอียด |
|---|---|
| วิธีทำให้เกิดซ้ำ | release workflow run 46446417360: release gate (2/4) แสดง 'upgrade compatibility: ALL PASS (65/65 assertions)' แล้ว '✗ upgrade compatibility (timed out after 300s)'; ในเครื่องรันเดี่ยวใช้ 93 วินาที |
| สาเหตุที่แท้จริง | suite_timeout_seconds ให้ upgrade compatibility ค่าเริ่มต้น 300 วินาที ซึ่งไม่พอเมื่อรันพร้อม suite อื่นใน shard ของ release gate |
| หลักฐาน regression | run-all-timeout.test.mjs: suite_timeout_seconds คืน 600 สำหรับ upgrade compatibility |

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
| upgrade compatibility; suite ทั่วไป | task check | `node --test .claude/harness/tests/run-all-timeout.test.mjs` | T001 |
