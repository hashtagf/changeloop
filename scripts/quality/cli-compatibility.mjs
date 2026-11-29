// The CLI's public surface is its command names and their flags, recorded in
// .claude/harness/commands.json. Removing a command or a flag breaks users'
// scripts and the agent contract, which the repository rules forbid without an
// explicit compatibility break. This compares the working tree's registry
// with the one at HEAD: inside a change sandbox HEAD is the change's base, so
// only what the change removes is reported. Repository-only; never shipped.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const REGISTRY = ".claude/harness/commands.json";

// Every command, CLI and runtime, by name with the union of the flags its
// rows name. Runtime commands are bare names (no usage), and many share a name
// with a CLI command, so a bare row adds the name without erasing the CLI
// row's flags; a row in another shape is skipped rather than guessed.
export function commandSurface(registry) {
  const surface = new Map();
  for (const entry of [...(registry?.commands || []), ...(registry?.runtimeCommands || [])]) {
    const row = typeof entry === "string" ? { name: entry } : entry;
    if (typeof row?.name !== "string" || !row.name) continue;
    const flags = surface.get(row.name) || new Set();
    for (const flag of String(row.usage || "").match(/--[a-z0-9][a-z0-9-]*/g) || []) flags.add(flag);
    surface.set(row.name, flags);
  }
  return surface;
}

/** Findings for commands and flags at `base` that `current` no longer has. */
export function cliCompatibilityFindings(base, current) {
  if (!base) return [];
  const before = commandSurface(base);
  const after = commandSurface(current);
  return [...before].flatMap(([name, flags]) => {
    if (!after.has(name)) return [{ path: REGISTRY, rule: `cli/removed-command/${name}`,
      message: `command '${name}' was removed; keep it (or alias it) unless the change authorizes a compatibility break` }];
    return [...flags].filter((flag) => !after.get(name).has(flag)).map((flag) => ({ path: REGISTRY,
      rule: `cli/removed-flag/${name}/${flag}`,
      message: `'${name}' no longer accepts ${flag}; keep it (or alias it) unless the change authorizes a compatibility break` }));
  });
}

// The registry at HEAD, or null when git has none (a fresh repository).
export function registryAtHead(root) {
  try {
    return JSON.parse(execFileSync("git", ["show", `HEAD:${REGISTRY}`], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }));
  } catch { return null; }
}

export function repositoryCliFindings(root) {
  return cliCompatibilityFindings(registryAtHead(root), JSON.parse(readFileSync(join(root, REGISTRY), "utf8")));
}
