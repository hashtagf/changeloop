// Layered architecture for the module-boundaries lane: a template (hexagonal,
// clean, layered) names the layers of every module from innermost to
// outermost, and a module glob expands it across the repository, e.g.
// `backend/internal/modules/*` with domain, port, application, adapter.
// Inside one module a layer may import itself and every inner layer. Across
// modules only the template's `crossModule` edges are allowed (hexagonal:
// an adapter may use another module's domain and port). Optional paths
// outside the modules complete the picture: `shared` (kernel) is importable
// by everyone and depends on nothing but itself; `outer` (platform) is
// importable only by the outermost layer and may not reach into the modules.
// `forbidden` lists import specifiers the `pure` layers must not use (ORM,
// HTTP, cloud SDK). Every finding carries a fix hint. Pure functions: the
// import edges come from the caller, so every language the import graph reads
// is judged the same way.
import { pathMatches } from "./quality-evaluator.mjs";

export const LAYER_TEMPLATES = Object.freeze({
  hexagonal: { layers: ["domain", "port", "application", "adapter"], crossModule: { adapter: ["domain", "port"] },
    pure: ["domain", "port", "application"] },
  clean: { layers: ["entities", "usecases", "adapters", "frameworks"], crossModule: { adapters: ["entities"], frameworks: ["entities"] },
    pure: ["entities", "usecases"] },
  layered: { layers: ["data", "service", "presentation"], crossModule: {}, pure: ["data"] }
});

const NAME = /^[a-z0-9][a-z0-9_-]*$/;
const strings = (value) => Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === "string" && item);

function resolveSpec(layers) {
  if (!layers || typeof layers !== "object" || Array.isArray(layers)) throw new Error("layers must be an object");
  const template = layers.template === undefined ? null : LAYER_TEMPLATES[layers.template];
  if (layers.template !== undefined && !template)
    throw new Error(`layers.template must be one of ${Object.keys(LAYER_TEMPLATES).join(", ")}`);
  const names = layers.layers ?? template?.layers;
  if (!Array.isArray(names) || names.length < 2 || new Set(names).size !== names.length || names.some((name) => !NAME.test(name)))
    throw new Error("layers needs a template or layers: [innermost, ..., outermost] of at least two unique names");
  const module = typeof layers.module === "string" ? [layers.module] : layers.module;
  if (!strings(module)) throw new Error("layers.module requires a glob such as backend/internal/modules/*");
  const crossModule = layers.crossModule ?? template?.crossModule ?? {};
  for (const [from, targets] of Object.entries(crossModule))
    if (!names.includes(from) || !Array.isArray(targets) || targets.some((target) => !names.includes(target)))
      throw new Error("layers.crossModule maps a declared layer to declared layers");
  const pure = layers.pure ?? template?.pure ?? [];
  if (!Array.isArray(pure) || pure.some((name) => !names.includes(name))) throw new Error("layers.pure names declared layers");
  for (const key of ["shared", "outer", "forbidden"])
    if (layers[key] !== undefined && !strings(layers[key])) throw new Error(`layers.${key} must list globs`);
  return { names, module, crossModule, pure, shared: layers.shared || [], outer: layers.outer || [],
    forbidden: layers.forbidden || [] };
}

export function validateLayers(layers) {
  return resolveSpec(layers);
}

const SEGMENT = (part) => part === "**" ? ".+" : part === "*" ? "[^/]+"
  : part.replace(/[.+^${}()|[\]\\?]/g, "\\$&").replace(/\*/g, "[^/]*");
const moduleRegExp = (glob) => new RegExp(`^(${glob.replace(/^\.\//, "").replace(/\/+$/, "").split("/").map(SEGMENT).join("/")})/([^/]+)(?:/|$)`);

const specCache = new WeakMap();
function compiled(layers) {
  let entry = specCache.get(layers);
  if (!entry) {
    const spec = resolveSpec(layers);
    entry = { spec, expressions: spec.module.map(moduleRegExp) };
    specCache.set(layers, entry);
  }
  return entry;
}

