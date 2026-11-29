# Design

## สมมติฐาน

- เวลาจาก CI ใช้จัดลำดับเท่านั้น ไม่ใช่ผลผ่าน/ไม่ผ่าน

## Work type

feature

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** longest-processing-time-first ตามเวลาที่บันทึก
  - **Why:** การแจกแบบงูตามลำดับมือเอียง 1173 vs 704 วินาที
  - **Rejected:** none
  - **Consequences:** ต้องรีเฟรชไฟล์เวลาเมื่อ suite เปลี่ยนมาก ด้วยสคริปต์
- **Decision ID:** DEC-SPEED
  - **Status:** accepted
  - **Context:** optimize เวลา test และ CI
  - **Decision:** ทำ
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001; T002 | `.claude/tests/run-all.sh`, `CHANGELOG.md` |
| T001 | `.claude/tests/suite-durations.tsv` (add), `scripts/quality/suite-durations.mjs` (add), `scripts/quality/test/suite-durations.test.mjs` (add), `.claude/tests/harness/run-run-all-selection-tests.sh`, `.claude/tests/README.md`, `.claude/tests/bench/tests/openspec-native-runner.test.mjs` |
| T002 | `.claude/tests/affected-suite-selector.mjs`, `.claude/tests/harness/affected-suite-selector.test.mjs` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   └── tests/
│       ├── ~ affected-suite-selector.mjs
│       ├── bench/
│       │   └── tests/
│       │       └── ~ openspec-native-runner.test.mjs
│       ├── harness/
│       │   ├── ~ affected-suite-selector.test.mjs
│       │   └── ~ run-run-all-selection-tests.sh
│       ├── ~ README.md
│       ├── ~ run-all.sh
│       └── + suite-durations.tsv
├── ~ CHANGELOG.md
└── scripts/
    └── quality/
        ├── + suite-durations.mjs
        └── test/
            └── + suite-durations.test.mjs
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| union เท่าเดิม; สมดุล; ไม่มีเวลา; ดึงจาก log | task check | `node --test scripts/quality/test/suite-durations.test.mjs && sh .claude/tests/harness/run-run-all-selection-tests.sh` | T001 |
| cross-cutting; owned slow suite | task check | `node --test .claude/tests/harness/affected-suite-selector.test.mjs` | T002 |
