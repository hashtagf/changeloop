// Shared fixture for the semantic-draft test files.
import test from "node:test";

export const slugify = (value) => String(value).toLowerCase()
  .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// The four approval lines a medium or high draft owes when it is started or revised.
export const APPROVER_SCRATCH = {
  get: "Retries never double-charge", asIs: "A retry can record two payments",
  toBe: "A retry records at most one payment", ifFail: "The request stays retryable"
};

export function baseSemanticDraft(overrides = {}) {
  return {
    version: 4,
    intent: "Keep payment retries safe",
    impact: "medium",
    coupling: "coupled",
    requirements: [
      {
        key: "payment-retry",
        capability: "payment-control",
        operation: "added",
        scenarios: [
          { key: "success", kind: "success", name: "Retry succeeds", when: "a retry succeeds", then: "one payment is recorded" },
          { key: "timeout", kind: "failure", name: "Retry times out", when: "a retry times out", then: "the request remains retryable" }
        ],
        outcome: "record at most one payment"
      },
      {
        key: "audit-result",
        capability: "payment-observability",
        operation: "added",
        scenario: "A payment attempt completes",
        outcome: "An audit result is available"
      }
    ],
    tasks: [
      {
        key: "implement-retry",
        outcome: "Implement bounded retry handling",
        covers: ["payment-retry"],
        paths: ["src/payment/**"],
        verify: "npm test -- payment-retry"
      },
      {
        key: "record-audit",
        outcome: "Record the payment result",
        covers: ["audit-result"],
        dependsOn: ["implement-retry"],
        paths: ["src/audit/**"],
        verify: "npm test -- payment-audit"
      }
    ],
    evidence: {
      "payment-retry": { capabilities: ["test"] },
      "audit-result": { capabilities: ["test"] }
    },
    integrations: [{
      key: "payment-api",
      kind: "external-api",
      documentation: { source: "https://provider.example/api", version: "2026-08" },
      concerns: ["authentication", "timeout", "retry", "compatibility"],
      relatesTo: ["payment-retry"]
    }],
    ...overrides
  };
}

// v4 requires a short scenario title distinct from WHEN; the shared fixtures
// use the v3 shorthand, so name each shorthand case here.
export function namedScenarios(requirement) {
  if (typeof requirement?.scenario !== "string") return requirement;
  const { scenario, ...rest } = requirement;
  return { ...rest, scenarios: [{ name: `${requirement.key} case`, when: scenario,
    then: requirement.outcome || "the result is observable" }] };
}

// A standard v4 change carries the dev document sections its work needs.
export const DEV_DOCUMENT = {
  summary: "Payment retries record one payment and an audit result.",
  failureMatrix: [{ failure: "Retry times out", userSees: "A retryable error", recovery: "Retry later" }]
};

export const COVERED_DIMENSIONS = [
  "current-behavior", "affected-actor", "desired-behavior", "success-path",
  "failure-path", "input-boundary", "compatibility", "non-goals", "verification",
  "security-privacy", "permission-rejection", "integration-contract",
  "timeout-retry-idempotency", "operability", "recoverability"
];

export function coveredDiscovery(key = "payment-retry") {
  return {
    coverage: COVERED_DIMENSIONS.map((dimension) => ({
      dimension, status: "covered", covers: [key]
    })),
    decisions: []
  };
}

// The shared v4 fixture: shorthand scenarios get a title and discovery covers
// every dimension unless the test supplies its own.
export function semanticDraft(overrides = {}) {
  const value = baseSemanticDraft(overrides);
  value.requirements = value.requirements.map(namedScenarios);
  if (overrides.discovery === undefined)
    value.discovery = coveredDiscovery(value.requirements[0]?.key);
  return value;
}

export function semanticDraftV4(overrides = {}) {
  const value = semanticDraft({ ...DEV_DOCUMENT, ...overrides });
  value.discovery = coveredDiscovery();
  return value;
}

export function verifyFixture(taskLines, provider = { adapter: "test-discovery", command: ["sh", "-c", "npm tset"] }) {
  return {
    contract: {
      version: 1,
      claims: [
        { id: "a", requirementKey: "a", scenario: "A runs", capabilities: ["test"] },
        { id: "b", requirementKey: "b", scenario: "B runs", capabilities: ["lint"] }
      ],
      providers: {
        test: provider,
        lint: { adapter: "command", capability: "lint", claims: ["b"],
          command: ["sh", "-c", "npm run lint"] }
      }
    },
    tasksContent: ["# Tasks", "", ...taskLines, ""].join("\n"),
    slugify,
    renderTask: () => { throw new Error("no new task expected"); }
  };
}

