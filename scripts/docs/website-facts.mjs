// Facts the website states, read from the source that owns each one, so a
// number on a page cannot drift from the code. A page marks a fact with
// `<!-- fact:<name> -->value<!-- /fact -->` (Markdown) or
// `data-fact="<name>"` on the element whose text is the value (landing HTML);
// website-check.mjs compares every mark with these values.
// Repository-only; never shipped.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT } from "./feature-map.mjs";

const json = (root, path) => JSON.parse(readFileSync(join(root, path), "utf8"));

const WORDS = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  หนึ่ง: 1, สอง: 2, สาม: 3, สี่: 4, ห้า: 5, หก: 6, เจ็ด: 7, แปด: 8, เก้า: 9, สิบ: 10, สิบเอ็ด: 11, สิบสอง: 12
};
/** A number as a page writes it (digits, or an English or Thai word) as digits. */
export const numberText = (value) => String(WORDS[String(value).toLowerCase()] ?? value);

const N = "(\\d+(?:\\.\\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)";
const TH = "(\\d+|หนึ่ง|สอง|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบ)";
/**
 * Wordings that state a fact, so the number needs no markup: each pattern
 * captures the stated number, and a page that rewords drops out of the check
 * rather than failing. English and Thai pages state the same facts.
 */
export const FACT_PHRASES = [
  ["hostCommands", new RegExp(`\\b${N} agent slash commands`, "gi")],
  ["hostCommands", new RegExp(`\\bThe ${N} prompts in`, "gi")],
  ["hostCommands", new RegExp(`prompt ทั้ง${TH}ตัวใน`, "g")],
  ["adapters", new RegExp(`\\b${N} executable adapter`, "gi")],
  ["adapters", new RegExp(`\\bThe ${N} adapters\\b`, "gi")],
  ["adapters", new RegExp(`adapter (?:ที่รันได้จริง|ทั้ง)\\s*${TH}`, "g")],
  ["evidenceCapabilities", new RegExp(`\\b${N} evidence capabilities`, "gi")],
  ["evidenceCapabilities", new RegExp(`of the ${N} capabilities`, "gi")],
  ["evidenceCapabilities", new RegExp(`capability ตัวไหนใน ${TH} ตัว`, "g")],
  ["readinessLayers", new RegExp(`scores the project in ${N} layers`, "gi")],
  ["readinessLayers", new RegExp(`ให้คะแนนโปรเจกต์\\s*${TH}\\s*ชั้น`, "g")],
  ["qualityContextKiB", /(?:within|ภายใน) (\d+(?:\.\d+)?) KiB/g],
  ["unitCoverageFloor", /changed unit code (?:needs|ที่) (\d+)%/g],
  ["integrationCoverageFloor", /(?:changed integration code|integration) (\d+)%/g],
  ["criticalJourneyCoverageFloor", /critical journey (\d+)%/g],
  ["crapMaximumNew", /(?:new function fails at CRAP|Function ใหม่ fail เมื่อ CRAP ตั้งแต่) (\d+)/gi],
  ["crapTolerancePoints", /max\((\d+) (?:point|คะแนน)/g],
  ["crapTolerancePoints", /"points": (\d+)/g],
  ["crapTolerancePercent", /max\(\d+ (?:point|คะแนน), (\d+)%/g],
  ["crapTolerancePercent", /"percent": (\d+)/g],
  ["crapWarning", /policy\.crap\.warning`? \((\d+)\)/g]
];

/** @returns {Promise<Record<string, string>>} each fact as the exact text a page shows */
export async function websiteFacts(root = REPO_ROOT) {
  const runtime = (path) => import(join(root, "src/harness/runtime", path));
  const [{ ADAPTERS, PROVIDER_CONTRACTS }, { DEFAULT_CONSUMER_QUALITY_POLICY: policy, CODEBASE_FLOORS },
    { QUALITY_CONTEXT_BYTES, QUALITY_CONTEXT_BUDGET_MS }, { DEFAULT_CRAP_REGRESSION_TOLERANCE: tolerance },
    { LAYERS }] = await Promise.all([
    runtime("evidence/provider-catalog.mjs"), runtime("quality/quality-policy.mjs"),
    runtime("quality/quality-context.mjs"), runtime("quality/quality-evaluator.mjs"),
    runtime("quality/pyramid-readiness.mjs")]);
  const protocol = json(root, "src/harness/protocol.json");
  const registry = json(root, "src/harness/commands.json");
  return Object.fromEntries(Object.entries({
    version: readFileSync(join(root, "VERSION"), "utf8").trim(),
    runtime: protocol.runtime,
    runtimeApi: protocol.runtimeApi,
    // Agent slash commands: one file each under src/commands.
    hostCommands: readdirSync(join(root, "src/commands")).filter((name) => name.endsWith(".md")).length,
    publicCliCommands: registry.commands.filter((row) => row.audience !== "internal").length,
    adapters: ADAPTERS.size,
    evidenceCapabilities: Object.keys(PROVIDER_CONTRACTS).length,
    readinessLayers: LAYERS.length,
    qualityContextKiB: QUALITY_CONTEXT_BYTES / 1024,
    qualityContextMs: QUALITY_CONTEXT_BUDGET_MS,
    unitCoverageFloor: policy.coverage.unitChangedMinimum,
    integrationCoverageFloor: policy.coverage.integrationChangedMinimum,
    criticalJourneyCoverageFloor: policy.coverage.criticalJourneyMinimum,
    crapMaximumNew: policy.crap.maximumNew,
    crapWarning: policy.crap.warning,
    complexityMaximumChanged: policy.complexity.maximumChanged,
    crapTolerancePoints: tolerance.points,
    crapTolerancePercent: tolerance.percent,
    fileSizeCeiling: policy.findings.fileSizeCeiling,
    functionSizeFloor: CODEBASE_FLOORS["function-size"].limit,
    cognitiveComplexityFloor: CODEBASE_FLOORS["cognitive-complexity"].limit,
    nestingFloor: CODEBASE_FLOORS["nesting-depth"].limit
  }).map(([name, value]) => [name, String(value)]));
}
