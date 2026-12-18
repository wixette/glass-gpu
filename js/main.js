// The page starts here: it assembles the kernels, starts the Worker, opens the cube on the
// Standard GPU and hands over to the page (docs/architecture.md, section 6).
import pkg from "../package.json" with { type: "json" };
import { assemble } from "./gpu/asm.js";
import { PRESETS } from "./gpu/config.js";
import { createClient, startWorker } from "./run/client.js";
import { cube } from "./workloads/cube.js";
import { startPage } from "./ui/page.js";

const status = /** @type {HTMLElement} */ (document.getElementById("status"));

/** The version is in this module's own address, and the kernels' addresses get it too (tools/stamp.mjs). */
const stamp = new URL(import.meta.url).search;

async function main() {
  const programs = Object.fromEntries(await Promise.all(cube.kernels.map(async (name) => {
    const source = await (await fetch(new URL(`../kernels/${name}.asm`, import.meta.url).href + stamp)).text();
    const p = assemble(source, name);
    if (p.errors.length) throw new Error(`${name}: ${JSON.stringify(p.errors)}`);
    // each instruction's line of source, for the core view
    const lines = source.split(/\r?\n/);
    return [name, { words: p.words, args: p.args, code: Array.from(p.lines, (n) => lines[n - 1].trim()) }];
  })));
  const client = createClient(await startWorker(pkg.version));
  // the GPU can be named in the address: ?gpu=tiny, standard or big
  const asked = new URLSearchParams(location.search).get("gpu") ?? "";
  const preset = /** @type {keyof typeof PRESETS} */ (asked in PRESETS ? asked : "standard");
  const { config, params } = await client.open({ config: PRESETS[preset], workload: "cube", programs });
  startPage({ client, config, params, programs, preset, workload: cube, version: pkg.version });
}

main().catch((e) => {
  status.textContent = `The simulator could not start: ${e instanceof Error ? e.message : e}`;
  throw e;
});
