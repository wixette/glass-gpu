// The recording of a frame, and the questions one can ask it (docs/app-architecture.md,
// section 4). `createRecorder` listens to the machine; `createTrace` answers.
// What lies between them is plain data, so it can be handed from the Worker to the page.
//
// Cycles in a recording count from the start of the frame, through all its launches.
import { MEMORY_WORDS } from "./isa.js";
import { STATE } from "./machine.js";

/** @typedef {import("./config.js").Config} Config */
/** @typedef {Uint8Array | Uint16Array | Int32Array} Column */
/** @typedef {{kernel: string, threads: number, blocksize: number, start: number, end: number, number: number}} LaunchInfo `number` is the machine's own count of launches */

/**
 * @typedef {object} Recording
 * @property {LaunchInfo[]} launches  all launches of the frame
 * @property {number} first           the first cycle recorded: more than 0 if the frame was too long
 * @property {number} end             the cycle after the last one
 * @property {{cycle: Int32Array, warp: Uint8Array, pc: Uint16Array, mask: Int32Array}} issues
 * @property {{queued: Int32Array, accepted: Int32Array, warp: Uint8Array, pc: Uint16Array, channel: Uint8Array, store: Uint8Array, mask: Int32Array, access: Int32Array}} requests
 *   in the order they were made. `accepted` is -1 if the recording ended before; a request is
 *   done `latency` cycles after that. `access` is the first of its accesses
 * @property {{thread: Int32Array, address: Int32Array, value: Int32Array}} accesses  one per lane of a request
 * @property {{cycle: Int32Array, core: Uint8Array, places: Uint8Array, block: Int32Array, thread: Int32Array, threads: Int32Array}} blocks
 * @property {{launch: Int32Array, address: Int32Array, value: Int32Array, thread: Int32Array, accepted: Int32Array}} early
 *   what is left of the stores that were dropped with the frame's beginning: for each launch and
 *   address the last one, so that who wrote what and when is known for the whole frame
 * @property {Int32Array} order       the requests in the order they were accepted, which is when memory is read or changed
 * @property {Uint8Array} states      per cycle and warp place: a STATE
 * @property {Uint16Array} queues     per cycle and channel: the requests waiting when the cycle began
 */

/** Recordings are kept below this many bytes, by dropping their beginning. */
export const RECORDING_LIMIT = 64 * 2 ** 20;

/** Columns that grow together. @template {Record<string, Uint8ArrayConstructor | Uint16ArrayConstructor | Int32ArrayConstructor>} T @param {T} types */
function table(types) {
  const names = Object.keys(types);
  let room = 1024;
  /** @type {Record<string, Column>} */
  const columns = Object.fromEntries(names.map((n) => [n, new types[n](room)]));
  const rowBytes = names.reduce((sum, n) => sum + types[n].BYTES_PER_ELEMENT, 0);
  const self = {
    length: 0,
    rowBytes,
    columns: /** @type {{[K in keyof T]: InstanceType<T[K]>}} */ (/** @type {unknown} */ (columns)),
    /** Makes room for n more rows and returns where the first goes. @param {number} [n] */
    add(n = 1) {
      const at = self.length;
      self.length += n;
      if (self.length > room) {
        while (room < self.length) room *= 2;
        for (const name of names) {
          const bigger = new types[name](room);
          bigger.set(columns[name]);
          columns[name] = bigger;
        }
      }
      return at;
    },
    /** Forgets the first n rows. @param {number} n */
    drop(n) {
      for (const name of names) columns[name].copyWithin(0, n, self.length);
      self.length -= n;
    },
    /** The rows, without the spare room. @returns {{[K in keyof T]: InstanceType<T[K]>}} */
    finish() {
      return /** @type {any} */ (Object.fromEntries(names.map((n) => [n, columns[n].slice(0, self.length)])));
    },
  };
  return self;
}

/** The first index whose value is at least `value`, in a column that never falls. @param {ArrayLike<number>} column @param {number} value @param {number} [length] */
export function lowerBound(column, value, length = column.length) {
  let low = 0, high = length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (column[middle] < value) low = middle + 1; else high = middle;
  }
  return low;
}

/**
 * @param {Config} config
 * @param {{limit?: number}} [options]
 */
