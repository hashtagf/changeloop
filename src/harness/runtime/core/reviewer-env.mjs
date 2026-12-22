// The environment a reviewer CLI runs with. A reviewer reads repository text
// that may be hostile, so it receives only what a CLI needs to start and sign
// in, never the whole shell (2026-12-17 harness audit, finding 10): process
// basics, locale, proxy and certificate settings, its own provider's auth
// variables, cloud credentials only when Claude Code is set to that cloud, and
// any names the reviewer's `envFrom` lists.

const EXACT = new Set([
  "PATH", "HOME", "USER", "LOGNAME", "SHELL", "TMPDIR", "TMP", "TEMP", "LANG", "TERM", "TZ",
  "COLORTERM", "NO_COLOR", "FORCE_COLOR", "SystemRoot", "SYSTEMROOT", "ComSpec", "PATHEXT",
  "APPDATA", "LOCALAPPDATA", "USERPROFILE", "HOMEDRIVE", "HOMEPATH",
  "XDG_CONFIG_HOME", "XDG_DATA_HOME", "XDG_CACHE_HOME", "XDG_STATE_HOME", "XDG_RUNTIME_DIR",
  "NODE_EXTRA_CA_CERTS", "SSL_CERT_FILE", "SSL_CERT_DIR", "REQUESTS_CA_BUNDLE",
  "HTTP_PROXY", "HTTPS_PROXY", "NO_PROXY", "ALL_PROXY", "http_proxy", "https_proxy", "no_proxy", "all_proxy"
]);
const PREFIXES = ["LC_", "ANTHROPIC_", "CLAUDE_CODE_", "CLAUDE_CONFIG_DIR", "CODEX_", "OPENAI_", "OPENROUTER_", "PI_"];
const BEDROCK = ["AWS_PROFILE", "AWS_REGION", "AWS_DEFAULT_REGION", "AWS_ACCESS_KEY_ID",
  "AWS_SECRET_ACCESS_KEY", "AWS_SESSION_TOKEN", "AWS_BEARER_TOKEN_BEDROCK", "AWS_CONFIG_FILE",
  "AWS_SHARED_CREDENTIALS_FILE"];
const VERTEX = ["GOOGLE_APPLICATION_CREDENTIALS", "GOOGLE_CLOUD_PROJECT", "CLOUD_ML_REGION", "CLOUDSDK_CONFIG"];
const on = (value) => Boolean(value) && !["0", "false", ""].includes(String(value).trim().toLowerCase());

/** The allow-listed environment for a reviewer child, with the change id set. */
export function reviewerEnvironment(env = {}, changeId = "", envFrom = []) {
  const extra = new Set([
    ...(on(env.CLAUDE_CODE_USE_BEDROCK) ? BEDROCK : []),
    ...(on(env.CLAUDE_CODE_USE_VERTEX) ? VERTEX : []),
    ...(Array.isArray(envFrom) ? envFrom.map(String) : [])
  ]);
  const out = {};
  for (const [key, value] of Object.entries(env)) {
    if (value === undefined) continue;
    if (EXACT.has(key) || extra.has(key) || PREFIXES.some((prefix) => key.startsWith(prefix))) out[key] = value;
  }
  delete out.CLAUDECODE;
  if (changeId !== null) out.FOUNDATION_CHANGE_ID = changeId;
  return out;
}
