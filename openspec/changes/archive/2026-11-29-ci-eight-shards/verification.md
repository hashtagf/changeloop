# ผลการพิสูจน์

ผ่านครบทั้ง 4 ด่าน · มี AI review ตรวจแล้ว

## ผลแต่ละด่าน

| ด่านตรวจ | ผล | สิ่งที่ตรวจเห็น | เวลา |
|---|---|---|---|
| จำนวนเทสต์ที่พบ (`discovery`) | ผ่าน | 3 discovered; minimum 1 | 7.4 s |
| AI review (`review`) | ผ่าน | The delta adds one test that reads the shipped durations table. It checks that the first row is 298 and "benchmark workload oracles", that suite names are uniq… | 0.0 s |
| ตรวจคุณภาพโค้ด (`static-analysis`) | ผ่าน | consumer quality reduced; lanes 28; failed 0; unavailable 0; reduced assurance 5; exit 0; 70428ms; readiness observed | 70.4 s |
| เทสต์ของโปรเจกต์ (`test`) | ผ่าน | exit 0; 7373ms; readiness observed; reused Build task check T001 (same command, cwd, environment, content); critical cases not declared | 7.4 s |

## Advisory

- deployment: policy-inferred-unwired

## Review

ดู ภาคผนวก: ผล review ใน proposal.md

## บันทึกทางเทคนิค

สรุป proof run ที่ Land ยอมรับ receipt ตัวจริงอยู่ใน proof store ของเครื่อง SHA-256 ใช้ระบุแต่ละตัว

| Proof run | สถานะ | Workspace hash | Contract fingerprint |
|---|---|---|---|
| `proof-1795970070909` | pass | 1117128fd3aff5c911683ebcceeb5404d76cd894a72335512caff4c8b2fff7b0 | 5b110f6ebf0a6b48f24059a334cb4afd489ace5cd158762f57e667e643650888 |

### Provider

| Provider | Claim | สถานะ | ผลที่สังเกต | คำสั่ง | เวลา | SHA-256 ของ receipt |
|---|---|---|---|---|---|---|
| discovery | eight-shards-list-shard-1-8, eight-shards-matrix | pass | 3 discovered; minimum 1 | sh -c sh .claude/tests/harness/run-run-all-selection-tests.sh && node --test scripts/quality/test/suite-durations.test.mjs | 7.4 s | 1e0d5bff1806a138032f857eab38d5e033cfba02cd2bfbfaf83d8965ef164a47 |
| review | eight-shards-list-shard-1-8, eight-shards-matrix | pass | The delta adds one test that reads the shipped durations table. It checks that the first row is 298 and "benchmark workload oracles", that suite names are unique, and that every duration is an integer. DURATIONS_FILE is already exported from suite-durations.mjs, and the file's first row matches the test. No defects attributable to the delta. I did not inspect the contract-artifact changes beyond the packet, and I did not run the tests. The test pins the first row to one CI refresh, so the next refresh will need it updated. That is minor and matches the test's own comment. | — | 0.0 s | 4f2d731a918ebaf6bd1f10377c74506a9d5c3260a220a488ea2549a1ed680ba9 |
| static-analysis | eight-shards-list-shard-1-8, eight-shards-matrix | pass | consumer quality reduced; lanes 28; failed 0; unavailable 0; reduced assurance 5; exit 0; 70428ms; readiness observed | node .claude/harness/foundation.mjs quality-run --enforce | 70.4 s | eeeebd58ea49066d774fc11821c4224126389611e0706973c93390e3e59217a7 |
| test | eight-shards-list-shard-1-8, eight-shards-matrix | pass | exit 0; 7373ms; readiness observed; reused Build task check T001 (same command, cwd, environment, content); critical cases not declared | sh -c sh .claude/tests/harness/run-run-all-selection-tests.sh && node --test scripts/quality/test/suite-durations.test.mjs | 7.4 s | bc84fbace0bb4fcd08df7be79cefcb15f92a3f7959321d42f6b65f472f92d231 |
