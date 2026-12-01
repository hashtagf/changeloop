// The processes a benchmark project left running, found through /proc or ps,
// and the bounded wait for them to exit before scoring. Split from run.mjs
// (file-size ceiling).
import { existsSync, readFileSync, readdirSync, readlinkSync, realpathSync } from "node:fs";

export function parentPid(pid) {
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
    return Number(stat.slice(stat.lastIndexOf(")") + 2).split(" ")[1]) || null;
  } catch { return null; }
}

// Processes still working inside the disposable project. Claude Code runs each
// Bash tool command in its own process group, so stopping the host group can
// leave a harness command (for example a Land) running on. Linux-only; other
// platforms report none rather than guess.
export function projectProcessIds(project) {
  if (process.platform !== "linux" || !existsSync("/proc")) return [];
  let root;
  try { root = realpathSync(project); } catch { return []; }
  const excluded = new Set();
  for (let pid = process.pid; pid && !excluded.has(pid); pid = parentPid(pid))
    excluded.add(pid);
  const ids = [];
  for (const entry of readdirSync("/proc")) {
    if (!/^\d+$/.test(entry) || excluded.has(Number(entry))) continue;
    let cwd;
    try { cwd = readlinkSync(`/proc/${entry}/cwd`); } catch { continue; }
    if (cwd === root || cwd.startsWith(`${root}/`)) ids.push(Number(entry));
  }
  return ids;
}

// Wait for host-orphaned project processes before anything reads, lands in, or
// removes the project; force-stop only what outlives the bound.
export async function settleProjectProcesses(project, { timeoutMs = 60000, pollMs = 200 } = {}) {
  const deadline = Date.now() + timeoutMs;
  let ids = projectProcessIds(project);
  const observed = ids.length;
  while (ids.length && Date.now() < deadline) {
    await new Promise((done) => setTimeout(done, pollMs));
    ids = projectProcessIds(project);
  }
  for (const pid of ids) { try { process.kill(pid, "SIGKILL"); } catch {} }
  return { observed, killed: ids.length };
}
