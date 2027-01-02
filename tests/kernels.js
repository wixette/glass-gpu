// The kernels, assembled, for the tests.
import { readFileSync, readdirSync } from "node:fs";
import { assemble } from "../js/gpu/asm.js";

const folder = new URL("../kernels/", import.meta.url);

/** The source of every kernel, by name. @type {Record<string, string>} */
export const SOURCES = Object.fromEntries(
  readdirSync(folder).map((file) => [file.replace(".asm", ""), readFileSync(new URL(file, folder), "utf8")]),
);

/** Every kernel, assembled. @type {Record<string, import("../js/gpu/asm.js").Program>} */
export const KERNELS = Object.fromEntries(Object.entries(SOURCES).map(([name, source]) => [name, program(source, name)]));

/** What can be launched: one's own picture is one of the examples, until somebody changes it (U78). */
export const PROGRAMS = { ...KERNELS, picture: KERNELS.slide };

/** Assembles a test's own program, which must have no errors. @param {string} source @param {string} [name] */
export function program(source, name = "test") {
  const p = assemble(source, name);
  if (p.errors.length) throw new Error(`${name}: ${JSON.stringify(p.errors)}`);
  return p;
}
