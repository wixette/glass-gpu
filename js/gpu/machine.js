// The GPU: its state, and what happens in each cycle (docs/architecture.md, section 3).
//
// All state is in typed arrays over one block of memory, so a copy of the whole machine
// is one copy of that block. Nothing is allocated while the machine runs.
import { CYCLE_LIMIT, LINE, configure } from "./config.js";
import { BANK_WORDS, BY_NAME, MEMORY_WORDS, REGISTERS, decode } from "./isa.js";
import { semantics } from "./semantics.js";

/** @typedef {import("./config.js").Config} Config */

/** What a warp does in a cycle. A core that issues nothing takes the state of one of its warps. */
export const STATE = { empty: 0, issued: 1, ready: 2, memory: 3, result: 4, full: 5, branch: 6 };

/** The totals kept per launch and core: first the cycles in each STATE, then these. */
export const TOTAL = { lanes: 7, loads: 8, stores: 9, requests: 10 };
export const TOTALS = 11;

/** Who wrote a memory word last, where no launch did. */
export const WRITER = { nobody: 0, host: -1 };

/** Where a launch stands. */
export const STATUS = { idle: 0, running: 1, done: 2, failed: 3 };

/** What can go wrong in a kernel (docs/isa.md, section 8). */
export const FAILURES = ["none", "illegal-instruction", "address-out-of-range", "pc-out-of-program", "cycle-limit"];

/** The numbers kept in `now`. */
export const NOW = {
  status: 0, cycle: 1, launch: 2, threads: 3, blocksize: 4,
  blocks: 5, // in the launch
  given: 6, // blocks given to cores so far
  residents: 7, // warps in all cores
  requests: 8, // made so far in this launch
  waiting: 9, // requests not yet done
  nextCore: 10, // asked first for the next block
  failure: 11, failedCycle: 12, failedThread: 13, failedPc: 14, failedAddress: 15,
};

/**
 * @typedef {object} Failure
 * @property {string} code     one of FAILURES
 * @property {number} launch
 * @property {number} cycle    of the launch
 * @property {number} thread   -1 if it isn't about one thread
 * @property {number} pc       -1 likewise
 * @property {number} address  -1 likewise
 */

/** Requests one channel can have on the way at once. @param {Config} c */
const inFlight = (c) => c.latency + 1;

/**
 * The machine's arrays, over one block of memory. Give it a copy of a machine to look
 * at it; leave `buffer` out for an empty machine.
 *
 * Numbering: warp places count through all cores (`core × warps + place`), lanes
 * through all warp places, queues through all cores (`core × channels + channel`).
 * @param {Config} c
 * @param {ArrayBuffer} [buffer]
 */
