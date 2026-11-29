# Design

## สมมติฐาน

- baseline import-cycles ที่บันทึกก่อนงานนี้เทียบไม่ได้และขอบันทึกใหม่ เหมือนที่ file-size และ duplication เคยทำ
- repo นี้ไม่มีวงจร import (baseline ว่าง) จึงไม่ต้องบันทึกใหม่

## Work type

bugfix

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** สแกนเกินขีดโดยยังไม่เจอไฟล์ทำให้แถวนั้น unmeasured
  - **Why:** ค่าที่วัดไม่ครบห้ามกลายเป็น unmet หรือ met
  - **Rejected:** none
  - **Consequences:** repo ใหญ่มากที่ pattern กว้างเห็น unmeasured พร้อมเหตุผล
- **Decision ID:** DEC-002
  - **Status:** accepted
  - **Decision:** ใส่ edge ภายในกลุ่มใน rule ของวงจรและเปลี่ยน configDigest ของ lane import-cycles
  - **Why:** ถ้าเปลี่ยน rule โดยไม่เปลี่ยน digest วงจรเดิมทุกวงจรจะกลายเป็น regression หลังอัปเกรด
  - **Rejected:** none
  - **Consequences:** โปรเจกต์ที่มีวงจรต้องบันทึก baseline ใหม่หนึ่งครั้ง
- **Decision ID:** DEC-NEXT-123
  - **Status:** accepted
  - **Context:** ทำอะไรต่อ
  - **Decision:** แก้จุดเล็กที่ค้างอยู่
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## ตารางความล้มเหลว

| Failure | User sees | Recovery | Covers |
|---|---|---|---|
| เกินขีดและยังไม่เจอ | unmeasured พร้อมเหตุผลว่าสแกนเกินขีด | No separate step; the outcome is the handling | glob-scan-limit |
| import ใหม่ในกลุ่มเดิม | ratchet รายงาน regression | No separate step; the outcome is the handling | cycle-internal-edges |
| ออกนอก repo | เสีย | No separate step; the outcome is the handling | dotted-link-names |
| deploy แต่ไม่มี runbook | unmet | No separate step; the outcome is the handling | runbooks |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/quality/verification-readiness.mjs`, `.claude/harness/runtime/quality/review-readiness.mjs`, `.claude/harness/runtime/composition/pyramid-readiness-command.mjs`, `.claude/harness/tests/verification-readiness.test.mjs`, `.claude/harness/tests/review-readiness.test.mjs` |
| T002 | `.claude/harness/runtime/quality/import-graph.mjs`, `.claude/harness/runtime/quality/findings-ratchet.mjs`, `.claude/harness/tests/import-graph.test.mjs`, `.claude/harness/tests/findings-ratchet.test.mjs` |
| T003 | `.claude/harness/runtime/quality/prose-readiness.mjs`, `.claude/harness/tests/prose-readiness.test.mjs`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   └── harness/
│       ├── runtime/
│       │   ├── composition/
│       │   │   └── ~ pyramid-readiness-command.mjs
│       │   └── quality/
│       │       ├── ~ findings-ratchet.mjs
│       │       ├── ~ import-graph.mjs
│       │       ├── ~ prose-readiness.mjs
│       │       ├── ~ review-readiness.mjs
│       │       └── ~ verification-readiness.mjs
│       └── tests/
│           ├── ~ findings-ratchet.test.mjs
│           ├── ~ import-graph.test.mjs
│           ├── ~ prose-readiness.test.mjs
│           ├── ~ review-readiness.test.mjs
│           └── ~ verification-readiness.test.mjs
└── ~ CHANGELOG.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| ไฟล์อยู่ลึกหลังขีด; เกินขีดและยังไม่เจอ; repo ปกติ | task check | `node --test .claude/harness/tests/verification-readiness.test.mjs .claude/harness/tests/review-readiness.test.mjs` | T001 |
| import ใหม่ในกลุ่มเดิม; ไม่เปลี่ยน; baseline รูปแบบเก่า | task check | `node --test .claude/harness/tests/import-graph.test.mjs .claude/harness/tests/findings-ratchet.test.mjs` | T002 |
| ชื่อขึ้นต้นด้วยจุด; ออกนอก repo; deploy และมี runbook; deploy แต่ไม่มี runbook; ไม่ deploy; charts ที่ไม่ใช่ helm; release ด้วย RELEASING.md | task check | `node --test .claude/harness/tests/prose-readiness.test.mjs` | T003 |
