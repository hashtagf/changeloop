#!/usr/bin/env node
// Checks the website as it is served, after the docs build:
//
//   links   every internal href/src in every built page resolves to a file, and
//           every #anchor to an id on the target page (sidebar, pagination, and
//           links written in components included, which website-check cannot see)
//   a11y    the static accessibility rules of scripts/lint/ui-a11y.mjs on every
//           built page (headings, names, alt text, ids, roles)
//   lang    a page under /docs/th/ declares lang="th", every other page "en"
//   rendered (--rendered) every built docs page served locally and opened in
//           Chrome at desktop and phone widths: axe-core serious/critical
//           findings and sideways scroll fail (scripts/ui/rendered-check.mjs)
//
// The site is the landing page (website/) with the built docs (website/docs/dist)
// at /docs/, or one assembled directory (--site, as the Pages workflow builds it).
// Repository-only; never shipped.
//
//   node scripts/docs/built-site-check.mjs [--site <dir>] [--rendered]   exit 1 on any finding
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, posix, relative, resolve } from "node:path";
import { REPO_ROOT } from "./feature-map.mjs";
import { lintUi } from "../lint/ui-a11y.mjs";
import { checkPages } from "../ui/rendered-check.mjs";

const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript",
  ".svg": "image/svg+xml", ".json": "application/json", ".png": "image/png", ".woff2": "font/woff2" };

/** URL path → file, for an assembled directory or the repository's two roots. */
export function siteResolver({ site = null, root = REPO_ROOT } = {}) {
  const roots = site ? [["/", resolve(site)]]
    : [["/docs/", join(root, "website/docs/dist")], ["/", join(root, "website")]];
  return (urlPath) => {
    const [prefix, dir] = roots.find(([mount]) => urlPath.startsWith(mount)) || [];
    if (!dir) return null;
    const rest = decodeURIComponent(urlPath.slice(prefix.length));
    if (!site && prefix === "/" && rest.startsWith("docs/")) return null; // the docs source tree is not served
    const base = join(dir, rest);
    for (const candidate of [base, join(base, "index.html"), `${base}.html`])
      if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
    return null;
  };
}

/** Every served HTML page as { url, file }. */
export function sitePages({ site = null, root = REPO_ROOT } = {}) {
  const walk = (dir, url, skipDocs) => readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      if (name === "node_modules" || (skipDocs && name === "docs" && url === "/")) return [];
      return walk(path, `${url}${name}/`, false);
    }
    return name.endsWith(".html") ? [{ url: name === "index.html" ? url : `${url}${name}`, file: path }] : [];
  });
  return site ? walk(resolve(site), "/", false)
    : [...walk(join(root, "website"), "/", true), ...walk(join(root, "website/docs/dist"), "/docs/", false)];
}

const ids = new Map();
function idsOf(file) {
  if (!ids.has(file)) ids.set(file, new Set([...readFileSync(file, "utf8").matchAll(/\s(?:id|name)="([^"]+)"/g)].map((match) => match[1])));
  return ids.get(file);
}

const lineOf = (text, index) => text.slice(0, index).split("\n").length;

export function linkFindings(pages, resolveUrl) {
  const findings = [];
  for (const page of pages) {
    const html = readFileSync(page.file, "utf8");
    for (const match of html.matchAll(/\s(?:href|src)="([^"]*)"/g)) {
      const value = match[1].replace(/&amp;/g, "&");
      if (!value || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(value)) continue; // external, mailto:, data:
      const [pathAndQuery, anchor] = value.split("#");
      const path = pathAndQuery.split("?")[0];
      const url = !path ? page.url : path.startsWith("/") ? path : posix.join(page.url.endsWith("/") ? page.url : posix.dirname(page.url), path);
      const file = path ? resolveUrl(url) : page.file;
      const at = `${page.url}:${lineOf(html, match.index)}`;
      if (!file) findings.push({ check: "links", at, detail: `${value} does not resolve` });
      else if (anchor && file.endsWith(".html") && !idsOf(file).has(decodeURIComponent(anchor)))
        findings.push({ check: "links", at, detail: `${value}: no #${anchor} on the page` });
    }
  }
  return findings;
}

export function langFindings(pages) {
  return pages.flatMap((page) => {
    const html = readFileSync(page.file, "utf8");
    const lang = /<html[^>]*\slang="([^"]+)"/.exec(html)?.[1];
    if (/^<!doctype html>\s*<title>Redirecting/i.test(html.trim())) return []; // Astro redirect stub
    const expected = page.url.startsWith("/docs/th/") ? "th" : "en";
    return lang?.split("-")[0] === expected ? [] : [{ check: "lang", at: page.url, detail: `lang is ${lang ?? "missing"}, expected ${expected}` }];
  });
}

export async function a11yFindings(pages) {
  // ui-a11y lints repository-relative globs from a root; lint each page from its own folder.
  const findings = [];
  for (const page of pages) {
    const dir = resolve(page.file, "..");
    for (const row of await lintUi(dir, [relative(dir, page.file)]))
      findings.push({ check: "a11y", at: `${page.url}:${row.line}`, detail: `[${row.rule}] ${row.message}` });
  }
  return findings;
}

// Serves the site on a free local port while `work(origin)` runs.
export async function serving(resolveUrl, work) {
  const server = createServer((request, response) => {
    const file = resolveUrl(new URL(request.url, "http://local").pathname);
    if (!file) { response.writeHead(404); response.end(); return; }
    response.writeHead(200, { "content-type": TYPES[posix.extname(file)] || "application/octet-stream" });
    response.end(readFileSync(file));
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  try { return await work(`http://127.0.0.1:${server.address().port}`); }
  finally { server.close(); }
}

// The landing page and demo are the rendered check's own pages; here every
// built docs page is rendered from the local server.
export async function renderedFindings(pages, resolveUrl) {
  const docs = pages.filter((page) => page.url.startsWith("/docs/") && !page.url.endsWith("404.html"));
  const { findings } = await serving(resolveUrl, (origin) => checkPages({ out: join(tmpdir(), "built-site-rendered"),
    pages: docs.map((page) => ({ name: page.url, url: `${origin}${page.url}`, screenshot: false })) }));
  return findings.map((row) => ({ check: "rendered", at: `${row.page} (${row.viewport})`, detail: `[${row.rule}, ${row.impact}] ${row.detail}` }));
}

export async function builtSiteFindings({ site = null, root = REPO_ROOT, rendered = false } = {}) {
  const pages = sitePages({ site, root });
  if (!pages.some((page) => page.url.startsWith("/docs/")))
    return [{ check: "build", at: "/docs/", detail: "no built docs: run `npm run build` in website/docs first" }];
  const resolveUrl = siteResolver({ site, root });
  return [...linkFindings(pages, resolveUrl), ...langFindings(pages), ...await a11yFindings(pages),
    ...(rendered ? await renderedFindings(pages, resolveUrl) : [])];
}

export async function main(argv = process.argv.slice(2), root = REPO_ROOT, out = console) {
  const siteAt = argv.indexOf("--site");
  const findings = await builtSiteFindings({ site: siteAt >= 0 ? argv[siteAt + 1] : null, root, rendered: argv.includes("--rendered") });
  for (const row of findings) out.error(`built site: ${row.at} [${row.check}] ${row.detail}`);
  if (findings.length) return 1;
  out.log("built site: every link and anchor resolves, pages pass the accessibility lint, and lang matches the locale");
  return 0;
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href)
  process.exitCode = await main();