export function machineState(c, buffer) {
  const warps = c.cores * c.warps, lanes = warps * c.lanes;
  const queued = c.cores * c.channels * c.queue, flying = c.channels * inFlight(c);
  const sizes = {
    now: 16,
    memory: MEMORY_WORDS,
    /** The launch that wrote each word last, or a WRITER. */
    writer: MEMORY_WORDS,
    bank: BANK_WORDS,
    /** Per core: see TOTAL. */
    totals: c.cores * TOTALS,
    // per lane
    registers: lanes * REGISTERS,
    /** The thread's next instruction; -1 if there is no thread, or it has ended. */
    pc: lanes,
    /** The thread's number in the launch. */
    thread: lanes,
    // per warp place
    /** 1 if there is a warp. */
    resident: warps,
    /** Threads that haven't ended. */
    live: warps,
    /** The lowest PC among them: the warp's next instruction. */
    next: warps,
    /** The first cycle in which the warp may issue again. */
    wake: warps,
    /** Its number within its block. */
    warpNumber: warps,
    /** Which of the core's blocks it belongs to. */
    blockPlace: warps,
    /** Requests that aren't done. */
    outstanding: warps,
    /** For each register: the cycle its result can be used, and the requests still loading it. */
    readyAt: warps * REGISTERS,
    loading: warps * REGISTERS,
    // per core
    /** The warp that issued last; the one after it is asked first. */
    lastWarp: c.cores,
    blocksHere: c.cores,
    /** For each place for a block: its number, and its warps that haven't ended. */
    block: c.cores * c.blocks,
    blockWarps: c.cores * c.blocks,
    // requests waiting: one queue, a ring, per core and channel
    queueHead: c.cores * c.channels,
    queueLength: c.cores * c.channels,
    queueWarp: queued,
    /** The register it loads or stores, plus 32 if it is a store. */
    queueRegister: queued,
    queueMask: queued,
    queueNumber: queued,
    queueAddress: queued * c.lanes,
    queueValue: queued * c.lanes,
    // requests accepted: one ring per channel
    /** The core that is asked first. */
    channelTurn: c.channels,
    flyingHead: c.channels,
    flyingCount: c.channels,
    flyingWarp: flying,
    flyingRegister: flying,
    flyingMask: flying,
    flyingDone: flying,
    flyingValue: flying * c.lanes,
  };
  const total = Object.values(sizes).reduce((a, b) => a + b);
  const block = buffer ?? new ArrayBuffer(total * 4);
  if (block.byteLength !== total * 4) throw new RangeError("this copy is from a machine with other settings");
  let at = 0;
  const arrays = /** @type {Record<keyof typeof sizes, Int32Array>} */ ({});
  for (const name of /** @type {(keyof typeof sizes)[]} */ (Object.keys(sizes))) {
    arrays[name] = new Int32Array(block, at * 4, sizes[name]);
    at += sizes[name];
  }
  return arrays;
}

// A program prepared for the machine: 8 numbers per instruction.
const OP = 0, KIND = 1, RD = 2, RA = 3, RB = 4, RC = 5, IMM = 6, NEEDS_A = 7;
const ILLEGAL = 0, COMPUTE = 1, SPECIAL = 2, GET = 3, LDC = 4, LOAD = 5, STORE = 6, BRA = 7, BZ = 8, BNZ = 9, EXIT = 10;
/** @type {Record<string, number>} */
const KINDS = { GET, LDC, LD: LOAD, ST: STORE, BRA, BZ, BNZ, EXIT };

/** Takes a program apart once, before it runs. @param {Int32Array} words */
export function prepare(words) {
  const out = new Int32Array(words.length * 8);
  words.forEach((word, pc) => {
    const d = decode(word);
    if (!d) return; // stays ILLEGAL: an error only if a thread gets there
    const { instruction: i, rd, ra, rb, rc, imm } = d;
    const kind = KINDS[i.name] ?? (i.unit === "special" ? SPECIAL : COMPUTE);
    out.set([i.id, kind, rd, ra, rb, rc, imm, i.name === "GET" ? 0 : ra], pc * 8);
  });
  return out;
}

/** @typedef {ReturnType<typeof createMachine>} Machine */

/**
 * Hears everything that happens while a frame is recorded (trace.js). Cycles are those of
 * the launch; requests are numbered from 0 in each launch.
 * @typedef {object} Recorder
 * @property {(cycle: number, core: number, block: number, firstThread: number, threads: number, places: number) => void} block
 *   a core got a block; `places` has one bit for each of the core's warp places it took
 * @property {(cycle: number, warp: number, pc: number, mask: number) => void} issue
 * @property {(number: number, cycle: number, warp: number, pc: number, channel: number, store: boolean, mask: number) => void} request
 *   followed by one `access` for each lane of the mask, lowest first
 * @property {(thread: number, address: number, value: number) => void} access
 * @property {(number: number, cycle: number, values: Int32Array, from: number) => void} accept
 *   a channel took the request; a load's values are in `values`, one per lane, from `from`
 * @property {(cycle: number, states: Uint8Array, queues: Uint16Array) => void} cycle
 *   the cycle is over: each warp place's STATE, and the requests that waited for each
 *   channel when it began
 */

/**
 * @param {Config} config
 * @param {{cycleLimit?: number}} [options]
 */
