// Arena comparison inside compare mode: candidates scored on one shared set
// of criteria, one base selected, and the strongest parts of the others
// grafted onto it with a reason. Scores are observations, not proof; an
// unmeasured criterion is an explicit null, never a zero.
const text = (value) => typeof value === "string" ? value.trim() : "";
const rows = (value) => Array.isArray(value) ? value : [];

function scoreMap(option) {
  return new Map(rows(option?.scores).map((row) => [text(row?.criterion), row]));
}

export function arenaIssues(record) {
  const options = rows(record?.options);
  const scored = options.filter((option) => Array.isArray(option?.scores));
  const issues = [];
  if (scored.length) {
    const criteria = [...scoreMap(scored[0]).keys()].filter(Boolean).sort();
    if (!criteria.length) issues.push("options[].scores must name at least one criterion");
    for (const [index, option] of options.entries()) {
      const label = `options[${index}]`;
      const scores = scoreMap(option);
      const named = [...scores.keys()].filter(Boolean).sort();
      if (named.join("\n") !== criteria.join("\n"))
        issues.push(`${label}.scores must rate the same criteria as every other option: ${criteria.join(", ")}`);
      for (const [criterion, row] of scores) {
        const value = row?.value;
        if (value !== null && !(typeof value === "number" && Number.isFinite(value)))
          issues.push(`${label}.scores '${criterion}' value must be a number or null (unmeasured)`);
        if (value !== null && !text(row?.evidence))
          issues.push(`${label}.scores '${criterion}' needs the evidence that measured it`);
      }
    }
  }
  const selected = text(record?.selection?.optionKey);
  const keys = new Set(options.map((option) => text(option?.key)));
  for (const [index, graft] of rows(record?.selection?.grafts).entries()) {
    const from = text(graft?.fromOptionKey);
    if (!keys.has(from) || from === selected)
      issues.push(`selection.grafts[${index}].fromOptionKey must name a compared option other than the selected base`);
    if (!text(graft?.part) || !text(graft?.reason))
      issues.push(`selection.grafts[${index}] requires the part taken and the reason`);
  }
  return issues;
}

const cell = (value) => String(value).replace(/\|/g, "\\|").replace(/\s+/g, " ");

export function arenaScorecard(options, { unmeasured = "unmeasured", base = null } = {}) {
  const list = rows(options).filter((option) => Array.isArray(option?.scores));
  if (!list.length) return "";
  const criteria = [...scoreMap(list[0]).keys()].filter(Boolean).sort();
  const header = `| Option | ${criteria.map(cell).join(" | ")} |\n|---|${criteria.map(() => "---|").join("")}`;
  const body = list.map((option) => {
    const scores = scoreMap(option);
    const key = text(option.key);
    return `| ${cell(key)}${key === base ? " (base)" : ""} | ${criteria.map((criterion) => {
      const value = scores.get(criterion)?.value;
      return typeof value === "number" ? cell(value) : cell(unmeasured);
    }).join(" | ")} |`;
  });
  return [header, ...body].join("\n");
}

export function arenaGrafts(selection) {
  return rows(selection?.grafts).map((graft) =>
    `${text(graft.fromOptionKey)}: ${text(graft.part)} — ${text(graft.reason)}`);
}
