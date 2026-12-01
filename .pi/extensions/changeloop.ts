// Development loader for this source checkout. Consumer projects use init --host pi.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { createBashTool, createLocalBashOperations } from "@earendil-works/pi-coding-agent";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
// native-import.mjs is cached for the life of the Pi process, so it only offers
// the frozen importNative; the evolving loader is fetched by content revision.
import { importNative } from '../lib/native-import.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const bin = join(root, ".pi/bin");
const quote = (value: string) => `'${value.replaceAll("'", "'\\''")}'`;
// The adapter imports runtime and hook modules; any of them changing is a new revision.
const sources = (dir: string): string[] => !existsSync(dir) ? [] : readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)
  .flatMap((entry) => entry.isDirectory() ? (entry.name === "node_modules" || entry.name === "tests" ? [] : sources(join(dir, entry.name)))
    : /\.(mjs|js|json)$/.test(entry.name) ? [join(dir, entry.name)] : []);

export default async function changeloop(pi: ExtensionAPI) {
  // Change Loop is developed directly in this repository, not through its own
  // lifecycle (AGENTS.md): loading the source harness into maintainer sessions
  // made its guards and digests act on the code being edited. Set
  // CHANGELOOP_DOGFOOD=1 to load it, e.g. to try the Pi adapter by hand.
  if (process.env.CHANGELOOP_DOGFOOD !== "1") return;
  // Pi reloads this TS entry, but native ESM otherwise retains the old adapter graph.
  const adapter = join(root, 'src/harness/adapters/pi-extension.mjs');
  const hash = createHash('sha256');
  for (const file of ["harness", "hooks"].flatMap((dir) => sources(join(root, "src", dir)))) hash.update(file).update('\0').update(readFileSync(file)).update('\0');
  const loader = join(root, '.pi/lib/revision-import.mjs');
  const loaderUrl = new URL(pathToFileURL(loader).href);
  // Not 'pi-revision': the resolve hook would push the loader's hash onto the adapter graph.
  loaderUrl.searchParams.set('pi-loader', createHash('sha256').update(readFileSync(loader)).digest('hex'));
  const { importRevision } = await importNative(loaderUrl.href);
  const { default: install } = await importRevision(pathToFileURL(adapter).href, hash.digest('hex'), pathToFileURL(join(root, 'src')).href);
  install(pi, {
    projectRoot: root,
    hostExecutable: "bash",
    hostPrefixArgs: [join(root, "cli.sh")],
    createBashTool(cwd: string, options: any = {}) {
      return createBashTool(cwd, {
        ...options,
        spawnHook(input) {
          const result = options.spawnHook ? options.spawnHook(input) : input;
          return { ...result, env: { ...result.env, PATH: `${bin}:${result.env.PATH || ""}` } };
        },
      });
    },
    createLocalBashOperations() {
      const local = createLocalBashOperations();
      return {
        exec(command: string, cwd: string, options: any) {
          return local.exec(`export PATH=${quote(`${bin}:${process.env.PATH || ""}`)}\n${command}`, cwd, options);
        },
      };
    },
  });
}
