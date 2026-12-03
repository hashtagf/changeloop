// Outline contract: the one place that names every section of a change
// packet (proposal, design, spec, tasks), its reader order, the draft fields
// that feed it, who writes it, and when it is included. Renderers and
// validators read this table instead of keeping their own section lists.
//
// Source: openspec/investigations/change-doc-outline.md, adjusted by the
// change's decisions: data that changes after approval (status, approvers,
// evidence freshness, review results) never renders before Land, so the
// header carries only stable facts and the review and compliance records are
// archive-only appendices after Definition of done.
//
// Row: { key, document, heading: { en, th }, owner, fields, when, appendix?, archiveOnly? }
//   owner: "author" (written by the change author), "derived" (built by the
//          harness from other fields), or "machine" (harness metadata).
//   fields: draft fields that feed the section. A field feeds at most one
//          author row per packet (one home); "field:selector" names one part
//          of a field that is split across rows (spec requirements by operation).
//   when(draft, context): context is { workTypes: string[], lane, language,
//          archived?: boolean }.

export const VOLATILE_FIELDS = Object.freeze(["status", "approvers", "evidenceFreshness", "reviewRecord"]);

export const OUTLINE_DOCUMENTS = Object.freeze(["proposal", "design", "uxui", "spec", "tasks"]);

function present(value) {
  if (value === undefined || value === null || value === false) return false;
  if (typeof value === "string") return value.trim() !== "";
  if (Array.isArray(value)) return value.some(present);
  if (typeof value === "object") return Object.values(value).some(present);
  return true;
}

function has(draft, ...fields) {
  return fields.some((field) => present(draft?.[field]));
}

function typed(context, type) {
  return context.workTypes.includes(type);
}

function list(value) {
  return Array.isArray(value) ? value : [];
}

function operationOf(requirement) {
  return String(requirement?.operation || "added").trim().toLowerCase();
}

function hasOperation(draft, operation) {
  return list(draft?.requirements).some((requirement) => operationOf(requirement) === operation);
}

function capabilityCount(draft) {
  const overviews = draft?.capabilityOverviews;
  const named = new Set(Array.isArray(overviews)
    ? overviews.map((row) => row?.capability ?? row?.name ?? row)
    : Object.keys(overviews && typeof overviews === "object" ? overviews : {}));
  for (const requirement of list(draft?.requirements))
    if (requirement?.capability) named.add(requirement.capability);
  return named.size;
}

function hasFailureScenario(draft) {
  return list(draft?.requirements).some((requirement) =>
    list(requirement?.scenarios).some((scenario) => String(scenario?.kind || "").toLowerCase() === "failure"));
}

function hasProposedDecision(draft) {
  return list(draft?.decisions).some((decision) => String(decision?.status || "").toLowerCase() === "proposed");
}

// New optional subfields of existing fields: nfr target and dataModel
// personal (open questions stay in the proposal). The row renders only when a
// draft uses one, so a draft without them keeps its design.md byte for byte.
function requirementDetailsPresent(draft) {
  const model = draft?.dataModel;
  const entities = Array.isArray(model) ? model : list(model?.entities);
  const sub = (rows, ...names) => list(rows).some((item) =>
    item && typeof item === "object" && names.some((name) => present(item[name]) || item[name] === false));
  return sub(draft?.nfr, "target") || sub(entities, "personal");
}

const always = () => true;

// A change with UI work gets a UX/UI spec (uxui.md) of its own: its screens,
// sizes, look, components, accessibility, input validation, motion, and copy
// live there instead of in design.md, and it links the project's DESIGN.md and
// uxui.md rather than copying them. UI work is declared (workType ui), shown by
// a UX field, or a feature whose tasks touch UI files.
const UXUI_TRIGGERS = ["designObjective", "personas", "informationArchitecture", "userJourney", "inputValidation",
  "motion", "visualDesign", "responsive", "uiStates", "ui", "prototypeSelection"];
const UI_FILE = /\.(?:tsx|jsx|vue|svelte|astro|html|css|scss|sass|less)$|(?:^|\/)(?:components|pages|screens|views|templates)\//i;
export function uxuiDocument(draft) {
  const types = list(draft?.workType ?? draft?.workTypes).map((type) => String(type).trim().toLowerCase());
  if (types.includes("ui") || UXUI_TRIGGERS.some((field) => has(draft, field) || Array.isArray(draft?.[field]) &&
    ["inputValidation", "motion"].includes(field))) return true;
  return types.includes("feature") && list(draft?.tasks).some((task) => list(task?.paths).some((path) => UI_FILE.test(String(path))));
}
const notUxui = (when) => (draft, context) => !uxuiDocument(draft) && when(draft, context);

