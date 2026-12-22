import { existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";

// A change that declares `fixes: [<id>]` restores behavior an archived change
// agreed. Round 1 of the 2026-12-17 A/B shipped a fix whose scenario kept the
// regression at the analogous boundary (5000 points stayed 5%, while the
// archived spec granted 10% from 5000): nothing put that spec in front of the
// builder. The archived change's spec files join the Build read set.

function files(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((entry) => entry.isDirectory() ? files(join(dir, entry.name))
      : entry.isFile() ? [join(dir, entry.name)] : []);
}

/** Spec files of each archived change `fixes` names, found next to the packet. */
export function fixedChangeSpecFiles(packetDir, fixes = []) {
  const archive = join(dirname(packetDir), "archive");
  if (!(fixes || []).length || !existsSync(archive)) return [];
  const folders = readdirSync(archive);
  return fixes.flatMap((id) => folders.filter((name) => name === id || name.replace(/^\d{4}-\d{2}-\d{2}-/, "") === id)
    .flatMap((name) => files(join(archive, name, "specs"))));
}

export function fixedChangeInstruction(fixes = []) {
  return (fixes || []).length
    ? `This change fixes ${fixes.join(", ")}: its archived spec is in contextFiles. Every scenario, test, and ` +
      "code path must agree with it at each analogous boundary, not only the reported one; if a scenario " +
      "contradicts it, amend the agreement instead of building the contradiction."
    : null;
}
