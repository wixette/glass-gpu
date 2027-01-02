// A frozen frame, as the views need it: what each region of memory holds in any cycle,
// who wrote each record, the way back from any record to what it was made from, and what
// each core did (docs/ui-design.md, U8, U11 and U13). It is built once for each freeze,
// from the recording and the workload's description of its memory alone. It knows no
// workload, and touches no page, so the tests use it as it is.
import { floatOf } from "../gpu/bits.js";
import { STATE } from "../gpu/machine.js";
import { createTrace, lowerBound } from "../gpu/trace.js";

/** @typedef {import("../gpu/config.js").Config} Config */
/** @typedef {import("../gpu/trace.js").Recording} Recording */
/** @typedef {import("../workloads/regions.js").Region} Region */

/**
 * What the frozen frame needs to know of a workload.
 * @typedef {object} Described
 * @property {string[]} [kernels]  the programs it runs, in their order
 * @property {any} defaults
 * @property {(p: any) => import("../run/session.js").Command[]} setup
 * @property {(p: any) => Region[]} [regions]
 * @property {(p: any) => {address: number, words: number}} [watch]
 * @property {(n: number, p: any) => any} [from]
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
 * @param {{cycles: number, recording: Recording, watched?: {before: Int32Array, after: Int32Array} | null, failure?: import("../run/session.js").FrameResult["failure"]}} result  from the session's `freeze`
 * @param {Described} workload
 * @param {object} params  the workload's
 * @param {readonly string[]} [rewritten]  the kernels that somebody has changed: what their threads were made from is what they really read (U80)
 */
