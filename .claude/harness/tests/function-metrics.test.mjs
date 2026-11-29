// Function length and cognitive complexity, measured per function.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import {
  braceComplexity, cognitiveComplexityFindings, functionSizeFindings, functionsIn, maskCode, parseEslintFunctionJson
} from "../runtime/quality/function-metrics.mjs";

function project(t, files) {
  const root = mkdtempSync(join(tmpdir(), "function-metrics-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

// A JavaScript function exactly `lines` long, braces included.
const jsFunction = (name, lines) => `function ${name}(a) {\n${"  a += 1;\n".repeat(lines - 2)}}\n`;

test("a function longer than maxLines is a finding carrying its name and length", (t) => {
  const root = project(t, { "src/a.js": `${jsFunction("short", 10)}${jsFunction("tooLong", 81)}` });
  const findings = functionSizeFindings(root, { maxLines: 80 });
  assert.deepEqual(findings.map((row) => [row.rule, row.value, row.line]), [["function/size/tooLong", 81, 11]]);
  assert.match(findings[0].message, /tooLong is 81 lines \(limit 80\)/);
});

test("a function exactly at the limit is not a finding", (t) => {
  const root = project(t, { "src/a.js": jsFunction("exact", 80) });
  assert.deepEqual([...functionSizeFindings(root, {})], []);
});

test("a deeply nested Python function scores 16 and is over the default 15", (t) => {
  const source = [
    "def decide(a, b, c, d, e):",
    "    if a:",
    "        if b:",
    "            if c:",
    "                if d:",
    "                    if e and a:",
    "                        return 1",
    "    return 0",
    ""
  ].join("\n");
  const root = project(t, { "pkg/decide.py": source });
  const findings = cognitiveComplexityFindings(root, {});
  assert.deepEqual(findings.map((row) => [row.rule, row.value]), [["function/cognitive/decide", 16]]);
});

test("a long configuration object is not a function", (t) => {
  const body = Array.from({ length: 200 }, (_, index) => `  key${index}: { value: ${index} },`).join("\n");
  const root = project(t, { "src/config.js": `export const config = {\n${body}\n};\n` });
  assert.deepEqual([...functionSizeFindings(root, {})], []);
  assert.deepEqual([...cognitiveComplexityFindings(root, {})], []);
});

test("empty and whitespace-only files have no functions", (t) => {
  const root = project(t, { "src/empty.js": "", "src/blank.py": "   \n\n" });
  const findings = functionSizeFindings(root, {});
  assert.deepEqual([...findings], []);
  assert.equal(findings.measured, 2);
});

test("cognitive complexity follows SonarSource's increments for branches, nesting, and boolean runs", () => {
  assert.equal(braceComplexity("if (a) { for (;;) { if (b) {} } }"), 1 + 2 + 3);
  assert.equal(braceComplexity("if (a && b || c) {} else if (d) {} else {}"), 1 + 2 + 1 + 1);
  assert.equal(braceComplexity("for (x of y) if (x) z();"), 1 + 2, "a brace-less body nests");
  assert.equal(braceComplexity("do { x(); } while (a);"), 1);
  assert.equal(braceComplexity("const v = a ? b : c; const w = a?.b ?? c;"), 1);
  assert.equal(braceComplexity("switch (k) { case 1: break; }"), 1);
});

test("functions are found in Go, Java, Kotlin, PHP, and Ruby by their declarations", () => {
  const names = (path, text) => functionsIn(path, text).map((row) => row.name);
  assert.deepEqual(names("a.go", "package a\nfunc (s *S) Run(x int) (int, error) {\n\tif x > 0 {\n\t}\n\treturn 0, nil\n}\n"), ["Run"]);
  assert.deepEqual(names("A.java", "class A {\n  public int total(int a) throws X {\n    while (a > 0) { a--; }\n    return a;\n  }\n}\n"), ["total"]);
  assert.deepEqual(names("A.kt", "class A {\n  fun total(a: Int): Int {\n    return a\n  }\n}\n"), ["total"]);
  assert.deepEqual(names("a.php", "<?php\nclass A {\n  public function total($a) {\n    return $a;\n  }\n}\n"), ["total"]);
  assert.deepEqual(names("a.rb", "class A\n  def total(a)\n    a\n  end\nend\n"), ["total"]);
});

test("strings, comments, and regular expressions never open a block", () => {
  const masked = maskCode("const s = '{'; // {\nconst r = /[{]/g; const t = `a ${b ? '{' : 1} }`;\n", ".js");
  assert.equal((masked.match(/[{}]/g) || []).length, 0);
});

test("ESLint complexity and function-length messages become the same rules", () => {
  const report = JSON.stringify([{ filePath: "/repo/src/a.js", messages: [
    { ruleId: "sonarjs/cognitive-complexity", line: 3, message: "Refactor this function to reduce its Cognitive Complexity from 22 to the 15 allowed." },
    { ruleId: "complexity", line: 9, message: "Function 'load' has a complexity of 17. Maximum allowed is 10." },
    { ruleId: "max-lines-per-function", line: 20, message: "Function 'big' has too many lines (120). Maximum allowed is 80." },
    { ruleId: "no-unused-vars", line: 1, message: "x" }] }]);
  const findings = parseEslintFunctionJson(report, (path) => path.replace("/repo/", ""));
  assert.deepEqual(findings.map((row) => [row.path, row.rule, row.value]), [
    ["src/a.js", "function/cognitive/<anonymous>", 22],
    ["src/a.js", "function/cognitive/load", 17],
    ["src/a.js", "function/size/big", 120]
  ]);
});
