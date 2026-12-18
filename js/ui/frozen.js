// A frozen frame of the cube, as the views need it: the picture in any cycle, who made each
// pixel, and what each core did (docs/ui-design.md, U8 and U11). It is built once for each
// freeze, from the recording alone, and touches no page, so the tests use it as it is.
import { floatOf } from "../gpu/bits.js";
import { STATE } from "../gpu/machine.js";
import { createTrace } from "../gpu/trace.js";
import { CUBE, INDICES, TRIANGLES, trianglesOf } from "../workloads/cube.js";

/** @typedef {import("../gpu/config.js").Config} Config */
/** @typedef {import("../gpu/trace.js").Recording} Recording */

/** The launches of a cube frame. */
export const LAUNCH = { corners: 0, triangles: 1, pixels: 2 };

/** When none of a core's warps issues, the one that is closest to issuing gives the core its look (U11). */
export const NEAREST = [STATE.issued, STATE.full, STATE.ready, STATE.result, STATE.branch, STATE.memory];

/**
 * One thread, where it ran and when.
 * @typedef {{launch: number, thread: number, core: number, warp: number, lane: number, begun: number, made: number}} Thread
 *   `warp` and `lane` count inside the core; `begun` is the cycle its block came to the core;
 *   `made` the cycle its result was written into memory
 */

/**
 * @param {Config} config
 * @param {{cycles: number, recording: Recording}} result  from the session's `freeze`
 * @param {number} width  the picture's, in pixels
 */
export function frozenCube(config, { recording }, width) {
  const trace = createTrace(config, recording), { first, end } = trace, { cores, warps } = config;
  const threads = trace.launches.map((_, l) => trace.threadsOf(l));
  const pixels = width * width;

  // the picture as the pixel kernel wrote it, and when
  const color = new Int32Array(pixels), written = new Int32Array(pixels).fill(-1);
  for (const [address, store] of trace.storesOf(LAUNCH.pixels)) {
    const i = address - CUBE.image;
    if (i >= 0 && i < pixels) { color[i] = store.value; written[i] = store.accepted; }
  }
  // which triangle made each pixel, worked out again from the triangles as they were written
  const records = new Int32Array(TRIANGLES * 16), triangles = trace.storesOf(LAUNCH.triangles);
  for (let k = 0; k < records.length; k++) records[k] = triangles.get(CUBE.triangles + k)?.value ?? 0;
  const { triangle } = trianglesOf(records, width);
  // where the vertex kernel put each corner on the picture
  const screen = trace.storesOf(LAUNCH.corners);
  const corners = Array.from({ length: 8 }, (_, k) => [0, 1].map((axis) => floatOf(screen.get(CUBE.screen + k * 8 + axis)?.value ?? 0)));

  // what each core did in each cycle
  const coreStates = new Uint8Array((end - first) * cores);
  let issued = 0;
  for (let c = first; c < end; c++) {
    const now = trace.statesAt(c);
    for (let k = 0; k < cores; k++) {
      let best = NEAREST.length;
      for (let w = 0; w < warps; w++) { const at = NEAREST.indexOf(now[k * warps + w]); if (at >= 0 && at < best) best = at; }
      const state = best < NEAREST.length ? NEAREST[best] : STATE.empty;
      coreStates[(c - first) * cores + k] = state;
      if (state === STATE.issued) issued++;
    }
  }

  /** @param {number} launch @param {number} i @returns {Thread} */
  const thread = (launch, i) => {
    const t = threads[launch], place = t.place[i];
    return { launch, thread: i, core: Math.floor(place / warps), warp: place % warps, lane: t.lane[i], begun: t.begun[i], made: t.made[i] };
  };

  return {
    trace, first, end, launches: trace.launches, width, color, written, triangle, corners, coreStates,
    /** How much of the time the cores issued an instruction, from 0 to 1. */
    busy: issued / Math.max(1, (end - first) * cores),
    thread,
    /** A core's look in a cycle. @param {number} cycle @param {number} core */
    coreState: (cycle, core) => coreStates[(cycle - first) * cores + core],
    /** How many pixels are written by the end of a cycle. @param {number} cycle */
    done: (cycle) => written.reduce((n, at) => n + (at >= 0 && at <= cycle ? 1 : 0), 0),
    /**
     * The way back from a pixel, newest first: the pixel's thread, its triangle's, and that
     * triangle's three corners'. No triangle for the background.
     * @param {number} pixel
     */
    trail(pixel) {
      const t = triangle[pixel];
      return {
        pixel: thread(LAUNCH.pixels, pixel),
        triangle: t < 0 ? null : thread(LAUNCH.triangles, t),
        corners: t < 0 ? [] : INDICES[t].map((k) => thread(LAUNCH.corners, k)),
      };
    },
  };
}

/** @typedef {ReturnType<typeof frozenCube>} FrozenCube */
