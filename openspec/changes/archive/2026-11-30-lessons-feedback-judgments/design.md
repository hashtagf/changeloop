# Design

## สมมติฐาน

- declared-path-untouched และ baseline-from-change-workspace อยู่บน main ก่อนงานนี้ Land

## Work type

docs

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** judgment สำหรับส่วนความหมาย
  - **Why:** ผู้ใช้เลือก (e0164d85)
  - **Rejected:** none
  - **Consequences:** AI review ยังนับการเกิดซ้ำต่อ
- **Decision ID:** DEC-FEEDBACK
  - **Status:** accepted
  - **Context:** จะบันทึก judgment ส่วนที่ตรวจอัตโนมัติไม่ได้ไหม
  - **Decision:** สร้าง check + บันทึก judgment ส่วนที่เหลือ
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `openspec/lessons.md`, `scripts/quality/test/lessons-recorded.test.mjs` (add) |

`+` add · `~` change · `-` remove

```text
.
├── openspec/
│   └── ~ lessons.md
└── scripts/
    └── quality/
        └── test/
            └── + lessons-recorded.test.mjs
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| lessons | task check | `node --test scripts/quality/test/lessons-recorded.test.mjs` | T001 |
