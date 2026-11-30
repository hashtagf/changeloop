# Design

## สมมติฐาน

- ไฟล์ใหม่รันใน suite เดิม

## Work type

refactor

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** แยกเป็นสี่ไฟล์ตามจำนวนบรรทัด
  - **Why:** 3660 บรรทัดต้องอย่างน้อยสี่ไฟล์ให้ไม่เกิน 1000
  - **Rejected:** none
  - **Consequences:** ไฟล์ตั้งชื่อ -2 ถึง -4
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
| T001 | `.claude/harness/tests/semantic-draft.test.mjs`, `.claude/harness/tests/semantic-draft-2.test.mjs` (add), `.claude/harness/tests/semantic-draft-3.test.mjs` (add), `.claude/harness/tests/semantic-draft-4.test.mjs` (add), `.claude/harness/tests/fixtures/semantic-draft-fixture.mjs` (add), `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `quality/baselines/root/file-size-v1.json`, `quality/baselines/manifest.json`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── harness/
│   │   └── tests/
│   │       ├── fixtures/
│   │       │   └── + semantic-draft-fixture.mjs
│   │       ├── + semantic-draft-2.test.mjs
│   │       ├── + semantic-draft-3.test.mjs
│   │       ├── + semantic-draft-4.test.mjs
│   │       └── ~ semantic-draft.test.mjs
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
| เทสต์ครบ; ไม่เกินเพดาน | task check | `node --test .claude/harness/tests/semantic-draft.test.mjs .claude/harness/tests/semantic-draft-2.test.mjs .claude/harness/tests/semantic-draft-3.test.mjs .claude/harness/tests/semantic-draft-4.test.mjs` | T001 |
