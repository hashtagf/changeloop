# Design

## สมมติฐาน

- ข้อความ usage error ขึ้นต้นด้วย '<command> does not support --'

## Work type

bugfix

## Bugfix analysis

| ส่วน | รายละเอียด |
|---|---|
| วิธีทำให้เกิดซ้ำ | cloop lessons รายงาน authority-required ใน 6 changes แต่ 5 ใน 11 ครั้งคือ 'quality baseline does not support --change supported: ... --decision-ref <value>' และ 'authority record does not support --template' ซึ่งเป็น flag ที่ไม่รองรับ |
| สาเหตุที่แท้จริง | blockerKind จับ code จากข้อความด้วย regex ตามลำดับ และข้อความรายการ flag ที่รองรับมีคำว่า decision-ref จึงตรง authority-required ก่อน |
| หลักฐาน regression | telemetry-append.test.mjs: ข้อความ 'does not support --x' ได้ usage-invalid ทั้งตอนบันทึกและตอน reclassify แถวเก่า; outcomes-lessons: usage-invalid และ unknown-change นับเป็น enforced |

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** usage-invalid และ unknown-change เป็น self-enforced
  - **Why:** CLI ปฏิเสธก่อนมีผลข้างเคียงและบอกทางแก้ (รายการ flag หรือ change start) เหมือน quality-gate
  - **Rejected:** none
  - **Consequences:** การเกิดซ้ำยังเห็นใน cloop lessons แต่ไม่เสนอ check ใหม่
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
| แถวเก่าไม่มี reason | code เดิม | ไม่มี |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/observability/command-telemetry.mjs`, `.claude/harness/runtime/observability/lessons-runtime.mjs`, `.claude/harness/tests/telemetry-append.test.mjs`, `.claude/harness/tests/outcomes-lessons.test.mjs`, `openspec/specs/runtime-observability/spec.md`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   └── harness/
│       ├── runtime/
│       │   └── observability/
│       │       ├── ~ command-telemetry.mjs
│       │       └── ~ lessons-runtime.mjs
│       └── tests/
│           ├── ~ outcomes-lessons.test.mjs
│           └── ~ telemetry-append.test.mjs
├── ~ CHANGELOG.md
└── openspec/
    └── specs/
        └── runtime-observability/
            └── ~ spec.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| บันทึกใหม่; แถวเก่า; authority จริง; code ประกาศ; self-enforced | task check | `node --test .claude/harness/tests/telemetry-append.test.mjs .claude/harness/tests/outcomes-lessons.test.mjs` | T001 |
