# Tasks

> This is the sole implementation ledger.

- [x] **T001** แบ่งตามเวลา [key:balance] [kind:implementation] [paths:.claude/tests/run-all.sh,.claude/tests/suite-durations.tsv,scripts/quality/suite-durations.mjs,scripts/quality/test/suite-durations.test.mjs,.claude/tests/harness/run-run-all-selection-tests.sh,.claude/tests/README.md,CHANGELOG.md,.claude/tests/bench/tests/openspec-native-runner.test.mjs] [claims:measured-shards-list-shard-1-4,measured-shards-4-shard,measured-shards-shard,measured-shards-4] — verify: `node --test scripts/quality/test/suite-durations.test.mjs && sh .claude/tests/harness/run-run-all-selection-tests.sh`
- [x] **T002** cross-cutting edits select the default gate [key:cross-cutting] [kind:implementation] [paths:.claude/tests/affected-suite-selector.mjs,.claude/tests/harness/affected-suite-selector.test.mjs,.claude/tests/run-all.sh,CHANGELOG.md] [claims:cross-cutting-default-gate-run-all-affected-list,cross-cutting-default-gate-run-all-affected-list-2] — verify: `node --test .claude/tests/harness/affected-suite-selector.test.mjs`
