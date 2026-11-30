# Design

## Work type

feature

## เส้นทางผู้ใช้

agent แก้ข้อผิดพลาดที่ review มักจับได้ก่อนถึง Prove

```mermaid
flowchart TD
  A[advance ส่ง EDIT] --> B[นับรหัส finding blocker/major จาก review ที่ fail ของ change ที่ archived]
  B --> C{มีรหัสที่รู้จัก?}
  C -- มี --> D[3 รหัสที่พบบ่อยที่สุด พร้อมจำนวน]
  C -- ไม่มี --> E[ชุดมาตรฐาน: test-cannot-fail, silent-pass, missing-failure-path]
  D --> F[selfCheck ใน EDIT]
  E --> F
```

## Decisions

- **Decision ID:** DEC-DO-C
  - **Status:** accepted
  - **Context:** ข้อ 4: checklist ตรวจตัวเองก่อน Prove จากรหัส review ที่ตีกลับบ่อย
  - **Decision:** ทำต่อเลย
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## ตารางความล้มเหลว

| Failure | User sees | Recovery | Covers |
|---|---|---|---|
| change ที่ยังไม่จบ | ไม่ถูกนับ | No separate step; the outcome is the handling | self-check |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/observability/repair-memory.mjs`, `.claude/harness/tests/repair-memory.test.mjs`, `.claude/harness/lifecycle/change.md`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   └── harness/
│       ├── lifecycle/
│       │   └── ~ change.md
│       ├── runtime/
│       │   └── observability/
│       │       └── ~ repair-memory.mjs
│       └── tests/
│           └── ~ repair-memory.test.mjs
└── ~ CHANGELOG.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| จากประวัติ; ไม่มีประวัติ; change ที่ยังไม่จบ | task check | `node --test .claude/harness/tests/repair-memory.test.mjs` | T001 |
