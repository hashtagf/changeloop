# Change: ชั้น Static ครอบ formatting, secret, dependency, security, contract

- **Change:** `static-layer-strength` · **Lane:** standard (impact or coupling above the rapid limit)
- **Review:** high tier · **Owner:** unassigned · **Created:** 2026-11-28

## สรุป

ชั้น Static ของ quality readiness จะตรวจ formatting, secret ที่หลุด, dependency ที่มีช่องโหว่, security pattern และ API ที่เปลี่ยนจน client พัง ตาม Engineering Playbook

## เหตุผล

[Data] ตอนนี้ชั้น Static มีแค่ lint, type, คอมเมนต์แก้ขัด และ a11y lint; ไม่มี lane ใดใน runtime ตรวจ secret, ช่องโหว่ dependency หรือ security scan ผู้ใช้สั่งให้ยกระดับทุกชั้นต่อจนเสร็จ

## User story

- **P1** ในฐานะ ผู้ดูแลโปรเจกต์ ฉันต้องการ รู้ว่า secret หรือ dependency ที่มีช่องโหว่หลุดเข้ามาหรือไม่ เพื่อ ไม่ต้องพึ่งคนตรวจ Requirement: secret-scan, dependency-vulnerabilities.
- **P2** ในฐานะ coding agent ฉันต้องการ เห็น security finding, formatting และ API ที่พังเป็น lane เดียวกับ lint เพื่อ แก้เองก่อนส่งงาน Requirement: security-scan, formatting, api-compatibility, static-readiness.

## เกณฑ์ความสำเร็จ

- แต่ละ adapter มีเทสต์จาก report ตัวอย่างจริงของเครื่องมือ
- secret-scan ในตัวจับ AWS key, private key, GitHub token และไม่จับ placeholder หรือไฟล์เทสต์ fixture
- readiness ชั้น Static แสดงแถวใหม่ทั้งหมดใน repo นี้ และ repo นี้เปิด secret-scan พร้อม baseline

## ขอบเขต

- **อยู่ในขอบเขต (`static-quality`):** lane ใหม่: formatting, secret-scan, dependency-vulnerabilities, security-scan, api-compatibility; adapter ของเครื่องมือภาษาหลัก; discovery เสนอ lane จากเครื่องมือที่ติดตั้งอยู่; readiness ชั้น Static เพิ่มแถว
- **นอกขอบเขต:** สิ่งที่ไม่ทำ (Non-goals) ด้านล่าง

## Non-goals

- ไม่ติดตั้งเครื่องมือภายนอกให้
- ไม่รัน scan ที่ต้องใช้เครือข่ายในเทสต์
- ไม่แก้ชั้น Verification, Prose, Review

## ผลกระทบและความเสี่ยง

ความเสี่ยงปานกลาง: แตะส่วนที่ฟีเจอร์อื่นใช้ร่วม จึงต้องตรวจส่วนนั้นด้วย

- **Impact:** medium
- **Coupling:** coupled
- **Affected surfaces:** code
- **Security triggers:** none detected

## การสื่อสาร การดูแลหลังปล่อย และ release note

### Release note

ชั้น Static ของ quality readiness เพิ่ม lane formatting, secret-scan (ในตัว), dependency-vulnerabilities, security-scan และ api-compatibility พร้อม adapter ของเครื่องมือที่นิยม

## รายละเอียดทางเทคนิค

ส่วนนี้สำหรับนักพัฒนาและผู้รีวิว: ไฟล์ที่แตะ, การวิเคราะห์ทางเทคนิค, เกณฑ์ผ่าน และนิยามของงานเสร็จ

### ไฟล์และ repository

- **นอกขอบเขต:** การแก้นอกไฟล์ `.claude/harness/runtime/quality/secret-scan.mjs`, `.claude/harness/runtime/quality/findings-ratchet.mjs`, `.claude/harness/tests/secret-scan.test.mjs`, `.claude/harness/runtime/quality/static-adapters.mjs`, `.claude/harness/tests/static-adapters.test.mjs`, `.claude/harness/runtime/quality/pyramid-readiness.mjs`, … +22 more

## เกณฑ์ผ่าน

Task: `tasks.md`; scenario: ใน specs

