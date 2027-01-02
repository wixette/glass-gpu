// The kernels, assembled, for the tests.
import { readFileSync, readdirSync } from "node:fs";
import { assemble } from "../js/gpu/asm.js";
import { RUNS, fileOf } from "../js/run/gpu.js";

const folder = new URL("../kernels/", import.meta.url);

/** The source of every kernel, by name. @type {Record<string, string>} */
export const SOURCES = Object.fromEntries(
  readdirSync(folder).map((file) => [file.replace(".asm", ""), readFileSync(new URL(file, folder), "utf8")]),
);

/** Every kernel, assembled. @type {Record<string, import("../js/gpu/asm.js").Program>} */
export const KERNELS = Object.fromEntries(Object.entries(SOURCES).map(([name, source]) => [name, program(source, name)]));

/** The kernels of a built-in program, by the names under which they are launched. @param {import("../js/run/gpu.js").Runs} runs */
export const programsOf = (runs) => Object.fromEntries(RUNS[runs].workload.kernels.map((k) => [k, KERNELS[fileOf(runs, k)]]));

/** Assembles a test's own program, which must have no errors. @param {string} source @param {string} [name] */
export function program(source, name = "test") {
  const p = assemble(source, name);
  if (p.errors.length) throw new Error(`${name}: ${JSON.stringify(p.errors)}`);
  return p;
}
