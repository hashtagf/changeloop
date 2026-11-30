# ผลการพิสูจน์

ผ่านครบทั้ง 4 ด่าน · มี AI review ตรวจแล้ว

## ผลแต่ละด่าน

| ด่านตรวจ | ผล | สิ่งที่ตรวจเห็น | เวลา |
|---|---|---|---|
| จำนวนเทสต์ที่พบ (`discovery`) | ผ่าน | 4 discovered; minimum 1 | 1.6 s |
| AI review (`review`) | ผ่าน | I found no defect that leaves a claim false. Reuse is gated on all of these: a change is active, the run is not `--full`, `reuse` is not false, the lane has `p… | 0.0 s |
| ตรวจคุณภาพโค้ด (`static-analysis`) | ผ่าน | consumer quality reduced; lanes 28; failed 0; unavailable 0; reduced assurance 5; exit 0; 40065ms; readiness observed | 40.1 s |
| เทสต์ของโปรเจกต์ (`test`) | ผ่าน | exit 0; 1635ms; readiness observed; critical cases not declared | 1.6 s |

## สิ่งที่ reviewer ฝากไว้ (ยังไม่ได้ทำ ต้องตัดสินใจใน change ใหม่)

- **Protocol, built-in adapter, or reduced-assurance lanes that declare paths** — The requirement says any lane that declares `paths` and passed with the same digest is reused. The code reuses only exit-code `command` lanes whose earlier pass had full assurance, and CONSUMER-QUALITY.md documents that limit. The spec does not name it.
- **A pass that was recorded as flaky (first run failed, rerun passed)** — Such a pass is reused like any other. The agreement does not say whether an unstable lane should be rerun.
- **Lane reads files outside its declared `paths`, or depends on `FOUNDATION_QUALITY_CHANGED_FILES`** — The digest covers only files matching `paths` plus the key, command, affected command, cwd and config. The docs tell users to list extra files or set `reuse: false`. The agreement does not cover env, toolchain-version or changed-file-list inputs.
- **`reuse` set to a non-boolean value (for example the string "false")** — Only a literal `false` disables reuse, and the config policy does not validate the key.

## Advisory

ไม่มี

## Review

ดู ภาคผนวก: ผล review ใน proposal.md

## บันทึกทางเทคนิค

สรุป proof run ที่ Land ยอมรับ receipt ตัวจริงอยู่ใน proof store ของเครื่อง SHA-256 ใช้ระบุแต่ละตัว

| Proof run | สถานะ | Workspace hash | Contract fingerprint |
|---|---|---|---|
| `proof-1796007051298` | pass | d4de71ce2be13ae8032b2b3b78e2296653a73bb8fd06c194ee0438691f7a425e | e8832b9eaffb072f64da91655bf7cb2f8471011156c0ce2dfc6a53593c2aef50 |

### Provider

| Provider | Claim | สถานะ | ผลที่สังเกต | คำสั่ง | เวลา | SHA-256 ของ receipt |
|---|---|---|---|---|---|---|
| discovery | lane-reuse-quality-run-change, lane-reuse-quality-run-change-2, lane-reuse-limits-quality-run-change, lane-reuse-limits-quality-run-change-full, lane-reuse-limits-quality-run-change-2, lane-reuse-limits-quality-run-change-3 | pass | 4 discovered; minimum 1 | sh -c node --test .claude/harness/tests/lane-reuse.test.mjs | 1.6 s | 4d617b6e21e2031fbda23da5697fea0acbc222e8ac8a03e579a57cbc55c22384 |
| review | lane-reuse-quality-run-change, lane-reuse-quality-run-change-2, lane-reuse-limits-quality-run-change, lane-reuse-limits-quality-run-change-full, lane-reuse-limits-quality-run-change-2, lane-reuse-limits-quality-run-change-3 | pass | I found no defect that leaves a claim false. Reuse is gated on all of these: a change is active, the run is not `--full`, `reuse` is not false, the lane has `paths`, it is an exit-code `command` lane, the latest status is a `pass` with `full` assurance from the same change, and the input digest matches. A failure, another change, `--full`, no `paths`, reuse off, or an uncomputable digest all fall through to a real run. Status files written before this change have no `inputDigest`, `change` or `assurance`, so they are never reused. The `reused` assurance string does not start with "reduced", so `aggregateQualityLanes` does not downgrade the summary. It is also counted as compensating evidence. One minor test weakness, listed below. I did not run the tests; the packet carried no test evidence. | — | 0.0 s | f8a6ff67af41ed7370be2fab8a7e0c448ab798e5d427993831dc75edce9bbb12 |
| static-analysis | lane-reuse-quality-run-change, lane-reuse-quality-run-change-2, lane-reuse-limits-quality-run-change, lane-reuse-limits-quality-run-change-full, lane-reuse-limits-quality-run-change-2, lane-reuse-limits-quality-run-change-3 | pass | consumer quality reduced; lanes 28; failed 0; unavailable 0; reduced assurance 5; exit 0; 40065ms; readiness observed | node .claude/harness/foundation.mjs quality-run --enforce | 40.1 s | fe62ea8e3d8cd17c4197381e2c4445a5c4fc64412ac2f111458ce227ba276b80 |
| test | lane-reuse-quality-run-change, lane-reuse-quality-run-change-2, lane-reuse-limits-quality-run-change, lane-reuse-limits-quality-run-change-full, lane-reuse-limits-quality-run-change-2, lane-reuse-limits-quality-run-change-3 | pass | exit 0; 1635ms; readiness observed; critical cases not declared | sh -c node --test .claude/harness/tests/lane-reuse.test.mjs | 1.6 s | 4697a7f1952bdb31af470f4d6642ddb41b0c30c04aa9615097cf8e071777c5ce |