export function createRecorder(config, { limit = RECORDING_LIMIT } = {}) {
  const places = config.cores * config.warps, { channels } = config;
  const issues = table({ cycle: Int32Array, warp: Uint8Array, pc: Uint16Array, mask: Int32Array });
  const requests = table({ queued: Int32Array, accepted: Int32Array, warp: Uint8Array, pc: Uint16Array, channel: Uint8Array, store: Uint8Array, mask: Int32Array, access: Int32Array });
  const accesses = table({ thread: Int32Array, address: Int32Array, value: Int32Array });
  const blocks = table({ cycle: Int32Array, core: Uint8Array, places: Uint8Array, block: Int32Array, thread: Int32Array, threads: Int32Array });
  const order = table({ request: Int32Array });
  const states = table({ state: Uint8Array }), queues = table({ length: Uint16Array });
  const tables = [issues, requests, accesses, order, states, queues];
  /** @type {LaunchInfo[]} */ const launches = [];
  let base = 0; // the frame's cycle in which this launch began
  let end = 0, first = 0;
  let launchRequest = 0; // the row that this launch's request 0 has, or would have
  /** The last of the forgotten stores to each address in each launch. @type {Map<number, {launch: number, address: number, value: number, thread: number, accepted: number}>} */
  const early = new Map();
  /** Keeps what a request stored, one word for each lane. @param {number} r */
  function keep(r) {
    const { queued, accepted, access } = requests.columns, { thread, address, value } = accesses.columns, launch = launches.findLastIndex((l) => l.start <= queued[r]);
    for (let a = access[r]; a < (r + 1 < requests.length ? access[r + 1] : accesses.length); a++) early.set(launch * MEMORY_WORDS + address[a], { launch, address: address[a], value: value[a], thread: thread[a], accepted: accepted[r] });
  }

  /** Forgets the oldest quarter. Blocks are few, and later cycles need them, so they stay. */
  function shorten() {
    const cut = first + Math.ceil((end - first) / 4);
    issues.drop(lowerBound(issues.columns.cycle, cut, issues.length));
    const gone = lowerBound(requests.columns.queued, cut, requests.length);
    // What the stores wrote stays known, in the order in which they reached memory. All of them have:
    // what goes is 768 cycles old or older, and no request waits longer than 8 cores' queues of 64 are deep.
    for (let i = 0; i < order.length; i++) { const r = order.columns.request[i]; if (r < gone && requests.columns.store[r]) keep(r); }
    const goneAccesses = gone < requests.length ? requests.columns.access[gone] : accesses.length;
    requests.drop(gone);
    accesses.drop(goneAccesses);
    for (let i = 0; i < requests.length; i++) requests.columns.access[i] -= goneAccesses;
    launchRequest -= gone;
    let kept = 0;
    for (let i = 0; i < order.length; i++) if (order.columns.request[i] >= gone) order.columns.request[kept++] = order.columns.request[i] - gone;
    order.length = kept;
    states.drop((cut - first) * places);
    queues.drop((cut - first) * channels);
    first = cut;
  }

  /** @type {import("./machine.js").Recorder} */
  const listener = {
    block(cycle, core, block, firstThread, threads, taken) {
      const i = blocks.add(), b = blocks.columns;
      b.cycle[i] = base + cycle; b.core[i] = core; b.places[i] = taken; b.block[i] = block; b.thread[i] = firstThread; b.threads[i] = threads;
    },
    issue(cycle, warp, pc, mask) {
      const i = issues.add(), t = issues.columns;
      t.cycle[i] = base + cycle; t.warp[i] = warp; t.pc[i] = pc; t.mask[i] = mask;
    },
    request(_number, cycle, warp, pc, channel, store, mask) {
      const i = requests.add(), t = requests.columns;
      t.queued[i] = base + cycle; t.accepted[i] = -1; t.warp[i] = warp; t.pc[i] = pc; t.channel[i] = channel; t.store[i] = store ? 1 : 0; t.mask[i] = mask;
      t.access[i] = accesses.length;
    },
    access(thread, address, value) {
      const i = accesses.add(), t = accesses.columns;
      t.thread[i] = thread; t.address[i] = address; t.value[i] = value;
    },
    accept(number, cycle, values, from) {
      const i = launchRequest + number, t = requests.columns;
      t.accepted[i] = base + cycle;
      const last = order.add(); // on its own line: `add` may replace the column
      order.columns.request[last] = i;
      if (t.store[i]) return;
      for (let l = 0, a = t.access[i]; l < config.lanes; l++) if ((t.mask[i] >>> l) & 1) accesses.columns.value[a++] = values[from + l];
    },
    cycle(cycle, now, waiting) {
      const s = states.add(places), q = queues.add(channels);
      states.columns.state.set(now, s);
      queues.columns.length.set(waiting, q);
      end = base + cycle + 1;
      if ((end & 1023) === 0 && tables.reduce((sum, t) => sum + t.length * t.rowBytes, 0) > limit) shorten();
    },
  };

  return {
    listener,
    /** A launch begins. @param {{kernel: string, threads: number, blocksize: number, number: number}} info */
    launch(info) {
      base = end;
      launchRequest = requests.length;
      launches.push({ ...info, start: base, end: base });
    },
    /** It has ended, or the recording stops here. */
    ended() { launches[launches.length - 1].end = end; },
    /** @returns {Recording} */
    finish() {
      const left = [...early.values()], column = (/** @type {keyof typeof left[0]} */ name) => Int32Array.from(left, (s) => s[name]);
      return {
        launches, first, end,
        early: { launch: column("launch"), address: column("address"), value: column("value"), thread: column("thread"), accepted: column("accepted") },
        issues: issues.finish(), requests: requests.finish(), accesses: accesses.finish(), blocks: blocks.finish(),
        order: order.finish().request, states: states.finish().state, queues: queues.finish().length,
      };
    },
  };
}

