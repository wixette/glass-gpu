// A session runs a workload on a machine, frame by frame, remembers its history, and can
// return to any cycle (docs/app-architecture.md, sections 3 and 4).
//
// Everything that takes time is a generator that stops every few thousand cycles, so
// that the Worker can look for messages in between. It may be dropped at any of these
// points: the next call finds its way from wherever the machine is.
import { configure, coreThreads } from "../gpu/config.js";
import { NOW, STATUS, createMachine, prepare } from "../gpu/machine.js";
import { createRecorder, lowerBound } from "../gpu/trace.js";

/** @typedef {import("../gpu/config.js").Config} Config */
/** @typedef {import("../gpu/machine.js").Failure} Failure */

/**
 * What the host does: write words into memory, or launch a kernel. Arguments are the
 * kernel's `.args`, as 32 bits each. A launch that names no block size gets blocks as
 * large as a core has room for.
 * @typedef {{write: number, words: ArrayLike<number>} | {launch: string, threads: number, args: Record<string, number>, blocksize?: number}} Command
 */

/**
 * The CPU's side of a program. The functions give the same commands for the same inputs,
 * and can't see the GPU's memory, so every frame can be repeated exactly.
 * @template P
 * @typedef {object} Workload
 * @property {string[]} kernels  the programs it needs
 * @property {P} defaults
 * @property {(params: P) => Command[]} setup  fills the memory, before frame 0. No launches
 * @property {(number: number, params: P) => Command[]} frame
 * @property {(params: P) => {address: number, words: number}} output  the words a frame is about
 * @property {(params: P) => {address: number, words: number}} [watch]  words that the page wants of every frame besides, as its first launch found them and as the frame left them
 * @property {(params: P) => import("../workloads/regions.js").Region[]} [regions]  what its memory holds, for the views (U13)
 * @property {(n: number, params: P) => P} [from]  parameters whose frame 0 is what frame n is
 * @property {(region: string, read: (address: number) => number, params: P) => Int8Array | Int16Array | Int32Array | null} [madeFrom]
 *   which record of the region named in `from` made each record of a region, where memory alone can't say
 */

/** The totals of one launch: see TOTAL in machine.js. @typedef {{kernel: string, threads: number, cycles: number, totals: Int32Array}} LaunchResult */
/** @typedef {{frame: number, cycles: number, launches: LaunchResult[], output: Int32Array, watched: {before: Int32Array, after: Int32Array} | null, failure: (Failure & {kernel: string}) | null}} FrameResult */

/** Cycles between two chances to be interrupted, and between two copies in a frozen frame. */
export const SLICE = 4096;
/** Each of the two sets of copies is kept below this many bytes. */
const COPIES_LIMIT = 64 * 2 ** 20;

/**
 * Copies at regular distances. When they take too much room, every second one goes.
 * @template T
 * @param {number} step @param {number} limit
 */
function copies(step, limit) {
  /** @type {{at: number, bytes: number, copy: T}[]} */ let list = [];
  return {
    /** Should there be one here? @param {number} at */
    wants: (at) => at % step === 0 && !list.some((c) => c.at === at),
    /** @param {number} at @param {number} bytes @param {T} copy */
    add(at, bytes, copy) {
      list.push({ at, bytes, copy });
      list.sort((a, b) => a.at - b.at);
      while (list.length > 1 && list.reduce((sum, c) => sum + c.bytes, 0) > limit) {
        step *= 2;
        list = list.filter((c) => c.at % step === 0);
      }
    },
    /** The last one that isn't after `at`. @param {number} at */
    before: (at) => list.findLast((c) => c.at <= at),
    get count() { return list.length; },
  };
}

/** Runs a generator to its end, where nobody has to be let in between. @template T @param {Generator<void, T>} work @returns {T} */
export function finish(work) {
  for (;;) {
    const { done, value } = work.next();
    if (done) return value;
  }
}

/**
 * @template P
 * @param {object} options
 * @param {Config} options.config
 * @param {Workload<P>} options.workload
 * @param {Partial<P>} [options.params]
 * @param {Record<string, {words: Int32Array, args: string[]}>} options.programs  assembled, by name
 * @param {number} [options.cycleLimit]  for tests
 * @param {number} [options.copiesLimit]  for tests
 * @param {number} [options.recordingLimit]  for tests
 */