export function frozenFrame(config, { recording, watched, failure = null }, workload, params, rewritten = []) {
  const trace = createTrace(config, recording), { first, end } = trace, { cores, warps } = config;
  const threads = trace.launches.map((_, l) => trace.threadsOf(l));
  const stores = trace.launches.map((_, l) => trace.storesOf(l));

  /** @param {number} launch @param {number} i @returns {Thread} */
  const thread = (launch, i) => {
    const t = threads[launch], place = t.place[i];
    return { launch, thread: i, core: Math.floor(place / warps), warp: place % warps, lane: t.lane[i], begun: t.begun[i], made: t.made[i] };
  };

  // memory as the frame left it: the last store, or else what was there before: what the CPU
  // wrote, and the words that change from frame to frame
  const host = written(workload, params), watch = watched ? workload.watch?.(params) : undefined;
  watched?.before.forEach((w, k) => host.set((watch?.address ?? 0) + k, w));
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
    // the words whose writing makes a record appear
    const keys = region.kind === "points" ? region.wrong ?? [region.x, region.y] : region.kind === "triangles" ? [region.shown] : [0];
    const appears = new Int32Array(region.count), by = new Int32Array(region.count).fill(-1);
    for (let r = 0; r < region.count; r++) {
      const at = keys.map((w) => when[r * region.stride + w]);
      // what the CPU wrote is there from the start
      appears[r] = !region.by ? 0 : at.includes(-1) ? -1 : Math.max(...at);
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

  /** The addresses that a thread read, as far as they were recorded. @type {{of: string, addresses: Set<number>}} */ let reads = { of: "", addresses: new Set() };
  /** @param {Thread} th */
  function readBy({ launch, thread: who }) {
    const of = `${launch} ${who}`;
    if (reads.of === of) return reads.addresses;
    const { requests: q, accesses } = recording, { start, end: over } = trace.launches[launch], addresses = new Set();
    for (let r = lowerBound(q.queued, start); r < q.queued.length && q.queued[r] < over; r++) {
      if (q.store[r]) continue;
      for (let a = q.access[r], to = r + 1 < q.access.length ? q.access[r + 1] : accesses.thread.length; a < to; a++) if (accesses.thread[a] === who) addresses.add(accesses.address[a]);
    }
    reads = { of, addresses };
    return addresses;
  }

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
    return pointOf(/** @type {import("../workloads/regions.js").Points} */ (h.region), r, read).at;
  };
  /** A triangle's corners: records of its corner region. @param {Held} h @param {number} r */
  const cornersOf = (h, r) => {
    const tri = /** @type {import("../workloads/regions.js").Triangles} */ (h.region);
    return [0, 1, 2].map((j) => read(tri.indices + r * 3 + j));
  };

  // the chip in a cycle (U9): what waits for a core, what each warp place does, and the requests
  const { requests, blocks, issues } = recording, { latency, lanes, channels } = config;
  let longest = 0;
  for (let r = 0; r < requests.queued.length; r++) if (requests.accepted[r] >= 0) longest = Math.max(longest, requests.accepted[r] - requests.queued[r]);
  /** The first request that can still be waiting or on its way in a cycle. @param {number} cycle */
  const oldest = (cycle) => lowerBound(requests.queued, cycle - longest - latency - 1);
  /** The last instruction a warp place issued at or before a cycle, as a row of `issues`, or -1. @param {number} place @param {number} cycle */
  const lastIssue = (place, cycle) => {
    for (let i = lowerBound(issues.cycle, cycle + 1) - 1; i >= 0 && issues.cycle[i] >= first; i--) if (issues.warp[i] === place) return i;
    return -1;
  };

  /**
   * Everything the chip view shows in a cycle. With `span` above 1, the cycles from
   * `cycle - span + 1` on are one screen frame: then wires and channels say how busy they
   * were, since nobody can follow single requests at that speed.
   * @param {number} cycle @param {number} [span]
   */
  function chipAt(cycle, span = 1) {
    const launch = trace.launchAt(cycle), info = trace.launches[launch], states = trace.statesAt(Math.max(first, Math.min(end - 1, cycle)));
    const recent = (/** @type {number} */ at) => at <= cycle && at > cycle - span;
    // the blocks of the launch, in the order cores took them
    /** @type {{core: number, taken: boolean, now: boolean}[]} */ const queue = [];
    let given = 0;
    for (let i = lowerBound(blocks.cycle, info.start); i < blocks.cycle.length && blocks.cycle[i] < info.end; i++) {
      const taken = blocks.cycle[i] <= cycle;
      queue.push({ core: blocks.core[i], taken, now: recent(blocks.cycle[i]) });
      if (taken) given += blocks.threads[i];
    }
    const blocksize = info.blocksize, total = Math.ceil(info.threads / blocksize);
    while (queue.length < total) queue.push({ core: -1, taken: false, now: false });
    // each warp place
    const issued = new Map();
    const [i0, i1] = trace.issuesIn(cycle, cycle + 1);
    for (let i = i0; i < i1; i++) issued.set(issues.warp[i], i);
    const places = Array.from({ length: cores * warps }, (_, place) => {
      const state = states[place], who = state === STATE.empty ? null : trace.warpIn(place, cycle);
      const row = issued.get(place) ?? -1, present = who ? (2 ** who.threads - 1) : 0;
      const last = row >= 0 ? row : who ? lastIssue(place, cycle) : -1;
      return { state, who, mask: row >= 0 ? issues.mask[row] : present, pc: last >= 0 ? issues.pc[last] : -1, issued: row >= 0 };
    });
    // requests: waiting for their channel, or on their way through it
    const memory = Array.from({ length: channels }, () => ({ queue: /** @type {number[]} */ ([]), pipe: /** @type {{place: number, age: number}[]} */ ([]), taken: 0, waited: 0 }));
    /** @type {{core: number, channel: number, place: number}[]} */ const wires = [];
    const wire = new Float32Array(cores * channels);
    for (let r = oldest(cycle - span + 1); r < requests.queued.length && requests.queued[r] <= cycle; r++) {
      const q = requests.queued[r], a = requests.accepted[r] < 0 ? Infinity : requests.accepted[r], m = memory[requests.channel[r]], place = requests.warp[r];
      if (a > cycle) m.queue.push(place);
      else if (a + latency > cycle) m.pipe.push({ place, age: cycle - a });
      if (span > 1) {
        if (recent(a)) { m.taken++; wire[Math.floor(place / warps) * channels + requests.channel[r]]++; }
        m.waited += Math.max(0, Math.min(cycle + 1, a) - Math.max(cycle + 1 - span, q)) / span;
      } else if (recent(q) || (!requests.store[r] && recent(a + latency))) wires.push({ core: Math.floor(place / warps), channel: requests.channel[r], place });
    }
    return { launch, waiting: info.threads - given, queue, places, memory, wires, wire, span, lanes };
  }

  /** @type {number[] | null} */ let coreOfRecord = null;

  /** Is a thread in its core in a cycle? @param {Thread} th @param {number} cycle */
  const isIn = (th, cycle) => {
    const who = trace.launchAt(cycle) === th.launch ? trace.warpIn(th.core * warps + th.warp, cycle) : null;
    return !!who && th.thread >= who.thread && th.thread < who.thread + who.threads;
  };

  return {
    isIn,
    /**
     * A thread that is in a core in a cycle, one that still works on its result if there is
     * one. Null if the core is empty.
     * @param {number} core @param {number} cycle
     * @returns {Thread | null}
     */
    threadIn(core, cycle) {
      const near = this.nearestOn(core, cycle);
      if (near && isIn(near, cycle)) return near;
      for (let k = 0; k < warps; k++) {
        const who = trace.warpIn(core * warps + k, cycle);
        if (who) return thread(trace.launchAt(cycle), who.thread);
      }
      return null;
    },
    /** Was a thread over before the recording begins? Then it can't be seen at work. @param {Thread} th */
    isEarly: (th) => th.made >= 0 && th.made < first,
    /**
     * The cycle to see a thread at work in: its last store, or where it begins if it stored nothing.
     * If that is before the recording begins, the first cycle there is.
     * @param {Thread} th @returns {number}
     */
    workOf(th) {
      const at = this.lastStore(th);
      return Math.max(first, at >= 0 ? at : th.begun);
    },
    /** What stopped the GPU in the last cycle, if anything did. */
    failure,
    trace, first, end, launches: trace.launches, coreStates, held, thread, chipAt,
    /** Which core made each pixel, -1 if none did. */
    coresOf: () => (coreOfRecord ??= Array.from({ length: image?.region.count ?? 0 }, (_, i) => image?.thread(i)?.core ?? -1)),
    /**
     * The thread that a core works on in a cycle, of the launch that runs then, or the one
     * it worked on nearest to it. Null if it has none.
     * @param {number} core @param {number} cycle
     * @returns {Thread | null}
     */
    nearestOn(core, cycle) {
      const launch = trace.launchAt(cycle);
      let best = null, far = Infinity;
      for (let i = 0; i < trace.launches[launch].threads; i++) {
        const th = thread(launch, i);
        if (th.core !== core || th.begun < 0) continue;
        const d = th.begun <= cycle && (th.made < 0 || cycle <= th.made) ? 0 : Math.min(Math.abs(th.begun - cycle), Math.abs(th.made - cycle));
        if (d < far) { far = d; best = th; }
      }
      return best;
    },
    /** The picture's size, and its region. */
    width: image?.region.kind === "image" ? image.region.width : 0,
    height: image?.region.kind === "image" ? image.region.count / image.region.width : 0,
    image,
    /** How much of the recorded time the cores issued an instruction, from 0 to 1. */
    busy: issued / Math.max(1, (end - first) * cores),
    /** A core's look in a cycle. @param {number} cycle @param {number} core */
    coreState: (cycle, core) => coreStates[(cycle - first) * cores + core],
    /** A pixel's color by the end of a cycle, or null if it isn't written yet. @param {number} i @param {number} cycle */
    pixel: (i, cycle) => (image && image.appears[i] >= 0 && image.appears[i] <= cycle ? image.word(i, 0) & 0xffffff : null),
    /** How many pixels are written by the end of a cycle. @param {number} cycle */
    done: (cycle) => (image ? image.appears.reduce((n, at) => n + (at >= 0 && at <= cycle ? 1 : 0), 0) : 0),
    /**
     * The cycle in which a thread's last store was made: its last instruction before its result
     * is written. -1 if it stored nothing.
     * @param {Thread} th
     */
    lastStore(th) {
      const { requests, accesses } = recording, info = trace.launches[th.launch];
      for (let r = lowerBound(requests.queued, info.end) - 1; r >= 0 && requests.queued[r] >= info.start; r--) {
        if (!requests.store[r]) continue;
        const stop = r + 1 < requests.access.length ? requests.access[r + 1] : accesses.thread.length;
        for (let a = requests.access[r]; a < stop; a++) if (accesses.thread[a] === th.thread) return requests.queued[r];
      }
      return -1;
    },
    /** Which region and record a launch's thread wrote. @param {number} launch @param {number} t */
    recordOf: (launch, t) => writtenBy[launch]?.get(t) ?? null,
    /**
     * What the picture shows over the pixels by the end of a cycle (U13): the points and
     * triangles written so far, in picture pixels. A triangle that isn't shown (it faces
     * away) is drawn faintly.
     * @param {number} cycle
     */
    shapes(cycle) {
      /** @type {(ReturnType<typeof pointOf> & {name: string, record: number})[]} */ const points = [];
      /** @type {{name: string, record: number, corners: [number, number][], shown: boolean}[]} */ const triangles = [];
      for (const h of held.values()) {
        const { region } = h;
        // how wrong a point was is over once the next stage has used it
        if (region.kind === "points" && region.wrong && trace.launchAt(cycle) > h.launch + 1) continue;
        for (let r = 0; r < region.count; r++) {
          if (h.appears[r] < 0 || h.appears[r] > cycle) continue;
          if (region.kind === "points") points.push({ name: region.name, record: r, ...pointOf(region, r, read) });
          if (region.kind === "triangles") {
            const of = held.get(region.corners);
            if (of) triangles.push({ name: region.name, record: r, corners: cornersOf(h, r).map((k) => pointAt(of, k)), shown: h.word(r, region.shown) !== 0 });
          }
        }
      }
      return { points, triangles };
    },
    /** The watched words as they are by the end of a cycle. @param {number} cycle */
    watchedAt(cycle) {
      if (!watched || !watch) return null;
      const out = watched.before.slice();
      for (const of of stores) out.forEach((_, k) => { const s = of.get(watch.address + k); if (s && s.accepted <= cycle) out[k] = s.value; });
      return out;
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
          const made = from.get(region.name), r = made ? made[records[0]] : -1, source = held.get(region.from);
          if (source && rewritten.includes(region.by)) {
            // what the original would have made it from says nothing here, unless this thread read it too
            const { address, count, stride } = source.region, th = now.thread(records[0]), read = th ? readBy(th) : new Set();
            if (r < 0 ? ![...read].some((a) => a >= address && a < address + count * stride) : !read.has(address + r * stride + (region.uses ?? 0))) break;
          }
          if (r < 0) { none = region.from; break; }
          h = source; records = [r];
        } else if (region.kind === "triangles" && records.length === 1) {
          const source = held.get(region.corners), th = now.thread(records[0]);
          records = cornersOf(now, records[0]);
          if (source && rewritten.includes(region.by)) {
            const { address, stride } = source.region, read = th ? readBy(th) : new Set();
            records = records.filter((c) => Array.from({ length: stride }, (_, w) => address + c * stride + w).some((a) => read.has(a)));
            if (!records.length) break;
          }
          h = source;
        } else break;
      }
      return { steps, none };
    },
  };
}

