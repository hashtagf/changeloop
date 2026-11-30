# Design

## สมมติฐาน

- ไฟล์ที่สองรันใน suite เดิม

## Work type

refactor

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** fixture ตั้ง process.setMaxListeners(100)
  - **Why:** แต่ละ runtime ติดตั้ง reclaim ของตัวเอง ไฟล์ที่สร้าง runtime หลายสิบตัวในโปรเซสเดียวเกินค่าเริ่มต้น 10 และเตือน
  - **Rejected:** none
  - **Consequences:** ไม่มีผลกับ runtime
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
| T001 | `.claude/harness/tests/proof-advance.test.mjs`, `.claude/harness/tests/proof-advance-2.test.mjs` (add), `.claude/harness/tests/fixtures/proof-advance-fixture.mjs` (add), `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `quality/baselines/root/file-size-v1.json`, `quality/baselines/root/duplication-v1.json`, `quality/baselines/manifest.json`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── harness/
│   │   └── tests/
│   │       ├── fixtures/
│   │       │   └── + proof-advance-fixture.mjs
│   │       ├── + proof-advance-2.test.mjs
│   │       └── ~ proof-advance.test.mjs
│   └── tests/
│       ├── ~ README.md
│       └── ~ run-all.sh
├── ~ CHANGELOG.md
└── quality/
    └── baselines/
        ├── ~ manifest.json
        └── root/
            ├── ~ duplication-v1.json
            └── ~ file-size-v1.json
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| ผ่านทั้งสอง; ไม่เกินเพดาน | task check | `node .claude/harness/tests/proof-advance.test.mjs && node .claude/harness/tests/proof-advance-2.test.mjs && node --test scripts/quality/test/suite-durations.test.mjs` | T001 |
