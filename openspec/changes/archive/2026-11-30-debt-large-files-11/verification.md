# ผลการพิสูจน์

ผ่านครบทั้ง 4 ด่าน · มี AI review ตรวจแล้ว

## ผลแต่ละด่าน

| ด่านตรวจ | ผล | สิ่งที่ตรวจเห็น | เวลา |
|---|---|---|---|
| จำนวนเทสต์ที่พบ (`discovery`) | ผ่าน | 2 discovered; minimum 1 | 133.4 s |
| AI review (`review`) | ผ่าน | The split works. Lines 967–1314 of the landed run-installer-tests.sh moved line for line into run-installer-host-tests.sh, which is 363 lines and runs on its o… | 0.0 s |
| ตรวจคุณภาพโค้ด (`static-analysis`) | ผ่าน | consumer quality reduced; lanes 28; failed 0; unavailable 0; reduced assurance 5; exit 0; 161987ms; readiness observed | 162.0 s |
| เทสต์ของโปรเจกต์ (`test`) | ผ่าน | exit 0; 133379ms; readiness observed; critical cases not declared | 133.4 s |

## สิ่งที่ reviewer ฝากไว้ (ยังไม่ได้ทำ ต้องตัดสินใจใน change ใหม่)

- **run-all --shard or pool balancing for the 'installer smoke' row now takes about twice as long under one label** — suite-durations.tsv orders rows by label; the row's duration roughly doubles because it now runs both files, and the agreement says nothing about shard balance.
- **run-installer-host-tests.sh run directly from a different cwd or through a symlink** — The spec says the file must run on its own; HERE/ROOT come from dirname $0, but no test runs it outside REPO_ROOT.

## Advisory

ไม่มี

## Review

ดู ภาคผนวก: ผล review ใน proposal.md

## บันทึกทางเทคนิค

สรุป proof run ที่ Land ยอมรับ receipt ตัวจริงอยู่ใน proof store ของเครื่อง SHA-256 ใช้ระบุแต่ละตัว

| Proof run | สถานะ | Workspace hash | Contract fingerprint |
|---|---|---|---|
| `proof-1796029948670` | pass | 6610561bb6daa6c7a91bb4296b5d4c8eab5c90666a999aa6eb4d4c797c4d6d09 | 2dfc6404bfbb536ee2449d7204428bec6edcb32a880ca2cea730a5e3c7660986 |

### Provider

| Provider | Claim | สถานะ | ผลที่สังเกต | คำสั่ง | เวลา | SHA-256 ของ receipt |
|---|---|---|---|---|---|---|
| discovery | split-installer-tests-1, split-installer-tests-file-size | pass | 2 discovered; minimum 1 | sh -c node --test scripts/quality/test/installer-split.test.mjs | 133.4 s | 885c7ed1ececac90ecccf93167b0d9c261409dd958af4fd4f873224c6a24a31f |
| review | split-installer-tests-1, split-installer-tests-file-size | pass | The split works. Lines 967–1314 of the landed run-installer-tests.sh moved line for line into run-installer-host-tests.sh, which is 363 lines and runs on its own. That file has its own HERE/ROOT/assert.sh/TMP/trap setup, re-derives SHIPPED_ALLOW/SHIPPED_DENY, and ends with finish. The original file has no export or PATH setup that the moved part needed. run-installer-tests.sh now ends at line 971 with finish "installer". The 'installer smoke' row in run-all.sh runs both files, and the test checks that exact row. installer-split.test.mjs runs both files, counts lines starting with PASS and FAIL (assert.sh prints 'PASS: ' and 'FAIL: '; the finish summary does not start with PASS, so it isn't counted), and checks 0 FAIL and 436 PASS in total. The file-size baseline no longer lists either installer file. The duplication baseline's installer entries for the moved code are re-pointed at host-tests.sh using a consistent −953 line offset. Only minor problems remain: the README row for run-installer-tests.sh still says it covers the Cursor adapter, and the new test hard-codes 436, a total that depends on the length of the deny list. | — | 0.0 s | 6ede92e224a44e9bbc37cb12e4b716eb21da234fcd55472774df4be2ec820370 |
| static-analysis | split-installer-tests-1, split-installer-tests-file-size | pass | consumer quality reduced; lanes 28; failed 0; unavailable 0; reduced assurance 5; exit 0; 161987ms; readiness observed | node .claude/harness/foundation.mjs quality-run --enforce | 162.0 s | 24eafb38b2ec0869a1b3236dd572c677f265748e85e318e94900989b05b6c837 |
| test | split-installer-tests-1, split-installer-tests-file-size | pass | exit 0; 133379ms; readiness observed; critical cases not declared | sh -c node --test scripts/quality/test/installer-split.test.mjs | 133.4 s | 2c7c798a64d058c28b01959caf05adbf8fdb4554914f38bf88b5433c788991aa |
