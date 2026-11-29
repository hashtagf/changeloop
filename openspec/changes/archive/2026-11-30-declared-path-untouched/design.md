# Design

## สมมติฐาน

- tasks.md ของ change อยู่ใน workspace หรือ openspec/changes

## Work type

feature

## เส้นทางผู้ใช้

Prove จับ path ที่ประกาศแต่ไม่ได้แตะ

```mermaid
flowchart LR
  A["Prove: quality run --change"] --> B{"path ระบุไฟล์ของ task ที่เสร็จ อยู่ใน diff?"}
  B -->|อยู่| C["scope ผ่าน"]
  B -->|ไม่อยู่| D["scope fail: ระบุ path และ amend ที่เอาออก"]
  D --> E["agent แก้ไฟล์ หรือ amend paths"]
  E --> A
```

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** เป็น scope fail ไม่ใช่คำเตือน
  - **Why:** สมมาตรกับ path นอก surface ที่ fail อยู่แล้ว และ amend เอา path ออกได้แล้ว
  - **Rejected:** none
  - **Consequences:** agent ต้องแก้ข้อตกลงหรือไฟล์ก่อน proven
- **Decision ID:** DEC-FEEDBACK
  - **Status:** accepted
  - **Context:** จะบันทึก judgment ส่วนที่ตรวจอัตโนมัติไม่ได้ไหม
  - **Decision:** สร้าง check + บันทึก judgment ส่วนที่เหลือ
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## ตารางความล้มเหลว

| Failure | User sees | Recovery |
|---|---|---|
| อ่าน tasks.md ไม่ได้ | ไม่มี finding เพิ่ม (scope เดิมยังตรวจ) | ไม่ต้องทำอะไร |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/quality/quality-runtime.mjs`, `.claude/harness/runtime/quality/declared-paths.mjs` (add), `.claude/harness/tests/declared-paths.test.mjs` (add), `.claude/tests/run-all.sh`, `.claude/tests/README.md`, `.claude/harness/CONSUMER-QUALITY.md`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── harness/
│   │   ├── ~ CONSUMER-QUALITY.md
│   │   ├── runtime/
│   │   │   └── quality/
│   │   │       ├── + declared-paths.mjs
│   │   │       └── ~ quality-runtime.mjs
│   │   └── tests/
│   │       └── + declared-paths.test.mjs
│   └── tests/
│       ├── ~ README.md
│       └── ~ run-all.sh
└── ~ CHANGELOG.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| ไม่ได้แตะ; แตะแล้ว; glob และยังไม่เสร็จ | task check | `node --test .claude/harness/tests/declared-paths.test.mjs` | T001 |
