// The website as served after the docs build: every internal link and anchor
// resolves, pages pass the accessibility lint, and lang matches the locale.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";

import {
  builtSiteFindings, langFindings, linkFindings, serving, sitePages, siteResolver
} from "../../../scripts/docs/built-site-check.mjs";

const page = (lang, body) => `<!doctype html><html lang="${lang}"><head><meta charset="utf-8">` +
  `<meta name="viewport" content="width=device-width"><title>t</title></head><body><main><h1>T</h1>${body}</main></body></html>`;

// A served directory: URL-shaped paths to HTML.
function site(t, pages) {
  const dir = mkdtempSync(join(tmpdir(), "built-site-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  Object.entries(pages).forEach(([name, html]) => {
    const target = join(dir, name);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, html);
  });
  return dir;
}

const GOOD = {
  "index.html": page("en", '<a href="docs/">Docs</a><a href="/docs/install/#homebrew">Brew</a><a href="https://x.test/">x</a>'),
  "styles.css": "",
  "docs/index.html": page("en", '<link rel="stylesheet" href="/styles.css"><a href="../">Home</a><a href="#top" id="top">Top</a>'),
  "docs/install/index.html": page("en", '<h2 id="homebrew">Homebrew</h2><a href="/docs/th/">ไทย</a>'),
  "docs/th/index.html": page("th", '<a href="/docs/install/">Install</a>')
};

test("a built site whose links, anchors, lang, and markup are sound has no findings", async (t) => {
  assert.deepEqual(await builtSiteFindings({ site: site(t, GOOD) }), []);
});

test("a missing page, a missing anchor, and a wrong lang are findings", (t) => {
  const root = site(t, { ...GOOD,
    "docs/index.html": page("en", '<a href="/docs/gone/">x</a><a href="/docs/install/#nope">y</a><img src="/missing.png" alt="m">'),
    "docs/th/index.html": page("en", "") });
  const pages = sitePages({ site: root });
  assert.deepEqual(linkFindings(pages, siteResolver({ site: root })).map((row) => row.detail).sort(),
    ["/docs/gone/ does not resolve", "/docs/install/#nope: no #nope on the page", "/missing.png does not resolve"]);
  assert.deepEqual(langFindings(pages).map((row) => `${row.at} ${row.detail}`), ["/docs/th/ lang is en, expected th"]);
});

test("markup the accessibility lint rejects is a finding on the built page", async (t) => {
  const root = site(t, { ...GOOD, "docs/install/index.html": page("en", '<h2 id="homebrew">H</h2><h4>skip</h4><img src="/styles.css">') });
  const rules = (await builtSiteFindings({ site: root })).filter((row) => row.check === "a11y").map((row) => row.detail);
  assert.ok(rules.some((detail) => detail.includes("require-img-alt")));
  assert.ok(rules.some((detail) => detail.includes("no-skip-heading-levels")));
});

test("without a docs build the check fails rather than passing", async (t) => {
  const root = site(t, { "index.html": page("en", "") });
  assert.equal((await builtSiteFindings({ site: root }))[0].check, "build");
});

test("the local server serves resolved files and 404s the rest", async (t) => {
  const root = site(t, GOOD);
  await serving(siteResolver({ site: root }), async (origin) => {
    assert.equal((await fetch(`${origin}/docs/install/`)).status, 200);
    assert.match((await fetch(`${origin}/styles.css`)).headers.get("content-type"), /text\/css/);
    assert.equal((await fetch(`${origin}/docs/gone/`)).status, 404);
  });
});
