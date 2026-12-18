// A frozen frame, as the views need it: what each region of memory holds in any cycle,
// who wrote each record, the way back from any record to what it was made from, and what
// each core did (docs/ui-design.md, U8, U11 and U13). It is built once for each freeze,
// from the recording and the workload's description of its memory alone. It knows no
// workload, and touches no page, so the tests use it as it is.
import { floatOf } from "../gpu/bits.js";
import { STATE } from "../gpu/machine.js";
import { createTrace } from "../gpu/trace.js";

/** @typedef {import("../gpu/config.js").Config} Config */
/** @typedef {import("../gpu/trace.js").Recording} Recording */
/** @typedef {import("../workloads/regions.js").Region} Region */

/**
 * What the frozen frame needs to know of a workload.
 * @typedef {object} Described
 * @property {(p: any) => import("../run/session.js").Command[]} setup
 * @property {(p: any) => Region[]} [regions]
 * @property {(region: string, read: (address: number) => number, p: any) => Int8Array | Int16Array | Int32Array | null} [madeFrom]
 */

/** When none of a core's warps issues, the one that is closest to issuing gives the core its look (U11). */
export const NEAREST = [STATE.issued, STATE.full, STATE.ready, STATE.result, STATE.branch, STATE.memory];

/**
 * One thread, where it ran and when.
 * @typedef {{launch: number, thread: number, core: number, warp: number, lane: number, begun: number, made: number}} Thread
 *   `warp` and `lane` count inside the core; `begun` is the cycle its block came to the core;
 *   `made` the cycle its result was written into memory
 */

/**
 * One region of a frozen frame.
 * @typedef {object} Held
 * @property {Region} region
 * @property {number} launch       the launch of its kernel, -1 if the frame has none
 * @property {Int32Array} appears  per record: the cycle it is written, -1 if it isn't
 * @property {(record: number, word: number) => number} word  as the frame left it
 * @property {(record: number) => Thread | null} thread  the one that wrote it
 */

/**
 * A step of the way back: records of one region, and the threads that wrote them.
 * @typedef {{held: Held, records: number[], threads: Thread[]}} Step
 */

/**
 * @param {Config} config
 * @param {{cycles: number, recording: Recording}} result  from the session's `freeze`
 * @param {Described} workload
 * @param {object} params  the workload's
 */
