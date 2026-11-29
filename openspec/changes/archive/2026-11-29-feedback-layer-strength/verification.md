# ผลการพิสูจน์

ผ่านครบทั้ง 4 ด่าน · มี AI review ตรวจแล้ว

## ผลแต่ละด่าน

| ด่านตรวจ | ผล | สิ่งที่ตรวจเห็น | เวลา |
|---|---|---|---|
| จำนวนเทสต์ที่พบ (`discovery`) | ผ่าน | 19 discovered; minimum 1 | 16.2 s |
| AI review (`review`) | ผ่าน | The repair closes F1. `lessonRows` in `feedback-readiness.mjs` now handles rows the way GitHub tables do. It strips the outer pipes only when they are present,… | 0.0 s |
| ตรวจคุณภาพโค้ด (`static-analysis`) | ผ่าน | consumer quality reduced; lanes 25; failed 0; unavailable 0; reduced assurance 5; exit 0; 153020ms; readiness observed | 153.0 s |
| เทสต์ของโปรเจกต์ (`test`) | ผ่าน | exit 0; 16152ms; readiness observed; critical cases not declared | 16.2 s |

## สิ่งที่ reviewer ฝากไว้ (ยังไม่ได้ทำ ต้องตัดสินใจใน change ใหม่)

- **A lesson cell with an escaped pipe (`\|`) moves the "Enforced by" cell one column over** — GitHub tables let a cell contain `\|`. `tableCells` splits on every pipe, so such a row reads the wrong column. The agreement does not say how escaped pipes should be treated.
- **A table header and separator with no data rows, followed by later prose that contains a pipe** — Before the first data row, blank lines are skipped. A later line with a pipe can then be counted as a lesson. The agreement covers only a missing lessons.md, not a lessons.md that exists but has an empty table.

## Advisory

- compatibility: policy-inferred-unwired

## Review

ดู ภาคผนวก: ผล review ใน proposal.md

## บันทึกทางเทคนิค

สรุป proof run ที่ Land ยอมรับ receipt ตัวจริงอยู่ใน proof store ของเครื่อง SHA-256 ใช้ระบุแต่ละตัว

| Proof run | สถานะ | Workspace hash | Contract fingerprint |
|---|---|---|---|
| `proof-1795893435188` | pass | 211c2e994ac4f77d681a90d5c7815fc768ba26c750c031ecb9753c2389b1672b | 308a3d974a2d222aa1c6f256969e124d4ed50d7f41caa11e418b6277d2a56851 |

### Provider

| Provider | Claim | สถานะ | ผลที่สังเกต | คำสั่ง | เวลา | SHA-256 ของ receipt |
|---|---|---|---|---|---|---|
| discovery | feedback-layer-readiness, feedback-layer-readiness-pretty, lesson-enforcement-readiness, lesson-enforcement-readiness-2, lesson-enforcement-readiness-3, repeat-mistakes-readiness, repeat-mistakes-readiness-2, repeat-mistakes-readiness-3 | pass | 19 discovered; minimum 1 | sh -c (node --test .claude/harness/tests/feedback-readiness.test.mjs .claude/harness/tests/pyramid-readiness.test.mjs .claude/harness/tests/repository-onboarding.test.mjs .claude/harness/tests/outcomes-lessons.test.mjs) && (node --test scripts/quality/test/scorecard.test.mjs .claude/tests/harness/test-registration.test.mjs .claude/tests/harness/test-readme-coverage.test.mjs .claude/tests/docs/feature-map.test.mjs) | 16.2 s | d0a906ee3a3c3939e8920acf6fee8fdda1bb652b0e1a0343412e3d3c415827bb |
| review | feedback-layer-readiness, feedback-layer-readiness-pretty, lesson-enforcement-readiness, lesson-enforcement-readiness-2, lesson-enforcement-readiness-3, repeat-mistakes-readiness, repeat-mistakes-readiness-2, repeat-mistakes-readiness-3 | pass | The repair closes F1. `lessonRows` in `feedback-readiness.mjs` now handles rows the way GitHub tables do. It strips the outer pipes only when they are present, skips separator rows, and fills a short row up to the header's width with empty cells. A row that has no "Enforced by" cell is therefore counted as a lesson and counted as unenforced. A new test in `feedback-readiness.test.mjs` writes a real `lessons.md` into a temporary project and runs the real `lessonEnforcementFacts` and `enforcementKind`. The file has one enforced row, one short row with outer pipes, and one row with no outer pipes. The test expects `{ lessons: 3, unenforced: 1 }` and an unmet row. I traced this path in the code but did not run the tests, because the session was read-only. Windows line endings, rows with extra cells, and rows with only a leading pipe are also parsed correctly.  The earlier minor findings are also fixed: - **F2:** `enforcementKind` moved together with its comment. - **F3:** a failed read now stays `undefined`, as does a file over 512 KB, so the row says "lessons not read". - **F4:** `REPEAT_MINIMUM_PER_HALF` is imported instead of copied. - **F5:** the English and Thai docs now list the lesson and incident rows under the feedback layer, and the two pages agree.  One new minor finding remains: the parser reads only the first table that has an "Enforced by" header, and it takes the last column as "Enforced by". Neither happens with the shipped one-table template. | — | 0.0 s | 56575e1550a7579e434da91712fc12cb1414d2abe71bcff5136e92bd21f9f40c |
| static-analysis | feedback-layer-readiness, feedback-layer-readiness-pretty, lesson-enforcement-readiness, lesson-enforcement-readiness-2, lesson-enforcement-readiness-3, repeat-mistakes-readiness, repeat-mistakes-readiness-2, repeat-mistakes-readiness-3 | pass | consumer quality reduced; lanes 25; failed 0; unavailable 0; reduced assurance 5; exit 0; 153020ms; readiness observed | node .claude/harness/foundation.mjs quality-run --enforce | 153.0 s | f77f8bca71cd2699f48014f468adcbd486b0966af372557807a046b6b7dcdd07 |
| test | feedback-layer-readiness, feedback-layer-readiness-pretty, lesson-enforcement-readiness, lesson-enforcement-readiness-2, lesson-enforcement-readiness-3, repeat-mistakes-readiness, repeat-mistakes-readiness-2, repeat-mistakes-readiness-3 | pass | exit 0; 16152ms; readiness observed; critical cases not declared | sh -c (node --test .claude/harness/tests/feedback-readiness.test.mjs .claude/harness/tests/pyramid-readiness.test.mjs .claude/harness/tests/repository-onboarding.test.mjs .claude/harness/tests/outcomes-lessons.test.mjs) && (node --test scripts/quality/test/scorecard.test.mjs .claude/tests/harness/test-registration.test.mjs .claude/tests/harness/test-readme-coverage.test.mjs .claude/tests/docs/feature-map.test.mjs) | 16.2 s | 0a7564d0757e5ca0d143008718b16b69beacb3dde7348628eaad5bc7eb97c44a |
