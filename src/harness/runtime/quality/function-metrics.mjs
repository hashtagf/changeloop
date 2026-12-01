// Function length and cognitive complexity without a parser. A file is first
// masked (string, comment, and regular-expression contents blanked, lines
// kept), then functions are found from the shape before each `{` in brace
// languages and from `def` indentation in Python and Ruby. Cognitive
// complexity follows SonarSource's main rules: +1 for each branch, loop,
// catch, ternary, and run of like boolean operators, plus the nesting level
// for the structures that nest. An approximation; a project with eslint's
// `complexity`/`sonarjs/cognitive-complexity` rules can feed those instead.
import { readFileSync } from "node:fs";
import { join, posix } from "node:path";
import { sourceFiles } from "./source-scan.mjs";

export const DEFAULT_MAX_FUNCTION_LINES = 80;
export const DEFAULT_MAX_COGNITIVE_COMPLEXITY = 15;

const BRACE = Object.freeze([".js", ".mjs", ".cjs", ".jsx", ".ts", ".tsx", ".mts", ".cts", ".vue", ".svelte",
  ".go", ".java", ".kt", ".kts", ".scala", ".php", ".cs", ".c", ".h", ".cc", ".cpp", ".hpp", ".rs", ".swift"]);
const INDENT = Object.freeze([".py", ".rb"]);
export const FUNCTION_EXTENSIONS = Object.freeze([...BRACE, ...INDENT]);
const JS_LIKE = new Set([".js", ".mjs", ".cjs", ".jsx", ".ts", ".tsx", ".mts", ".cts", ".vue", ".svelte"]);
const MAXIMUM_FILE_BYTES = 512 * 1024;

const REGEX_PRECEDES = /(?:^|[(,=:[!&|?{};+\-*%<>~^]|\b(?:return|typeof|case|in|of|void|yield|await))\s*$/;

// String, comment, and regex contents become spaces; newlines and code stay.
// Template-literal `${...}` expressions stay code (their delimiters blank).
export function maskCode(text, extension) {
  const js = JS_LIKE.has(extension);
  const hashComments = [".py", ".rb", ".php"].includes(extension);
  const slashComments = !INDENT.includes(extension);
  const python = extension === ".py";
  const charLiteralOnly = !js && ![".php", ".py", ".rb"].includes(extension);
  const out = [];
  const keep = (character) => out.push(character);
  const blank = (character) => out.push(character === "\n" ? "\n" : " ");
  // "code" frames inside templates count their own braces to find the closing `}`.
  /** @type {Array<{ mode: string, depth?: number }>} */
  const modes = [{ mode: "code", depth: 0 }];
  let index = 0;
  const recent = () => out.slice(-48).join("");
  while (index < text.length) {
    const character = text[index];
    const next = text[index + 1];
    const frame = modes.at(-1);
    if (frame.mode === "template") {
      if (character === "\\") { blank(character); index += 1; if (index < text.length) blank(text[index++]); continue; }
      if (character === "`") { keep(character); modes.pop(); index += 1; continue; }
      if (character === "$" && next === "{") { blank("$"); blank("{"); index += 2; modes.push({ mode: "code", depth: 0 }); continue; }
      blank(character); index += 1;
      continue;
    }
    if (slashComments && character === "/" && next === "/") {
      while (index < text.length && text[index] !== "\n") blank(text[index++]);
      continue;
    }
    if (slashComments && character === "/" && next === "*") {
      blank(text[index++]); blank(text[index++]);
      while (index < text.length && !(text[index] === "*" && text[index + 1] === "/")) blank(text[index++]);
      if (index < text.length) { blank(text[index++]); blank(text[index++]); }
      continue;
    }
    if (hashComments && character === "#" && !(extension === ".php" && next === "[")) {
      while (index < text.length && text[index] !== "\n") blank(text[index++]);
      continue;
    }
    if (python && (text.startsWith('"""', index) || text.startsWith("'''", index))) {
      const quote = text.slice(index, index + 3);
      keep(quote[0]); blank(quote[1]); blank(quote[2]); index += 3;
      while (index < text.length && !text.startsWith(quote, index)) blank(text[index++]);
      if (index < text.length) { blank(quote[0]); blank(quote[1]); keep(quote[2]); index += 3; }
      continue;
    }
    if (js && character === "/" && REGEX_PRECEDES.test(recent())) {
      keep("/"); index += 1;
      let inClass = false;
      while (index < text.length && text[index] !== "\n" && (inClass || text[index] !== "/")) {
        if (text[index] === "\\") { blank(text[index++]); if (index < text.length && text[index] !== "\n") blank(text[index++]); continue; }
        if (text[index] === "[") inClass = true;
        else if (text[index] === "]") inClass = false;
        blank(text[index++]);
      }
      if (index < text.length && text[index] === "/") keep(text[index++]);
      continue;
    }
    if (js && character === "`") { keep(character); index += 1; modes.push({ mode: "template" }); continue; }
    if (character === "'" && charLiteralOnly && !/^'(\\.|[^\\'\n])'/.test(text.slice(index, index + 4))) {
      keep(character); index += 1;
      continue;
    }
    if (character === '"' || character === "'" || (character === "`" && extension === ".go")) {
      const raw = character === "`";
      keep(character); index += 1;
      while (index < text.length && text[index] !== character && (raw || text[index] !== "\n")) {
        if (!raw && text[index] === "\\") { blank(text[index++]); if (index < text.length && text[index] !== "\n") blank(text[index++]); continue; }
        blank(text[index++]);
      }
      if (index < text.length && text[index] === character) keep(text[index++]);
      continue;
    }
    if (modes.length > 1) {
      if (character === "{") frame.depth += 1;
      if (character === "}") {
        if (frame.depth === 0) { blank("}"); modes.pop(); index += 1; continue; }
        frame.depth -= 1;
      }
    }
    keep(character); index += 1;
  }
  return out.join("");
}

