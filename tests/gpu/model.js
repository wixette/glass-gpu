// A second GPU, to compare the engine with. It was written from docs/isa.md and
// docs/gpu-architecture.md alone, with plain objects and no thought of speed, so that a mistake
// in js/gpu/machine.js isn't likely to be here as well. It shares only the decoder with it.
//
// `randomSource` writes the programs for the comparison (model.test.js).
import { decode } from "../../js/gpu/isa.js";

/** @typedef {import("../../js/gpu/config.js").Config} Config */
/** @typedef {{id: number, pc: number, r: Int32Array}} Thread  a pc of -1: it has finished */
/** @typedef {{t: Thread, address: number, value: number}} Access */
/** @typedef {{core: Core, place: number, warp: Warp, store: boolean, target: number, accesses: Access[], done: number}} Request */
/** @typedef {{left: number}} Block  the warps that haven't left */
/**
 * @typedef {object} Warp
 * @property {Block} block
 * @property {number} number       in its block
 * @property {number} wake         the cycle from which on it knows its next instruction
 * @property {number} out          requests that aren't done
 * @property {number[]} ready      per register: the cycle from which on it can be read
 * @property {number[]} loading    per register: requests that still bring it
 * @property {Thread[]} threads
 */
/** @typedef {{warps: (Warp | null)[], blocks: Block[], last: number, queues: Request[][]}} Core */
/** @typedef {{code: string, thread: number, pc: number, cycle: number, address: number}} Failure */

const view = new DataView(new ArrayBuffer(4));
/** @param {number} b */ const F = (b) => { view.setInt32(0, b); return view.getFloat32(0); };
/** @param {number} x */ const B = (x) => { if (Number.isNaN(x)) return 0x7fc00000; view.setFloat32(0, x); return view.getInt32(0); };
const mul = (/** @type {number} */ a, /** @type {number} */ b) => Math.fround(a * b), add = (/** @type {number} */ a, /** @type {number} */ b) => Math.fround(a + b);

/** SIN and COS, step by step as in docs/isa.md. @param {number} x @param {0 | 1} cosine */
function wave(x, cosine) {
  if (Number.isNaN(x) || Math.abs(x) > 8192) return NaN;
  const k = Math.floor(add(mul(x, F(0x3f22f983)), 0.5));
  const r = add(add(add(x, -mul(k, F(0x3fc90000))), -mul(k, F(0x39fda000))), -mul(k, F(0x33a22169))), z = mul(r, r), quarter = (((k + cosine) % 4) + 4) % 4;
  const value = quarter % 2 === 0
    ? add(r, mul(mul(r, z), add(mul(add(mul(F(0xb94c9e50 | 0), z), F(0x3c088390)), z), F(0xbe2aaaa2 | 0))))
    : add(add(1, -mul(0.5, z)), mul(add(mul(add(mul(F(0x37ccfb99), z), F(0xbab60630 | 0)), z), F(0x3d2aaaa5)), mul(z, z)));
  return quarter >= 2 ? -value : value;
}
/** The smaller (or larger) of two: a NaN loses, and -0 is below 0. @param {number} a @param {number} b @param {boolean} larger */
function extreme(a, b, larger) {
  const x = F(a), y = F(b);
  if (Number.isNaN(x)) return B(y);
  if (Number.isNaN(y)) return B(x);
  const below = x < y || (x === y && Object.is(x, -0));
  return B(below === larger ? y : x);
}

