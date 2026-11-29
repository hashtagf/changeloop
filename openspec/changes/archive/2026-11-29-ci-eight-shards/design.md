# Design

## สมมติฐาน

- GitHub runner ของ repo public ไม่มีค่าใช้จ่าย

## Work type

feature

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** 8 shard
  - **Why:** ครึ่งหนึ่งของงานต่อ runner; suite ที่นานที่สุดคือพื้นของเวลา
  - **Rejected:** none
  - **Consequences:** ใช้ runner 8 ตัวต่อ push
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
| T001 | `.github/workflows/workflow-tests.yml`, `.claude/tests/suite-durations.tsv`, `.claude/tests/harness/run-run-all-selection-tests.sh`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   └── tests/
│       ├── harness/
│       │   └── ~ run-run-all-selection-tests.sh
│       └── ~ suite-durations.tsv
├── .github/
│   └── workflows/
│       └── ~ workflow-tests.yml
└── ~ CHANGELOG.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| union 8; workflow | task check | `sh .claude/tests/harness/run-run-all-selection-tests.sh` | T001 |
