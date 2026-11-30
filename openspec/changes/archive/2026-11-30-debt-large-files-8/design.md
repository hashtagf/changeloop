# Design

## สมมติฐาน

- เทสต์ที่ใช้ชื่อเหล่านี้มีแค่สี่ไฟล์

## Work type

refactor

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** เทสต์ import จาก host-stream.mjs โดยตรง
  - **Why:** กฎ repo ห้าม re-export
  - **Rejected:** none
  - **Consequences:** แก้ import ในเทสต์สี่ไฟล์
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
| T001 | `.claude/tests/bench/openspec-native/run.mjs`, `.claude/tests/bench/openspec-native/host-stream.mjs` (add), `.claude/tests/bench/tests/openspec-native-runner.test.mjs`, `.claude/tests/bench/tests/openspec-native-runner-2.test.mjs`, `.claude/tests/bench/tests/openspec-native-cost.test.mjs`, `.claude/tests/bench/tests/openspec-native-lifecycle.test.mjs`, `quality/baselines/root/file-size-v1.json`, `quality/baselines/manifest.json`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   └── tests/
│       └── bench/
│           ├── openspec-native/
│           │   ├── + host-stream.mjs
│           │   └── ~ run.mjs
│           └── tests/
│               ├── ~ openspec-native-cost.test.mjs
│               ├── ~ openspec-native-lifecycle.test.mjs
│               ├── ~ openspec-native-runner-2.test.mjs
│               └── ~ openspec-native-runner.test.mjs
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
| เทสต์ผ่าน; ไม่เกินเพดาน | task check | `node --test .claude/tests/bench/tests/openspec-native-runner.test.mjs .claude/tests/bench/tests/openspec-native-runner-2.test.mjs .claude/tests/bench/tests/openspec-native-cost.test.mjs .claude/tests/bench/tests/openspec-native-lifecycle.test.mjs` | T001 |