/** Integers are worked out without limits, then cut to 32 bits. @param {bigint} x */
const cut = (x) => Number(BigInt.asIntN(32, x));
const { BigInt: big } = globalThis;
/** What each instruction makes of ra, rb and rc. @type {Record<string, (a: number, b: number, c: number) => number>} */
const RESULT = {
  ADD: (a, b) => cut(big(a) + big(b)), SUB: (a, b) => cut(big(a) - big(b)), MUL: (a, b) => cut(big(a) * big(b)),
  DIV: (a, b) => (b === 0 ? -1 : cut(big(a) / big(b))), REM: (a, b) => (b === 0 ? a : cut(big(a) % big(b))),
  AND: (a, b) => a & b, OR: (a, b) => a | b, SHL: (a, b) => cut(big(a) << big(b & 31)), SHR: (a, b) => cut((big(a) & 0xffffffffn) >> big(b & 31)),
  SLT: (a, b) => Number(a < b), SEQ: (a, b) => Number(a === b),
  FADD: (a, b) => B(add(F(a), F(b))), FSUB: (a, b) => B(add(F(a), -F(b))), FMUL: (a, b) => B(mul(F(a), F(b))), FMAD: (a, b, c) => B(add(mul(F(a), F(b)), F(c))),
  FMIN: (a, b) => extreme(a, b, false), FMAX: (a, b) => extreme(a, b, true), FSLT: (a, b) => Number(F(a) < F(b)), FSLE: (a, b) => Number(F(a) <= F(b)),
  I2F: (a) => B(Math.fround(a)), F2I: (a) => { const x = F(a); return Number.isNaN(x) ? 0 : x >= 2147483647 ? 2147483647 : x <= -2147483648 ? -2147483648 : Math.trunc(x) | 0; },
  RCP: (a) => B(Math.fround(1 / F(a))), RSQRT: (a) => B(Math.fround(1 / Math.sqrt(F(a)))), SIN: (a) => B(wave(F(a), 0)), COS: (a) => B(wave(F(a), 1)),
  SEL: (a, b, c) => (a !== 0 ? b : c),
};
const SPECIAL = new Set(["DIV", "REM", "RCP", "RSQRT", "SIN", "COS"]);

/**
 * Runs one launch from its first cycle to its last.
 * @param {Config} c
 * @param {{words: Int32Array, bank: number[], threads: number, blocksize: number, memory: Int32Array, limit: number}} launch
 */