function classify(path, entry) {
  for (const expression of entry.expressions) {
    const match = path.match(expression);
    const index = match ? entry.spec.names.indexOf(match[2]) : -1;
    if (index >= 0) return { kind: "layer", module: match[1], layer: match[2], index };
  }
  if (pathMatches(path, entry.spec.shared)) return { kind: "shared" };
  if (pathMatches(path, entry.spec.outer)) return { kind: "outer" };
  return null;
}

// `config` is a module-boundaries provider ({ layers }) or the layers object.
// → { module, layer, mayImport } for a file inside a layered module (mayImport:
// the layers of the same module it may import, itself first), else null.
export function layerOf(path, config) {
  const layers = config?.layers && !Array.isArray(config.layers) ? config.layers : config;
  const entry = compiled(layers);
  const site = classify(String(path).replaceAll("\\", "/").replace(/^\.\//, ""), entry);
  if (site?.kind !== "layer") return null;
  const { names, crossModule } = entry.spec;
  return { module: site.module, layer: site.layer,
    mayImport: [site.layer, ...names.slice(0, site.index).reverse()],
    mayImportOtherModules: crossModule[site.layer] || [] };
}

const HINTS = {
  "domain->": "domain depends on nothing outward; move the needed type into domain or pass it in as a value",
  "port->": "port only declares contracts over domain types; move the implementation outward and keep the interface here",
  "->adapter": "declare an interface in port and inject the adapter's implementation from the composition root",
  "->outer": "inner layers must not reach shared infrastructure; declare an interface in port and inject it",
  "inward": "depend inward only; invert the dependency with an interface declared in the inner layer and inject it",
  "cross": "reach another module only through its allowed layers; expose what you need there or move the shared code into shared",
  "shared": "shared code depends on nothing but shared code; move the dependency out or invert it",
  "outer": "infrastructure must not depend on the modules; inject module behaviour from the composition root"
};

function hintFor(from, to, innermost) {
  if (from === "shared") return HINTS.shared;
  if (from === "outer") return HINTS.outer;
  if (to === "outer") return HINTS["->outer"];
  if (to === "adapter" || to === "adapters" || to === "frameworks") return HINTS["->adapter"];
  if (from === innermost) return HINTS["domain->"];
  if (from === "port") return HINTS["port->"];
  return HINTS.inward;
}

const finding = (edge, rule, message) => ({ path: edge.path, rule, line: edge.line, message: message.slice(0, 300) });

// edges: [{ path, line, specifier, target: string | null }] → findings. A
// target of null is an import that leaves the scanned files (a package, the
// standard library); only `forbidden` judges those.
export function layerFindings(edges, layers) {
  const entry = compiled(layers);
  const { names, crossModule, pure, forbidden } = entry.spec;
  const findings = [];
  const seen = new Set();
  for (const edge of edges) {
    const key = `${edge.path}\0${edge.line}\0${edge.specifier}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const from = classify(edge.path, entry);
    if (!from) continue;
    if (!edge.target) {
      if (from.kind === "layer" && pure.includes(from.layer) && pathMatches(edge.specifier, forbidden))
        findings.push(finding(edge, `purity/${from.layer}`,
          `${from.layer} must not import ${edge.specifier}; keep ${from.layer} free of frameworks and SDKs and reach them through an adapter behind a port`));
      continue;
    }
    const to = classify(edge.target, entry);
    if (!to || edge.target === edge.path) continue;
    const label = (site) => site.kind === "layer" ? site.layer : site.kind;
    let allowed;
    if (from.kind === "shared") allowed = to.kind === "shared";
    else if (from.kind === "outer") allowed = to.kind !== "layer";
    else if (to.kind === "shared") allowed = true;
    else if (to.kind === "outer") allowed = from.index === names.length - 1;
    else if (to.module === from.module) allowed = to.index <= from.index;
    else allowed = (crossModule[from.layer] || []).includes(to.layer);
    if (allowed) continue;
    const cross = from.kind === "layer" && to.kind === "layer" && to.module !== from.module;
    const prefix = cross ? "boundary/cross-module/" : "boundary/";
    const hint = cross ? HINTS.cross : hintFor(label(from), label(to), names[0]);
    const where = cross ? ` of another module (${to.module})` : "";
    findings.push(finding(edge, `${prefix}${label(from)}->${label(to)}`,
      `${label(from)} must not import ${label(to)}${where} (${edge.specifier}); ${hint}`));
  }
  return findings;
}
