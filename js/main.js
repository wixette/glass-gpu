// The page starts here: it assembles the kernels, starts the Worker, opens the cube on the
// Standard GPU, or what the address names, and hands over to the page (docs/app-architecture.md, section 5).
import pkg from "../package.json" with { type: "json" };
import { assemble } from "./gpu/asm.js";
import { loadLocale, pickLocale, setLocale, t } from "./l10n/l10n.js";
import { createClient, startWorker } from "./run/client.js";
import { RUNS, choiceOf, configOf, fileOf, ofRuns } from "./run/gpu.js";
import { createPrograms } from "./ui/mine.js";
import { startPage } from "./ui/page.js";
import { sentencesOf } from "./ui/plain.js";

const status = /** @type {HTMLElement} */ (document.getElementById("status"));

/** The version is in this module's own address, and the kernels' addresses get it too (tools/stamp.mjs). */
const stamp = new URL(import.meta.url).search;

/** The language: what the address says, or what was chosen here before, or the browser's, or English. */
async function language() {
  let kept = null;
  try { kept = localStorage.getItem("glass-gpu.language"); } catch { /* none kept */ }
  const l = pickLocale(new URLSearchParams(location.search).get("lang"), kept, navigator.languages);
  // without its file, the page is in English
  await loadLocale(l).then(() => setLocale(l), () => {});
}

const speaks = language();

async function main() {
  /** Each file's source. @type {Record<string, string>} */ const sources = {};
  /** @param {string} name  of a file in kernels/ */
  async function load(name) {
    const file = await fetch(new URL(`../kernels/${name}.asm`, import.meta.url).href + stamp);
    if (!file.ok) throw new Error(`kernels/${name}.asm: ${file.status}`);
    const source = await file.text();
    const p = assemble(source, name);
    if (p.errors.length) throw new Error(`${name}: ${JSON.stringify(p.errors)}`);
    // each instruction's line of source, for the core view
    const lines = source.split(/\r?\n/);
    sources[name] = source;
    return { words: p.words, args: p.args, labels: p.labels, code: Array.from(p.lines, (n) => lines[n - 1].trim()), plain: sentencesOf(source, p.lines), file: name };
  }
  const files = [...new Set(/** @type {import("./run/gpu.js").Runs[]} */ (Object.keys(RUNS)).flatMap((r) => RUNS[r].workload.kernels.map((k) => fileOf(r, k))))];
  const loaded = Object.fromEntries(await Promise.all(files.map(async (name) => /** @type {const} */ ([name, await load(name)]))));
  /** The kernels of a built-in program, as they are in the files. @param {import("./run/gpu.js").Choice["runs"]} runs */
  const originals = (runs = undefined) => Object.fromEntries(RUNS[runs ?? "cube"].workload.kernels.map((k) => [k, loaded[fileOf(runs ?? "cube", k)]]));
  // one of the reader's own programs is opened as what it was made from; one that isn't here, as what the address says besides
  const mine = createPrograms(() => localStorage), named = choiceOf(location.search), its = mine.get(named.mine);
  const { mine: wanted, runs: _, ...rest } = named, choice = its ? { ...ofRuns(its.runs), mine: its.id, ...rest } : { ...(named.runs && { runs: named.runs }), ...rest };
  /** What is to run: the page puts the learner's own in place of some of them (U76). */
  const programs = originals(choice.runs);
  const client = createClient(await startWorker(pkg.version));
  /** @param {import("./run/gpu.js").Choice} c @param {object} p  what differs from how it runs on the page */
  const asked = (c, p) => { const { engine, params } = RUNS[c.runs ?? "cube"]; return { config: configOf(c), workload: engine, params: { ...params, ...p }, programs }; };
  const { config, params } = await client.open(asked(choice, {}));
  /** @param {import("./run/gpu.js").Choice} c @param {object} p @param {number} [cycleLimit] */
  const reopen = (c, p, cycleLimit) => client.open({ ...asked(c, p), cycleLimit });
  /** @param {import("./run/gpu.js").Choice} c @param {object} p */
  const record = (c, p) => client.record(asked(c, p));
  /** @param {import("./run/gpu.js").Choice} c @param {object} p */
  const measure = (c, p) => client.measure({ ...asked(c, p), programs: originals(c.runs) });
  await speaks;
  startPage({ client, config, params, programs, originals, sources, choice, lost: !!wanted && !its, mine, reopen, record, measure, version: pkg.version });
  // from the second visit on, the page works without a network (sw.js); not while one works on it
  if (location.protocol === "https:") navigator.serviceWorker?.register("sw.js").catch(() => { /* it needs the network, then */ });
}

main().catch(async (e) => {
  await speaks;
  status.textContent = t("status.noStart", { message: e instanceof Error ? e.message : String(e) });
  throw e;
});