export function runModel(c, { words, bank, threads, blocksize, memory: before, limit }) {
  const program = Array.from(words, decode), memory = before.slice(), blocks = Math.ceil(threads / blocksize);
  /** @type {Core[]} */ const cores = Array.from({ length: c.cores }, () => ({ warps: Array(c.warps).fill(null), blocks: [], last: c.warps - 1, queues: Array.from({ length: c.channels }, () => []) }));
  const channels = Array.from({ length: c.channels }, () => ({ turn: 0, onTheWay: /** @type {Request[]} */ ([]) }));
  /** What each warp place did, and how long each channel's queues were, in each cycle. @type {{states: string[], queues: number[]}[]} */ const cycles = [];
  const totals = { requests: 0, loads: 0, stores: 0, lanes: 0 };
  /** @type {Failure | null} */ let failure = null;
  let given = 0, turn = 0, cycle = 0;

  /** @param {Core} core @param {number} place */
  const leave = (core, place) => {
    const warp = /** @type {Warp} */ (core.warps[place]);
    core.warps[place] = null;
    if (--warp.block.left === 0) core.blocks.splice(core.blocks.indexOf(warp.block), 1);
  };

  /** 1. At most one block goes to a core that has room. */
  function giveBlock() {
    for (let k = 0; given < blocks && k < c.cores; k++) {
      const at = (turn + k) % c.cores, core = cores[at], first = given * blocksize, count = Math.min(blocksize, threads - first), needs = Math.ceil(count / c.lanes);
      if (core.blocks.length >= c.blocks || core.warps.filter((w) => !w).length < needs) continue;
      const block = { left: needs };
      core.blocks.push(block);
      for (let place = 0, n = 0; n < needs; place++) {
        if (core.warps[place]) continue;
        const own = Array.from({ length: Math.min(c.lanes, count - n * c.lanes) }, (_, l) => ({ id: first + n * c.lanes + l, pc: 0, r: new Int32Array(32) }));
        core.warps[place] = { block, number: n++, wake: cycle, out: 0, ready: Array(32).fill(0), loading: Array(32).fill(0), threads: own };
      }
      given++;
      turn = (at + 1) % c.cores;
      return;
    }
  }

  /** 2. Requests come back. */
  function comeBack() {
    for (const channel of channels) while (channel.onTheWay[0]?.done === cycle) {
      const r = /** @type {Request} */ (channel.onTheWay.shift()), { warp } = r;
      if (!r.store && r.target) {
        for (const a of r.accesses) a.t.r[r.target] = a.value;
        if (--warp.loading[r.target] === 0) warp.ready[r.target] = cycle;
      }
      if (--warp.out === 0 && warp.threads.every((t) => t.pc < 0)) leave(r.core, r.place);
    }
  }

  /** 3. Each channel takes one request, from the cores in turn. That is when memory is read or changed. */
  function accept() {
    channels.forEach((channel, i) => {
      for (let k = 0; k < c.cores; k++) {
        const at = (channel.turn + k) % c.cores, r = cores[at].queues[i].shift();
        if (!r) continue;
        channel.turn = (at + 1) % c.cores;
        r.done = cycle + c.latency;
        for (const a of r.accesses) if (r.store) memory[a.address] = a.value; else a.value = memory[a.address];
        channel.onTheWay.push(r);
        return;
      }
    });
  }

  /** What keeps a warp, or what it is ready to run. @param {Core} core @param {Warp | null} warp */
  function look(core, warp) {
    const only = (/** @type {string} */ state) => ({ state, pc: -1, active: /** @type {{t: Thread, lane: number}[]} */ ([]), lines: /** @type {Map<number, Access[]> | null} */ (null), bad: /** @type {Access | null} */ (null) });
    if (!warp) return only("empty");
    const alive = warp.threads.filter((t) => t.pc >= 0);
    if (!alive.length) return only("memory");
    if (warp.wake > cycle) return only("branch");
    // the threads that are furthest behind go on
    const pc = Math.min(...alive.map((t) => t.pc)), d = program[pc], active = warp.threads.map((t, lane) => ({ t, lane })).filter(({ t }) => t.pc === pc), ready = { ...only("ready"), pc, active };
    if (!d) return ready;
    const registers = d.instruction.operands.flatMap((/** @type {string} */ o) => (o === "rd" || o === "rs" ? [d.rd] : o === "ra" || o === "address" ? [d.ra] : o === "rb" ? [d.rb] : o === "rc" ? [d.rc] : [])).filter((r) => r !== 0);
    if (registers.some((r) => warp.loading[r])) return only("memory");
    if (registers.some((r) => warp.ready[r] > cycle)) return only("result");
    const { name } = d.instruction;
    if (name !== "LD" && name !== "ST") return ready;
    // the lanes that touch one line share a request
    /** @type {Map<number, Access[]>} */ const lines = new Map();
    for (const { t } of active) {
      const a = { t, address: t.r[d.ra] + d.imm, value: name === "ST" ? t.r[d.rd] : 0 }, line = Math.floor(a.address / 8);
      if (a.address < 0 || a.address >= memory.length) return { ...ready, bad: a };
      lines.set(line, [...(lines.get(line) ?? []), a]);
    }
    const full = core.queues.some((q, i) => q.length + [...lines.keys()].filter((line) => line % c.channels === i).length > c.queue);
    return full ? only("full") : { ...ready, lines };
  }

  /** 4. Each core runs one instruction, of the next warp that is ready. @param {Core} core @param {number} k */
  function issue(core, k) {
    const seen = core.warps.map((w) => look(core, w));
    const place = Array.from({ length: c.warps }, (_, i) => (core.last + 1 + i) % c.warps).find((w) => seen[w].state === "ready");
    if (place === undefined) return seen.map((s) => s.state);
    const { pc, active, lines, bad } = seen[place], d = program[pc], warp = /** @type {Warp} */ (core.warps[place]), fail = (/** @type {string} */ code, thread = active[0].t.id, address = -1) => { failure ??= { code, thread, pc, cycle, address }; };
    if (pc >= program.length) fail("pc-out-of-program");
    else if (!d) fail("illegal-instruction");
    else if (bad) fail("address-out-of-range", bad.t.id, bad.address);
    else {
      seen[place].state = "issued";
      core.last = place;
      totals.lanes += active.length;
      const { name } = d.instruction;
      let next = (/** @type {Thread} */ _) => pc + 1, branch = true;
      if (name === "BRA") next = () => d.imm;
      else if (name === "BZ") next = (t) => (t.r[d.ra] === 0 ? d.imm : pc + 1);
      else if (name === "BNZ") next = (t) => (t.r[d.ra] !== 0 ? d.imm : pc + 1);
      else if (name === "EXIT") next = () => -1;
      else {
        branch = false;
        if (lines) {
          for (const [line, accesses] of lines) core.queues[line % c.channels].push({ core, place, warp, store: name === "ST", target: d.rd, accesses, done: Infinity });
          warp.out += lines.size;
          totals.requests += lines.size;
          totals[name === "LD" ? "loads" : "stores"] += active.length;
          if (name === "LD" && d.rd) warp.loading[d.rd] = lines.size;
        } else if (d.rd) {
          const results = active.map(({ t, lane }) => {
            const [a, b, x] = [t.r[d.ra], t.r[d.rb], t.r[d.rc]];
            if (name === "GET") return [t.id, t.id % blocksize, Math.floor(t.id / blocksize), blocksize, lane, warp.number, k, cycle][d.ra];
            if (name === "LDC") return bank[d.imm] ?? 0;
            if (name === "ADDI") return cut(big(a) + big(d.imm));
            if (name === "LUI") return (d.imm << 16) | 0;
            if (name === "ORI") return a | d.imm;
            return RESULT[name](a, b, x);
          });
          active.forEach(({ t }, i) => { t.r[d.rd] = results[i]; });
          warp.ready[d.rd] = cycle + (SPECIAL.has(name) ? c.special : c.alu);
        }
      }
      for (const { t } of active) t.pc = next(t);
      warp.wake = cycle + (branch ? c.branch : 1);
      if (warp.threads.every((t) => t.pc < 0) && !warp.out) leave(core, place);
    }
    return seen.map((s) => s.state);
  }

  while (!failure) {
    giveBlock();
    comeBack();
    const queues = channels.map((_, i) => cores.reduce((n, core) => n + core.queues[i].length, 0));
    accept();
    cycles.push({ states: cores.flatMap(issue), queues });
    cycle++;
    if (failure || (given === blocks && cores.every((core) => core.warps.every((w) => !w)))) break;
    if (cycle >= limit) failure = { code: "cycle-limit", thread: -1, pc: -1, cycle, address: -1 };
  }
  return { memory, cycle, cycles, totals, failure: /** @type {Failure | null} */ (failure) };
}

