# Design

## สมมติฐาน

- ไฟล์ -N อยู่ข้างไฟล์แรกเสมอ

## Work type

bugfix

## Bugfix analysis

| ส่วน | รายละเอียด |
|---|---|
| วิธีทำให้เกิดซ้ำ | CI run 46375918509 (64bccf87): lifecycle safety mutation 22/23 killed และ agent evals hotfix-requires-incident-regression, lessons-ground-intake ไม่พบชื่อเทสต์ |
| สาเหตุที่แท้จริง | การแยก semantic-draft, change-atomic-start, advance-runtime, sandbox-create-phases ย้ายเทสต์ไปไฟล์ -2/-3/-4 แต่ detector ของ mutation และคำสั่งของ eval ยังรันแค่ไฟล์แรก |
| หลักฐาน regression | เทสต์ใหม่ตรวจว่าทุก path เทสต์ที่ mutation, eval และ rule-enforcement อ้างถึง ครอบคลุมไฟล์คู่ -N ของมันด้วย |

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** เทสต์ที่ตรวจทุก path ที่อ้าง ให้ครอบคลุมไฟล์คู่
  - **Why:** กันการแยกครั้งต่อไปลืมเหมือนรอบนี้
  - **Rejected:** none
  - **Consequences:** การแยกไฟล์ต้องอัปเดต reference ในงานเดียวกัน
- **Decision ID:** DEC-DEBT
  - **Status:** accepted
  - **Context:** ทำหนี้ที่ค้าง
  - **Decision:** ทำหนี้ที่ค้าง
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## ตารางความล้มเหลว

| Failure | User sees | Recovery |
|---|---|---|
| อ้างไฟล์แรกโดยไม่มีไฟล์คู่ | เทสต์ระบุไฟล์และที่อ้าง | เพิ่มไฟล์คู่ในคำสั่ง |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/tests/harness/run-lifecycle-safety-mutation.mjs`, `.claude/tests/evals/cases/hotfix-requires-incident-regression.json`, `.claude/tests/evals/cases/lessons-ground-intake.json`, `quality/rule-enforcement.json`, `scripts/quality/test/split-test-references.test.mjs` (add), `.claude/tests/README.md`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   └── tests/
│       ├── evals/
│       │   └── cases/
│       │       ├── ~ hotfix-requires-incident-regression.json
│       │       └── ~ lessons-ground-intake.json
│       ├── harness/
│       │   └── ~ run-lifecycle-safety-mutation.mjs
│       └── ~ README.md
├── ~ CHANGELOG.md
├── quality/
│   └── ~ rule-enforcement.json
└── scripts/
    └── quality/
        └── test/
            └── + split-test-references.test.mjs
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| อ้างครบ; ขาดไฟล์คู่ | task check | `node --test scripts/quality/test/split-test-references.test.mjs && node .claude/tests/harness/run-lifecycle-safety-mutation.mjs` | T001 |
