#!/usr/bin/env node
// Is the live website built from the latest commit that changed it?
//
// The Pages deploy writes version.json ({ "commit": "<sha>" }) into the site.
// The site is fresh when that commit contains the latest commit touching the
// site's sources; otherwise a deploy was missed (GitHub does not always fire
// the push trigger). Repository-only; used by .github/workflows/pages.yml.
//
//   node scripts/docs/site-freshness.mjs                 exit 0 fresh, 1 stale, 2 unreachable
//   node scripts/docs/site-freshness.mjs --expect <sha>  wait until the site serves <sha>
import { spawnSync } from "node:child_process";
import { REPO_ROOT } from "./feature-map.mjs";

export const SITE = "https://changeloop.ai";
export const SITE_SOURCES = ["website", ".github/workflows/pages.yml"];

const git = (args, root) => spawnSync("git", args, { cwd: root, encoding: "utf8" });

/** The latest commit on HEAD that changed the site's sources. */
export function latestSiteCommit(root = REPO_ROOT) {
  return git(["log", "-1", "--format=%H", "HEAD", "--", ...SITE_SOURCES], root).stdout.trim() || null;
}

/**
 * fresh   the live commit is, or descends from, the latest site commit
 * stale   no live commit, one this history does not know, or an older one
 */
export function freshness({ latest, live, contains }) {
  if (!latest) return { status: "unknown", reason: "no commit changed the site sources" };
  if (!live) return { status: "stale", reason: "the live site does not state its commit" };
  if (live === latest || contains(latest, live)) return { status: "fresh", reason: `the live site is built from ${live.slice(0, 8)}` };
  return { status: "stale", reason: `the live site is built from ${live.slice(0, 8)}; ${latest.slice(0, 8)} changed the site after it` };
}

export async function liveCommit(site = SITE, fetchImpl = fetch) {
  const response = await fetchImpl(`${site}/version.json?at=${Date.now()}`, { headers: { "cache-control": "no-cache" } });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`${site}/version.json answered ${response.status}`);
  const body = await response.json();
  return typeof body.commit === "string" ? body.commit : null;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function main(argv = process.argv.slice(2), root = REPO_ROOT, out = console) {
  const expectAt = argv.indexOf("--expect");
  try {
    if (expectAt >= 0) {
      const expected = argv[expectAt + 1];
      // The Pages CDN may serve the previous build for a few minutes.
      for (let attempt = 1; attempt <= 20; attempt += 1) {
        const live = await liveCommit();
        if (live === expected) { out.log(`site freshness: live site serves ${expected.slice(0, 8)}`); return 0; }
        if (attempt < 20) await sleep(30_000);
        else out.error(`site freshness: live site still serves ${live?.slice(0, 8) ?? "no commit"}, expected ${expected.slice(0, 8)}`);
      }
      return 1;
    }
    const contains = (ancestor, descendant) => git(["merge-base", "--is-ancestor", ancestor, descendant], root).status === 0;
    const result = freshness({ latest: latestSiteCommit(root), live: await liveCommit(), contains });
    out.log(`site freshness: ${result.status}: ${result.reason}`);
    return result.status === "stale" ? 1 : 0;
  } catch (error) {
    out.error(`site freshness: unreachable: ${error.message}`);
    return 2;
  }
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href)
  process.exitCode = await main();