// Feature mapping (§16) renders when a requirement links to anything beyond
// its scenarios and tasks, or when the change touches a mapped project feature.
const MAPPED_FIELDS = ["userStories", "businessRules", "nfr", "failureMatrix", "permissions", "flows", "microcopy", "kpi"];
function featureMappingPresent(draft) {
  if (list(draft?._touchedFeatures).length) return true;
  if (!list(draft?.specs).length) return false;
  const covers = (row) => list(row?.covers).length > 0 || list(row?.claim).length > 0 || typeof row?.claim === "string";
  return MAPPED_FIELDS.some((field) => list(draft?.[field]).some(covers)) ||
    list(draft?.stateModel?.covers).length > 0 || list(draft?.prototypeSelection?.screens).some(covers) ||
    list(draft?.prototypeSelection?.covers).length > 0;
}

function row(document, key, en, th, fields, when, extra = {}) {
  const owner = extra.owner || "author";
  return Object.freeze({
    key,
    document,
    heading: Object.freeze({ en, th }),
    ...(extra.aliases ? { aliases: Object.freeze([...extra.aliases]) } : {}),
    ...(extra.parent ? { parent: extra.parent } : {}),
    owner,
    fields: Object.freeze([...fields]),
    when,
    ...(extra.appendix ? { appendix: true } : {}),
    ...(extra.archiveOnly ? { archiveOnly: true } : {})
  });
}

// Work-type detail sections render only for their declared type and only
// when the field is supplied; a missing required field is an EDIT raised by
// the required-sections check, never an empty heading.
const WORK_TYPE_DETAIL = [
  ["libraryContract", "library", "Public interface contract", "สัญญา public interface"],
  ["migrationPlan", "migration", "Migration plan", "แผนการย้ายระบบ"],
  ["performanceAnalysis", "performance", "Performance analysis", "การวิเคราะห์ประสิทธิภาพ"],
  ["dependencyChange", "dependency", "Dependency change", "การเปลี่ยน dependency"],
  ["deprecationPlan", "deprecation", "Deprecation plan", "แผนการเลิกใช้"],
  ["infraPlan", "infra", "Infrastructure plan", "แผนโครงสร้างพื้นฐาน"],
  ["privacyAssessment", "privacy", "Privacy assessment", "การประเมินความเป็นส่วนตัว"],
  ["experimentDesign", "experiment", "Experiment design", "การออกแบบการทดลอง"],
  ["releasePlan", "client-release", "Client release plan", "แผนปล่อยแอปฝั่งผู้ใช้"],
  ["modelCard", "ml", "Model card and evaluation plan", "Model card และแผนประเมินผล"],
  ["dataFix", "data-fix", "Data fix plan", "แผนแก้ข้อมูล"],
  ["hardening", "security", "Security hardening", "การเสริมความปลอดภัย"],
  ["pipelinePlan", "cicd", "Pipeline plan", "แผน pipeline"]
];

const P = "proposal";
const D = "design";