export function openSession({ config: wanted, workload, params: changes, programs, cycleLimit, copiesLimit = COPIES_LIMIT, recordingLimit }) {
  const config = configure(wanted), params = { ...workload.defaults, ...changes };
  const machine = createMachine(config, { cycleLimit });
  const kernels = new Map(workload.kernels.map((name) => {
    const p = programs[name];
    if (!p) throw new Error(`no program for ${name}`);
    return [name, { program: prepare(p.words), args: p.args }];
  }));
  for (const c of workload.setup(params)) {
    if (!("write" in c)) throw new Error("setup can only write");
    machine.write(c.write, c.words);
  }

  // Where the machine is: in which frame, which command comes next, and how many cycles
  // the frame's earlier launches took.
  let frame = 0, next = 0, base = 0, kernel = "";
  /** Is it between frame-1 and frame, with nothing of `frame` done yet? */
  let fresh = true;
  /** @type {Command[]} */ let commands = [];
  const inLaunch = () => machine.status === STATUS.running || machine.status === STATUS.failed;
  const cycle = () => base + (inLaunch() ? machine.cycle : 0);

  /** The number of the first launch of each frame that has been run to its end, and of the next one. */
  const firstLaunch = [1];
  /** Frames that have been run to their end. */
  const frames = () => firstLaunch.length - 1;
  const starts = /** @type {ReturnType<typeof copies<ReturnType<typeof machine.copyMemory>>>} */ (copies(1, copiesLimit));

  /** @typedef {{next: number, base: number, kernel: string, buffer: ArrayBuffer}} Stop */
  /** @type {{frame: number, end: number, stops: ReturnType<typeof copies<Stop>>} | null} */
  let frozen = null;

  /** @param {Extract<Command, {launch: string}>} c */
  function launch(c) {
    const k = kernels.get(c.launch);
    if (!k) throw new Error(`${c.launch} isn't one of the workload's kernels`);
    const bank = k.args.map((name) => c.args[name] ?? missing(`${c.launch} needs the argument ${name}`));
    for (const name of Object.keys(c.args)) if (!k.args.includes(name)) missing(`${c.launch} has no argument ${name}`);
    machine.launch({ program: k.program, bank, threads: c.threads, blocksize: c.blocksize });
    kernel = c.launch;
  }

  /** Starts the frame that the machine stands before. */
  function begin() {
    if (starts.wants(frame)) {
      const copy = machine.copyMemory();
      starts.add(frame, copy.memory.byteLength + copy.writer.byteLength, copy);
    }
    commands = workload.frame(frame, params);
    next = base = 0;
    fresh = false;
  }

  /**
   * Goes on inside a frame, to a cycle or to the frame's end. At a cycle where one launch
   * ends and the next begins, the next has begun.
   * @param {number} until
   * @param {{launched?: () => void, ended?: () => void, slice?: () => void}} [hooks]
   * @returns {Generator<void, void>}
   */
  function* advance(until, { launched, ended, slice } = {}) {
    for (;;) {
      while (machine.status === STATUS.running) {
        const at = cycle();
        if (at >= until) return;
        machine.run(Math.min(SLICE - (at % SLICE), until - at));
        if (machine.status !== STATUS.running) {
          ended?.();
          if (machine.status === STATUS.done) base += machine.cycle;
        } else if (cycle() % SLICE === 0) slice?.();
        yield;
      }
      if (machine.status === STATUS.failed) return;
      if (next === commands.length) {
        frame++;
        fresh = true;
        return;
      }
      const c = commands[next++];
      if ("write" in c) machine.write(c.write, c.words);
      else {
        launch(c);
        launched?.();
      }
    }
  }

  /** Brings the machine to the start of a frame. @param {number} n @returns {Generator<void, void>} */
  function* goTo(n) {
    if (fresh && frame === n) return;
    const start = starts.before(n);
    if (!(fresh && frame < n && (!start || frame >= start.at))) {
      if (!start) throw new Error("no copy to start from");
      machine.restoreMemory(start.copy);
      frame = start.at;
      fresh = true;
    }
    while (frame < n) {
      begin();
      yield* advance(Infinity);
      if (!fresh) throw new Error("a frame that ended before has failed now");
    }
  }

  /** @param {number} n */
  const known = (n) => { if (!Number.isInteger(n) || n < 0 || n > frames()) throw new RangeError(`frame ${n} hasn't come yet`); };

  /** Runs a whole frame. @param {number} n @param {{recorder?: ReturnType<typeof createRecorder>, until?: number, slice?: () => void}} [options] @returns {Generator<void, FrameResult>} */
  function* runFrame(n, { recorder, until = Infinity, slice } = {}) {
    known(n);
    machine.record(null); // an earlier run may have been dropped
    yield* goTo(n);
    begin();
    /** @type {LaunchResult[]} */ const launches = [];
    const { now, totals, memory } = machine.state;
    const size = workload.output(params), watch = workload.watch?.(params);
    const look = () => (watch ? memory.slice(watch.address, watch.address + watch.words) : null);
    /** @type {Int32Array | null} */ let before = null;
    const ended = () => {
      recorder?.ended();
      launches.push({ kernel, threads: now[NOW.threads], cycles: machine.cycle, totals: totals.slice() });
    };
    machine.record(recorder?.listener ?? null);
    try {
      yield* advance(until, {
        slice, ended,
        launched: () => {
          before ??= look();
          recorder?.launch({ kernel, threads: now[NOW.threads], blocksize: now[NOW.blocksize], number: now[NOW.launch] });
        },
      });
      if (machine.status === STATUS.running) ended(); // `until` came first
    } finally {
      machine.record(null);
    }
    const { failure } = machine;
    if (fresh && n === frames()) firstLaunch.push(now[NOW.launch] + 1);
    const after = look();
    return { frame: n, cycles: cycle(), launches, output: memory.slice(size.address, size.address + size.words), watched: before && after && { before, after }, failure: failure && { ...failure, kernel } };
  }

  return {
    config, params,
    /** Frames that have been run to their end: they are numbered from 0 to one less. */
    get frames() { return frames(); },
    /** For tests: how many copies there are. */
    get copies() { return { starts: starts.count, stops: frozen?.stops.count ?? 0 }; },

    /**
     * Runs a frame: the next one, or one that has been run before. If a kernel fails, the
     * result says so, and the frame doesn't count as run.
     * @param {number} [n]
     */
    run: (n = frames()) => runFrame(n),

    /**
     * Runs a frame again and records everything. It can then be looked at with `seek`.
     * If it is too long to be recorded whole, the recording has its last part, up to
     * `until`.
     * @param {number} n @param {number} [until]
     */
    *freeze(n, until) {
      frozen = null;
      const recorder = createRecorder(config, { limit: recordingLimit });
      const stops = /** @type {ReturnType<typeof copies<Stop>>} */ (copies(SLICE, copiesLimit));
      const result = yield* runFrame(n, {
        recorder, until,
        slice() {
          if (!stops.wants(cycle())) return;
          const buffer = machine.copy();
          stops.add(cycle(), buffer.byteLength, { next, base, kernel, buffer });
        },
      });
      frozen = { frame: n, end: result.cycles, stops };
      return { ...result, recording: recorder.finish() };
    },

    /**
     * The whole machine as it is after `target` cycles of the frozen frame: a copy, to be
     * read with `machineState`.
     * `start` is the frame's cycle in which its launch began.
     * @param {number} target
     * @param {ArrayBuffer} [into] an old copy to be used again
     */
    *seek(target, into) {
      if (!frozen) throw new Error("no frame is frozen");
      const { frame: n, stops } = frozen, to = Math.max(0, Math.min(frozen.end, Math.floor(target))), stop = stops.before(to);
      const inside = !fresh && frame === n && cycle() <= to && cycle() >= (stop?.at ?? 0);
      machine.record(null);
      if (!inside) {
        if (stop) {
          ({ next, base, kernel } = stop.copy);
          frame = n;
          fresh = false;
          commands = workload.frame(n, params);
          machine.restore(stop.copy.buffer, kernels.get(kernel)?.program);
        } else {
          yield* goTo(n);
          begin();
        }
      }
      yield* advance(to);
      return { cycle: to, kernel, start: inLaunch() ? base : base - machine.cycle, copy: machine.copy(into) };
    },

    /** Which frame made this launch? The numbers in the machine's `writer` are such launches. @param {number} launch */
    frameOf: (launch) => (launch < 1 || launch >= firstLaunch[frames()] ? -1 : lowerBound(firstLaunch, launch + 1) - 1),

    /** The block size that a launch gets if it names none. */
    blocksize: coreThreads(config),
  };
}

/** @param {string} message @returns {never} */
function missing(message) { throw new Error(message); }
