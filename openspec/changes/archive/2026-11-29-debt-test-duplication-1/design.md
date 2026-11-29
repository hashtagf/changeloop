# Design

## สมมติฐาน

- helper เขียนไฟล์ที่มีเนื้อหาเหมือนเดิมทุกไบต์

## Work type

refactor

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** helper อยู่ใน .claude/tests/lib/harness-fixture.sh ที่ทุก contract โหลดอยู่แล้ว
  - **Why:** ไม่ต้องเพิ่มการ source ใหม่และ suite อื่นใช้ต่อได้
  - **Rejected:** none
  - **Consequences:** suite อื่นที่มีบล็อกเดียวกันย้ายมาใช้ได้ในรอบถัดไป
- **Decision ID:** DEC-SCOPE
  - **Status:** accepted
  - **Context:** ข้อ 4 เริ่มจากไหน
  - **Decision:** โค้ดซ้ำในเทสต์ (และอีก 3 ข้อ)
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/tests/lib/harness-fixture.sh`, `.claude/tests/harness/contracts/evidence-proof.sh`, `quality/baselines/root/duplication-v1.json`, `quality/baselines/lint-ratchet-v1.json` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   └── tests/
│       ├── harness/
│       │   └── contracts/
│       │       └── ~ evidence-proof.sh
│       └── lib/
│           └── ~ harness-fixture.sh
└── quality/
    └── baselines/
        ├── ~ lint-ratchet-v1.json
        └── root/
            └── ~ duplication-v1.json
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| assertion เท่าเดิม; provider นับรอบ; ratchet ลดลง | task check | `sh .claude/tests/harness/run-harness-tests.sh evidence-proof` | T001 |
