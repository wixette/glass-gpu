// Runs the examples for "Your own picture" (U78) on the real engine: how long each is, what it costs, and its pictures.
//
//     node experiments/own-picture/run.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { assemble } from "../../js/gpu/asm.js";
import { PRESETS } from "../../js/gpu/config.js";
import { finish, openSession } from "../../js/run/session.js";
import { SCREEN } from "../../js/workloads/screen.js";

export const NAMES = ["slide", "ripples", "ball"];
export const source = (/** @type {string} */ name) => readFileSync(new URL(`${name}.asm`, import.meta.url), "utf8");
const IMAGE = 1024, { width, height } = SCREEN;
/** One kernel, one thread per pixel; `time` is the picture's number. */
export const own = {
  kernels: ["picture"], defaults: SCREEN, setup: () => [],
  frame: (/** @type {number} */ n) => [{ launch: "picture", threads: width * height, args: { width, height, image: IMAGE, time: n } }],
  output: () => ({ address: IMAGE, words: width * height }),
};
/** @param {string} name @param {keyof typeof PRESETS} gpu @param {number} frames */
export function run(name, gpu = "standard", frames = 1) {
  const p = assemble(source(name), "picture");
  if (p.errors.length) throw new Error(`${name}: ${JSON.stringify(p.errors)}`);
  const s = openSession({ config: PRESETS[gpu], workload: /** @type {any} */ (own), programs: { picture: p } });
  return { program: p, frames: Array.from({ length: frames }, () => finish(s.run())) };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) for (const name of NAMES) {
  const all = Object.keys(PRESETS).map((g) => { const r = run(name, /** @type {any} */ (g)); return `${g} ${r.frames[0].cycles}`; }), r = run(name, "standard", 30);
  console.log(name, `${r.program.words.length} instructions;`, `cycles: ${all.join(", ")};`, `different pictures among 30: ${new Set(r.frames.map((f) => Buffer.from(Int32Array.from(f.output).buffer).toString("base64"))).size}`);
}
