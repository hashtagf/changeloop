# ผลการพิสูจน์

ผ่านครบทั้ง 4 ด่าน · มี AI review ตรวจแล้ว

## ผลแต่ละด่าน

| ด่านตรวจ | ผล | สิ่งที่ตรวจเห็น | เวลา |
|---|---|---|---|
| จำนวนเทสต์ที่พบ (`discovery`) | ผ่าน | 11 discovered; minimum 1 | 4.3 s |
| AI review (`review`) | ผ่าน | The diff matches the agreement and I found no defects in the changed hunks. I reviewed only the supplied hunks and did not run any tests. 'harness reliability … | 0.0 s |
| ตรวจคุณภาพโค้ด (`static-analysis`) | ผ่าน | consumer quality reduced; lanes 28; failed 0; unavailable 0; reduced assurance 5; exit 0; 45217ms; readiness observed | 45.2 s |
| เทสต์ของโปรเจกต์ (`test`) | ผ่าน | exit 0; 4262ms; readiness observed; critical cases not declared | 4.3 s |

## Advisory

ไม่มี

## Review

ดู ภาคผนวก: ผล review ใน proposal.md

## บันทึกทางเทคนิค

สรุป proof run ที่ Land ยอมรับ receipt ตัวจริงอยู่ใน proof store ของเครื่อง SHA-256 ใช้ระบุแต่ละตัว

| Proof run | สถานะ | Workspace hash | Contract fingerprint |
|---|---|---|---|
| `proof-1796053234505` | pass | c6e0e2bb1ed6f4dfda7d79cb3f28357542f12384a515f7aa4121164c544a2256 | a0075e7f500f2b5e77712e239448c239446d0a2e5592d3e3ba2b5a57b002bd95 |

### Provider

| Provider | Claim | สถานะ | ผลที่สังเกต | คำสั่ง | เวลา | SHA-256 ของ receipt |
|---|---|---|---|---|---|---|
| discovery | reliability-timeout-harness-reliability-gaps, reliability-timeout-scratch-router | pass | 11 discovered; minimum 1 | sh -c node --test .claude/harness/tests/run-all-timeout.test.mjs | 4.3 s | 13835d64976790a2ee12c414d6e7172c45cb16613f7964c18d1bb96062bdb0e1 |
| review | reliability-timeout-harness-reliability-gaps, reliability-timeout-scratch-router | pass | The diff matches the agreement and I found no defects in the changed hunks. I reviewed only the supplied hunks and did not run any tests. 'harness reliability gaps' is added to the 600s case pattern in run-all.sh, and the timeout test now asserts 600 for that label, so it fails without the change. The default 300 branch is untouched. The changelog entry is accurate. | — | 0.0 s | e77ce5611989b54cb8dd574f5b0fae50e07e48c1e5a38c15d6ead8b9dbfc9f94 |
| static-analysis | reliability-timeout-harness-reliability-gaps, reliability-timeout-scratch-router | pass | consumer quality reduced; lanes 28; failed 0; unavailable 0; reduced assurance 5; exit 0; 45217ms; readiness observed | node .claude/harness/foundation.mjs quality-run --enforce | 45.2 s | e11219d8a15c9ad8ab22cf12756adc41599b019a4ab5bf236be0f081c3d1d804 |
| test | reliability-timeout-harness-reliability-gaps, reliability-timeout-scratch-router | pass | exit 0; 4262ms; readiness observed; critical cases not declared | sh -c node --test .claude/harness/tests/run-all-timeout.test.mjs | 4.3 s | 51bbd705997db700dcf943ba45a2dda361a8fd0e78112ddd53e720acf552c011 |
