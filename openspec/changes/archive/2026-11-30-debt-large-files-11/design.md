# Design

## สมมติฐาน

- ส่วนท้ายพึ่งแค่ SHIPPED_ALLOW/DENY ที่อ่านจาก settings.json ได้

## Work type

refactor

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** ไฟล์ที่สองมี setup ของตัวเองและอ่าน SHIPPED_ALLOW/DENY ใหม่
  - **Why:** ไม่พึ่ง state ของไฟล์แรก จึงรันขนานหรือเดี่ยวได้
  - **Rejected:** none
  - **Consequences:** suite installer smoke รันสองไฟล์ต่อกัน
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
| T001 | `.claude/tests/harness/run-installer-tests.sh`, `.claude/tests/harness/run-installer-host-tests.sh` (add), `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `scripts/quality/test/installer-split.test.mjs` (add), `quality/baselines/root/file-size-v1.json`, `quality/baselines/manifest.json`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   └── tests/
│       ├── harness/
│       │   ├── + run-installer-host-tests.sh
│       │   └── ~ run-installer-tests.sh
│       ├── ~ README.md
│       └── ~ run-all.sh
├── ~ CHANGELOG.md
├── quality/
│   └── baselines/
│       ├── ~ manifest.json
│       └── root/
│           └── ~ file-size-v1.json
└── scripts/
    └── quality/
        └── test/
            └── + installer-split.test.mjs
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| assertion เท่าเดิม; ไม่เกินเพดาน | task check | `node --test scripts/quality/test/installer-split.test.mjs` | T001 |
