# Change: แยก shard c (browser, telemetry, waive) ของ contracts/evidence-proof.sh (1197 บรรทัด) ไปไฟล์ evidence-proof-c.sh ที่ถูก source ต่อท้าย โดยลำดับและผลเทสต์เท่าเดิม

- **Change:** `debt-large-files-9` · **Lane:** standard (carries design content)
- **Review:** low tier · **Owner:** unassigned · **Created:** 2026-11-30

## สรุป

แยก shard c ของ evidence/proof contracts

## เหตุผล

[Data] contracts/evidence-proof.sh 1197 บรรทัด; shard c (บรรทัด 870-1197) แยกได้เพราะรันเดี่ยวได้อยู่แล้ว; ผู้ใช้สั่ง "ทำหนี้ ที่ค้าง"

## User story

- **P2** ในฐานะ ผู้ดูแล ฉันต้องการ ไฟล์เทสต์ไม่เกินเพดาน เพื่อ อ่านง่าย Requirement: split-evidence-proof.

## เกณฑ์ความสำเร็จ

- สองไฟล์ไม่เกิน 1000 บรรทัด
- shard c-browser, c-telemetry, c-waive ผ่าน assertion เท่าเดิม

## ขอบเขต

- **อยู่ในขอบเขต (`repository-quality`):** evidence-proof-c.sh
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่เปลี่ยน assertion

## ผลกระทบและความเสี่ยง

ความเสี่ยงต่ำ: แก้เฉพาะจุด ไม่กระทบส่วนอื่น

- **Impact:** low
- **Coupling:** isolated
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

ไม่มีผลกับผู้ใช้: แยกไฟล์เทสต์ shell

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/tests/harness/contracts/evidence-proof.sh`, `.claude/tests/harness/contracts/evidence-proof-c.sh`, `quality/baselines/root/file-size-v1.json`, `quality/baselines/manifest.json`, `CHANGELOG.md`, `scripts/quality/test/evidence-proof-split.test.mjs`

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| split-evidence-proof | shard c ผ่าน | success | T001 | test: `.claude/tests/harness/contracts/evidence-proof.sh`, `.claude/tests/harness/contracts/evidence-proof-c.sh`, `scripts/quality/test/evidence-proof-split.test.mjs` | — |
|  | ไม่เกินเพดาน | boundary | T001 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (2).
- Review: risk-tiered AI review (low tier, fast model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | split-evidence-proof |  |  |
| non-goals | covered | split-evidence-proof |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for split-evidence-proof.

## Appendix: Amendment history

- Revision 1 (2026-11-30): The new split test needs its README row

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | F1: The change edits .claude/tests/README.md (a new row for evidence-proof-split.test.mjs), but the contract's file list leaves it out: proposal.md:53 lists the in-scope files and design.md:32 the T001 paths. The row itself is probably needed, since .claude/tests/harness/test-readme-coverage.test.mjs likely requires a README row per test file. Fix the contract's file list rather than the code. (root/.claude/tests/README.md:373) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 2 | R1: The only proof for claim `split-evidence-proof-evidence-proof-c-browser-c-telemetry-c-waiv` (evidence.yaml:24-34 and tasks.md T001 both run `node --test scripts/quality/test/evidence-proof-split.test.mjs`) is a static text check. It confirms that `evidence-proof.sh` ends with the source line (line 16), that each of the three `if shard_selected all c c-*; then` headers appears in `evidence-proof-c.sh` and not in the main file (lines 17-20), and that both files are under 1000 lines (line 21). It never runs c-browser, c-telemetry or c-waive, and it never compares assertion counts. The claim says those shards pass with the same number of assertions as before the split; this test does not check that. If the move had dropped, duplicated or edited any assertion inside a shard body, or if a sourcing failure (wrong `$HERE`, `set -e` exit) made the shards stop running, the test would still pass. Failure scenario: someone deletes lines from the waive block in `evidence-proof-c.sh`, the test still passes, and the claim is recorded as proven. By inspection the move is verbatim, so behavior probably holds, but the claim has no deterministic proof. Repair: point the claim's test provider at `sh .claude/tests/harness/run-harness-tests.sh evidence-proof-c` (or the three c-* shards) and assert the PASS count matches the pre-split count. (root/scripts/quality/test/evidence-proof-split.test.mjs:13) | major | ยืนยันการแก้ในรอบ 3 | claude-opus |
| 2 | R2: The amendment history (proposal.md:84) records that the split test needs a README row, and tasks.md T001 lists `.claude/tests/README.md`. But the in-scope file list at proposal.md:53 and the T001 path map at design.md:32 still leave it out, while the diff edits `.claude/tests/README.md:373`. The prior review reported this as F1 and it is still open. (contract/proposal.md:53) | minor | แก้แล้วในรอบ 3 | claude-opus |
| 2 | R3: `run-harness-tests.sh:32-36` loops over `contracts/*.sh` on every run, including each c-shard run, and adds one 'contract fragment refuses a direct run' assertion per file. The new fragment therefore raises the PASS total of `run-harness-tests.sh evidence-proof-c-browser`, `-c-telemetry` and `-c-waive` by 1 over the pre-split count. The assertions inside the shards are unchanged. As literally worded, the spec's 'same assertion count as before the split' does not match the suite total. Clarify that the claim counts shard assertions only. (root/.claude/tests/harness/contracts/evidence-proof-c.sh:4) | minor | แก้แล้วในรอบ 3 | claude-opus |
| 3 | D1: BEFORE (24/31/58) and the `before + 1` check count every PASS line in the whole runner, including the 17 preamble assertions in run-harness-tests.sh. That preamble covers the benchmark JSON checks, one direct-run guard per contracts/*.sh file, the cwd check, and the provider-catalog checks. The comment at lines 25-28 calls these 'every assertion it had' in the shard. Adding a new contract fragment or provider-catalog assertion will make all three cases fail even though no c-shard assertion changed. Two fixes would work: count only the PASS lines after the provider-catalog block, or reword the comment to say the totals include the runner preamble. (root/scripts/quality/test/evidence-proof-split.test.mjs:29) | minor | แก้แล้วในรอบ 4 | claude-opus |
| 3 | D2: run-all.sh:303 runs `node --test scripts/quality/test/*.test.mjs` as the 'quality tooling' suite. That suite now starts three full harness fixture runs (git init, fixture install, c-browser/c-telemetry/c-waive), and run-all.sh already runs each of those shards as its own row. This lengthens the CI quality lane with duplicate work. A cheaper option is to point only the claim's evidence command at the shard runs, or to compare against the counts run-all already reports. (root/scripts/quality/test/evidence-proof-split.test.mjs:31) | minor | แก้แล้วในรอบ 4 | claude-opus |
| 4 | M1: `text.split("\n").length <= 1000` counts one line too many for any file that ends with a newline, which both contract files do. A file at exactly the 1000-line ceiling therefore counts as 1001 and fails the test, while the file-size lane would accept it. The assertion also has no message, so a failure does not say which file went over. Count lines with `text.trimEnd().split("\n").length`, or count newline characters, and name the file in the assertion message. (root/scripts/quality/test/evidence-proof-split.test.mjs:22) | minor | ยังเปิดอยู่ | claude-opus |