/** Random numbers that are the same every time. @param {number} seed */
export function randomFrom(seed) {
  const next = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };
  /** @param {number} a @param {number} b  both can come */
  const int = (a, b) => a + Math.floor(next() * (b - a + 1));
  return { next, int, pick: /** @type {<T>(list: T[]) => T} */ ((list) => list[int(0, list.length - 1)]) };
}

const NUMBERS = ["0", "1", "-1", "7", "31", "33", "0x80000000", "0x7fffffff", "0.5", "-1.5", "3.25", "1e30", "1e-40", "0x7fc00001", "0x7f800000", "0xff800000", "9000.0", "100000"];
const ONE = new Set(["I2F", "F2I", "RCP", "RSQRT", "SIN", "COS"]), THREE = new Set(["FMAD", "SEL"]);
/** Where each thread has 32 words of its own. Below, all may read. */
export const OWN = 1024;

/**
 * A program of random instructions, with branches, loops and early exits that differ between
 * threads. It ends always, or in one of the three errors, or goes on for ever. A thread writes
 * only its own words, so what it leaves doesn't depend on the order in which threads run.
 * @param {ReturnType<typeof randomFrom>} random
 */
export function randomSource({ next, int, pick }) {
  const out = ["GET r1, %index", "LI r2, 32", "MUL r1, r1, r2", `ADDI r1, r1, ${OWN}`];
  let labels = 0;
  const reg = () => `r${int(0, 14) === 0 ? 0 : int(2, 13)}`;
  function line() {
    const q = next();
    if (q < 0.5) { const name = pick(Object.keys(RESULT)); out.push(`${name} ${reg()}, ${Array.from({ length: THREE.has(name) ? 3 : ONE.has(name) ? 1 : 2 }, reg).join(", ")}`); }
    else if (q < 0.6) out.push(`GET ${reg()}, %${pick(["index", "thread", "block", "blocksize", "lane", "warp", "core", "clock"])}`);
    else if (q < 0.65) out.push(`LDC ${reg()}, c[${int(0, 63)}]`);
    else if (q < 0.7) out.push(`ADDI ${reg()}, ${reg()}, ${int(-32768, 32767)}`);
    else if (q < 0.73) out.push(`ORI ${reg()}, ${reg()}, ${int(0, 65535)}`);
    else if (q < 0.83) out.push(`LD ${reg()}, [r1+${int(0, 31)}]`);
    else if (q < 0.87) out.push(`LD ${reg()}, [r0+${int(0, OWN - 1)}]`);
    // lanes that touch the same line, or several, or one each
    else if (q < 0.9) out.push("GET r15, %index", `LI r14, ${pick([1, 3, 8, 32, 40])}`, "MUL r15, r15, r14", `LI r14, ${OWN - 1}`, "AND r15, r15, r14", `LD ${reg()}, [r15]`);
    else out.push(`ST ${reg()}, [r1+${int(0, 31)}]`);
  }
  /** @param {number} depth */
  function part(depth) {
    for (let i = int(1, 6); i > 0; i--) {
      const q = next(), n = labels++;
      if (depth < 3 && q < 0.14) {
        out.push("GET r16, %index", `LI r17, ${int(1, 7)}`, "REM r16, r16, r17", `${pick(["BZ", "BNZ"])} r16, else${n}`);
        part(depth + 1);
        out.push(`BRA end${n}`, `else${n}:`);
        part(depth + 1);
        out.push(`end${n}:`);
      } else if (depth < 2 && q < 0.22) {
        const count = `r${18 + depth}`;
        out.push(`GET ${count}, %index`, `LI r17, ${int(1, 5)}`, `REM ${count}, ${count}, r17`, `ADDI ${count}, ${count}, 1`, `loop${n}:`);
        part(depth + 1);
        out.push(`ADDI ${count}, ${count}, -1`, `BNZ ${count}, loop${n}`);
      } else if (q < 0.25) out.push("GET r16, %index", `LI r17, ${int(2, 9)}`, "REM r16, r16, r17", `BNZ r16, on${n}`, "EXIT", `on${n}:`);
      else line();
    }
  }
  for (let r = 2; r <= 13; r++) if (next() < 0.7) out.push(`LI r${r}, ${pick(NUMBERS)}`);
  part(0);
  part(0);
  for (let r = 2; r <= 13; r++) out.push(`ST r${r}, [r1+${r + 16}]`);
  const q = next();
  out.push(...(q < 0.04 ? ["LD r3, [r0-1]", "EXIT"] : q < 0.07 ? ["NOP"] : q < 0.09 ? ["ever: BRA ever"] : ["EXIT"]));
  return out.join("\n");
}
