# Design

## สมมติฐาน

- ไฟล์ใหม่รันใน suite เดิมของ run-all

## Work type

refactor

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** ไฟล์ใหม่อยู่บรรทัด suite เดิม
  - **Why:** run-all.sh ใกล้เพดาน 1000 บรรทัด
  - **Rejected:** none
  - **Consequences:** การเลือก affected เหมือนเดิม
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
| T001 | `.claude/harness/tests/pull-request-runtime.test.mjs`, `.claude/harness/tests/pull-request-runtime-2.test.mjs` (add), `.claude/harness/tests/fixtures/pull-request-runtime-fixture.mjs` (add), `.claude/harness/tests/advance-runtime.test.mjs`, `.claude/harness/tests/advance-runtime-2.test.mjs` (add), `.claude/harness/tests/fixtures/advance-runtime-fixture.mjs` (add), `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `quality/baselines/root/file-size-v1.json`, `quality/baselines/root/duplication-v1.json`, `quality/baselines/manifest.json`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── harness/
│   │   └── tests/
│   │       ├── + advance-runtime-2.test.mjs
│   │       ├── ~ advance-runtime.test.mjs
│   │       ├── fixtures/
│   │       │   ├── + advance-runtime-fixture.mjs
│   │       │   └── + pull-request-runtime-fixture.mjs
│   │       ├── + pull-request-runtime-2.test.mjs
│   │       └── ~ pull-request-runtime.test.mjs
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
| เทสต์ครบ; ไม่เกินเพดาน | task check | `node --test .claude/harness/tests/pull-request-runtime.test.mjs .claude/harness/tests/pull-request-runtime-2.test.mjs .claude/harness/tests/advance-runtime.test.mjs .claude/harness/tests/advance-runtime-2.test.mjs` | T001 |
