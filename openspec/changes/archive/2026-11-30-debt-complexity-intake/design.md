# Design

## สมมติฐาน

- ลำดับ issue เป็นสัญญาที่เทสต์อ่าน

## Work type

refactor

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** เรียก checker ตามลำดับเดิม
  - **Why:** ผู้ใช้และเทสต์อาจพึ่งลำดับข้อความ
  - **Rejected:** none
  - **Consequences:** ผลเหมือนเดิมทุกไบต์
- **Decision ID:** DEC-DEBT
  - **Status:** accepted
  - **Context:** ทำหนี้ที่ค้าง
  - **Decision:** ทำหนี้ที่ค้าง
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/workflow/validation/investigation-intake.mjs`, `.claude/harness/tests/investigation-intake-equivalence.test.mjs` (add), `.claude/harness/tests/fixtures/investigation-intake-cases.json` (add), `quality/baselines/root/cognitive-complexity-v1.json`, `quality/baselines/root/function-size-v1.json`, `quality/baselines/manifest.json`, `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── harness/
│   │   ├── runtime/
│   │   │   └── workflow/
│   │   │       └── validation/
│   │   │           └── ~ investigation-intake.mjs
│   │   └── tests/
│   │       ├── fixtures/
│   │       │   └── + investigation-intake-cases.json
│   │       └── + investigation-intake-equivalence.test.mjs
│   └── tests/
│       ├── ~ README.md
│       └── ~ run-all.sh
├── ~ CHANGELOG.md
└── quality/
    └── baselines/
        ├── ~ manifest.json
        └── root/
            ├── ~ cognitive-complexity-v1.json
            └── ~ function-size-v1.json
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| ผลเท่าเดิม; ไม่ซับซ้อน | task check | `node --test .claude/harness/tests/investigation-intake-equivalence.test.mjs .claude/harness/tests/investigation-runtime.test.mjs` | T001 |
