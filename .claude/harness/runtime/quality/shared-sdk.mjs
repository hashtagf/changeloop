// Shared SDKs declared in the feature map (`sdks`): a module every caller
// must go through (a payment SDK that requires an idempotency key, a UI
// component library), with the imports it wraps listed in `forbids`. Code
// outside the SDK that imports a forbidden package directly is an
// `sdk/bypass/<id>` finding whose message says why and what to use instead.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { GRAPH_EXTENSIONS, importSpecifiers } from "./import-graph.mjs";
import { isTestPath, pathIn, readFeatureMapFile } from "./data-domains.mjs";
import { sourceFiles } from "./source-scan.mjs";

const list = (value) => Array.isArray(value) ? value : [];

export function sdksOf(map) {
  return list(map?.sdks).filter((sdk) => sdk && typeof sdk.id === "string" && list(sdk.forbids).length);
}

// `stripe` forbids `stripe` and `stripe/x`; `com.stripe` forbids `com.stripe.X`;
// `Stripe` forbids PHP `Stripe\X`.
export function forbids(specifier, forbidden) {
  if (specifier === forbidden) return true;
  return ["/", ".", "\\"].some((separator) => specifier.startsWith(`${forbidden}${separator}`));
}

/** @param {string} root @param {Record<string, any>} [provider] @param {{ files?: string[], map?: any }} [options] */
export function sharedSdkFindings(root, provider = {}, { files, map } = {}) {
  const featureMap = map === undefined ? readFeatureMapFile(root) : map;
  const sdks = sdksOf(featureMap);
  const scanned = files || sourceFiles(root, provider, GRAPH_EXTENSIONS);
  const readable = scanned.filter((path) => GRAPH_EXTENSIONS.some((extension) => path.endsWith(extension)));
  const findings = [];
  if (sdks.length) for (const path of readable) {
    if (isTestPath(path)) continue;
    let text;
    try { text = readFileSync(join(root, path), "utf8"); } catch { continue; }
    for (const row of importSpecifiers(path, text)) for (const sdk of sdks) {
      if (pathIn(path, sdk.paths)) continue;
      const forbidden = list(sdk.forbids).find((name) => forbids(row.specifier, name));
      if (forbidden) findings.push({ path, rule: `sdk/bypass/${sdk.id}`, line: row.line,
        message: `imports ${row.specifier} directly; use the '${sdk.id}' SDK${sdk.reason ? ` (${sdk.reason})` : ""}` });
    }
  }
  return Object.assign(findings, { measured: readable.length });
}
