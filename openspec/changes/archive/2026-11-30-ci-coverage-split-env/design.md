# Design

## สมมติฐาน

- ตัวแปรนี้ตั้งเฉพาะใน CI

## Work type

bugfix

## Bugfix analysis

| ส่วน | รายละเอียด |
|---|---|
| วิธีทำให้เกิดซ้ำ | CI run 46289028451: shard 2/8 ตั้ง FOUNDATION_COVERAGE_SPLIT=1 แต่ harness coverage ratchet ยังวัด 258s และพิมพ์ผลเทียบ baseline |
| สาเหตุที่แท้จริง | run-all.sh ลบทุก FOUNDATION_* ที่ไม่อยู่ในรายการเก็บไว้ ก่อนรัน suite |
| หลักฐาน regression | เทสต์รัน run-all --suite ของ coverage ratchet ด้วย FOUNDATION_COVERAGE_SPLIT=1 แล้วต้องได้ข้อความ deferred |

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** เพิ่มชื่อเดียวในรายการเก็บไว้
  - **Why:** แก้น้อยที่สุด ไม่เปิดให้ env อื่นรั่ว
  - **Rejected:** none
  - **Consequences:** run-all.sh ยาวเท่าเดิม
- **Decision ID:** DEC-SPEED
  - **Status:** accepted
  - **Context:** ลด CI ต่อด้วยการแยก coverage
  - **Decision:** ทำต่อเลย
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/tests/run-all.sh`, `scripts/quality/test/coverage-ratchet.test.mjs`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   └── tests/
│       └── ~ run-all.sh
├── ~ CHANGELOG.md
└── scripts/
    └── quality/
        └── test/
            └── ~ coverage-ratchet.test.mjs
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| split; ตัวอื่นยังถูกลบ | task check | `node --test scripts/quality/test/coverage-ratchet.test.mjs` | T001 |
