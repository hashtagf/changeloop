// CLI routes that carry work forward after the main lifecycle commands:
// the user's pending decisions, delivered pull-request after-care, and
// issue-tracker intake. All three read only; each calls the runtime the
// composition root passed in `api`.

export function followThroughRoutes({ values, die }, api) {
  const { parseStrictCommandFlags, showChanges, showDeliveryStatus } = api;
  return {
    "changes": async () => {
      const { flags, rest } = parseStrictCommandFlags(values, "changes", { boolean: ["decisions"] });
      if (rest.length) die("changes takes no change id");
      showChanges({ decisions: Boolean(flags.decisions) });
    },
    "delivery-status": async () => {
      const { flags, rest } = parseStrictCommandFlags(values, "deliver status");
      if (Object.keys(flags).length || rest.length !== 1)
        die("deliver status requires exactly one change id");
      showDeliveryStatus(rest[0]);
    }
  };
}

// `investigate --from-issue <url>`: print the prefilled record, or refuse with the cause.
export function printIssueRecord({ issueTemplate, die }, flags, rest) {
  if (rest.length || flags.template) die("investigate --from-issue takes one issue URL and nothing else");
  const record = issueTemplate(String(flags["from-issue"]));
  if (record.error) die(record.error);
  console.log(JSON.stringify(record, null, 2));
}
