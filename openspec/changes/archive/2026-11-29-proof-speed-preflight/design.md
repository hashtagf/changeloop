# Design

## สมมติฐาน

- ผล affected ไม่เขียนทับประวัติของ test lane เต็ม จึงไม่กระทบแถว tests-fast/tests-stable
- provider ที่ถือว่าร่วมกันต้องรันในอย่างน้อยครึ่งหนึ่งของงานทั้งสองฝั่ง

## Work type

feature

## เส้นทางผู้ใช้

เทสต์ที่พังเจอก่อน Prove

```mermaid
flowchart LR
  A["agent แก้โค้ดเสร็จ"] --> B["advance --through proven"]
  B --> C["findings lane"]
  C --> D["คำสั่ง affected ของ test lane"]
  D -->|ผ่าน| E["Prove รันชุดเต็ม"]
  D -->|ล้ม| F["REPAIR พร้อมชื่อ suite"]
  F --> A
```

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** คำสั่ง affected ประกาศใน test lane ของ quality config
  - **Why:** แต่ละโปรเจกต์เลือกเทสต์ตามไฟล์ต่างกัน harness เดาไม่ได้
  - **Rejected:** none
  - **Consequences:** โปรเจกต์ที่ไม่ประกาศได้แค่ findings preflight เหมือนเดิม
- **Decision ID:** DEC-002
  - **Status:** accepted
  - **Decision:** อัตราที่เทียบได้นับเฉพาะ review repair และ provider ที่รันในอย่างน้อยครึ่งหนึ่งของงานทั้งสองฝั่ง
  - **Why:** provider ที่เพิ่งเริ่มรันหลัง onboarding จับสิ่งที่ฝั่งก่อนไม่เคยวัด
  - **Rejected:** none
  - **Consequences:** อัตราเดิมยังแสดงคู่กัน ไม่ถูกแทนที่
- **Decision ID:** DEC-FIX-AB
  - **Status:** accepted
  - **Context:** แก้ proof ช้าด้วยทางเลือกไหน
  - **Decision:** A และ B
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## ตารางความล้มเหลว

| Failure | User sees | Recovery | Covers |
|---|---|---|---|
| affected ผิดรูป | มี issue ว่า affected ต้องเป็น array ของ string | No separate step; the outcome is the handling | affected-lane-config |
| เทสต์พัง | ได้ REPAIR ที่มีชื่อ suite และ Prove ไม่เริ่ม | No separate step; the outcome is the handling | affected-preflight |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `.claude/harness/runtime/quality/quality-lanes.mjs`, `.claude/harness/runtime/quality/quality-runtime.mjs`, `.claude/harness/runtime/quality/quality-preflight.mjs`, `.claude/harness/runtime/quality/quality-config.mjs` (add), `.claude/harness/runtime/composition/delivery-wiring.mjs`, `.claude/harness/tests/quality-preflight.test.mjs`, `.claude/tests/affected-suite-selector.mjs`, `.claude/tests/harness/affected-suite-selector.test.mjs`, `quality/foundation-quality.json` |
| T002 | `.claude/harness/runtime/observability/outcomes-runtime.mjs`, `.claude/harness/runtime/observability/outcomes-comparison.mjs` (add), `.claude/harness/tests/outcomes-lessons.test.mjs`, `.claude/harness/tests/outcomes-comparison.test.mjs` (add), `.claude/tests/run-all.sh`, `.claude/tests/README.md` |
| T003 | `.claude/harness/CONSUMER-QUALITY.md`, `.claude/harness/lifecycle/prove.md`, `CHANGELOG.md`, `website/docs/src/content/docs/consumer-quality.md`, `website/docs/src/content/docs/th/consumer-quality.md`, `.claude/harness/tests/consumer-quality-reference.test.mjs` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── harness/
│   │   ├── ~ CONSUMER-QUALITY.md
│   │   ├── lifecycle/
│   │   │   └── ~ prove.md
│   │   ├── runtime/
│   │   │   ├── composition/
│   │   │   │   └── ~ delivery-wiring.mjs
│   │   │   ├── observability/
│   │   │   │   ├── + outcomes-comparison.mjs
│   │   │   │   └── ~ outcomes-runtime.mjs
│   │   │   └── quality/
│   │   │       ├── + quality-config.mjs
│   │   │       ├── ~ quality-lanes.mjs
│   │   │       ├── ~ quality-preflight.mjs
│   │   │       └── ~ quality-runtime.mjs
│   │   └── tests/
│   │       ├── ~ consumer-quality-reference.test.mjs
│   │       ├── + outcomes-comparison.test.mjs
│   │       ├── ~ outcomes-lessons.test.mjs
│   │       └── ~ quality-preflight.test.mjs
│   └── tests/
│       ├── ~ affected-suite-selector.mjs
│       ├── harness/
│       │   └── ~ affected-suite-selector.test.mjs
│       ├── ~ README.md
│       └── ~ run-all.sh
├── ~ CHANGELOG.md
├── quality/
│   └── ~ foundation-quality.json
└── website/
    └── docs/
        └── src/
            └── content/
                └── docs/
                    ├── ~ consumer-quality.md
                    └── th/
                        └── ~ consumer-quality.md
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| affected ผิดรูป; affected ถูกต้อง; เทสต์พัง; ผ่าน; เนื้อหาเดิม; ไม่ประกาศ affected; ประวัติ lane เต็มไม่เปลี่ยน | task check | `node --test .claude/harness/tests/quality-preflight.test.mjs .claude/tests/harness/affected-suite-selector.test.mjs` | T001 |
| provider ใหม่หลัง onboarding; สาเหตุต่องาน; ไม่มีข้อมูลรอบแรก | task check | `node --test .claude/harness/tests/outcomes-comparison.test.mjs .claude/harness/tests/outcomes-lessons.test.mjs` | T002 |
| affected ผิดรูป; affected ถูกต้อง; provider ใหม่หลัง onboarding; สาเหตุต่องาน; ไม่มีข้อมูลรอบแรก | task check | `node --test .claude/harness/tests/consumer-quality-reference.test.mjs` | T003 |
