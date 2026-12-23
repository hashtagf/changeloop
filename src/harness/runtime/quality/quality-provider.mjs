// What surrounds one lane's command: whether it can start, the workspace
// status it must leave unchanged, and the normalized report it produced.
import { existsSync } from "node:fs";
import { delimiter, isAbsolute, join, resolve } from "node:path";
import {
  normalizeCrapReport, normalizeMutationReport, validateCapabilityReport
} from "./quality-protocol.mjs";
import { FINDINGS_PROTOCOL, normalizeFindingsReport } from "./findings-ratchet.mjs";

export function executableExists(command, cwd) {
  if (!command) return false;
  if (command.includes("/") || command.includes("\\"))
    return existsSync(resolve(cwd, command));
  return String(process.env.PATH || "").split(delimiter)
    .some((directory) => existsSync(join(directory, command)));
}

export function cleanStatus(git, cwd) {
  const result = git(["status", "--porcelain=v1", "-z", "--untracked-files=all"], cwd);
  return result.status === 0 ? result.stdout : null;
}

export function safeOutputPath(repository, output, pathInside) {
  const absolute = resolve(repository.path, output);
  if (isAbsolute(output) || !pathInside(repository.path, absolute))
    throw new Error(`quality provider output escapes repository '${repository.id}': ${output}`);
  return absolute;
}

export function normalizeProviderResult(protocol, value, repository) {
  if (!protocol) return value;
  if (protocol === "foundation-quality-capabilities-v1") return validateCapabilityReport(value);
  const bound = { ...value, repository: repository.id,
    repositoryCommit: repository.head || null, workspaceDigest: repository.workspaceDigest };
  if (protocol === "foundation-crap-v1") return normalizeCrapReport(bound);
  if (protocol === "foundation-automated-mutation-v1") return normalizeMutationReport(bound);
  if (protocol === "foundation-mutation-v2") return value;
  if (protocol === FINDINGS_PROTOCOL) return normalizeFindingsReport(bound);
  throw new Error(`unsupported quality provider protocol '${protocol}'`);
}

// Why a lane cannot start (bad directory, missing tool, unsafe mutation
// isolation), or null when it can.
export function laneStartFailure(repository, capability, provider, command, cwd) {
  if (!cwd) return {
    repository: repository.id, capability, status: "fail", assurance: "missing",
    reason: existsSync(join(repository.path, provider.cwd))
      ? `lane directory '${provider.cwd}' resolves outside the repository`
      : `lane directory '${provider.cwd}' does not exist`,
    required: provider.required !== false
  };
  if (command.length && !executableExists(command[0], cwd)) return {
    repository: repository.id, capability, status: "unavailable", assurance: "missing",
    reason: `executable '${command[0]}' is unavailable`, required: provider.required !== false
  };
  if (capability === "automated-mutation" &&
      !["tool", "harness-sandbox"].includes(provider.isolation)) return {
    repository: repository.id, capability, status: "fail", assurance: "missing",
    reason: "automated mutation provider requires isolation tool|harness-sandbox",
    required: provider.required !== false
  };
  if (capability === "automated-mutation" && provider.isolation === "harness-sandbox" &&
      !repository.isSandbox) return {
    repository: repository.id, capability, status: "unavailable", assurance: "missing",
    reason: "harness-sandbox mutation requires --change and a selected isolated workspace",
    required: provider.required !== false
  };
  return null;
}