const CONTROL = new Set(["if", "else", "for", "foreach", "while", "switch", "catch", "try", "do", "finally", "with",
  "synchronized", "lock", "using", "unsafe", "select", "case", "default", "match", "loop", "when", "return", "new",
  "defer", "go", "static"]);
const TYPE_BODY = /^(?:(?:export|public|private|protected|internal|abstract|sealed|final|data|open|static|declare|default)\s+)*(class|interface|struct|enum|impl|namespace|module|object|trait|record|union|extension|protocol|package|type)\b/;
const FUNCTION_KEYWORD = /\b(function|func|fn|fun)\b/;

// The statement text before a `{`: back to `;`, `{`, `}` or an unclosed `(`/`[`.
function headerBefore(masked, brace) {
  let depth = 0;
  let index = brace - 1;
  for (; index >= 0; index -= 1) {
    const character = masked[index];
    if (character === ")" || character === "]") depth += 1;
    else if (character === "(" || character === "[") { if (depth === 0) break; depth -= 1; }
    else if (depth === 0 && (character === ";" || character === "{" || character === "}")) break;
  }
  const start = index + 1;
  const raw = masked.slice(start, brace);
  const offset = raw.search(/\S/);
  return { text: raw.replace(/\s+/g, " ").trim(), start: offset < 0 ? brace : start + offset };
}

