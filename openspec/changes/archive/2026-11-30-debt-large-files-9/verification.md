# ผลการพิสูจน์

ผ่านครบทั้ง 4 ด่าน · มี AI review ตรวจแล้ว

## ผลแต่ละด่าน

| ด่านตรวจ | ผล | สิ่งที่ตรวจเห็น | เวลา |
|---|---|---|---|
| จำนวนเทสต์ที่พบ (`discovery`) | ผ่าน | 4 discovered; minimum 1 | 15.2 s |
| AI review (`review`) | ผ่าน | Read-only delta review of the shard-c split; I ran no commands. I compared the move line by line with the landed base. `evidence-proof-c.sh` lines 9-336 match … | 0.0 s |
| ตรวจคุณภาพโค้ด (`static-analysis`) | ผ่าน | consumer quality reduced; lanes 28; failed 0; unavailable 0; reduced assurance 5; exit 0; 110655ms; readiness observed | 110.7 s |
| เทสต์ของโปรเจกต์ (`test`) | ผ่าน | exit 0; 15199ms; readiness observed; critical cases not declared | 15.2 s |

## สิ่งที่ reviewer ฝากไว้ (ยังไม่ได้ทำ ต้องตัดสินใจใน change ใหม่)

- **The aggregate `evidence-proof` and `evidence-proof-c` slices keep their total assertion count after the split, not only the three single shards.** — The spec counts assertions only for c-browser, c-telemetry and c-waive. The sourced-last check covers ordering in the aggregate runs, but nothing counts their assertions.

## Advisory

- compatibility: policy-inferred-unwired

## Review

ดู ภาคผนวก: ผล review ใน proposal.md

## บันทึกทางเทคนิค

สรุป proof run ที่ Land ยอมรับ receipt ตัวจริงอยู่ใน proof store ของเครื่อง SHA-256 ใช้ระบุแต่ละตัว

| Proof run | สถานะ | Workspace hash | Contract fingerprint |
|---|---|---|---|
| `proof-1796027989086` | pass | 8a403362e9550b949baf35f446bef5a6a3a8c267b6a8761b2f9feacab5b8e909 | 855d646f4cf9519cc5a7f105022facb5046f4601ccbfa6523e1bbcb6274fc54b |

### Provider

| Provider | Claim | สถานะ | ผลที่สังเกต | คำสั่ง | เวลา | SHA-256 ของ receipt |
|---|---|---|---|---|---|---|
| discovery | split-evidence-proof-evidence-proof-c-browser-c-telemetry-c-waiv, split-evidence-proof-file-size | pass | 4 discovered; minimum 1 | sh -c node --test scripts/quality/test/evidence-proof-split.test.mjs | 15.2 s | ed4f8812cff248dc9148f0cbbe3a1093bbe4d70fa71669e7cfff45e689a67297 |
| review | split-evidence-proof-evidence-proof-c-browser-c-telemetry-c-waiv, split-evidence-proof-file-size | pass | Read-only delta review of the shard-c split; I ran no commands. I compared the move line by line with the landed base. `evidence-proof-c.sh` lines 9-336 match `evidence-proof.sh` lines 870-1197 exactly. The browser, telemetry and waiver blocks, the `tiny_copy_policy_backup` restore, and the c-waive cleanup of the activeProofRun that the browser block leaves behind all move unchanged and in order. The new file starts with 8 header lines, so it is 336 lines long. `evidence-proof.sh` is now 871 lines and ends with `. "$HERE/contracts/evidence-proof-c.sh"`. Because that line is last, the aggregate `all`/`c` runs keep their order and shared state, since the c file sees the same `shard_selected`, helpers, `$TMP` and cwd. If `evidence-proof.sh` is run directly, it still re-runs itself through the harness runner (shard a2-recovery) before it reaches the source line. The new file's guard needs both `$TMP` and `shard_selected` to be present, so it refuses to run outside the parent file. The runner's `contracts/*.sh` direct-run loop now also checks `evidence-proof-c.sh`, which accounts for the test's `before + 1`. run-all.sh already runs c-browser, c-telemetry and c-waive as separate rows through the same entry. Only the main file's 1197-line entry was removed from the file-size baseline, and the manifest pins base commit f606c8dc. The README row and CHANGELOG entry match the behavior. The only test evidence on record is stale, from workspace 0b5d…. It shows c-telemetry failing because the caller's host-session token usage leaked into the counts (3448 vs 162). That is the R1 defect the previous round closed: the current test filters the same host variables run-all.sh unsets. I could not re-run it here, so the telemetry claim still needs fresh evidence from the current workspace. I found no new blocker or major defect. Previous minor findings D1 and D2 are on code that has not changed and still apply as advisories. | — | 0.0 s | d26ed552d7808ea3608dae524671c5458c6c85515b1fc4130b9550cec2098163 |
| static-analysis | split-evidence-proof-evidence-proof-c-browser-c-telemetry-c-waiv, split-evidence-proof-file-size | pass | consumer quality reduced; lanes 28; failed 0; unavailable 0; reduced assurance 5; exit 0; 110655ms; readiness observed | node .claude/harness/foundation.mjs quality-run --enforce | 110.7 s | c5b3a979bcacf5f26705aa6f762c86f1451261e6d44981afa000831ab6b3f3e0 |
| test | split-evidence-proof-evidence-proof-c-browser-c-telemetry-c-waiv, split-evidence-proof-file-size | pass | exit 0; 15199ms; readiness observed; critical cases not declared | sh -c node --test scripts/quality/test/evidence-proof-split.test.mjs | 15.2 s | 75b6bc811feef35f79ac8195002e0960de4a10d73d272bda5504f1450df49f32 |