export function revisionFixture(taskLines) {
  return {
    contract: {
      version: 1,
      claims: [
        { id: "a", requirementKey: "a", scenario: "A runs", capabilities: ["test"] },
        { id: "b", requirementKey: "b", scenario: "B runs", capabilities: ["test"] }
      ],
      providers: {
        test: { adapter: "test-discovery", command: ["sh", "-c", "npm test"] },
        lint: { adapter: "command", capability: "lint", claims: ["a", "b"],
          command: ["sh", "-c", "npm run lint"] }
      }
    },
    tasksContent: ["# Tasks", "", ...taskLines, ""].join("\n"),
    slugify,
    renderTask: (task) => `- [ ] **${task.id}** ${task.outcome} [key:${task.key}] ` +
      `[claims:${task.claims.join(",")}] — verify: \`${task.verify}\``
  };
}

export const revisionSpec = [
  "# change", "", "## ADDED Requirements", "",
  "### Requirement: a", "", "The system SHALL run A.", "",
  "#### Scenario: A runs", "", "- **WHEN** a", "- **THEN** 20 per second", "",
  "### Requirement: b", "", "The system SHALL run B.", "",
  "#### Scenario: B runs", "", "- **WHEN** b", "- **THEN** ok", "",
  "## Operator notes", "", "Preserve this manual section.", ""
].join("\n");

export function minimalDraft(overrides = {}) {
  return {
    intent: "Export invoices as CSV",
    requirements: [
      { description: "The system SHALL export every invoice row as CSV",
        scenarios: [{ when: "an operator exports invoices", then: "a CSV file is returned" }] },
      { description: "The system SHALL escape commas inside invoice fields",
        scenarios: [{ when: "a field contains a comma", then: "the field is quoted" }] }
    ],
    tasks: [
      { outcome: "Write the invoice CSV exporter", verify: "npm test", paths: ["src/export.js"] },
      { outcome: "Quote comma fields during escaping", verify: "npm test",
        paths: ["src/escape.js"] }
    ],
    ...overrides
  };
}

export function explicitCovers(overrides = {}) {
  const value = minimalDraft(overrides);
  value.tasks[0].covers = ["export-invoice-row-as-csv"];
  value.tasks[1].covers = ["escape-commas-inside-invoice-fields"];
  return value;
}

export const invoiceSpec = [
  "# invoices", "", "### Requirement: Invoice export", "",
  "The system SHALL export every invoice row as CSV", "",
  "#### Scenario: Export", "", "- **WHEN** an operator exports", "- **THEN** CSV is returned"
].join("\n");

export const authSpec = [
  "# auth", "", "### Requirement: Session login", "",
  "The system SHALL start a session after a valid login", "",
  "#### Scenario: Login", "", "- **WHEN** a user logs in", "- **THEN** a session starts"
].join("\n");

export const specContext = (specs) => ({
  loadCanonicalSpec: (name) => specs[name] ?? null,
  listCanonicalCapabilities: () => Object.keys(specs)
});

// Benchmark v3.5.29 (kanban, no capability named, no existing specs): the
// capability was the cut intent sentence and keys were description slugs cut
// mid-phrase, both of which became living-spec names.
export const kanbanRequirements = [
  { description: "The board SHALL show three fixed columns (To Do, In Progress, Done)",
    scenarios: [{ when: "the page opens", then: "three columns show" }] },
  { description: "The board SHALL let the user move a card to any other column",
    scenarios: [{ when: "a card is dropped on another column", then: "the card moves" }] },
  { description: "The board SHALL persist its cards in browser localStorage and restore them",
    scenarios: [{ when: "the page reloads", then: "the cards remain" }] }
];

export const kanbanDraft = (overrides = {}) => ({
  intent: "Users can manage tasks on a browser kanban board",
  requirements: kanbanRequirements,
  tasks: [{ outcome: "Build the board page", verify: "npm test", paths: ["index.html"] }],
  ...overrides
});
