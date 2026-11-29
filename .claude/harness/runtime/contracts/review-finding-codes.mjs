// The fixed categories a review finding names (a contract shared by the
// reviewer schema, the attempt record, and the lessons count), so `cloop lessons` can count
// one kind of mistake across changes. Free-form codes would never repeat;
// a finding outside these is `other` until a category is added.
export const REVIEW_FINDING_CODES = Object.freeze([
  "missing-failure-path", "silent-pass", "test-cannot-fail", "scope-drift", "contract-drift", "docs-drift",
  "boundary-violation", "security", "data-integrity", "concurrency", "performance", "other"
]);

// The `code` field a recorded finding keeps: a listed code, else no key, so
// an uncoded finding keeps its prior digest. The review attempt and the
// receipt both record findings through this, so their digests always agree.
export function findingCodeField(value) {
  return typeof value === "string" && REVIEW_FINDING_CODES.includes(value) ? { code: value } : {};
}

// One line per category for the reviewer instructions.
export const REVIEW_FINDING_CODE_GUIDE = Object.freeze({
  "missing-failure-path": "an error, empty, boundary, or recovery path is not handled or not tested",
  "silent-pass": "a check that did not run, read nothing, or failed is reported as met, clean, or zero",
  "test-cannot-fail": "a test asserts something always true, or would pass without the change",
  "scope-drift": "the diff goes beyond, or falls short of, the agreed requirements",
  "contract-drift": "a published shape, schema, protocol, or API changes incompatibly",
  "docs-drift": "documentation, translations, or comments disagree with the behavior",
  "boundary-violation": "code crosses a module, domain, or layer boundary it should not",
  security: "a secret, permission, injection, or trust-boundary problem",
  "data-integrity": "stored or recorded data can be lost, corrupted, or misread",
  concurrency: "an ordering, race, or lock problem",
  performance: "work grows with input or time where it should not",
  other: "none of the above"
});
