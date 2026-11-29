# Design

## สมมติฐาน

- เทสต์ใช้ openspec จาก PATH

## Work type

bugfix

## Bugfix analysis

| ส่วน | รายละเอียด |
|---|---|
| วิธีทำให้เกิดซ้ำ | CI run 46289028451: coverage part (4/4) ล้มที่ rapid-fast-path-seam 'a quiet rapid change left at applied' เพราะ openspec ปลอมที่วางหน้า PATH ไม่ถูกใช้ ขณะที่ shard deterministic ผ่าน |
| สาเหตุที่แท้จริง | job coverage-part ไม่เพิ่ม node_modules/.bin ลง GITHUB_PATH และไม่ติดตั้ง jq เหมือน job deterministic เทสต์ที่พึ่ง PATH จึงรันต่างสภาพ |
| หลักฐาน regression | coverage-ratchet.test.mjs ตรวจว่าทุก job ที่รันเทสต์ harness ใน workflow มีขั้นติดตั้งเดียวกัน |

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** คัดลอกขั้นติดตั้งของ deterministic
  - **Why:** ให้เทสต์รันในสภาพเดียวกัน
  - **Rejected:** none
  - **Consequences:** เทสต์ตรวจไม่ให้ต่างกันอีก
- **Decision ID:** DEC-SPEED
  - **Status:** accepted
  - **Context:** ลด CI ต่อด้วยการแยก coverage
  - **Decision:** ทำต่อเลย
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.github/workflows/workflow-tests.yml`, `scripts/quality/test/coverage-ratchet.test.mjs`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .github/
│   └── workflows/
│       └── ~ workflow-tests.yml
├── ~ CHANGELOG.md
└── scripts/
    └── quality/
        └── test/
            └── ~ coverage-ratchet.test.mjs
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| parity | task check | `node --test scripts/quality/test/coverage-ratchet.test.mjs` | T001 |