// Sections follow the order of the PRD template's 18 sections
// (src/skills/prd/references/prd-template.md): proposal.md holds the business
// half (§1–§6, §13, §18) and design.md the system half (§7–§12, §14–§17), each
// followed by the sections the PRD has no number for. A section renders only
// when it has content, and numberSections numbers what renders 1, 2, 3 in each
// file (a row with a `parent` that renders becomes its x.1, x.2). `aliases`
// are the headings earlier releases used: a draft may still author them, and
// an amendment still finds the section in a packet compiled before.
const PROPOSAL = [
  row(P, "header", "Change", "ข้อมูล change", ["id", "lane", "reviewTier", "riskLevel", "owner", "created"], always,
    { owner: "machine" }),
  row(P, "summary", "Goal", "เป้าหมาย (Goal)", ["intent", "summary"], always, { aliases: ["Summary", "สรุป"] }),
  row(P, "successCriteria", "Success criteria", "เกณฑ์ความสำเร็จ", ["successCriteria", "successMeasure"], always,
    { parent: "summary" }),
  row(P, "kpi", "Success targets (KPI)", "เป้าความสำเร็จ (KPI)", ["kpi"], (draft) => has(draft, "kpi"),
    { parent: "summary" }),
  row(P, "why", "Problem and goal (Why)", "ปัญหาและเป้าหมาย (Why)", ["why"], always,
    { aliases: ["Why", "เหตุผล"] }),
  row(P, "pains", "Pain points", "Pain point", ["pains"], (draft) => has(draft, "pains")),
  row(P, "solution", "Solution and output", "Solution และสิ่งที่ส่งมอบ", ["solution"], (draft) => has(draft, "solution")),
  row(P, "definitionOfDone", "Definition of done", "นิยามของงานเสร็จ", [], always,
    { owner: "derived", parent: "solution" }),
  row(P, "userStories", "User stories", "User story", ["userStories"], (draft) => has(draft, "userStories"),
    {}),
  row(P, "acceptance", "Acceptance criteria", "เกณฑ์การยอมรับ (Acceptance criteria)", ["requirements", "tasks", "claims"],
    always, { owner: "derived", aliases: ["Acceptance traceability", "เกณฑ์ผ่าน"] }),
  row(P, "scope", "Scope and out of scope", "ขอบเขต (Scope / Out of scope)", ["surfaces", "nonGoals"], always,
    { aliases: ["Scope", "ขอบเขต"] }),
  row(P, "decisionsToRatify", "Open questions and decisions to ratify", "คำถามที่ยังเปิดและสิ่งที่ต้องตัดสินใจ",
    ["openQuestions"], (draft) => has(draft, "openQuestions") || hasProposedDecision(draft),
    { aliases: ["Decisions to ratify and open questions", "สิ่งที่ต้องตัดสินใจและคำถามที่ยังเปิด"] }),
  row(P, "impact", "Impact and risk", "ผลกระทบและความเสี่ยง",
    ["impact", "coupling", "riskSignals", "securityTriggers", "consumers"], always),
  row(P, "decisionLog", "Decision log", "บันทึกการตัดสินใจของผู้ใช้", ["decisionLog"],
    (draft) => has(draft, "decisionLog")),
  row(P, "communication", "Communication, support, and release note", "การสื่อสาร การดูแลหลังปล่อย และ release note",
    ["communication", "releaseNote"], (draft) => has(draft, "communication", "releaseNote")),
  row(P, "demo", "How to verify", "วิธีตรวจด้วยตัวเอง", ["demo"], (draft) => has(draft, "demo")),
  // Everything above is for a business reader; below this divider is for the
  // developer and reviewer (capabilities, files, product handoff).
  row(P, "technical", "Technical details", "รายละเอียดทางเทคนิค", [], always, { owner: "derived" }),
  row(P, "capabilities", "Capabilities", "Capability ที่เปลี่ยน", ["capabilityOverviews"],
    (draft) => capabilityCount(draft) > 1, { owner: "derived" }),
  row(P, "productHandoff", "Handoff coverage (PRD and UX/UI)", "ความครอบคลุมเอกสาร PRD และ UX/UI", ["productHandoff"],
    (draft) => has(draft, "productHandoff"), { owner: "derived" }),
  row(P, "investigation", "Appendix: Investigation", "ภาคผนวก: การสืบค้น", ["investigation"],
    (draft) => has(draft, "investigation"), { owner: "derived", appendix: true }),
  row(P, "discovery", "Appendix: Discovery coverage", "ภาคผนวก: ความครอบคลุมของการสำรวจ", ["discovery"],
    (draft) => has(draft, "discovery"), { appendix: true }),
  row(P, "derived", "Appendix: Derived by the harness", "ภาคผนวก: ข้อมูลที่ harness สร้าง", [], always,
    { owner: "derived", appendix: true }),
  row(P, "provenance", "Appendix: Provenance", "ภาคผนวก: ที่มา", ["provenance"], always,
    { owner: "machine", appendix: true }),
  row(P, "amendments", "Appendix: Amendment history", "ภาคผนวก: ประวัติการแก้ไข", ["amendments"],
    (draft, context) => has(draft, "amendments") || present(context.amendments), { owner: "machine", appendix: true }),
  row(P, "reviewRecord", "Appendix: Review record", "ภาคผนวก: ผล review", ["reviewRecord"],
    (draft, context) => context.archived === true, { owner: "derived", appendix: true, archiveOnly: true }),
  row(P, "complianceRecord", "Appendix: Compliance change record", "ภาคผนวก: บันทึกการเปลี่ยนแปลงตาม compliance",
    ["compliance"], (draft, context) => context.archived === true && (has(draft, "compliance") || present(context.compliance)),
    { owner: "derived", appendix: true, archiveOnly: true })
];