| Requirement | Scenario | ชนิด | Task | Check | Decision |
|---|---|---|---|---|---|
| secret-scan | ผล gitleaks | success | T001, T004 | test: `.claude/harness/tests/secret-scan.test.mjs`, `scripts/quality/test/repository-findings.test.mjs`, `.claude/tests/run-all.sh`, `.claude/tests/harness/test-registration.test.mjs`, `.claude/tests/harness/test-readme-coverage.test.mjs` | — |
|  | placeholder | boundary | T001, T004 |  |  |
|  | AWS key ในโค้ด | failure | T001, T004 |  |  |
| dependency-vulnerabilities | ไม่มีช่องโหว่ | success | T002 | test: `.claude/harness/tests/static-adapters.test.mjs` | — |
|  | npm audit | failure | T002 |  |  |
|  | govulncheck | failure | T002 |  |  |
| security-scan | semgrep | failure | T002 | test: `.claude/harness/tests/static-adapters.test.mjs` | — |
|  | bandit | failure | T002 |  |  |
| formatting | prettier | failure | T002 | test: `.claude/harness/tests/static-adapters.test.mjs` | — |
|  | ruff format | failure | T002 |  |  |
| api-compatibility | ลบ endpoint | failure | T002 | test: `.claude/harness/tests/static-adapters.test.mjs` | — |
| static-readiness | ไม่มีสัญญา API | boundary | T003, T004 | test: `.claude/harness/tests/static-readiness.test.mjs`, `.claude/harness/tests/pyramid-readiness.test.mjs`, `.claude/harness/tests/repository-onboarding.test.mjs`, `.claude/harness/tests/codebase-golden.test.mjs`, `scripts/quality/test/repository-findings.test.mjs`, `.claude/tests/run-all.sh`, `.claude/tests/harness/test-registration.test.mjs`, `.claude/tests/harness/test-readme-coverage.test.mjs` | — |
|  | ไม่มี lane secret | failure | T003, T004 |  |  |
|  | secret ค้างใน baseline | failure | T003, T004 |  |  |

## นิยามของงานเสร็จ

- Fresh evidence for every claim (14).
- Changed tests fail on the original code.
- Review: risk-tiered AI review (high tier, configured model).
- Land archives it; Land never commits.
- Success: the Success criteria above hold.

## ภาคผนวก: ความครอบคลุมของการสำรวจ

| Dimension | Status | Requirements | Sources | Rationale |
|---|---|---|---|---|
| current-behavior | covered | static-readiness |  |  |
| compatibility | covered | static-readiness |  |  |
| non-goals | covered | static-readiness |  |  |
| input-boundary | covered | secret-scan, dependency-vulnerabilities |  |  |

## ภาคผนวก: ข้อมูลที่ harness สร้าง

- **Failure matrix:** read from the failure scenarios (10); recovery is "No separate step; the outcome is the handling" where unstated.
- **Evidence capabilities:** defaulted to `test` (`static-analysis` for docs/chore) for secret-scan, dependency-vulnerabilities, security-scan, formatting, api-compatibility, static-readiness.

## ภาคผนวก: ผล review

