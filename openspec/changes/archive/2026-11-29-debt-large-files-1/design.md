# Design

## สมมติฐาน

- ทั้งสองไฟล์รันในชุด suite เดิม

## Work type

refactor

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** ไฟล์ใหม่อยู่ในบรรทัด suite เดิมของ run-all
  - **Why:** run-all.sh ห้ามเกิน 1000 บรรทัด
  - **Rejected:** none
  - **Consequences:** การเลือก affected เหมือนเดิม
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
| T001 | `.claude/harness/tests/change-revise.test.mjs`, `.claude/harness/tests/change-revise-folder.test.mjs` (add), `.claude/harness/tests/fixtures/change-revise-fixture.mjs` (add), `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `quality/baselines/root/file-size-v1.json`, `quality/baselines/manifest.json`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── harness/
│   │   └── tests/
│   │       ├── + change-revise-folder.test.mjs
│   │       ├── ~ change-revise.test.mjs
│   │       └── fixtures/
│   │           └── + change-revise-fixture.mjs
│   └── tests/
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
| เทสต์ครบ; ไม่เกินเพดาน | task check | `node --test .claude/harness/tests/change-revise.test.mjs .claude/harness/tests/change-revise-folder.test.mjs` | T001 |
