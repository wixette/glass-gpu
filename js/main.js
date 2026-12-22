// The page starts here: it assembles the kernels, starts the Worker, opens the cube on the
// Standard GPU and hands over to the page (docs/architecture.md, section 6).
import pkg from "../package.json" with { type: "json" };
import { assemble } from "./gpu/asm.js";
import { createClient, startWorker } from "./run/client.js";
import { cube } from "./workloads/cube.js";
import { choiceOf, configOf } from "./ui/gpu.js";
import { startPage } from "./ui/page.js";
import { sentencesOf } from "./ui/plain.js";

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
    return [name, { words: p.words, args: p.args, code: Array.from(p.lines, (n) => lines[n - 1].trim()), plain: sentencesOf(source, p.lines) }];
  })));
  const client = createClient(await startWorker(pkg.version));
  // the GPU, as the address names it (U14)
  const choice = choiceOf(location.search);
  const { config, params } = await client.open({ config: configOf(choice), workload: "cube", programs });
  /** @param {import("./ui/gpu.js").Choice} c @param {object} p */
  const reopen = (c, p) => client.open({ config: configOf(c), workload: "cube", params: p, programs });
  /** @param {import("./ui/gpu.js").Choice} c @param {object} p */
  const record = (c, p) => client.record({ config: configOf(c), workload: "cube", params: p, programs });
  startPage({ client, config, params, programs, choice, reopen, record, workload: cube, version: pkg.version });
}

main().catch((e) => {
  status.textContent = `The simulator could not start: ${e instanceof Error ? e.message : e}`;
  throw e;
});
