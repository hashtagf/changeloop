// Secrets committed to the code, found without installing a tool. Each
// pattern is a provider's documented key shape, or an assignment of a long
// high-entropy string to a name such as `password` or `api_key`. A finding
// names the kind and the line, never the value. Placeholders (example,
// changeme, <...>, ${...}), fixtures, and test data are skipped. A project
// that runs gitleaks feeds its report through the `gitleaks-json` adapter.
import { readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { sourceFiles } from "./source-scan.mjs";
import { lineSecret } from "../core/secret-lines.mjs";

const MAXIMUM_FILE_BYTES = 512 * 1024;
const SCANNED = Object.freeze([".js", ".mjs", ".cjs", ".jsx", ".ts", ".tsx", ".mts", ".cts", ".vue", ".svelte",
  ".py", ".go", ".rb", ".php", ".java", ".kt", ".kts", ".scala", ".rs", ".cs", ".swift", ".sh", ".bash",
  ".env", ".json", ".yaml", ".yml", ".toml", ".ini", ".cfg", ".conf", ".properties", ".xml", ".tf", ".tfvars"]);
// Test data (test folders, fixtures, snapshots) holds made-up credentials on purpose.
// Files named by convention rather than extension: dotenv files and keys.
const SECRET_FILE = /^(?:\.env(?:\..+)?|id_(?:rsa|dsa|ecdsa|ed25519)|.+\.(?:pem|key|p12|pfx|keystore))$/;
const SKIPPED_PATH = /(^|\/)(tests?|__tests__|spec|fixtures?|testdata|__fixtures__|__snapshots__|examples?)\/|\.(test|spec)\.[^/]+$|(^|\/)package-lock\.json$|(^|\/)(yarn|pnpm)-lock\.ya?ml$|\.lock$/;

// Line rules (key shapes, credential assignments) live in core/secret-lines.mjs.
// Findings in one file's text: [{ path, rule, line, message }].
export function secretsIn(path, text) {
  if (SKIPPED_PATH.test(path)) return [];
  return text.split("\n").flatMap((line, index) => {
    const found = lineSecret(line);
    return found ? [{ path, line: index + 1, ...found }] : [];
  });
}

/** @param {string} root @param {Record<string, any>} [provider] @param {{ files?: string[] }} [options] */
export function secretScanFindings(root, provider = {}, { files } = {}) {
  const named = files ? [] : sourceFiles(root, { ...provider, include: ["**/.env*", "**/*.pem", "**/*.key", "**/id_*"] },
    ["", ".pem", ".key", ".local", ".production", ".development", ".staging", ".test"]).filter((path) => SECRET_FILE.test(basename(path)));
  const scanned = [...new Set([...(files || sourceFiles(root, provider, SCANNED)), ...named])].filter((path) => {
    try { return statSync(join(root, path)).size <= MAXIMUM_FILE_BYTES; } catch { return false; }
  });
  const findings = scanned.flatMap((path) => secretsIn(path, readFileSync(join(root, path), "utf8")));
  return Object.assign(findings, { measured: scanned.length });
}

// `gitleaks detect --report-format json --report-path -`: [{ RuleID, File, StartLine }].
export function parseGitleaksJson(source) {
  const text = String(source || "").trim();
  if (!text) throw new Error("gitleaks printed no report; pass --report-path - so the report reaches the lane");
  const rows = JSON.parse(text);
  if (!Array.isArray(rows)) throw new Error("gitleaks JSON report must be an array");
  return rows.map((row) => ({ path: String(row.File || "").replace(/^\.\//, ""), rule: `secret/${row.RuleID || "unknown"}`,
    line: row.StartLine, message: `${row.Description || row.RuleID || "secret"} (gitleaks); rotate and remove it` }));
}