const DESIGN = [
  row(D, "overview", "Overview", "ภาพรวม", ["overview"], always),
  row(D, "currentState", "Current state", "สถานะปัจจุบัน", ["currentState"], (draft) => has(draft, "currentState")),
  row(D, "domainLanguage", "Glossary", "อภิธานศัพท์ (Glossary)", ["domainLanguage"],
    (draft) => has(draft, "domainLanguage"), { aliases: ["Domain language", "ภาษาของโดเมน"] }),
  row(D, "businessRules", "Business rules", "กฎทางธุรกิจ", ["businessRules"],
    (draft) => has(draft, "businessRules")),
  row(D, "userFlow", "Flow diagram", "Flow diagram (เส้นทางผู้ใช้)", ["userFlow"], notUxui((draft) => has(draft, "userFlow")),
    { aliases: ["User flow", "เส้นทางผู้ใช้"] }),
  row(D, "flows", "User flows", "Flow ของผู้ใช้", ["flows"], notUxui((draft) => has(draft, "flows")),
    { parent: "userFlow" }),
  row(D, "stateModel", "State model", "โมเดลสถานะ", ["stateModel"], (draft) => has(draft, "stateModel"),
    { parent: "userFlow" }),
  row(D, "functional", "Functional specification", "Functional specification (ความสามารถของระบบ)", [],
    (draft) => list(draft?.specs).length > 0, { owner: "derived" }),
  row(D, "nfr", "Non-functional requirements (NFR)", "คุณภาพที่ต้องการ (NFR)", ["nfr"], (draft) => has(draft, "nfr"),
    { aliases: ["Quality attributes"] }),
  row(D, "requirementDetails", "Requirement details", "รายละเอียดของ requirement", [],
    (draft) => requirementDetailsPresent(draft), { owner: "derived", parent: "nfr" }),
  row(D, "decisions", "Decisions (ADR)", "การตัดสินใจ (ADR)", ["decisions"], (draft) => has(draft, "decisions"),
    { aliases: ["Decisions", "การตัดสินใจ"] }),
  row(D, "dependencies", "Dependencies and constraints", "สิ่งที่ต้องพึ่งพาและข้อจำกัด", ["dependencies", "constraints"],
    (draft) => has(draft, "dependencies", "constraints"), { aliases: ["Dependencies", "สิ่งที่ต้องพึ่งพา"] }),
  row(D, "dataModel", "Data requirements", "ข้อมูลและ migration", ["dataModel"],
    (draft) => has(draft, "dataModel"), { aliases: ["Data model and migration", "โมเดลข้อมูลและ migration"] }),
  row(D, "permissions", "Permission requirements", "ตารางสิทธิ์", ["permissions"],
    (draft) => has(draft, "permissions"), { aliases: ["Permission matrix"] }),
  row(D, "featureMapping", "Feature mapping", "Feature mapping (การโยงความต้องการ)", [],
    (draft) => featureMappingPresent(draft), { owner: "derived" }),
  row(D, "failureMatrix", "Error handling", "การจัดการข้อผิดพลาด (Error handling)", ["failureMatrix"],
    (draft) => has(draft, "failureMatrix") || hasFailureScenario(draft),
    { aliases: ["Failure matrix", "ตารางความล้มเหลว"] }),
  // Sections the PRD has no number for: how the system is built.
  row(D, "assumptions", "Assumptions", "สมมติฐาน", ["assumptions"], (draft) => has(draft, "assumptions")),
  row(D, "workType", "Work type", "ประเภทงาน", ["workType"], always, { owner: "derived" }),
  row(D, "architecture", "Architecture", "สถาปัตยกรรม", ["diagram", "boundaries"],
    (draft) => has(draft, "diagram", "boundaries")),
  row(D, "tenancy", "Tenancy", "การแยก tenant", ["tenancy"], (draft) => has(draft, "tenancy")),
  row(D, "runtime", "Runtime behavior", "พฤติกรรมขณะทำงาน", ["diagrams"], (draft) => has(draft, "diagrams")),
  row(D, "domainModel", "Domain model and modules", "โมเดลโดเมนและโมดูล", ["domain", "componentMap"],
    (draft) => has(draft, "domain", "componentMap")),
  row(D, "apiContracts", "API contract", "สัญญา API", ["apiContracts"], (draft) => has(draft, "apiContracts")),
  row(D, "eventContracts", "Event and job contract", "สัญญา event และ job", ["eventContracts", "jobContract"],
    (draft) => has(draft, "eventContracts", "jobContract")),
  row(D, "uiContract", "UI contract", "สัญญา UI", ["ui", "visualDesign", "responsive", "uiStates"],
    notUxui((draft) => has(draft, "ui", "visualDesign", "responsive", "uiStates"))),
  row(D, "microcopy", "Microcopy", "ข้อความในหน้าจอ (microcopy)", ["microcopy"],
    notUxui((draft) => has(draft, "microcopy"))),
  row(D, "configContract", "Config contract", "สัญญา config", ["configContract"],
    (draft) => has(draft, "configContract")),
  row(D, "integrations", "Integration contract", "สัญญาการเชื่อมต่อระบบภายนอก", ["integrations"],
    (draft) => has(draft, "integrations")),
  ...WORK_TYPE_DETAIL.map(([field, type, en, th]) =>
    row(D, field, en, th, [field], (draft, context) => typed(context, type) && has(draft, field))),
  row(D, "bugfix", "Bugfix analysis", "การวิเคราะห์ bug", ["bugfix"], (draft) => has(draft, "bugfix")),
  row(D, "refactor", "Refactor invariants", "สิ่งที่ต้องคงเดิมใน refactor", ["refactor"],
    (draft) => has(draft, "refactor")),
  row(D, "threatModel", "Threat model", "Threat model", ["threatModel"], (draft) => has(draft, "threatModel")),
  row(D, "observability", "Observability and usage", "การสังเกตระบบและการใช้งาน", ["observability", "trackingPlan"],
    (draft) => has(draft, "observability", "trackingPlan")),
  row(D, "rollout", "Compatibility and rollout", "ความเข้ากันได้และการปล่อย", ["compatibility", "rollout"],
    (draft) => has(draft, "compatibility", "rollout")),
  row(D, "capacity", "Capacity and cost", "ความจุและค่าใช้จ่าย", ["capacity"], (draft) => has(draft, "capacity")),
  row(D, "recovery", "Backup and recovery", "การสำรองและกู้คืนข้อมูล", ["recovery"],
    (draft) => has(draft, "recovery") || present(draft?.dataModel?.recovery)),
  row(D, "testStrategy", "Test strategy", "กลยุทธ์การทดสอบ", ["testStrategy"], (draft) => has(draft, "testStrategy")),
  row(D, "risks", "Risks", "ความเสี่ยง", ["risks"], (draft) => has(draft, "risks")),
  row(D, "prototype", "Selected prototype", "Prototype ที่เลือก", ["prototypeSelection"],
    notUxui((draft) => has(draft, "prototypeSelection"))),
  row(D, "fileMap", "File map", "แผนที่ไฟล์", ["fileMap"], always, { owner: "derived", appendix: true }),
  row(D, "testMap", "Test map", "แผนที่ test", ["testMap"], (draft) => has(draft, "testMap", "requirements"),
    { owner: "derived", appendix: true })
];