/**
 * One load or store of one thread.
 * @typedef {{access: number, request: number, launch: number, thread: number, pc: number, address: number, value: number, store: boolean, queued: number, accepted: number}} Access
 *   `launch` counts the frame's launches, from 0
 */

/** @typedef {ReturnType<typeof createTrace>} Trace */

/** @param {Config} config @param {Recording} recording */
export function createTrace(config, recording) {
  const { launches, first, end, issues, requests, accesses, blocks, order, states, queues, early } = recording;
  const places = config.cores * config.warps, { channels, lanes } = config;

  /** Which of the frame's launches a cycle belongs to. @param {number} cycle */
  const launchAt = (cycle) => {
    let i = 0;
    while (i + 1 < launches.length && launches[i + 1].start <= cycle) i++;
    return i;
  };
  /** The request that an access belongs to. @param {number} a */
  const requestOf = (a) => lowerBound(requests.access, a + 1) - 1;

  /** @param {number} a @param {number} [r] @returns {Access} */
  const access = (a, r = requestOf(a)) => ({
    access: a, request: r, launch: launchAt(requests.queued[r]), thread: accesses.thread[a], pc: requests.pc[r],
    address: accesses.address[a], value: accesses.value[a], store: requests.store[r] === 1, queued: requests.queued[r], accepted: requests.accepted[r],
  });
  /** The accesses of a request are from here to the next one's. @param {number} r */
  const endOf = (r) => (r + 1 < requests.access.length ? requests.access[r + 1] : accesses.thread.length);

  /** The last store to an address among the first `n` accepted requests. @param {number} address @param {number} n */
  const storeAmong = (address, n) => {
    for (let k = n - 1; k >= 0; k--) {
      const r = order[k];
      if (!requests.store[r]) continue;
      // if two lanes store to one address, the higher one is written last
      for (let a = endOf(r) - 1; a >= requests.access[r]; a--) if (accesses.address[a] === address) return access(a, r);
    }
    return null;
  };
  /** How many requests were accepted before this cycle. @param {number} cycle */
  const acceptedBefore = (cycle) => {
    let low = 0, high = order.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (requests.accepted[order[middle]] < cycle) low = middle + 1; else high = middle;
    }
    return low;
  };

  return {
    recording, launches, first, end, launchAt, access,

    /** Each warp place's STATE in a cycle. @param {number} cycle */
    statesAt: (cycle) => states.subarray((cycle - first) * places, (cycle - first + 1) * places),
    /** The requests waiting for each channel when a cycle began. @param {number} cycle */
    queuesAt: (cycle) => queues.subarray((cycle - first) * channels, (cycle - first + 1) * channels),
    /** The instructions issued from cycle `from` up to, not including, `to`: first and last+1 row in `issues`. @param {number} from @param {number} to @returns {[number, number]} */
    issuesIn: (from, to) => [lowerBound(issues.cycle, from), lowerBound(issues.cycle, to)],

    /**
     * Who is in a warp place in a cycle: its block, the warp's number in it, and its first
     * thread. Null if nobody is.
     * @param {number} place @param {number} cycle
     */
    warpIn(place, cycle) {
      if (cycle >= first && cycle < end && states[(cycle - first) * places + place] === STATE.empty) return null;
      const core = Math.floor(place / config.warps), bit = place % config.warps, launch = launches[launchAt(cycle)];
      for (let i = lowerBound(blocks.cycle, cycle + 1) - 1; i >= 0 && blocks.cycle[i] >= launch.start; i--) {
        if (blocks.core[i] !== core || !((blocks.places[i] >>> bit) & 1)) continue;
        let warp = 0;
        for (let b = 0; b < bit; b++) warp += (blocks.places[i] >>> b) & 1;
        const thread = blocks.thread[i] + warp * lanes;
        return { block: blocks.block[i], warp, thread, threads: Math.min(lanes, blocks.thread[i] + blocks.threads[i] - thread) };
      }
      return null;
    },

    /**
     * Who wrote this word? The last store to it that was accepted before a cycle, or null:
     * then the machine's `writer` names the launch, or the host.
     * @param {number} address @param {number} [cycle]
     */
    writerOf: (address, cycle = end) => storeAmong(address, acceptedBefore(cycle)),

    /** Who wrote the word that this load got? Null if it is older than the recording. @param {Access} load */
    sourceOf(load) {
      if (load.accepted < 0) return null;
      let at = acceptedBefore(load.accepted);
      while (order[at] !== load.request) at++;
      return storeAmong(load.address, at);
    },

    /**
     * What a launch left in memory: for each address it stored to, its last store. One from before
     * the recording has no row in it, no PC and no cycle in which it was asked for: these are -1.
     * @param {number} launch @returns {Map<number, Access>}
     */
    storesOf(launch) {
      const out = new Map(), { start, end: stop } = launches[launch];
      early.address.forEach((address, i) => {
        if (early.launch[i] === launch) out.set(address, { access: -1, request: -1, launch, thread: early.thread[i], pc: -1, address, value: early.value[i], store: true, queued: -1, accepted: early.accepted[i] });
      });
      for (const r of order) {
        if (!requests.store[r] || requests.queued[r] < start || requests.queued[r] >= stop) continue;
        for (let a = requests.access[r]; a < endOf(r); a++) out.set(accesses.address[a], access(a, r));
      }
      return out;
    },

    /**
     * Every thread of a launch: its warp place and lane, the cycle its block came to a core, and the
     * cycle its last store was accepted, which is when its result is in memory. -1 where
     * the recording doesn't say.
     * @param {number} launch
     */
    threadsOf(launch) {
      const { start, end: stop, threads } = launches[launch];
      const place = new Int16Array(threads).fill(-1), lane = new Int8Array(threads).fill(-1), begun = new Int32Array(threads).fill(-1), made = new Int32Array(threads).fill(-1);
      for (let i = lowerBound(blocks.cycle, start); i < blocks.cycle.length && blocks.cycle[i] < stop; i++) {
        const places = [];
        for (let b = 0; b < config.warps; b++) if ((blocks.places[i] >>> b) & 1) places.push(blocks.core[i] * config.warps + b);
        for (let k = 0; k < blocks.threads[i]; k++) {
          const t = blocks.thread[i] + k;
          place[t] = places[Math.floor(k / lanes)];
          lane[t] = k % lanes;
          begun[t] = blocks.cycle[i];
        }
      }
      early.thread.forEach((t, i) => { if (early.launch[i] === launch) made[t] = Math.max(made[t], early.accepted[i]); });
      for (let r = lowerBound(requests.queued, start); r < requests.queued.length && requests.queued[r] < stop; r++) {
        if (!requests.store[r] || requests.accepted[r] < 0) continue;
        for (let a = requests.access[r]; a < endOf(r); a++) made[accesses.thread[a]] = Math.max(made[accesses.thread[a]], requests.accepted[r]);
      }
      return { place, lane, begun, made };
    },

    /** What had this thread loaded before a cycle? In its own order. @param {number} launch @param {number} thread @param {number} [cycle] */
    loadsOf(launch, thread, cycle = end) {
      /** @type {Access[]} */ const out = [];
      const { start, end: stop } = launches[launch], last = lowerBound(requests.queued, Math.min(stop, cycle));
      for (let r = lowerBound(requests.queued, start); r < last; r++) {
        if (requests.store[r]) continue;
        for (let a = requests.access[r]; a < endOf(r); a++) if (accesses.thread[a] === thread) out.push(access(a, r));
      }
      return out;
    },
  };
}
