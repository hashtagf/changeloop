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
| T001 | `.claude/harness/tests/change-atomic-start.test.mjs`, `.claude/harness/tests/change-atomic-start-2.test.mjs` (add), `.claude/harness/tests/fixtures/change-atomic-start-fixture.mjs` (add), `.claude/tests/bench/tests/openspec-native-workloads.test.mjs`, `.claude/tests/bench/tests/openspec-native-workloads-2.test.mjs` (add), `.claude/tests/bench/tests/fixtures/openspec-native-workloads-fixture.mjs` (add), `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `quality/baselines/root/file-size-v1.json`, `quality/baselines/root/duplication-v1.json`, `quality/baselines/manifest.json`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── harness/
│   │   └── tests/
│   │       ├── + change-atomic-start-2.test.mjs
│   │       ├── ~ change-atomic-start.test.mjs
│   │       └── fixtures/
│   │           └── + change-atomic-start-fixture.mjs
│   └── tests/
│       ├── bench/
│       │   └── tests/
│       │       ├── fixtures/
│       │       │   └── + openspec-native-workloads-fixture.mjs
│       │       ├── + openspec-native-workloads-2.test.mjs
│       │       └── ~ openspec-native-workloads.test.mjs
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
| เทสต์ครบ; ไม่เกินเพดาน | task check | `node --test .claude/harness/tests/change-atomic-start.test.mjs .claude/harness/tests/change-atomic-start-2.test.mjs .claude/tests/bench/tests/openspec-native-workloads.test.mjs .claude/tests/bench/tests/openspec-native-workloads-2.test.mjs` | T001 |
