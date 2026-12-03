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

export const OUTLINE_DOCUMENTS = Object.freeze(["proposal", "design", "spec", "tasks"]);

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

// Sections a business reader and a developer find under the numbers of the
// PRD template (src/skills/prd/references/prd-template.md, §1–§18): proposal.md
// holds the business half (§1–§6, §13, §18) and design.md the system half
// (§7–§12, §14–§17), each in number order and followed by the sections the PRD
// has no number for. A section renders only when it has content. `aliases` are
// the headings earlier releases used: a draft may still author them, and an
// amendment still finds the section in a packet compiled before.
const PROPOSAL = [
  row(P, "header", "Change", "ข้อมูล change", ["id", "lane", "reviewTier", "riskLevel", "owner", "created"], always,
    { owner: "machine" }),
  row(P, "summary", "1. Goal", "1. เป้าหมาย (Goal)", ["intent", "summary"], always, { aliases: ["Summary", "สรุป"] }),
  row(P, "successCriteria", "1.1 Success criteria", "1.1 เกณฑ์ความสำเร็จ", ["successCriteria", "successMeasure"], always,
    { aliases: ["Success criteria", "เกณฑ์ความสำเร็จ"] }),
  row(P, "kpi", "1.2 Success targets (KPI)", "1.2 เป้าความสำเร็จ (KPI)", ["kpi"], (draft) => has(draft, "kpi"),
    { aliases: ["Success targets (KPI)", "เป้าความสำเร็จ (KPI)"] }),
  row(P, "why", "2. Problem and goal (Why)", "2. ปัญหาและเป้าหมาย (Why)", ["why"], always,
    { aliases: ["Why", "เหตุผล"] }),
  row(P, "pains", "3. Pain points", "3. Pain point", ["pains"], (draft) => has(draft, "pains")),
  row(P, "solution", "4. Solution and output", "4. Solution และสิ่งที่ส่งมอบ", ["solution"], (draft) => has(draft, "solution")),
  row(P, "definitionOfDone", "4.1 Definition of done", "4.1 นิยามของงานเสร็จ", [], always,
    { owner: "derived", aliases: ["Definition of done", "นิยามของงานเสร็จ"] }),
  row(P, "userStories", "5. User stories", "5. User story", ["userStories"], (draft) => has(draft, "userStories"),
    { aliases: ["User stories", "User story"] }),
  row(P, "acceptance", "6. Acceptance criteria", "6. เกณฑ์การยอมรับ (Acceptance criteria)", ["requirements", "tasks", "claims"],
    always, { owner: "derived", aliases: ["Acceptance traceability", "เกณฑ์ผ่าน"] }),
  row(P, "scope", "13. Scope and out of scope", "13. ขอบเขต (Scope / Out of scope)", ["surfaces", "nonGoals"], always,
    { aliases: ["Scope", "ขอบเขต"] }),
  row(P, "decisionsToRatify", "18. Open questions and decisions to ratify", "18. คำถามที่ยังเปิดและสิ่งที่ต้องตัดสินใจ",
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
  row(D, "domainLanguage", "7. Glossary", "7. อภิธานศัพท์ (Glossary)", ["domainLanguage"],
    (draft) => has(draft, "domainLanguage"), { aliases: ["Domain language", "ภาษาของโดเมน"] }),
  row(D, "businessRules", "8. Business rules", "8. กฎทางธุรกิจ", ["businessRules"],
    (draft) => has(draft, "businessRules"), { aliases: ["Business rules", "กฎทางธุรกิจ"] }),
  row(D, "userFlow", "9. Flow diagram", "9. Flow diagram (เส้นทางผู้ใช้)", ["userFlow"], (draft) => has(draft, "userFlow"),
    { aliases: ["User flow", "เส้นทางผู้ใช้"] }),
  row(D, "flows", "9.1 User flows", "9.1 Flow ของผู้ใช้", ["flows"], (draft) => has(draft, "flows"),
    { aliases: ["User flows", "Flow ของผู้ใช้"] }),
  row(D, "stateModel", "9.2 State model", "9.2 โมเดลสถานะ", ["stateModel"], (draft) => has(draft, "stateModel"),
    { aliases: ["State model", "โมเดลสถานะ"] }),
  row(D, "functional", "10. Functional specification", "10. Functional specification (ความสามารถของระบบ)", [],
    (draft) => list(draft?.specs).length > 0, { owner: "derived" }),
  row(D, "nfr", "11. Non-functional requirements (NFR)", "11. คุณภาพที่ต้องการ (NFR)", ["nfr"], (draft) => has(draft, "nfr"),
    { aliases: ["Quality attributes", "คุณภาพที่ต้องการ (NFR)"] }),
  row(D, "requirementDetails", "11.1 Requirement details", "11.1 รายละเอียดของ requirement", [],
    (draft) => requirementDetailsPresent(draft), { owner: "derived", aliases: ["Requirement details", "รายละเอียดของ requirement"] }),
  row(D, "decisions", "12. Decisions (ADR)", "12. การตัดสินใจ (ADR)", ["decisions"], (draft) => has(draft, "decisions"),
    { aliases: ["Decisions", "การตัดสินใจ"] }),
  row(D, "dependencies", "14. Dependencies and constraints", "14. สิ่งที่ต้องพึ่งพาและข้อจำกัด", ["dependencies", "constraints"],
    (draft) => has(draft, "dependencies", "constraints"), { aliases: ["Dependencies", "สิ่งที่ต้องพึ่งพา"] }),
  row(D, "dataModel", "15.1 Data requirements", "15.1 ข้อมูลและ migration", ["dataModel"],
    (draft) => has(draft, "dataModel"), { aliases: ["Data model and migration", "โมเดลข้อมูลและ migration"] }),
  row(D, "permissions", "15.2 Permission requirements", "15.2 ตารางสิทธิ์", ["permissions"],
    (draft) => has(draft, "permissions"), { aliases: ["Permission matrix", "ตารางสิทธิ์"] }),
  row(D, "featureMapping", "16. Feature mapping", "16. Feature mapping (การโยงความต้องการ)", [],
    (draft) => featureMappingPresent(draft), { owner: "derived" }),
  row(D, "failureMatrix", "17. Error handling", "17. การจัดการข้อผิดพลาด (Error handling)", ["failureMatrix"],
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
    (draft) => has(draft, "ui", "visualDesign", "responsive", "uiStates")),
  row(D, "microcopy", "Microcopy", "ข้อความในหน้าจอ (microcopy)", ["microcopy"],
    (draft) => has(draft, "microcopy")),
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
  row(D, "fileMap", "File map", "แผนที่ไฟล์", ["fileMap"], always, { owner: "derived", appendix: true }),
  row(D, "testMap", "Test map", "แผนที่ test", ["testMap"], (draft) => has(draft, "testMap", "requirements"),
    { owner: "derived", appendix: true }),
  row(D, "prototype", "Selected prototype", "Prototype ที่เลือก", ["prototypeSelection"],
    (draft) => has(draft, "prototypeSelection"))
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

// tasks.md is one dependency-ordered ledger without sections.
const TASKS = [
  row("tasks", "ledger", "Tasks", "Tasks", ["tasks"], always)
];

export const OUTLINE = Object.freeze({
  proposal: Object.freeze(PROPOSAL),
  design: Object.freeze(DESIGN),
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
