# Design

## สมมติฐาน

- สคริปต์ host ปลอมไม่อ้างตัวแปรของไฟล์เทสต์

## Work type

refactor

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** fixture คืน path ของสคริปต์ที่เขียน
  - **Why:** ไฟล์เทสต์เป็นสคริปต์เดียวมี state ร่วม แยกเทสต์เองเสี่ยงกว่า
  - **Rejected:** none
  - **Consequences:** ไฟล์เทสต์ยังเป็นสคริปต์เดียว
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
| T001 | `.claude/harness/tests/configured-reviewer.test.mjs`, `.claude/harness/tests/fixtures/configured-reviewer-hosts.mjs` (add), `quality/baselines/root/file-size-v1.json`, `quality/baselines/manifest.json`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   └── harness/
│       └── tests/
│           ├── ~ configured-reviewer.test.mjs
│           └── fixtures/
│               └── + configured-reviewer-hosts.mjs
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
| ผ่านเท่าเดิม; ไม่เกินเพดาน | task check | `node .claude/harness/tests/configured-reviewer.test.mjs && node --test scripts/quality/test/suite-durations.test.mjs` | T001 |