const SPEC = [
  row("spec", "purpose", "Purpose", "Purpose", ["capabilityOverviews"], always),
  row("spec", "added", "ADDED Requirements", "ADDED Requirements", ["requirements:added"],
    (draft) => hasOperation(draft, "added")),
  row("spec", "modified", "MODIFIED Requirements", "MODIFIED Requirements", ["requirements:modified"],
    (draft) => hasOperation(draft, "modified")),
  row("spec", "removed", "REMOVED Requirements", "REMOVED Requirements", ["requirements:removed"],
    (draft) => hasOperation(draft, "removed")),
  row("spec", "rationale", "Rationale", "Rationale", ["decisions"],
    (draft) => list(draft?.decisions).some((decision) => decision?.durable === true), { owner: "derived" })
];

// uxui.md follows the ux-design skill's uxui template, scoped to the change:
// what it is for, who it serves, where its screens sit, how users move through
// them, which screens and sizes, how they look and with which components and
// states, the approved screen designs, accessibility, input validation,
// motion, and the exact copy. Rows whose key matches a design row carry the
// same fields: for UI work they render here and not in design.md.
const U = "uxui";
const UXUI = [
  row(U, "projectDocs", "Project UX/UI documents", "เอกสาร UX/UI ของโปรเจกต์", [],
    (draft) => list(draft?._designDocs).length > 0, { owner: "derived" }),
  row(U, "designObjective", "Design objective", "เป้าหมายการออกแบบ (Design objective)", ["designObjective"],
    (draft) => has(draft, "designObjective")),
  row(U, "personas", "User personas", "Persona ผู้ใช้", ["personas"], (draft) => has(draft, "personas")),
  row(U, "informationArchitecture", "Information architecture", "โครงสร้างข้อมูลและเมนู (Information architecture)",
    ["informationArchitecture"], (draft) => has(draft, "informationArchitecture")),
  row(U, "userJourney", "User journey", "เส้นทางประสบการณ์ผู้ใช้ (User journey)", ["userJourney"],
    (draft) => has(draft, "userJourney")),
  row(U, "userFlow", "Flow diagram", "Flow diagram (เส้นทางผู้ใช้)", ["userFlow"], (draft) => has(draft, "userFlow"),
    { aliases: ["User flow", "เส้นทางผู้ใช้"] }),
  row(U, "flows", "User flows", "Flow ของผู้ใช้", ["flows"], (draft) => has(draft, "flows"), { parent: "userFlow" }),
  row(U, "uiContract", "Screen inventory", "รายการหน้าจอ (Screen inventory)", ["ui", "uiStates"],
    (draft) => has(draft, "uiStates") || screenContractPresent(draft?.ui), { aliases: ["UI contract", "สัญญา UI"] }),
  row(U, "responsive", "Responsive", "ขนาดหน้าจอ (Responsive)", ["responsive"], (draft) => has(draft, "responsive")),
  row(U, "designSystem", "Design system", "Design system", ["visualDesign"], (draft) => has(draft, "visualDesign")),
  row(U, "components", "Components and states", "Component และสถานะ", ["ui.components"],
    (draft) => list(draft?.ui?.components).length > 0),
  row(U, "prototype", "Screen designs", "แบบหน้าจอ (Screen designs)", ["prototypeSelection"],
    (draft) => has(draft, "prototypeSelection"), { aliases: ["Selected prototype", "Prototype ที่เลือก"] }),
  row(U, "accessibility", "Accessibility", "การเข้าถึง (Accessibility)", ["ui.accessibility"],
    (draft) => present(draft?.ui?.accessibility)),
  row(U, "inputValidation", "Input validation", "การตรวจข้อมูลที่กรอก (Input validation)", ["inputValidation"],
    (draft) => Array.isArray(draft?.inputValidation)),
  row(U, "motion", "Animation and motion", "Animation และ motion", ["motion"], (draft) => Array.isArray(draft?.motion)),
  row(U, "microcopy", "Content and microcopy", "เนื้อหาและข้อความในหน้าจอ (Content & microcopy)", ["microcopy"],
    (draft) => has(draft, "microcopy"), { aliases: ["Microcopy", "ข้อความในหน้าจอ (microcopy)"] })
];