export function createMachine(config, { cycleLimit = CYCLE_LIMIT } = {}) {
  const c = configure(config);
  const { cores, lanes, warps, blocks, channels, queue, latency, alu, special, branch } = c;
  const places = cores * warps, flight = inFlight(c);
  const state = machineState(c);
  const {
    now, memory, writer, bank, totals, registers, pc, thread, resident, live, next, wake, warpNumber, blockPlace,
    outstanding, readyAt, loading, lastWarp, blocksHere, block, blockWarps, queueHead, queueLength, queueWarp,
    queueRegister, queueMask, queueNumber, queueAddress, queueValue, channelTurn, flyingHead, flyingCount,
    flyingWarp, flyingRegister, flyingMask, flyingDone, flyingValue,
  } = state;
  const everything = new Uint8Array(memory.buffer);
  /** What a launch starts without: all but memory, its writers and the launch's number. */
  const fresh = Object.entries(state).filter(([name]) => !["now", "memory", "writer"].includes(name)).map(([, a]) => a);
  const byName = semantics(registers, new Float32Array(registers.buffer, registers.byteOffset, registers.length));
  const compute = Array.from({ length: 64 }, () => byName.ADD);
  for (const [name, run] of Object.entries(byName)) compute[idOf(name)] = run;

  /** @type {Int32Array} */ let program = new Int32Array(0);
  let length = 0;
  /** @type {Recorder | null} */ let recorder = null;

  // `now`, unpacked: these change in every cycle. `save` puts them back.
  let cycle = 0, given = 0, residents = 0, requests = 0, waiting = 0, status = STATUS.idle;
  const save = () => {
    now[NOW.cycle] = cycle; now[NOW.given] = given; now[NOW.residents] = residents;
    now[NOW.requests] = requests; now[NOW.waiting] = waiting; now[NOW.status] = status;
  };

  // Scratch: the requests a load or store would make, found by `group`.
  const groupLine = new Int32Array(lanes), groupMask = new Int32Array(lanes), laneAddress = new Int32Array(lanes), perChannel = new Int32Array(channels);
  let groups = 0, badLane = -1;
  // Scratch: one cycle's states and queue lengths, for the recorder.
  const states = new Uint8Array(places), queues = new Uint16Array(channels);

  /**
   * Starts a kernel. The machine must be idle or done.
   * @param {{program: Int32Array, bank: ArrayLike<number>, threads: number, blocksize?: number}} launch
   *   `program` comes from `prepare`. A launch that names no block size gets the largest a core has room for.
   */
  function launch({ program: prepared, bank: args, threads, blocksize = lanes * warps }) {
    if (status === STATUS.running || status === STATUS.failed) throw new Error("the last launch hasn't ended");
    if (!Number.isInteger(threads) || threads < 1) throw new RangeError(`threads: ${threads}`);
    if (!Number.isInteger(blocksize) || blocksize < 1 || blocksize > lanes * warps) throw new RangeError(`a block of ${blocksize} threads doesn't fit in a core`);
    if (args.length > BANK_WORDS) throw new RangeError("too many arguments");
    for (const a of fresh) a.fill(0);
    pc.fill(-1);
    lastWarp.fill(warps - 1); // so that warp 0 is asked first
    bank.set(args);
    program = prepared;
    length = prepared.length / 8;
    const number = now[NOW.launch] + 1;
    now.fill(0);
    now[NOW.launch] = number;
    now[NOW.threads] = threads;
    now[NOW.blocksize] = blocksize;
    now[NOW.blocks] = Math.ceil(threads / blocksize);
    cycle = given = residents = requests = waiting = 0;
    status = STATUS.running;
    save();
  }

  /** Step 1: at most one block goes to a core that has room. */
  function giveBlock() {
    const blocksize = now[NOW.blocksize], first = given * blocksize;
    const count = Math.min(blocksize, now[NOW.threads] - first), need = Math.ceil(count / lanes);
    for (let tries = 0; tries < cores; tries++) {
      const core = (now[NOW.nextCore] + tries) % cores, from = core * warps;
      if (blocksHere[core] >= blocks) continue;
      let room = 0;
      for (let w = from; w < from + warps; w++) if (!resident[w]) room++;
      if (room < need) continue;
      let place = core * blocks;
      while (blockWarps[place]) place++;
      block[place] = given;
      blockWarps[place] = need;
      blocksHere[core]++;
      let taken = 0;
      for (let w = from, k = 0; k < need; w++) {
        if (resident[w]) continue;
        const here = Math.min(lanes, count - k * lanes), lane0 = w * lanes;
        resident[w] = 1;
        live[w] = here;
        next[w] = 0;
        wake[w] = cycle;
        warpNumber[w] = k;
        blockPlace[w] = place;
        readyAt.fill(0, w * REGISTERS, (w + 1) * REGISTERS);
        registers.fill(0, lane0 * REGISTERS, (lane0 + lanes) * REGISTERS);
        for (let l = 0; l < lanes; l++) {
          pc[lane0 + l] = l < here ? 0 : -1;
          thread[lane0 + l] = l < here ? first + k * lanes + l : -1;
        }
        taken |= 1 << (w - from);
        residents++;
        k++;
      }
      recorder?.block(cycle, core, given, first, count, taken);
      given++;
      now[NOW.nextCore] = (core + 1) % cores;
      return;
    }
  }

  /** The warp's threads have ended and so have its requests: its place is free. @param {number} w */
  function leave(w) {
    resident[w] = 0;
    residents--;
    if (--blockWarps[blockPlace[w]] === 0) blocksHere[Math.floor(w / warps)]--;
  }

  /** Step 2: requests whose latency is over. @param {number} channel */
  function finish(channel) {
    const i = channel * flight + flyingHead[channel];
    if (!flyingCount[channel] || flyingDone[i] !== cycle) return;
    flyingHead[channel] = (flyingHead[channel] + 1) % flight;
    flyingCount[channel]--;
    waiting--;
    const w = flyingWarp[i], r = flyingRegister[i];
    if (r > 0 && r < REGISTERS) { // a load, and not into r0
      const mask = flyingMask[i];
      for (let l = 0; l < lanes; l++) if ((mask >>> l) & 1) registers[(w * lanes + l) * REGISTERS + r] = flyingValue[i * lanes + l];
      const at = w * REGISTERS + r;
      if (--loading[at] === 0) readyAt[at] = cycle;
    }
    if (--outstanding[w] === 0 && live[w] === 0) leave(w);
  }

  /** Step 3: the channel takes one waiting request. Memory is read and changed here. @param {number} channel */
  function accept(channel) {
    for (let tries = 0; tries < cores; tries++) {
      let core = channelTurn[channel] + tries;
      if (core >= cores) core -= cores;
      const q = core * channels + channel;
      if (!queueLength[q]) continue;
      const i = q * queue + queueHead[q], mask = queueMask[i], r = queueRegister[i];
      queueHead[q] = (queueHead[q] + 1) % queue;
      queueLength[q]--;
      channelTurn[channel] = core + 1 === cores ? 0 : core + 1;
      const to = channel * flight + (flyingHead[channel] + flyingCount[channel]) % flight;
      flyingCount[channel]++;
      flyingWarp[to] = queueWarp[i];
      flyingRegister[to] = r;
      flyingMask[to] = mask;
      flyingDone[to] = cycle + latency;
      const number = now[NOW.launch];
      for (let l = 0; l < lanes; l++) {
        if (!((mask >>> l) & 1)) continue;
        const address = queueAddress[i * lanes + l];
        if (r >= REGISTERS) {
          memory[address] = queueValue[i * lanes + l];
          writer[address] = number;
        } else flyingValue[to * lanes + l] = memory[address];
      }
      recorder?.accept(queueNumber[i], cycle, flyingValue, to * lanes);
      return;
    }
  }

  /**
   * Coalescing: which requests a load or store makes, one for each line its lanes touch.
   * Returns false if a lane's address is outside memory.
   * @param {number} w @param {number} p @param {number} i where the instruction is in `program`
   */
  function group(w, p, i) {
    const ra = program[i + RA], imm = program[i + IMM], lane0 = w * lanes;
    groups = 0;
    badLane = -1;
    for (let l = 0; l < lanes; l++) {
      if (pc[lane0 + l] !== p) continue;
      const address = registers[(lane0 + l) * REGISTERS + ra] + imm;
      if (address < 0 || address >= MEMORY_WORDS) { badLane = l; return false; }
      laneAddress[l] = address;
      const line = Math.floor(address / LINE);
      let g = 0;
      while (g < groups && groupLine[g] !== line) g++;
      if (g === groups) { groupLine[g] = line; groupMask[g] = 0; groups++; }
      groupMask[g] |= 1 << l;
    }
    return true;
  }

  /** Is there room for all requests that `group` found? @param {number} core */
  function room(core) {
    perChannel.fill(0);
    for (let g = 0; g < groups; g++) perChannel[groupLine[g] % channels]++;
    for (let m = 0; m < channels; m++) if (queueLength[core * channels + m] + perChannel[m] > queue) return false;
    return true;
  }

  /** What a warp can do in this cycle. An instruction that will fail counts as ready. @param {number} core @param {number} w */
  function look(core, w) {
    if (!resident[w]) return STATE.empty;
    if (!live[w]) return STATE.memory; // only its last requests are missing
    if (wake[w] > cycle) return STATE.branch;
    const p = next[w], i = p * 8, r = w * REGISTERS;
    if (p >= length) return STATE.ready;
    const a = r + program[i + NEEDS_A], b = r + program[i + RB], d = r + program[i + RD], e = r + program[i + RC];
    if (loading[a] || loading[b] || loading[d] || loading[e]) return STATE.memory;
    if (readyAt[a] > cycle || readyAt[b] > cycle || readyAt[d] > cycle || readyAt[e] > cycle) return STATE.result;
    const kind = program[i + KIND];
    if ((kind === LOAD || kind === STORE) && group(w, p, i) && !room(core)) return STATE.full;
    return STATE.ready;
  }

  /** Step 4: the core issues one instruction of one ready warp. @param {number} core */
  function issueOne(core) {
    const from = core * warps, total = core * TOTALS;
    let reason = STATE.empty, chosen = -1;
    for (let k = 1; k <= warps; k++) {
      let w = lastWarp[core] + k;
      if (w >= warps) w -= warps;
      w += from;
      const s = look(core, w);
      if (recorder) states[w] = s;
      if (s === STATE.ready) {
        if (chosen < 0) chosen = w;
        if (!recorder) break;
      } else if (reason === STATE.empty) reason = s;
    }
    if (chosen >= 0) {
      if (issue(core, chosen)) {
        reason = STATE.issued;
        lastWarp[core] = chosen - from;
      } else reason = STATE.ready;
      if (recorder) states[chosen] = reason;
    }
    totals[total + reason]++;
  }

  /** Issues a warp's next instruction. Returns false if it fails. @param {number} core @param {number} w */
  function issue(core, w) {
    const p = next[w], i = p * 8, lane0 = w * lanes;
    let mask = 0, count = 0, first = -1;
    for (let l = 0; l < lanes; l++) {
      if (pc[lane0 + l] !== p) continue;
      mask |= 1 << l;
      count++;
      if (first < 0) first = lane0 + l;
    }
    if (p >= length) return fail(3, thread[first], p, -1);
    const kind = program[i + KIND], rd = program[i + RD], ra = program[i + RA], imm = program[i + IMM];
    let after = alu;

    switch (kind) {
      case ILLEGAL: return fail(1, thread[first], p, -1);
      case SPECIAL: after = special; // falls through
      case COMPUTE: {
        if (!rd) break; // r0 stays 0
        const run = compute[program[i + OP]], rb = program[i + RB], rc = program[i + RC];
        for (let l = 0; l < lanes; l++) if ((mask >>> l) & 1) run((lane0 + l) * REGISTERS, rd, ra, rb, rc, imm);
        break;
      }
      case GET:
        if (rd) for (let l = 0; l < lanes; l++) if ((mask >>> l) & 1) registers[(lane0 + l) * REGISTERS + rd] = ask(ra, core, w, l);
        break;
      case LDC:
        if (imm >= BANK_WORDS) return fail(2, thread[first], p, imm);
        if (rd) for (let l = 0; l < lanes; l++) if ((mask >>> l) & 1) registers[(lane0 + l) * REGISTERS + rd] = bank[imm];
        break;
      case LOAD: case STORE:
        if (!group(w, p, i)) return fail(2, thread[lane0 + badLane], p, registers[(lane0 + badLane) * REGISTERS + ra] + imm);
        recorder?.issue(cycle, w, p, mask);
        send(core, w, p, rd, kind === STORE);
        totals[core * TOTALS + (kind === STORE ? TOTAL.stores : TOTAL.loads)] += count;
        totals[core * TOTALS + TOTAL.requests] += groups;
        break;
    }
    if (recorder && kind !== LOAD && kind !== STORE) recorder.issue(cycle, w, p, mask);
    totals[core * TOTALS + TOTAL.lanes] += count;

    // Every thread that took part moves on; the lowest PC comes next.
    let lowest = -1, left = 0;
    for (let l = 0; l < lanes; l++) {
      let at = pc[lane0 + l];
      if (at < 0) continue;
      if (at === p) {
        if (kind === EXIT) at = -1;
        else if (kind === BRA) at = imm;
        else if (kind === BZ || kind === BNZ) at = (registers[(lane0 + l) * REGISTERS + ra] === 0) === (kind === BZ) ? imm : p + 1;
        else at = p + 1;
        pc[lane0 + l] = at;
        if (at < 0) continue;
      }
      left++;
      if (lowest < 0 || at < lowest) lowest = at;
    }
    live[w] = left;
    next[w] = Math.max(lowest, 0);
    if (kind >= BRA) wake[w] = cycle + branch;
    else {
      wake[w] = cycle + 1;
      if (rd && kind !== LOAD && kind !== STORE) readyAt[w * REGISTERS + rd] = cycle + after;
    }
    if (!left && !outstanding[w]) leave(w);
    return true;
  }

  /** Puts the requests that `group` found into the core's queues. @param {number} core @param {number} w @param {number} p @param {number} register @param {boolean} store */
  function send(core, w, p, register, store) {
    const lane0 = w * lanes;
    for (let g = 0; g < groups; g++) {
      const channel = groupLine[g] % channels, mask = groupMask[g], q = core * channels + channel;
      const i = q * queue + (queueHead[q] + queueLength[q]) % queue;
      queueLength[q]++;
      queueWarp[i] = w;
      queueRegister[i] = store ? register + REGISTERS : register;
      queueMask[i] = mask;
      queueNumber[i] = requests;
      recorder?.request(requests, cycle, w, p, channel, store, mask);
      for (let l = 0; l < lanes; l++) {
        if (!((mask >>> l) & 1)) continue;
        const value = store ? registers[(lane0 + l) * REGISTERS + register] : 0;
        queueAddress[i * lanes + l] = laneAddress[l];
        queueValue[i * lanes + l] = value;
        recorder?.access(thread[lane0 + l], laneAddress[l], value);
      }
      requests++;
    }
    waiting += groups;
    outstanding[w] += groups;
    if (!store && register) loading[w * REGISTERS + register] = groups;
  }

  /** GET: the names are in isa.js. @param {number} what @param {number} core @param {number} w @param {number} l */
  function ask(what, core, w, l) {
    const index = thread[w * lanes + l], blocksize = now[NOW.blocksize];
    switch (what) {
      case 0: return index;
      case 1: return index % blocksize;
      case 2: return Math.floor(index / blocksize);
      case 3: return blocksize;
      case 4: return l;
      case 5: return warpNumber[w];
      case 6: return core;
      default: return cycle;
    }
  }

  /** The first failure stops the machine, at the end of the cycle. @param {number} failure @param {number} t @param {number} p @param {number} address */
  function fail(failure, t, p, address) {
    if (now[NOW.failure]) return false;
    now[NOW.failure] = failure;
    now[NOW.failedCycle] = cycle;
    now[NOW.failedThread] = t;
    now[NOW.failedPc] = p;
    now[NOW.failedAddress] = address;
    return false;
  }

  /**
   * Runs until the launch ends, something fails, or this many cycles have passed.
   * Returns the STATUS.
   * @param {number} [cycles]
   */
  function run(cycles = Infinity) {
    const stop = cycle + cycles;
    while (status === STATUS.running && cycle < stop) {
      if (given < now[NOW.blocks]) giveBlock();
      if (waiting) for (let m = 0; m < channels; m++) finish(m);
      if (recorder) {
        queues.fill(0);
        for (let q = 0; q < queueLength.length; q++) queues[q % channels] += queueLength[q];
      }
      if (waiting) for (let m = 0; m < channels; m++) accept(m);
      for (let core = 0; core < cores; core++) issueOne(core);
      recorder?.cycle(cycle, states, queues);
      cycle++;
      if (now[NOW.failure]) status = STATUS.failed;
      else if (given === now[NOW.blocks] && residents === 0) status = STATUS.done;
      else if (cycle >= cycleLimit) {
        fail(4, -1, -1, -1);
        status = STATUS.failed;
      }
    }
    save();
    return status;
  }

  return {
    config: c,
    /** The machine's own arrays. Only the session and the tests look at them; everyone else gets a copy. */
    state,
    launch,
    run,
    get status() { return status; },
    /** The cycle of the launch that comes next; after a launch, how many it took. */
    get cycle() { return cycle; },

    /** The host writes into memory, between launches. It takes no time (D21). @param {number} address @param {ArrayLike<number>} words */
    write(address, words) {
      if (status === STATUS.running) throw new Error("the host can't write during a launch");
      if (address < 0 || address + words.length > MEMORY_WORDS) throw new RangeError("outside memory");
      memory.set(words, address);
      writer.fill(WRITER.host, address, address + words.length);
    },

    /** What went wrong, or null. @returns {Failure | null} */
    get failure() {
      if (!now[NOW.failure]) return null;
      return {
        code: FAILURES[now[NOW.failure]], launch: now[NOW.launch], cycle: now[NOW.failedCycle],
        thread: now[NOW.failedThread], pc: now[NOW.failedPc], address: now[NOW.failedAddress],
      };
    },

    /** A copy of everything, into `into` if it is given. @param {ArrayBuffer} [into] */
    copy(into = new ArrayBuffer(everything.length)) {
      save();
      new Uint8Array(into).set(everything);
      return into;
    },

    /** Goes back to a copy. @param {ArrayBuffer} copy @param {Int32Array} [prepared] the program of its launch, if it is in one */
    restore(copy, prepared = new Int32Array(0)) {
      if (copy.byteLength !== everything.length) throw new RangeError("this copy is from a machine with other settings");
      everything.set(new Uint8Array(copy));
      program = prepared;
      length = prepared.length / 8;
      cycle = now[NOW.cycle]; given = now[NOW.given]; residents = now[NOW.residents];
      requests = now[NOW.requests]; waiting = now[NOW.waiting]; status = now[NOW.status];
    },

    /**
     * A copy of all that lasts from one launch to the next: memory, who wrote it, and
     * how many launches there were.
     */
    copyMemory() {
      if (status === STATUS.running) throw new Error("a launch is running");
      return { memory: memory.slice(), writer: writer.slice(), launch: now[NOW.launch] };
    },

    /** Goes back to the moment of `copyMemory`, with nothing running. @param {{memory: Int32Array, writer: Int32Array, launch: number}} copy */
    restoreMemory(copy) {
      everything.fill(0);
      memory.set(copy.memory);
      writer.set(copy.writer);
      now[NOW.launch] = copy.launch;
      cycle = given = residents = requests = waiting = 0;
      status = STATUS.idle;
    },

    /** From now on, `listener` hears everything; null for nobody. @param {Recorder | null} listener */
    record(listener) { recorder = listener; },
  };
}

/** @param {string} name */
function idOf(name) {
  const i = BY_NAME.get(name);
  if (!i) throw new Error(name);
  return i.id;
}