function functionName(header) {
  const keyword = header.match(/\bfunction\s*\*?\s*([A-Za-z_$][\w$]*)/) ||
    header.match(/\bfunc\s*(?:\([^)]*\)\s*)?([A-Za-z_]\w*)\s*[(<[]/) ||
    header.match(/\bfun\s+(?:<[^>]*>\s*)?(?:[\w.]+\.)?([A-Za-z_]\w*)/) ||
    header.match(/\bfn\s+([A-Za-z_]\w*)/);
  if (keyword) return keyword[1];
  const assigned = header.match(/([A-Za-z_$][\w$]*)\s*(?::[^=]*)?[=:]\s*(?:async\s*)?(?:function\b|\(|[A-Za-z_$][\w$]*\s*=>)/);
  if (assigned) return assigned[1];
  const method = header.match(/([A-Za-z_$][\w$]*)\s*(?:<[^()]*>)?\s*\([^()]*(?:\([^()]*\)[^()]*)*\)\s*(?::[^{}]*|throws[^{}]*|->[^{}]*)?$/);
  return method ? method[1] : "<anonymous>";
}

function isFunctionHeader(header) {
  if (/(=>|->)\s*$/.test(header)) return true;
  const first = header.match(/^@?[A-Za-z_$][\w$]*/)?.[0];
  if (FUNCTION_KEYWORD.test(header)) return !(first && CONTROL.has(first) && first !== "return" && first !== "static");
  if (!first || CONTROL.has(first) || TYPE_BODY.test(header)) return false;
  return /[A-Za-z_$][\w$]*\s*(?:<[^()]*>)?\s*\([^()]*(?:\([^()]*\)[^()]*)*\)\s*(?::[^{}=]*|throws[^{}]*|->[^{}]*)?$/.test(header);
}

const lineOf = (lineStarts, index) => {
  let low = 0;
  let high = lineStarts.length - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (lineStarts[middle] <= index) low = middle; else high = middle - 1;
  }
  return low + 1;
};

// Cognitive complexity of a masked brace-language body (between its braces).
// A brace-less body (`for (...) if (x) y;`) nests too, until its statement ends.
const HEADED = new Set(["if", "for", "foreach", "while", "switch", "catch"]);
// Words that branch or open a function only in some languages: `match` is a
// Rust branch but an ordinary JavaScript variable.
const LANGUAGE_WORDS = {
  js: { branch: [], lambda: ["function", "=>"] },
  go: { branch: ["select"], lambda: ["func"] },
  rust: { branch: ["match", "loop"], lambda: ["fn"] },
  kotlin: { branch: ["when"], lambda: ["fun", "->"] },
  swift: { branch: [], lambda: ["func"] },
  php: { branch: ["foreach"], lambda: ["function", "fn"] },
  jvm: { branch: [], lambda: ["->", "=>"] }
};
const LANGUAGE_OF = { ".go": "go", ".rs": "rust", ".kt": "kotlin", ".kts": "kotlin", ".swift": "swift", ".php": "php",
  ".java": "jvm", ".scala": "jvm", ".cs": "jvm", ".c": "jvm", ".h": "jvm", ".cc": "jvm", ".cpp": "jvm", ".hpp": "jvm" };

export function braceComplexity(body, extension = ".js") {
  const words = LANGUAGE_WORDS[LANGUAGE_OF[extension] || "js"];
  const branches = new Set(["for", "switch", "catch", "do", ...words.branch]);
  const lambdas = new Set(words.lambda);
  const tokens = body.match(/[A-Za-z_$][\w$]*|\d[\w.]*|&&|\|\||\?\?|\?\.|=>|->|[{}();?:,]/g) || [];
  let score = 0;
  let nesting = 0;
  let pending = 0;
  let paren = 0;
  let virtual = 0;
  let awaiting = false;
  let header = null;
  const blocks = [];
  const operators = [null];
  let previous = null;
  let lastClosed = null;
  let skipIf = false;
  const nestBody = () => { virtual += 1; nesting += 1; pending = Math.max(0, pending - 1); };
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    const following = tokens[index + 1];
    if (HEADED.has(token)) awaiting = true;
    switch (token) {
      case "else":
        score += 1;
        if (following === "if") { skipIf = true; pending += 1; }
        else if (following === "{") pending += 1;
        else nestBody();
        break;
      case "if":
        if (skipIf) skipIf = false; else { score += 1 + nesting; pending += 1; }
        break;
      case "while":
        if (previous === "}" && lastClosed === "do") { awaiting = false; break; }
        score += 1 + nesting; pending += 1;
        break;
      case "?":
        if (following !== ":" && following !== ")" && following !== ",") score += 1 + nesting;
        break;
      case "&&": case "||":
        if (operators[operators.length - 1] !== token) score += 1;
        operators[operators.length - 1] = token;
        break;
      case "(":
        paren += 1; operators.push(null);
        if (awaiting && header === null) { header = paren; awaiting = false; }
        break;
      case ")":
        if (operators.length > 1) operators.pop();
        if (header === paren) { header = null; if (following !== "{" && following !== ";") nestBody(); }
        paren = Math.max(0, paren - 1);
        break;
      case "{": {
        awaiting = false;
        const nests = pending > 0;
        if (nests) { nesting += 1; pending = 0; }
        blocks.push({ nests, virtual, opener: previous === "do" ? "do" : null });
        virtual = 0;
        operators[operators.length - 1] = null;
        break;
      }
      case "}": {
        const block = blocks.pop();
        if (block?.nests) nesting = Math.max(0, nesting - 1);
        // The block was the body of the brace-less statements around it.
        nesting = Math.max(0, nesting - virtual - (block?.virtual || 0));
        virtual = 0;
        lastClosed = block?.opener || null;
        operators[operators.length - 1] = null;
        break;
      }
      case ";":
        if (paren === 0) {
          pending = 0; nesting = Math.max(0, nesting - virtual); virtual = 0;
          operators[operators.length - 1] = null;
        }
        break;
      default:
        if (branches.has(token)) { score += 1 + nesting; pending += 1; }
        else if (lambdas.has(token)) pending += 1;
    }
    previous = token;
  }
  return score;
}