// The ui contract minus what uxui.md shows in its own sections.
function screenContractPresent(ui) {
  if (!ui || typeof ui !== "object") return false;
  const { accessibility, components, ...rest } = ui;
  return present(rest);
}

// tasks.md is one dependency-ordered ledger without sections.
const TASKS = [
  row("tasks", "ledger", "Tasks", "Tasks", ["tasks"], always)
];

export const OUTLINE = Object.freeze({
  proposal: Object.freeze(PROPOSAL),
  design: Object.freeze(DESIGN),
  uxui: Object.freeze(UXUI),
  spec: Object.freeze(SPEC),
  tasks: Object.freeze(TASKS)
});

function rowsOf(document) {
  const rows = OUTLINE[document];
  if (!rows) throw new TypeError(`unknown outline document '${document}'; expected ${OUTLINE_DOCUMENTS.join("|")}`);
  return rows;
}

function normalizeContext(draft, context = {}) {
  const declared = context.workTypes ?? draft?.workTypes ?? draft?.workType;
  const workTypes = (Array.isArray(declared) ? declared : [declared])
    .filter((type) => typeof type === "string" && type.trim())
    .map((type) => type.trim().toLowerCase());
  return { ...context, workTypes, lane: context.lane ?? draft?.lane, language: context.language ?? draft?.language };
}

