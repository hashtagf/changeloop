// Whether one line of text carries a secret: a provider's documented key
// shape, or a long high-entropy literal assigned to a name such as `password`
// or `api_key`. Placeholders (example, changeme, <...>, ${...}) are not
// secrets. Shared by the quality secret scan and by anything that shows log
// lines to an agent, so both recognize the same secrets.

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
