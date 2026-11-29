# Design

## สมมติฐาน

- เทสต์ของ run.mjs และ mutation script ครอบคลุมพฤติกรรมเดิม

## Work type

refactor

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** แยกเป็นฟังก์ชันในไฟล์เดิม
  - **Why:** แก้น้อยที่สุด
  - **Rejected:** none
  - **Consequences:** ไม่มี module ใหม่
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
| T001 | `.claude/tests/bench/openspec-native/run.mjs`, `.claude/tests/docs/skill-helper-tests.py`, `scripts/quality/run-shipping-semantic-mutation.mjs`, `quality/baselines/root/nesting-depth-v1.json`, `quality/baselines/manifest.json`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   └── tests/
│       ├── bench/
│       │   └── openspec-native/
│       │       └── ~ run.mjs
│       └── docs/
│           └── ~ skill-helper-tests.py
├── ~ CHANGELOG.md
├── quality/
│   └── baselines/
│       ├── ~ manifest.json
│       └── root/
│           └── ~ nesting-depth-v1.json
└── scripts/
    └── quality/
        └── ~ run-shipping-semantic-mutation.mjs
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| ไม่มี finding; พฤติกรรมเดิม | task check | `node --test .claude/tests/bench/tests/openspec-native-runner.test.mjs && python3 .claude/tests/docs/skill-helper-tests.py` | T001 |
