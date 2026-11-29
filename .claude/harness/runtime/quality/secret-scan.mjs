// Secrets committed to the code, found without installing a tool. Each
// pattern is a provider's documented key shape, or an assignment of a long
// high-entropy string to a name such as `password` or `api_key`. A finding
// names the kind and the line, never the value. Placeholders (example,
// changeme, <...>, ${...}), fixtures, and test data are skipped. A project
// that runs gitleaks feeds its report through the `gitleaks-json` adapter.
import { readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { sourceFiles } from "./source-scan.mjs";

const MAXIMUM_FILE_BYTES = 512 * 1024;
const SCANNED = Object.freeze([".js", ".mjs", ".cjs", ".jsx", ".ts", ".tsx", ".mts", ".cts", ".vue", ".svelte",
  ".py", ".go", ".rb", ".php", ".java", ".kt", ".kts", ".scala", ".rs", ".cs", ".swift", ".sh", ".bash",
  ".env", ".json", ".yaml", ".yml", ".toml", ".ini", ".cfg", ".conf", ".properties", ".xml", ".tf", ".tfvars"]);
// Test data (test folders, fixtures, snapshots) holds made-up credentials on purpose.
// Files named by convention rather than extension: dotenv files and keys.
const SECRET_FILE = /^(?:\.env(?:\..+)?|id_(?:rsa|dsa|ecdsa|ed25519)|.+\.(?:pem|key|p12|pfx|keystore))$/;
const SKIPPED_PATH = /(^|\/)(tests?|__tests__|spec|fixtures?|testdata|__fixtures__|__snapshots__|examples?)\/|\.(test|spec)\.[^/]+$|(^|\/)package-lock\.json$|(^|\/)(yarn|pnpm)-lock\.ya?ml$|\.lock$/;

export const SECRET_RULES = Object.freeze([
  { id: "aws-access-key", pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/ },
  { id: "private-key", pattern: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY(?: BLOCK)?-----/ },
  { id: "github-token", pattern: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{60,})\b/ },
  { id: "gitlab-token", pattern: /\bglpat-[A-Za-z0-9_-]{20,}\b/ },
  { id: "slack-token", pattern: /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/ },
  { id: "stripe-secret-key", pattern: /\b[rs]k_live_[A-Za-z0-9]{20,}\b/ },
  { id: "google-api-key", pattern: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { id: "jwt", pattern: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/ }
]);

const ASSIGNMENT = /(?:^|[^A-Za-z0-9])((?:[A-Za-z0-9]+[_-])*(?:password|passwd|pwd|secret|token|api[_-]?key|access[_-]?key|private[_-]?key|client[_-]?secret|auth))["']?\s*[:=]\s*["'`]([^"'`\s]{12,})["'`]/i;
const PLACEHOLDER = /example|sample|dummy|changeme|change[_-]?me|placeholder|your[_-]|xxx|\*\*\*|<[^>]*>|\$\{|\{\{|%s|process\.env|os\.environ|getenv|redacted|not[_-]?a[_-]?secret|test/i;

// Shannon entropy in bits per character.
export function entropy(text) {
  const counts = new Map();
  for (const character of text) counts.set(character, (counts.get(character) || 0) + 1);
  let bits = 0;
  for (const count of counts.values()) { const share = count / text.length; bits -= share * Math.log2(share); }
  return bits;
}

// The secret one line carries, or null: a provider key shape first, then
// (outside minified lines) a credential-like literal assigned to a secret name.
export function lineSecret(line) {
  if (/secret-scan:\s*allow/.test(line)) return null;
  const shaped = SECRET_RULES.find((rule) => {
    const match = line.match(rule.pattern);
    return match && !PLACEHOLDER.test(match[0]);
  });
  if (shaped) return { rule: `secret/${shaped.id}`,
    message: `a ${shaped.id} is committed here; rotate it, remove it, and load it from the environment or a secret store` };
  if (line.length > 2000) return null;
  const assigned = line.match(ASSIGNMENT);
  return assigned && credentialLike(assigned[2]) ? { rule: "secret/assigned-credential",
    message: `'${assigned[1]}' is set to a literal that looks like a real credential; load it from the environment or a secret store` } : null;
}

// A credential literal is ASCII, mixes letters with digits, and is not a
// placeholder or low-entropy text; prose and labels are not.
function credentialLike(value) {
  return !PLACEHOLDER.test(value) && /^[\x21-\x7e]+$/.test(value) && /[A-Za-z]/.test(value) && /\d/.test(value) &&
    entropy(value) >= 3.5;
}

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