// Ordered rows of one document whose condition holds for this draft.
export function outlineSections(document, draft = {}, context = {}) {
  const rows = rowsOf(document);
  const resolved = normalizeContext(draft, context);
  return rows.filter((section) => section.when(draft || {}, resolved));
}

// Every heading a section answers to: its English and Thai headings and the
// headings earlier releases used for it.
export function headingNames(section) {
  return [section.heading.en, section.heading.th, ...(section.aliases || [])];
}

// A section number is a reader aid the harness assigns, not part of the
// heading's identity: every reader matches a heading with its number removed.
export const SECTION_NUMBER_PREFIX = String.raw`(?:\d+(?:\.\d+)*\.?[ \t]+)?`;
const SECTION_NUMBER = /^\d+(?:\.\d+)*\.?[ \t]+/;

export function stripSectionNumber(heading) {
  return String(heading ?? "").trim().replace(SECTION_NUMBER, "");
}

// Headings that close a document without a number: the appendices, and the
// amendment records placed among them.
const UNNUMBERED = /^(?:Appendix:|ภาคผนวก:|Amendment (?:discovery coverage|removed requirements)$)/;
const FENCE = /^\s*(`{3,}|~{3,})/;

// Sections a rapid packet, which has no design.md, renders in its proposal:
// the agent's decisions and the compact dev document.
const RAPID_PROPOSAL_SECTIONS = new Set(["Decisions", "User flow", "Component map", "Work type", "Bugfix analysis",
  "Refactor invariants", "API contracts", "Data model", "UI states", "Config contract", "Job contract",
  "Failure matrix", "File map", "Test map"]);

// Numbers the "## " sections of a compiled proposal.md or design.md 1, 2, 3
// in the order they appear; a section whose outline parent is numbered
// becomes its x.1, x.2. Appendices, and everything after the first one, stay
// unnumbered. Only section headings are numbered: a "## " line inside authored
// content that names no section is left as written. Existing numbers are
// replaced, so renumbering is idempotent.
export function numberSections(markdown, document) {
  const index = new Map();
  for (const row of rowsOf(document))
    for (const name of headingNames(row)) if (!index.has(name)) index.set(name, row);
  const numbers = new Map();
  const children = new Map();
  let top = 0;
  let fence = null;
  let closing = false;
  const lines = String(markdown).split("\n");
  for (const [at, line] of lines.entries()) {
    const marker = line.match(FENCE);
    if (marker) {
      if (!fence) fence = marker[1];
      else if (marker[1][0] === fence[0] && marker[1].length >= fence.length) fence = null;
      continue;
    }
    const heading = !fence && line.match(/^## (.+?)\s*$/);
    if (!heading) continue;
    const name = stripSectionNumber(heading[1]);
    const numbered = name !== heading[1].trim();
    const row = index.get(name);
    if (row?.appendix || UNNUMBERED.test(name)) closing = true;
    if (closing) { if (numbered) lines[at] = `## ${name}`; continue; }
    if (!row && !numbered && !(document === "proposal" && RAPID_PROPOSAL_SECTIONS.has(name))) continue;
    const parent = row?.parent ? numbers.get(row.parent) : undefined;
    let number;
    if (parent) {
      const child = (children.get(row.parent) || 0) + 1;
      children.set(row.parent, child);
      number = `${parent}.${child}`;
      lines[at] = `## ${number} ${name}`;
    } else {
      top += 1;
      number = String(top);
      lines[at] = `## ${number}. ${name}`;
    }
    if (row) numbers.set(row.key, number);
  }
  return lines.join("\n");
}

// True when a compiled document already numbers its sections (packets
// compiled before numbering keep their headings when amended).
export function hasNumberedSections(markdown) {
  return /^## \d+(?:\.\d+)*\.? /m.test(String(markdown));
}

export function sectionHeading(section, language) {
  return String(language || "").toLowerCase() === "th" ? section.heading.th : section.heading.en;
}

export function outlineRow(document, key) {
  return rowsOf(document).find((section) => section.key === key) || null;
}

export function derivedSectionKeys(document) {
  return rowsOf(document).filter((section) => section.owner !== "author").map((section) => section.key);
}

// True when a v5 draft authors the proposal section `key` as prose, so checks
// that look for the typed field also accept the prose that replaces it.
export function hasAuthoredProposalProse(draft, key) {
  const body = draft?.prose?.proposal?.[key];
  return typeof body === "string" && body.trim() !== "";
}
