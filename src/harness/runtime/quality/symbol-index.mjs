// Top-level symbol names a file declares, read with one regular expression per
// import-graph language: enough to tell an agent what a related file offers
// without sending its contents. Unknown languages have no symbols.
import { languageOf } from "./import-graph.mjs";

const PATTERNS = {
  js: /^export\s+(?:default\s+)?(?:declare\s+)?(?:abstract\s+)?(?:async\s+)?(?:function\*?|class|const|let|var|interface|type|enum)\s+([A-Za-z_$][\w$]*)/gm,
  py: /^(?:async\s+)?(?:def|class)\s+([A-Za-z_]\w*)/gm,
  go: /^func\s+(?:\([^)]*\)\s*)?([A-Z]\w*)/gm,
  rb: /^\s*(?:def|class|module)\s+(?:self\.)?([A-Za-z_]\w*)/gm,
  jvm: /^\s*(?:public\s+)?(?:data\s+|abstract\s+|final\s+|open\s+)*(?:class|interface|enum|record|object|fun)\s+([A-Za-z_]\w*)/gm,
  php: /^\s*(?:(?:public|abstract|final)\s+)*(?:function|class|interface|trait)\s+([A-Za-z_]\w*)/gm
};

export const MAX_SYMBOLS = 8;

/** @param {string} path @param {string} text @returns {string[]} */
export function topLevelSymbols(path, text) {
  const pattern = PATTERNS[languageOf(path) || ""];
  if (!pattern) return [];
  return [...new Set([...String(text || "").matchAll(pattern)].map((match) => match[1]))].slice(0, MAX_SYMBOLS);
}
