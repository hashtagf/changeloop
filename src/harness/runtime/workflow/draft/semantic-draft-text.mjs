

export const AUTHORITY_CAPABILITIES = new Set(["review", "acceptance", "semantic-acceptance"]);

export const PLACEHOLDER = /(?:replace-with|needs clarification|\btodo\b|\btbd\b|<[^>]+>)/i;

export function text(value) {
  return typeof value === "string" ? value.trim() : "";
}

export function stringList(value) {
  return Array.isArray(value)
    ? value.map((item) => text(item)).filter(Boolean)
    : [];
}

export function textList(value) {
  return typeof value === "string" ? [text(value)].filter(Boolean) : stringList(value);
}

export function placeholderIssue(value, label, issues) {
  if (PLACEHOLDER.test(text(value))) issues.push(`${label} contains unresolved placeholder text`);
}

// `--delimiter <char>` and `wordstat <file> --json` name a command's argument;
// a one-word `<name>` beside a flag is the change's subject, not a blank left to
// fill. Prose only: in a `verify` command the same text is an unfilled blank.
const USAGE_ARGUMENT = /(?<=(?:^|[\s`'"])--?[a-z][\w-]*[ =])<[a-z][\w-]*>|(?<=\S\s+)<[a-z][\w-]*>(?=\s+--?[a-z])/gi;

/** Prose with its command-usage arguments unbracketed, for a placeholder check. */
export function withoutUsageArguments(value) {
  return text(value).replace(USAGE_ARGUMENT, "argument");
}

export function rawScenarioEntries(requirement) {
  return Array.isArray(requirement?.scenarios) ? requirement.scenarios
    : requirement?.scenario !== undefined ? [requirement.scenario] : [];
}

export function comparableLabel(value) {
  return text(value).toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
}
