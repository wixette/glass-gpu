// "Your own picture" (U78): one kernel, one thread per pixel, and a number that goes on with each
// picture. The learner writes the kernel, and begins with one of three examples (kernels/slide.asm
// and the others). The CPU has nothing to do but to launch it.
import { SCREEN } from "./screen.js";

/** The kernel's name, whatever is in it. */
export const PICTURE = "picture";
/** What one can begin with, from easy to harder: each a file in kernels/. */
export const EXAMPLES = /** @type {const} */ (["slide", "ripples", "ball"]);
/** @typedef {typeof EXAMPLES[number]} Example */
/** @param {unknown} name @returns {name is Example} */
export const isExample = (name) => /** @type {readonly unknown[]} */ (EXAMPLES).includes(name);

/** Where the picture is in memory: one word per pixel, 0xRRGGBB. */
const IMAGE = 1024;

/** @typedef {{width: number, height: number, start: number}} OwnParams  the picture's size in pixels, and the time of frame 0 */

/** @satisfies {import("../run/session.js").Workload<OwnParams>} */
export const own = {
  kernels: [PICTURE],

  defaults: /** @type {OwnParams} */ ({ ...SCREEN, start: 0 }),

  /** @returns {import("../run/session.js").Command[]} */
  setup: () => [],

  /** The time is the picture's number, so picture 33 is always the same. @param {number} number @param {OwnParams} p @returns {import("../run/session.js").Command[]} */
  frame: (number, p) => [{ launch: PICTURE, threads: p.width * p.height, args: { width: p.width, height: p.height, image: IMAGE, time: p.start + number } }],

  /** @param {OwnParams} p */
  output: (p) => ({ address: IMAGE, words: p.width * p.height }),

  /** Parameters whose frame 0 is what frame n is. @param {number} n @param {OwnParams} p @returns {OwnParams} */
  from: (n, p) => ({ ...p, start: p.start + n }),

  /** @param {OwnParams} p @returns {import("./regions.js").Region[]} */
  regions: (p) => [{ name: "pixels", kind: "image", by: PICTURE, address: IMAGE, count: p.width * p.height, stride: 1, width: p.width }],
};
