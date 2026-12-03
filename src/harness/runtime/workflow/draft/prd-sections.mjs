// The two design.md sections of the PRD outline the harness derives rather
// than the author writes: §10 Functional specification (one row per
// requirement, read from the compiled specs) and §16 Feature mapping (what
// each requirement is linked to through the draft's `covers`, plus the
// project features the change touches). Both only index facts that live
// elsewhere; neither adds one.
import { prototypeScreens } from "../prototype/prototype-binding.mjs";
import { table, text } from "../validation/field-helpers.mjs";

const list = (value) => Array.isArray(value) ? value : [];
const strings = (value) => list(value).map(text).filter(Boolean);
const th = (language) => /^th\b/i.test(String(language || ""));
const joined = (values) => [...new Set(values.filter(Boolean))].join(", ") || "—";

// A story's name in the mapping: its key, else what the user wants (the
// proposal lists stories by priority without IDs, so a position would not
// lead the reader back to it).
function storyLabel(row) {
  const name = text(row?.key) || text(row?.iWant || row?.want || row?.story);
  return name.length > 48 ? `${name.slice(0, 47).trimEnd()}…` : name;
}

function requirementKeys(draft) {
  const keys = list(draft?._requirementKeys);
  return list(draft?.specs).map((spec, index) => text(keys[index]) || text(spec?.requirement));
}

export function renderFunctionalSpecification(draft, language) {
  const specs = list(draft?.specs);
  if (!specs.length) return "";
  const keys = requirementKeys(draft);
  const thai = th(language);
  return table(thai ? ["Requirement", "Capability", "การเปลี่ยน", "ข้อกำหนด", "Scenario"]
    : ["Requirement", "Capability", "Change", "Statement", "Scenarios"],
  specs.map((spec, index) => [keys[index], spec?.name, String(spec?.operation || "added").toLowerCase(),
    text(spec?.description), String(list(spec?.scenarios).length)])) +
    (thai ? "\n\nscenario ของแต่ละ requirement อยู่ใน `specs/<capability>/spec.md`"
      : "\n\nEach requirement's scenarios are in `specs/<capability>/spec.md`.");
}

// What each requirement is linked to. Columns with no link for any
// requirement are left out, so the table shows only what the change states.
export function featureMappingRows(draft) {
  const keys = requirementKeys(draft).filter(Boolean);
  const claims = list(draft?.claims);
  const claimKey = new Map(claims.map((claim) => [text(claim?.id), text(claim?.requirementKey)]));
  const covering = (field, key, label) => list(draft?.[field])
    .filter((row) => strings(row?.covers).includes(key)).map(label);
  const screens = prototypeScreens(draft?.prototypeSelection);
  return keys.map((key) => {
    const ids = new Set(claims.filter((claim) => text(claim?.requirementKey) === key).map((claim) => text(claim?.id)));
    return {
      requirement: key,
      stories: covering("userStories", key, storyLabel),
      scenarios: [String(ids.size)],
      rules: covering("businessRules", key, (row) => text(row?.key)),
      nfr: list(draft?.nfr).filter((row) => strings(row?.covers).includes(key) ||
        strings(Array.isArray(row?.claim) ? row.claim : [row?.claim]).some((id) => claimKey.get(id) === key))
        .map((row) => text(row?.key)),
      errors: [...covering("failureMatrix", key, (row) => text(row?.failure)),
        ...list(draft?.microcopy).filter((row) => text(row?.kind).toLowerCase() === "error" && strings(row?.covers).includes(key))
          .map((row) => text(row?.key))],
      permissions: covering("permissions", key, (row) => text(row?.action)),
      data: strings(draft?.stateModel?.covers).includes(key) ? [text(draft.stateModel.entity)] : [],
      screens: screens.filter((screen) => screen.covers.includes(key))
        .map((screen) => screen.name || screen.reference.split("/").pop()),
      flows: covering("flows", key, (row) => text(row?.name) || text(row?.key)),
      kpi: covering("kpi", key, (row) => text(row?.key)),
      tasks: list(draft?.tasks).map((task, index) => ({ task, index }))
        .filter(({ task }) => list(task?.claims).some((id) => ids.has(text(id))))
        .map(({ task, index }) => text(task?.id) || `T${String(index + 1).padStart(3, "0")}`)
    };
  });
}

const COLUMNS = [
  ["requirement", "Requirement", "Requirement"], ["stories", "Stories", "User story"], ["scenarios", "Scenarios", "Scenario"],
  ["rules", "Rules", "กฎ"], ["nfr", "NFR", "NFR"], ["errors", "Errors", "Error"], ["permissions", "Permissions", "สิทธิ์"],
  ["data", "Data", "ข้อมูล"], ["screens", "Screens", "หน้าจอ"], ["flows", "Flows", "Flow"], ["kpi", "KPI", "KPI"],
  ["tasks", "Tasks", "Task"]
];
const ALWAYS = new Set(["requirement", "scenarios", "tasks"]);

export function renderFeatureMapping(draft, language) {
  const thai = th(language);
  const rows = featureMappingRows(draft);
  const columns = COLUMNS.filter(([key]) => ALWAYS.has(key) ||
    rows.some((row) => list(row[key]).some(Boolean)));
  const parts = [];
  if (rows.length && columns.length > ALWAYS.size)
    parts.push(table(columns.map(([, en, thaiLabel]) => thai ? thaiLabel : en),
      rows.map((row) => columns.map(([key]) => key === "requirement" ? row.requirement : joined(list(row[key]))))));
  const features = list(draft?._touchedFeatures).filter((row) => text(row?.id));
  if (features.length)
    parts.push(`### ${thai ? "ฟีเจอร์ที่ change นี้แตะ" : "Features touched"}\n\n` +
      features.map((row) => `- ${text(row.name) || text(row.id)} (\`${text(row.id)}\`)`).join("\n"));
  return parts.join("\n\n");
}
