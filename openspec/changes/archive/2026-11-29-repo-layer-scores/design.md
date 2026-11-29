# Design

## สมมติฐาน

- npm audit ต้องใช้ network จึงรันเฉพาะเมื่อ package.json หรือ package-lock.json เปลี่ยน
- semgrep ใช้ rules ใน repo ไม่ดึงจาก registry เพื่อให้ผลคงที่
- CI ติดตั้ง semgrep ก่อนรัน gate

## Work type

chore

## Decisions

- **Decision ID:** DEC-001
  - **Status:** accepted
  - **Decision:** semgrep ใช้ rules file ใน repo
  - **Why:** rules จาก registry เปลี่ยนเองได้ ทำให้ ratchet ล้มโดยที่โค้ดไม่เปลี่ยน
  - **Rejected:** none
  - **Consequences:** ต้องเพิ่ม rule เองเมื่อเจอรูปแบบใหม่
- **Decision ID:** DEC-002
  - **Status:** accepted
  - **Decision:** api-compatibility เทียบ commands.json กับ HEAD ของ workspace
  - **Why:** ใน sandbox HEAD คือ base ของ change จึงเห็นเฉพาะสิ่งที่ change ลบ ตรงกับกฎห้ามเปลี่ยนชื่อคำสั่งสาธารณะ
  - **Rejected:** none
  - **Consequences:** บน main หลัง commit ไม่มี finding
- **Decision ID:** DEC-003
  - **Status:** accepted
  - **Decision:** dependency lane รันเมื่อ manifest เปลี่ยน
  - **Why:** advisory ใหม่ของ dependency เดิมต้องไม่ทำให้งานที่ไม่เกี่ยวล้ม
  - **Rejected:** none
  - **Consequences:** ช่องโหว่ใหม่ของ dependency เดิมเห็นตอนรันเต็ม ไม่บล็อก change
- **Decision ID:** DEC-SCOPE
  - **Status:** accepted
  - **Context:** เพิ่มคะแนนชั้นของ repo ด้วยอะไร
  - **Decision:** npm audit, CLI API compatibility, semgrep; property test 4 invariant, critical journeys, devcontainer; เร่ง test lane < 120s; ADR
  - **Why:** No alternative was open; recorded as settled
  - **Rejected:** none
  - **Consequences:** Not stated in the draft
  - **Decided by:** user

## ตารางความล้มเหลว

| Failure | User sees | Recovery | Covers |
|---|---|---|---|
| semgrep ไม่มี | lane เป็น unavailable ไม่ใช่ pass | No separate step; the outcome is the handling | static-lanes |
| ลบคำสั่ง | finding cli/removed-command/x | No separate step; the outcome is the handling | cli-compatibility |
| flag หาย | finding cli/removed-flag/x/--y | No separate step; the outcome is the handling | cli-compatibility |
| floor ตั้งหลวม | แถวนั้นไม่ met | No separate step; the outcome is the handling | invariant-properties |
| receipt เนื้อหาอื่น | ไม่ valid | No separate step; the outcome is the handling | invariant-properties |
| Land drift | ปฏิเสธและ target ไม่เปลี่ยน | No separate step; the outcome is the handling | invariant-properties |

## แผนที่ไฟล์

| Tasks | Paths |
|---|---|
| T001 | `quality/foundation-quality.json`, `quality/semgrep-rules.yml` (add), `quality/baselines/root/`, `scripts/quality/repository-findings.mjs`, `scripts/quality/cli-compatibility.mjs` (add), `scripts/quality/test/cli-compatibility.test.mjs` (add), `.github/workflows/workflow-tests.yml` |
| T001; T002; T003 | `.claude/tests/run-all.sh`, `.claude/tests/README.md` |
| T002 | `package.json`, `package-lock.json`, `.claude/harness/tests/invariant-properties.test.mjs` (add), `openspec/feature-map.json`, `.devcontainer/devcontainer.json` (add) |
| T003 | `.claude/tests/harness/run-risk-tiered-review-tests.mjs`, `.claude/harness/tests/`, `.claude/tests/harness/` |
| T004 | `docs/adr/` (add), `docs/documentation-ownership.md`, `CHANGELOG.md` |

`+` add · `~` change · `-` remove

```text
.
├── .claude/
│   ├── harness/
│   │   └── ~ tests/
│   │       └── + invariant-properties.test.mjs
│   └── tests/
│       ├── ~ harness/
│       │   └── ~ run-risk-tiered-review-tests.mjs
│       ├── ~ README.md
│       └── ~ run-all.sh
├── .devcontainer/
│   └── + devcontainer.json
├── .github/
│   └── workflows/
│       └── ~ workflow-tests.yml
├── ~ CHANGELOG.md
├── docs/
│   ├── + adr/
│   └── ~ documentation-ownership.md
├── openspec/
│   └── ~ feature-map.json
├── ~ package-lock.json
├── ~ package.json
├── quality/
│   ├── baselines/
│   │   └── ~ root/
│   ├── ~ foundation-quality.json
│   └── + semgrep-rules.yml
└── scripts/
    └── quality/
        ├── + cli-compatibility.mjs
        ├── ~ repository-findings.mjs
        └── test/
            └── + cli-compatibility.test.mjs
```

## แผนที่ test

| Scenario | Level | Check | Task |
|---|---|---|---|
| readiness ชั้น static; semgrep ไม่มี; ลบคำสั่ง; flag หาย; เพิ่มคำสั่ง; ไม่มี HEAD | task check | `node --test scripts/quality/test/cli-compatibility.test.mjs` | T001 |
| unmeasured ไม่ใช่ pass; floor ตั้งหลวม; receipt เนื้อหาอื่น; Land drift; journey ครบ; มี devcontainer | task check | `node --test .claude/harness/tests/invariant-properties.test.mjs` | T002 |
| เวลาชุดเริ่มต้น | task check | `node --test .claude/tests/harness/run-all-process-control.test.mjs` | T003 |
| มี ADR | task check | `node --test .claude/tests/docs/documentation-governance.test.mjs` | T004 |
