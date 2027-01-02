// A picture from one kernel (U78): one thread per pixel, and a number that goes on with each picture.
// Several of the built-in programs are this, each with a kernel of its own (js/run/gpu.js): the
// ripples, the ball and the cylinder. The CPU has nothing to do but to launch it.
import { SCREEN } from "./screen.js";

/** The kernel's name, whatever is in it. */
const PICTURE = "picture";

/** Where the picture is in memory: one word per pixel, 0xRRGGBB. */
const IMAGE = 1024;

/** @typedef {{width: number, height: number, start: number}} PictureParams  the picture's size in pixels, and the time of frame 0 */

/** @satisfies {import("../run/session.js").Workload<PictureParams>} */
export const picture = {
  kernels: [PICTURE],

  defaults: /** @type {PictureParams} */ ({ ...SCREEN, start: 0 }),

  /** @returns {import("../run/session.js").Command[]} */
  setup: () => [],

  /** The time is the picture's number, so picture 33 is always the same. @param {number} number @param {PictureParams} p @returns {import("../run/session.js").Command[]} */
  frame: (number, p) => [{ launch: PICTURE, threads: p.width * p.height, args: { width: p.width, height: p.height, image: IMAGE, time: p.start + number } }],

  /** @param {PictureParams} p */
  output: (p) => ({ address: IMAGE, words: p.width * p.height }),

  /** Parameters whose frame 0 is what frame n is. @param {number} n @param {PictureParams} p @returns {PictureParams} */
  from: (n, p) => ({ ...p, start: p.start + n }),

  /** @param {PictureParams} p @returns {import("./regions.js").Region[]} */
  regions: (p) => [{ name: "pixels", kind: "image", by: PICTURE, address: IMAGE, count: p.width * p.height, stride: 1, width: p.width }],
};
