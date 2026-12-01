# Tasks

> This is the sole implementation ledger.

- [x] **T001** affected เลือก test ที่อ่านไฟล์เป็นข้อความ [key:selector] [kind:implementation] [paths:.claude/tests/affected-suite-selector.mjs,.claude/tests/harness/affected-suite-selector.test.mjs,CHANGELOG.md] [claims:text-refs-delivery-wiring-mjs,text-refs-delivery-wiring-mjs-2,text-refs-suite] — verify: `node --test .claude/tests/harness/affected-suite-selector.test.mjs`
- [x] **T002** Pi bash ได้ PI_SESSION_FILE [key:pi-env] [kind:implementation] [paths:.claude/harness/adapters/pi-extension.mjs,.claude/harness/tests/pi-extension.test.mjs,CHANGELOG.md] [claims:pi-session-env-bash,pi-session-env-bash-2] — verify: `FOUNDATION_UPDATE_CHECK=0 node --test .claude/harness/tests/pi-extension.test.mjs`
