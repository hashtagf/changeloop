# Design

## สมมติฐาน

- ลูกไม่ต้องการ change id ของผู้เรียก

## Work type

bugfix

## Bugfix analysis

| ส่วน | รายละเอียด |
|---|---|
| วิธีทำให้เกิดซ้ำ | FOUNDATION_CHANGE_ID=x node --test .claude/harness/tests/checks-outside-the-change.test.mjs ล้ม ENOENT summary.json; Prove รัน coverage ratchet ภายใต้ change id จึงล้มทุกครั้ง |
| สาเหตุที่แท้จริง | เทสต์ copy process.env ให้ quality-run ลูก โดยลบแค่ CLAUDE_FOUNDATION_PROJECT ลูกจึงวัด change ที่ไม่มีอยู่และไม่เขียน summary |
| หลักฐาน regression | verify รันเทสต์ด้วย FOUNDATION_CHANGE_ID ที่ตั้งไว้ |

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** ลบเหมือน CLAUDE_FOUNDATION_PROJECT
  - **Why:** เทสต์จำลองการรันจาก sandbox ของตัวเอง
  - **Rejected:** none
  - **Consequences:** ผลไม่ขึ้นกับผู้เรียก
- **Decision ID:** DEC-PUSH
  - **Status:** accepted
  - **Context:** push และทำอะไรบ้าง
  - **Decision:** push
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/tests/checks-outside-the-change.test.mjs`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   └── harness/
│       └── tests/
│           └── ~ checks-outside-the-change.test.mjs
└── ~ CHANGELOG.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| ผู้เรียกอยู่ใน change | task check | `FOUNDATION_CHANGE_ID=caller-change node --test --test-reporter=tap .claude/harness/tests/checks-outside-the-change.test.mjs` | T001 |