| รอบ | ข้อค้นพบ | ความรุนแรง | การแก้ไข | ผู้ review |
|---|---|---|---|---|
| 1 | F1-format-lane-masks-missing-tool: The formatting lane can report clean when the formatter never ran. Discovery wraps the prettier command (`npx --no-install prettier . --list-different`, line 256) and the ruff command (`python -m ruff format --check .`, line 259) in reportExit(..., [1]), so exit 1 becomes exit 0. Exit 1 is not only the formatter saying it found files. `npx --no-install` exits 1 when prettier is declared in package.json but node_modules is not installed. Python exits 1 with 'No module named ruff' when ruff is declared in pyproject but not installed. In both cases stdout is empty, and parseFormatList('') returns [] with no error (static-adapters.mjs:102). The lane then ratchets with zero findings, and formatting-clear shows met for a project no formatter ever read. This breaks the module's own rule that an empty or malformed report is an error. The same wrapper does not cause this for the JSON adapters, because their parsers throw on empty stdout. Failure scenario: a fresh CI checkout without node_modules, or a Python venv without ruff, gets a green formatting row. Fix: a formatter-listing lane needs a positive signal that the tool ran. Options: match the tool's own exit-1 output before mapping it, check that the tool resolves first, or treat empty output plus a non-zero exit as an error. (root/.claude/harness/runtime/quality/quality-discovery.mjs:256) | major | ยืนยันการแก้ในรอบ 3 | claude-opus |
| 1 | F2-api-contract-detection-too-narrow: apiContractPresent only treats 8 exact paths as an OpenAPI contract: openapi.{yaml,yml,json}, swagger.{yaml,json}, api/openapi.yaml, docs/openapi.yaml and spec/openapi.yaml. Common layouts are missed, for example api/openapi.yml, api/openapi.json, openapi/openapi.yaml, docs/api/openapi.yaml, or a versioned spec such as openapi/v1.yaml. For those repositories it returns false, and exemptions() marks api-compatibility not-applicable. The lane and clear rows check notApplicable before anything else (lane()/clear() in pyramid-readiness.mjs), so the row reads not-applicable even when the project has configured and ratchets an api-compatibility lane. The requirement says the row is not-applicable only when there is no OpenAPI file and no domain contract. A repository that has a spec is told the lane does not apply, and that hides the gap. A second case: for a non-root repository, readProjectFeatureMap(repository.path) cannot see domain contracts declared in the project-wide map at the control root. Fix: search for OpenAPI documents by content or glob (for example a top-level `openapi:` or `swagger:` key) instead of a fixed list, and never mark the row not-applicable while an api-compatibility lane is configured. Add a test for a spec at a non-listed path. (root/.claude/harness/runtime/composition/pyramid-readiness-command.mjs:74) | major | ยืนยันการแก้ในรอบ 2 | claude-opus |
| 1 | F3-govulncheck-dedupe-keeps-first-level: parseGovulncheckJson does not do what its comment says. The comment says a finding with a call trace is reachable, but the code never checks reachability: any `finding` with an osv counts. Duplicates are removed by osv plus module, keeping the first one seen. govulncheck streams the module-level finding (no position) before the package and symbol findings for the same OSV. So with real output, the kept row usually has path go.mod and no line, and the call-site position is dropped. Vulnerabilities that are imported but never called are also reported. The test passes the symbol-level finding first, so it does not exercise the real order. (root/.claude/harness/runtime/quality/static-adapters.mjs:59) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F4-gitleaks-empty-is-clean: parseGitleaksJson parses `source \|\| "[]"`, so empty stdout becomes zero leaks. The other static adapters treat an empty report as an error. A misconfigured gitleaks command that prints its report somewhere else, for example with --report-path pointing to a file, would read as a clean secret scan. (root/.claude/harness/runtime/quality/secret-scan.mjs:75) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F5-format-list-drops-extensionless-paths: parseFormatList silently drops two kinds of lines: paths without an extension, because of /\.[A-Za-z0-9]+$/, and paths containing whitespace. A formatter that reports such a file produces no finding for it, so the lane under-reports without saying so. (root/.claude/harness/runtime/quality/static-adapters.mjs:106) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 1 | F6-secret-scan-dead-extensions: SCANNED lists ".env", but sourceFiles matches on extname(entry.name), and extname('.env') is ''. A committed .env file is therefore never scanned, so that entry does nothing. Key files such as .pem, .key and id_rsa are not in the list either, so a private-key block (a pattern the spec names) in those files is missed. Lines longer than 2000 characters are also skipped without any report. (root/.claude/harness/runtime/quality/secret-scan.mjs:12) | minor | แก้แล้วในรอบ 2 | claude-opus |
| 2 | F1-format-lane-masks-missing-tool: The repair did not fix the failure F1 described. `listing()` is `${command}; status=$?; case $status in 0\|1) echo "foundation-format-done"; exit 0;; esac; exit $status`. It prints the marker on exit 1, but exit 1 is exactly what a missing tool returns. `npx --no-install prettier . --list-different` exits 1 when prettier is declared but node_modules is not installed. `python -X pycache_prefix=... -m ruff format --check .` exits 1 with 'No module named ruff' when ruff is declared but not installed. Both write their error to stderr only. quality-runtime.mjs passes `result.stdout` to the adapter, so inputs.report is just the marker line. parseFormatList then sees `marked === true`, filters the marker out, and returns []. The comment at lines 251-253 says a missing tool prints no marker, which is false for these cases. Failure scenario: a fresh CI checkout without node_modules, or a Python venv without ruff, gets a ratcheted formatting lane with zero findings and a met formatting-clear row. The gofmt branch is fine: it uses `&&`, and a missing gofmt exits 127. Fix: on exit 1, print the marker only when the formatter actually listed something. For example, capture stdout (`out=$(cmd); status=$?; printf '%s\n' "$out"`), print the marker on status 0, and on status 1 only when `$out` is non-empty. Otherwise exit non-zero so parseFormatList throws. Add a regression test that runs the drafted command with the tool missing, for example a stub on PATH or a nonexistent module, and asserts the lane errors. Asserting the command string is not enough. (root/.claude/harness/runtime/quality/quality-discovery.mjs:254) | major | ยืนยันการแก้ในรอบ 3 | claude-opus |
| 2 | F7-api-contract-scan-bounds: The OpenAPI content scan has bounds and false positives. It reads only the first 2000 YAML/JSON files, in readdir order, so a repository with many locale or fixture JSON files can miss its spec. It reads only the first 400 characters, so a YAML spec behind a long license comment is missed, and so is a JSON spec whose first key is not `openapi`. The YAML regex uses the `m` flag, so any indented `openapi:` key near the top of an unrelated YAML file marks the row applicable. None of these leave the scoped claim false for the common layouts, which are now tested. (root/.claude/harness/runtime/composition/pyramid-readiness-command.mjs:80) | minor | แก้แล้วในรอบ 3 | claude-opus |
| 3 | F8-prettier-probe-not-executed: The missing-tool regression runs only the ruff form of `listing()`. For prettier it only checks the command string against a regex (`^npx --no-install prettier --version >/dev/null 2>&1 \\|\\| \{`). No test runs it with an `npx` stub on PATH that exits 1. The wrapper code is shared, so the behavior holds today. But if someone later changes only the prettier probe arguments, for example drops `--no-install`, no test would catch it. (root/.claude/harness/tests/static-readiness.test.mjs:74) | minor | ยังเปิดอยู่ | claude-opus |
| 3 | F9-json-openapi-window: The JSON pre-check looks for `"openapi"`/`"swagger"` only in the first 8192 characters. A JSON spec whose top-level `openapi` key is serialized after a large `components` or `paths` block is missed. That happens with alphabetically sorted generators, where `components` comes before `openapi`. Such a repository is then marked api-compatibility not-applicable. The common layouts are tested and still work. (root/.claude/harness/runtime/composition/pyramid-readiness-command.mjs:87) | minor | ยังเปิดอยู่ | claude-opus |