// A header can run back over earlier statements of a language without
// semicolons; the function starts on the line that names it.
function ownStart(masked, start, brace, name) {
  const raw = masked.slice(start, brace);
  const pattern = name === "<anonymous>" ? /\b(function|func|fn|fun)\b|=>|->/
    : new RegExp(`(^|[^\\w$])${name.replace(/[$]/g, "\\$")}(?![\\w$])`);
  const found = raw.search(pattern);
  if (found < 0) return start;
  const lineStart = raw.lastIndexOf("\n", found);
  if (lineStart < 0) return start;
  return start + lineStart + 1 + raw.slice(lineStart + 1).search(/\S/);
}

function braceFunctions(masked, extension) {
  const lineStarts = [0];
  for (let index = 0; index < masked.length; index += 1) if (masked[index] === "\n") lineStarts.push(index + 1);
  const stack = [];
  const functions = [];
  for (let index = 0; index < masked.length; index += 1) {
    const character = masked[index];
    if (character === "{") {
      const header = headerBefore(masked, index);
      if (!isFunctionHeader(header.text)) { stack.push(null); continue; }
      const name = functionName(header.text);
      stack.push({ name, start: ownStart(masked, header.start, index, name), open: index });
    } else if (character === "}") {
      const frame = stack.pop();
      if (!frame) continue;
      const line = lineOf(lineStarts, frame.start);
      const endLine = lineOf(lineStarts, index);
      functions.push({ name: frame.name, line, endLine, lines: endLine - line + 1,
        complexity: braceComplexity(masked.slice(frame.open + 1, index), extension) });
    }
  }
  return functions.sort((left, right) => left.line - right.line);
}

const INDENT_KEYWORDS = {
  ".py": { score: new Set(["if", "for", "while", "except"]), flat: new Set(["elif", "else"]), bool: /\b(and|or)\b/g },
  ".rb": { score: new Set(["if", "unless", "for", "while", "until", "rescue", "case"]), flat: new Set(["elsif", "else"]),
    bool: /&&|\|\||\b(and|or)\b/g }
};

function indentOf(line) {
  return line.replace(/\t/g, "    ").match(/^ */)[0].length;
}

// Cognitive complexity of indented body lines (masked), nesting by indentation.
export function indentComplexity(lines, extension) {
  const words = INDENT_KEYWORDS[extension];
  const stack = [];
  let score = 0;
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim() || /^\s*end\b/.test(line)) continue;
    const indent = indentOf(line);
    while (stack.length && stack.at(-1).indent >= indent) stack.pop();
    const nesting = stack.filter((row) => row.nests).length;
    const first = line.trim().match(/^[A-Za-z_]\w*/)?.[0];
    const opens = extension === ".py" ? /:\s*$/.test(line) : true;
    if (first && words.score.has(first)) { score += 1 + nesting; stack.push({ indent, nests: opens }); }
    else if (first && words.flat.has(first)) { score += 1; stack.push({ indent, nests: opens }); }
    else if (first === "def" || /\blambda\b/.test(line)) { if (first === "def") stack.push({ indent, nests: true }); }
    else if (opens && extension === ".py") stack.push({ indent, nests: false });
    else if (extension === ".rb" && /\b(do|begin)\b\s*(\|[^|]*\|)?\s*$/.test(line)) stack.push({ indent, nests: /\bdo\b/.test(line) });
    const body = first && (words.score.has(first) || words.flat.has(first)) ? line.trim().slice(first.length) : line;
    if (extension === ".py" && /\S\s+if\s.+\selse\b/.test(body)) score += 1 + nesting;
    let last = null;
    for (const match of line.matchAll(words.bool)) {
      const operator = match[0] === "and" ? "&&" : match[0] === "or" ? "||" : match[0];
      if (operator !== last) score += 1;
      last = operator;
    }
  }
  return score;
}

function indentFunctions(masked, extension) {
  const lines = masked.split("\n");
  const functions = [];
  lines.forEach((line, index) => {
    const match = line.match(/^(\s*)(?:async\s+)?def\s+(?:self\.)?([A-Za-z_]\w*[?!]?)/);
    if (!match) return;
    const indent = indentOf(line);
    let signatureEnd = index;
    if (extension === ".py") {
      let balance = 0;
      for (let cursor = index; cursor < lines.length; cursor += 1) {
        for (const character of lines[cursor]) balance += character === "(" ? 1 : character === ")" ? -1 : 0;
        if (balance <= 0 && /:\s*$/.test(lines[cursor].trimEnd())) { signatureEnd = cursor; break; }
      }
    }
    let end = signatureEnd;
    for (let cursor = signatureEnd + 1; cursor < lines.length; cursor += 1) {
      const text = lines[cursor];
      if (!text.trim()) continue;
      if (indentOf(text) <= indent) {
        if (extension === ".rb" && /^\s*end\b/.test(text) && indentOf(text) === indent) end = cursor;
        break;
      }
      end = cursor;
    }
    functions.push({ name: match[2], line: index + 1, endLine: end + 1, lines: end - index + 1,
      complexity: indentComplexity(lines.slice(signatureEnd + 1, end + 1), extension) });
  });
  return functions;
}

