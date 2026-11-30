# Design

## สมมติฐาน

- ไฟล์ที่สองรันใน suite เดิม

## Work type

refactor

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** ไฟล์ที่สองอยู่บรรทัด suite เดิม
  - **Why:** run-all.sh ใกล้เพดาน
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
| T001 | `.claude/tests/bench/tests/openspec-native-runner.test.mjs`, `.claude/tests/bench/tests/openspec-native-runner-2.test.mjs` (add), `.claude/tests/bench/tests/fixtures/openspec-native-runner-fixture.mjs` (add), `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `quality/baselines/root/file-size-v1.json`, `quality/baselines/manifest.json`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   └── tests/
│       ├── bench/
│       │   └── tests/
│       │       ├── fixtures/
│       │       │   └── + openspec-native-runner-fixture.mjs
│       │       ├── + openspec-native-runner-2.test.mjs
│       │       └── ~ openspec-native-runner.test.mjs
│       ├── ~ README.md
│       └── ~ run-all.sh
├── ~ CHANGELOG.md
└── quality/
    └── baselines/
        ├── ~ manifest.json
        └── root/
            └── ~ file-size-v1.json
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| เทสต์ครบ; ไม่เกินเพดาน | task check | `node --test .claude/tests/bench/tests/openspec-native-runner.test.mjs .claude/tests/bench/tests/openspec-native-runner-2.test.mjs` | T001 |