/** What the CPU writes before the first frame, by address. @param {Described} workload @param {object} params */
function written(workload, params) {
  /** @type {Map<number, number>} */ const out = new Map();
  for (const command of workload.setup(params)) {
    if ("write" in command) Array.from(command.words).forEach((w, k) => out.set(command.write + k, w));
  }
  return out;
}

/**
 * A point, as its record says: where it is on the picture, in pixels; its color, if there
 * are two sorts; and how wrong it is, if the record says that.
 * @param {import("../workloads/regions.js").Points} p @param {number} r @param {(address: number) => number} read
 */
function pointOf(p, r, read) {
  const word = (/** @type {number} */ w) => floatOf(read(p.address + r * p.stride + w)), x = word(p.x), y = word(p.y);
  return {
    at: /** @type {[number, number]} */ (p.plane ? [(x - p.plane.x) / p.plane.step + 0.5, (y - p.plane.y) / p.plane.step + 0.5] : [x, y]),
    ...(p.sort && { color: p.sort.colors[word(p.sort.word) > 0 ? 1 : 0] }),
    ...(p.wrong && { wrong: Math.hypot(...p.wrong.map(word)) }),
  };
}

/** The points that the CPU wrote, for the picture while the GPU runs. @param {Described} workload @param {object} params */
export function givenPoints(workload, params) {
  const mine = (workload.regions?.(params) ?? []).filter((r) => r.kind === "points" && !r.by);
  if (!mine.length) return [];
  const host = written(workload, params), read = (/** @type {number} */ a) => host.get(a) ?? 0;
  return mine.flatMap((r) => Array.from({ length: r.count }, (_, k) => pointOf(/** @type {import("../workloads/regions.js").Points} */ (r), k, read)));
}


/** @typedef {ReturnType<typeof frozenFrame>} Frozen */
/** @typedef {ReturnType<Frozen["chipAt"]>} Chip */