// Every function of one file: [{ name, line, endLine, lines, complexity }].
export function functionsIn(path, text) {
  const extension = posix.extname(path);
  if (!FUNCTION_EXTENSIONS.includes(extension) || !text.trim()) return [];
  const masked = maskCode(text, extension);
  return INDENT.includes(extension) ? indentFunctions(masked, extension) : braceFunctions(masked, extension);
}

function limitOf(provider, key, fallback) {
  const value = provider[key] === undefined ? fallback : Number(provider[key]);
  if (!Number.isInteger(value) || value < 1) throw new Error(`${key} must be a positive integer`);
  return value;
}

function measuredFiles(root, provider, files) {
  return (files || sourceFiles(root, provider, FUNCTION_EXTENSIONS)).filter((path) => {
    if (!FUNCTION_EXTENSIONS.includes(posix.extname(path))) return false;
    try { return readFileSync(join(root, path)).length <= MAXIMUM_FILE_BYTES; } catch { return false; }
  });
}

function functionFindings(root, provider, files, finding) {
  const scanned = measuredFiles(root, provider, files);
  const findings = scanned.flatMap((path) => functionsIn(path, readFileSync(join(root, path), "utf8")).flatMap(
    (row) => finding(path, row) || []));
  return Object.assign(findings, { measured: scanned.length });
}

// `function/size/<name>` per function longer than maxLines (default 80),
// carrying its length, so a long function may shrink but never grow.
/** @param {string} root @param {Record<string, any>} [provider] @param {{ files?: string[], map?: any }} [options] */
export function functionSizeFindings(root, provider = {}, { files } = {}) {
  const limit = limitOf(provider, "maxLines", DEFAULT_MAX_FUNCTION_LINES);
  return functionFindings(root, provider, files, (path, row) => row.lines > limit ? {
    path, rule: `function/size/${row.name}`, line: row.line, value: row.lines,
    message: `${row.name} is ${row.lines} lines (limit ${limit}); extract its steps into named functions` } : null);
}

// `function/cognitive/<name>` per function over maxComplexity (default 15).
/** @param {string} root @param {Record<string, any>} [provider] @param {{ files?: string[], map?: any }} [options] */
export function cognitiveComplexityFindings(root, provider = {}, { files } = {}) {
  const limit = limitOf(provider, "maxComplexity", DEFAULT_MAX_COGNITIVE_COMPLEXITY);
  return functionFindings(root, provider, files, (path, row) => row.complexity > limit ? {
    path, rule: `function/cognitive/${row.name}`, line: row.line, value: row.complexity,
    message: `${row.name} has cognitive complexity ${row.complexity} (limit ${limit}); return early, ` +
      "split the branches into functions, or name the conditions" } : null);
}

// ESLint `-f json` with `complexity`, `sonarjs/cognitive-complexity`, or
// `max-lines-per-function`: the same rule names as the built-in lanes.
export function parseEslintFunctionJson(source, relativePath) {
  const files = JSON.parse(source);
  if (!Array.isArray(files)) throw new Error("ESLint JSON report must be an array");
  return files.flatMap((file) => (file.messages || []).flatMap((message) => {
    const name = message.message.match(/(?:function|method|arrow function)\s+'([^']+)'/i)?.[1] || "<anonymous>";
    const numbers = (message.message.match(/\d+/g) || []).map(Number);
    if (message.ruleId === "complexity" || message.ruleId === "sonarjs/cognitive-complexity")
      return [{ path: relativePath(file.filePath), rule: `function/cognitive/${name}`, line: message.line,
        value: numbers[0] ?? 0, message: message.message }];
    if (message.ruleId === "max-lines-per-function")
      return [{ path: relativePath(file.filePath), rule: `function/size/${name}`, line: message.line,
        value: numbers[0] ?? 0, message: message.message }];
    return [];
  }));
}
