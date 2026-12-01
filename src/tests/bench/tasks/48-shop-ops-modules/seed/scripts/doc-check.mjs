// Fails when an exported function in src/ has no JSDoc block directly above it.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const files = [];
const walk = (dir) => { for (const name of readdirSync(dir)) { const path = join(dir, name);
  if (statSync(path).isDirectory()) walk(path); else if (path.endsWith(".js")) files.push(path); } };
walk("src");
const problems = [];
for (const file of files) {
  const text = readFileSync(file, "utf8");
  const exported = [...text.matchAll(/module\.exports\s*=\s*\{([^}]*)\}/g)].flatMap((match) =>
    match[1].split(",").map((name) => name.trim().split(":")[0].trim()).filter(Boolean));
  const lines = text.split("\n");
  for (const name of exported) {
    const index = lines.findIndex((line) => new RegExp(`^(?:async\\s+)?function\\s+${name}\\b|^const\\s+${name}\\s*=`).test(line));
    if (index < 0) continue;
    let above = index - 1;
    while (above >= 0 && lines[above].trim() === "") above -= 1;
    if (above < 0 || !lines[above].trim().endsWith("*/")) problems.push(`${file}:${index + 1} ${name} has no JSDoc block`);
  }
}
if (problems.length) { console.error(problems.join("\n")); process.exit(1); }
console.log(`docs-check: ${files.length} files ok`);
