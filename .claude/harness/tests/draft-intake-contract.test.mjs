// The two causes of the recurring contract-invalid blocker are draft issues
// before compile: free prose under design.md Decisions beside typed
// decisions, and an added requirement whose name the canonical spec declares.
import assert from "node:assert/strict";
import test from "node:test";
import { loadDraftFolder } from "../runtime/workflow/draft/draft-folder.mjs";
import { normalizeSemanticDraft } from "../runtime/workflow/draft/semantic-draft.mjs";
import { tempProject } from "./fixtures/temp-project.mjs";

const change = (extra = {}) => ({ version: 5, language: "en", intent: "x", requirements: [], tasks: [], ...extra });
const decisions = [{ key: "scan", choice: "token scan", reason: "no parser dependency" }];
const issuesOf = (t, files) => loadDraftFolder(tempProject(t, files, "draft-intake")).issues;

test("free prose under Decisions beside typed decisions is a draft issue naming decisions[]", (t) => {
  for (const [heading, language] of [["Decisions", "en"], ["การตัดสินใจ", "th"]]) {
    const issues = issuesOf(t, { "change.json": change({ language, decisions }), "design.md": `## ${heading}\n\n- Use a token scan\n` });
    assert.ok(issues.some((issue) => /free prose beside change\.json decisions\[\]/.test(issue)), `${heading}: ${issues.join("; ")}`);
  }
});

test("prose Decisions without typed decisions, none, Decision ID blocks, or no section are accepted", (t) => {
  const accepted = (files) => !issuesOf(t, files).some((issue) => /free prose/.test(issue));
  assert.ok(accepted({ "change.json": change(), "design.md": "## Decisions\n\nChoose one refund API.\n" }));
  assert.ok(accepted({ "change.json": change({ decisions }), "design.md": "## Decisions\n\nnone\n" }));
  assert.ok(accepted({ "change.json": change({ decisions }), "design.md": "## Decisions\n\n- **Decision ID:** DEC-A\n  - **Status:** accepted\n" }));
  assert.ok(accepted({ "change.json": change({ decisions }), "design.md": "## Overview\n\nText.\n" }));
});

const slugify = (value) => String(value).toLowerCase().replace(/[^a-z0-9]+/g, "-");
const draft = (requirement) => ({ version: 4, intent: "x", requirements: [{ capability: "docs", description: "The system SHALL x",
  outcome: "x", scenarios: [{ name: "s", when: "w", then: "t" }], ...requirement }],
tasks: [{ key: "t", outcome: "x", covers: [requirement.key], paths: ["a/**"], verify: "node --test a.test.mjs" }] });
const canonical = "# docs\n\n## Requirements\n\n### Requirement: docs\nThe system SHALL keep docs.\n\n#### Scenario: s\n- **WHEN** w\n- **THEN** t\n";
const draftIssues = (requirement, spec = canonical) =>
  normalizeSemanticDraft(draft(requirement), slugify, { loadCanonicalSpec: (capability) => capability === "docs" ? spec : null }).issues;

test("an added requirement named like an existing canonical one asks for modified", () => {
  assert.ok(draftIssues({ key: "docs" }).some((issue) => /already declares; set operation 'modified'/.test(issue)),
    draftIssues({ key: "docs" }).join("; "));
});

test("a new name, or no canonical spec, raises nothing", () => {
  assert.ok(!draftIssues({ key: "docs-refresh" }).some((issue) => /already declares/.test(issue)));
  assert.ok(!draftIssues({ key: "docs" }, null).some((issue) => /already declares/.test(issue)));
});
