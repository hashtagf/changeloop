// CLI routes that carry work forward after the main lifecycle commands:
// the user's pending decisions, delivered pull-request after-care,
// issue-tracker intake, and the project's lessons. Each calls the runtime the
// composition root passed in `api`; only `lessons add` and `lessons retire` write.

export function followThroughRoutes({ values, die }, api) {
  const { parseStrictCommandFlags, showChanges, showDeliveryStatus, showLessons, addLesson, retireLesson } = api;
  return {
    "lessons": async () => {
      const { flags, rest } = parseStrictCommandFlags(values, "lessons", {
        boolean: ["pretty"], value: ["min-changes"]
      });
      if (rest.length) die("lessons takes no change id; it groups codes across changes");
      showLessons(flags);
    },
    "lessons-add": async () => {
      const { flags, rest } = parseStrictCommandFlags(values, "lessons add", {
        value: ["change", "code", "lesson", "worked", "paths", "enforced-by"]
      });
      if (rest.length) die("lessons add takes flags only: --change, --code, --lesson, --worked, --paths, --enforced-by");
      addLesson(flags);
    },
    "lessons-retire": async () => {
      const { flags, rest } = parseStrictCommandFlags(values, "lessons retire", { value: ["reason"] });
      if (rest.length !== 1) die("lessons retire requires exactly one lesson id");
      retireLesson(rest[0], flags);
    },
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
