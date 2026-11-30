# Design

## สมมติฐาน

- shard c ไม่พึ่ง state จาก shard a/b เพราะรันเดี่ยวได้อยู่แล้ว

## Work type

refactor

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** source ต่อท้ายใน evidence-proof.sh
  - **Why:** ลำดับ all เหมือนเดิมและไม่ต้องแก้ run-harness-tests.sh หรือ run-all.sh
  - **Rejected:** none
  - **Consequences:** ไฟล์ใหม่รันผ่าน evidence-proof.sh เท่านั้น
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
| T001 | `.claude/tests/harness/contracts/evidence-proof.sh`, `.claude/tests/harness/contracts/evidence-proof-c.sh` (add), `quality/baselines/root/file-size-v1.json`, `quality/baselines/manifest.json`, `CHANGELOG.md`, `scripts/quality/test/evidence-proof-split.test.mjs` (add) |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   └── tests/
│       └── harness/
│           └── contracts/
│               ├── + evidence-proof-c.sh
│               └── ~ evidence-proof.sh
├── ~ CHANGELOG.md
├── quality/
│   └── baselines/
│       ├── ~ manifest.json
│       └── root/
│           └── ~ file-size-v1.json
└── scripts/
    └── quality/
        └── test/
            └── + evidence-proof-split.test.mjs
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| shard c ผ่าน; ไม่เกินเพดาน | task check | `node --test scripts/quality/test/evidence-proof-split.test.mjs` | T001 |
