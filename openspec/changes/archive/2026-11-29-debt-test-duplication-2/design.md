# Design

## สมมติฐาน

- จำนวนเทสต์ก่อนและหลังเท่ากัน

## Work type

refactor

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** ตัวช่วยอยู่ในไฟล์เทสต์เดียวกัน
  - **Why:** ใช้แค่ไฟล์นี้ ไม่สร้าง module ใหม่
  - **Rejected:** none
  - **Consequences:** ซ้ำข้ามไฟล์ (cost test, apply-runtime) ยังเหลือ
- **Decision ID:** DEC-DEBT
  - **Status:** accepted
  - **Context:** ลดหนี้คุณภาพโค้ด
  - **Decision:** ทำทั้ง 4 การ์ด
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/tests/bench/tests/openspec-native-runner.test.mjs`, `quality/baselines/root/duplication-v1.json`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   └── tests/
│       └── bench/
│           └── tests/
│               └── ~ openspec-native-runner.test.mjs
├── ~ CHANGELOG.md
└── quality/
    └── baselines/
        └── root/
            └── ~ duplication-v1.json
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| เทสต์ผ่านเท่าเดิม; ซ้ำลดลง | task check | `node --test .claude/tests/bench/tests/openspec-native-runner.test.mjs` | T001 |