export function frozenFrame(config, { recording }, workload, params) {
  const trace = createTrace(config, recording), { first, end } = trace, { cores, warps } = config;
  const threads = trace.launches.map((_, l) => trace.threadsOf(l));
  const stores = trace.launches.map((_, l) => trace.storesOf(l));

  /** @param {number} launch @param {number} i @returns {Thread} */
  const thread = (launch, i) => {
    const t = threads[launch], place = t.place[i];
    return { launch, thread: i, core: Math.floor(place / warps), warp: place % warps, lane: t.lane[i], begun: t.begun[i], made: t.made[i] };
  };

  // memory as the frame left it: the last store, or else what the CPU wrote before the first frame
  /** @type {Map<number, number>} */ const host = new Map();
  for (const command of workload.setup(params)) {
    if ("write" in command) Array.from(command.words).forEach((w, k) => host.set(command.write + k, w));
  }
  /** @param {number} address */
  const read = (address) => {
    for (let l = stores.length - 1; l >= 0; l--) { const s = stores[l].get(address); if (s) return s.value; }
    return host.get(address) ?? 0;
  };

  /** @type {Map<string, Held>} */ const held = new Map();
  /** Which record each launch's threads wrote. @type {Map<number, {held: Held, record: number}>[]} */
  const writtenBy = trace.launches.map(() => new Map());
  for (const region of workload.regions?.(params) ?? []) {
    const launch = trace.launches.findIndex((l) => l.kernel === region.by);
    const words = region.count * region.stride, when = new Int32Array(words).fill(-1), writer = new Int32Array(words).fill(-1);
    if (launch >= 0) {
      for (const [address, s] of stores[launch]) {
        const k = address - region.address;
        if (k >= 0 && k < words) { when[k] = s.accepted; writer[k] = s.thread; }
      }
    }
    // the word whose writing makes a record appear
    const keys = region.kind === "points" ? [region.x, region.y] : region.kind === "triangles" ? [region.shown] : [0];
    const appears = new Int32Array(region.count), by = new Int32Array(region.count).fill(-1);
    for (let r = 0; r < region.count; r++) {
      const at = keys.map((w) => when[r * region.stride + w]);
      appears[r] = at.includes(-1) ? -1 : Math.max(...at);
      by[r] = writer[r * region.stride + keys[0]];
    }
    /** @type {Held} */
    const h = {
      region, launch, appears,
      word: (record, w) => read(region.address + record * region.stride + w),
      thread: (record) => (launch >= 0 && by[record] >= 0 ? thread(launch, by[record]) : null),
    };
    held.set(region.name, h);
    if (launch >= 0) for (let r = 0; r < region.count; r++) if (by[r] >= 0) writtenBy[launch].set(by[r], { held: h, record: r });
  }
  const image = [...held.values()].find((h) => h.region.kind === "image");
  /** For each region that says what its records are made from, which record. */
  const from = new Map([...held.values()].map((h) => [h.region.name, workload.madeFrom?.(h.region.name, read, params) ?? null]));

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

  /** A point's place on the picture. @param {Held} h @param {number} r @returns {[number, number]} */
  const pointAt = (h, r) => {
    const p = /** @type {import("../workloads/regions.js").Points} */ (h.region);
    return [floatOf(h.word(r, p.x)), floatOf(h.word(r, p.y))];
  };
  /** A triangle's corners: records of its corner region. @param {Held} h @param {number} r */
  const cornersOf = (h, r) => {
    const tri = /** @type {import("../workloads/regions.js").Triangles} */ (h.region);
    return [0, 1, 2].map((j) => read(tri.indices + r * 3 + j));
  };

  return {
    trace, first, end, launches: trace.launches, coreStates, held, thread,
    /** The picture's width, and its region. */
    width: image?.region.kind === "image" ? image.region.width : 0,
    image,
    /** How much of the time the cores issued an instruction, from 0 to 1. */
    busy: issued / Math.max(1, (end - first) * cores),
    /** A core's look in a cycle. @param {number} cycle @param {number} core */
    coreState: (cycle, core) => coreStates[(cycle - first) * cores + core],
    /** A pixel's color by the end of a cycle, or null if it isn't written yet. @param {number} i @param {number} cycle */
    pixel: (i, cycle) => (image && image.appears[i] >= 0 && image.appears[i] <= cycle ? image.word(i, 0) & 0xffffff : null),
    /** How many pixels are written by the end of a cycle. @param {number} cycle */
    done: (cycle) => (image ? image.appears.reduce((n, at) => n + (at >= 0 && at <= cycle ? 1 : 0), 0) : 0),
    /** Which region and record a launch's thread wrote. @param {number} launch @param {number} t */
    recordOf: (launch, t) => writtenBy[launch]?.get(t) ?? null,
    /**
     * What the picture shows over the pixels by the end of a cycle (U13): the points and
     * triangles written so far, in picture pixels. A triangle that isn't shown (it faces
     * away) is drawn faintly.
     * @param {number} cycle
     */
    shapes(cycle) {
      /** @type {{name: string, record: number, at: [number, number]}[]} */ const points = [];
      /** @type {{name: string, record: number, corners: [number, number][], shown: boolean}[]} */ const triangles = [];
      for (const h of held.values()) {
        const { region } = h;
        for (let r = 0; r < region.count; r++) {
          if (h.appears[r] < 0 || h.appears[r] > cycle) continue;
          if (region.kind === "points") points.push({ name: region.name, record: r, at: pointAt(h, r) });
          if (region.kind === "triangles") {
            const of = held.get(region.corners);
            if (of) triangles.push({ name: region.name, record: r, corners: cornersOf(h, r).map((k) => pointAt(of, k)), shown: h.word(r, region.shown) !== 0 });
          }
        }
      }
      return { points, triangles };
    },
    /** Where a point record is on the picture. @param {string} name @param {number} r */
    pointAt: (name, r) => { const h = held.get(name); return h ? pointAt(h, r) : null; },
    /**
     * The way back from a record, newest first: the record's thread, then the records it
     * was made from, and theirs. It ends where a record is made from nothing written in
     * this frame; `none` names the region it would have come from, if any.
     * @param {string} name @param {number} record
     */
    trail(name, record) {
      /** @type {Step[]} */ const steps = [];
      let h = held.get(name), records = [record];
      /** @type {string | null} */ let none = null;
      while (h) {
        const now = h;
        steps.push({ held: now, records, threads: /** @type {Thread[]} */ (records.map((r) => now.thread(r)).filter(Boolean)) });
        const { region } = now;
        if (region.kind === "image" && region.from) {
          const made = from.get(region.name), r = made ? made[records[0]] : -1;
          if (r < 0) { none = region.from; break; }
          h = held.get(region.from); records = [r];
        } else if (region.kind === "triangles" && records.length === 1) {
          records = cornersOf(now, records[0]);
          h = held.get(region.corners);
        } else break;
      }
      return { steps, none };
    },
  };
}

/** @typedef {ReturnType<typeof frozenFrame>} Frozen */
