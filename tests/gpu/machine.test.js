// The machine: cycle counts worked out by hand from docs/gpu-architecture.md, section 6,
// coalescing, divergence, failures, and copies.
import assert from "node:assert/strict";
import { test } from "node:test";
import { PRESETS, configure } from "../../js/gpu/config.js";
import { NOW, STATE, STATUS, TOTAL, TOTALS, WRITER, createMachine, machineState, prepare } from "../../js/gpu/machine.js";
import { program } from "../kernels.js";

/** @typedef {import("../../js/gpu/config.js").Config} Config */

/**
 * Runs one program to its end.
 * @param {string} source
 * @param {{config?: Config, threads?: number, blocksize?: number, bank?: number[], memory?: number[], cycleLimit?: number}} [options]
 */
function run(source, { config = PRESETS.standard, threads = 1, blocksize, bank = [], memory = [], cycleLimit } = {}) {
  const m = createMachine(config, { cycleLimit });
  m.write(0, memory);
  m.launch({ program: prepare(program(source).words), bank, threads, blocksize });
  m.run();
  return m;
}
/** @param {string} source @param {Parameters<typeof run>[1]} [options] */
function cycles(source, options) {
  const m = run(source, options);
  assert.equal(m.status, STATUS.done);
  return m.cycle;
}
/** A total, over all cores. @param {ReturnType<typeof run>} m @param {number} which */
const total = (m, which) => Array.from({ length: m.config.cores }, (_, i) => m.state.totals[i * TOTALS + which]).reduce((a, b) => a + b);

test("cycles: results", () => {
  // The block arrives and its first instruction goes out in cycle 0.
  assert.equal(cycles("EXIT"), 1);
  // Nothing to wait for: one instruction per cycle.
  assert.equal(cycles("LI r1, 1\nLI r2, 2\nEXIT"), 3);
  // LI in 0, its result from 4 on: ADDI in 4, EXIT in 5.
  assert.equal(cycles("LI r1, 1\nADDI r2, r1, 1\nEXIT"), 6);
  // RCP in 0, its result from 16 on.
  assert.equal(cycles("RCP r1, r0\nMOV r2, r1\nEXIT"), 18);
  // An instruction also waits before it overwrites a register that is still being computed.
  assert.equal(cycles("RCP r1, r0\nLI r1, 2\nEXIT"), 18);
  // r0 is always there, even after something was "written" to it.
  assert.equal(cycles("RCP r0, r0\nMOV r2, r0\nEXIT"), 3);
});

test("cycles: branches", () => {
  // The instruction after a branch goes out 2 cycles later, taken or not.
  assert.equal(cycles("BRA next\nnext: EXIT"), 3);
  assert.equal(cycles("BNZ r0, next\nnext: EXIT"), 3);
  // LI 0; loop: ADDI 4, BNZ 8; ADDI 10, BNZ 14; ADDI 16, BNZ 20; EXIT 22.
  assert.equal(cycles("LI r1, 3\nloop: ADDI r1, r1, -1\nBNZ r1, loop\nEXIT"), 23);
});

test("cycles: memory", () => {
  // LD in 0, accepted in 1, done in 25: MOV in 25, EXIT in 26.
  assert.equal(cycles("LD r1, [r0+5]\nMOV r2, r1\nEXIT"), 27);
  // ST in 0, EXIT in 1; the store is accepted in 1 and done in 25.
  assert.equal(cycles("ST r0, [r0+5]\nEXIT"), 26);
  // Nobody needs the loaded register, but the warp stays until the load is done.
  assert.equal(cycles("LD r1, [r0+5]\nEXIT"), 26);
  // Two loads from one channel: accepted in 1 and 2, the second done in 26.
  assert.equal(cycles("LD r1, [r0+5]\nLD r2, [r0+6]\nMOV r3, r2\nEXIT"), 28);
  // Loading into r0 blocks nobody.
  assert.equal(cycles("LD r0, [r0+5]\nMOV r1, r0\nEXIT"), 26);
});

test("cycles: two warps take turns, and hide each other's waiting", () => {
  const source = "LI r1, 1\nADDI r2, r1, 1\nEXIT";
  // Warp 0: 0, 4, 6. Warp 1: 1, 5, 7.
  assert.equal(cycles(source, { threads: 16 }), 8);
  // The same 16 threads with room for one warp, on one core: one after the other, the second
  // block in cycle 6.
  const one = configure("standard", { cores: 1, warps: 1 });
  assert.equal(cycles(source, { threads: 16, config: one }), 12);
});

test("cycles: blocks are given out one per cycle, to the cores in turn", () => {
  // Five blocks for four cores: cores 0 to 3 get theirs in cycles 0 to 3. Each is over
  // after 1 cycle, so core 0 gets the fifth in cycle 4.
  const m = run("EXIT", { threads: 5 * 32 });
  assert.equal(m.cycle, 8, "the fifth block's 4 warps issue in cycles 4 to 7");
  // Each core has one block at once, though there would be room for four.
  assert.equal(cycles("RCP r1, r0\nMOV r1, r1\nEXIT", { threads: 8 * 8, blocksize: 8 }), 18 + 18 + 3);
  // With room for more blocks, the second round doesn't wait for the first.
  assert.equal(cycles("RCP r1, r0\nMOV r1, r1\nEXIT", { threads: 8 * 8, blocksize: 8, config: configure("standard", { blocks: 4 }) }), 18 + 7);
});

test("coalescing: the lanes that touch one line of 8 words share a request", () => {
  /** Requests of one warp of 8 threads that each load word (number × stride + offset). @param {number} stride @param {number} offset */
  const requests = (stride, offset = 0) => total(run("GET r1, %index\nLDC r2, c[0]\nMUL r1, r1, r2\nLDC r2, c[1]\nADD r1, r1, r2\nLD r3, [r1]\nEXIT", { threads: 8, bank: [stride, offset] }), TOTAL.requests);
  assert.equal(requests(0), 1, "one word for all");
  assert.equal(requests(1), 1, "8 neighbors in one line");
  assert.equal(requests(1, 3), 2, "8 neighbors across two lines");
  assert.equal(requests(2), 2);
  assert.equal(requests(3), 3);
  assert.equal(requests(8), 8);
  assert.equal(requests(37), 8);
});

test("a channel takes one request per cycle, and lines are spread over the channels", () => {
  const source = "GET r1, %index\nLDC r2, c[0]\nMUL r1, r1, r2\nLD r3, [r1]\nMOV r4, r3\nEXIT";
  // GET 0, LDC 1, MUL 5, LD 9. Stride 8: lines 0 to 7, two for each of 4 channels, accepted in 10
  // and 11, the last done in 35; EXIT in 36.
  assert.equal(cycles(source, { threads: 8, bank: [8] }), 37);
  // Stride 32: all 8 lines in channel 0, accepted in 10 to 17.
  assert.equal(cycles(source, { threads: 8, bank: [32] }), 43);
});

test("a full queue holds a warp back", () => {
  // Queue of 8: the first load fills it in cycle 9; the second waits until all 8 are accepted,
  // in cycles 10 to 17, and goes out in 17, since channels accept before cores issue.
  const config = configure("standard", { queue: 8 });
  const source = "GET r1, %index\nLDC r2, c[0]\nMUL r1, r1, r2\nLD r3, [r1]\nLD r4, [r1+1]\nEXIT";
  const m = run(source, { threads: 8, bank: [32], config });
  assert.equal(total(m, STATE.full), 7);
  assert.equal(m.cycle, 17 + 8 + 24 + 1, "the last of the second 8 is accepted in 25 and done in 49");
});

test("divergence: the example in docs/isa.md", () => {
  const source = `GET r1, %index
    LI r2, 2
    SLT r2, r1, r2
    BZ r2, else
    ADDI r3, r1, 10
    BRA join
  else: ADDI r3, r1, 20
  join: ADD r3, r3, r3
    ST r3, [r1+100]
    EXIT`;
  const m = run(source, { threads: 4, config: PRESETS.tiny });
  assert.deepEqual([...m.state.memory.slice(100, 104)], [20, 22, 44, 46]);
  assert.equal(total(m, TOTAL.lanes), 7 * 4 + 3 * 2, "seven instructions for all four lanes, three for two");
});

test("threads that leave a loop early wait for the last, and may end on their own", () => {
  const m = run("GET r1, %index\nADDI r2, r1, 1\nloop: ADDI r3, r3, 1\nADDI r2, r2, -1\nBNZ r2, loop\nST r3, [r1+50]\nEXIT", { threads: 8 });
  assert.deepEqual([...m.state.memory.slice(50, 58)], [1, 2, 3, 4, 5, 6, 7, 8]);
  const early = run("GET r1, %index\nBNZ r1, more\nEXIT\nmore: ST r1, [r1+50]\nEXIT", { threads: 8 });
  assert.deepEqual([...early.state.memory.slice(50, 58)], [0, 1, 2, 3, 4, 5, 6, 7]);
});

test("GET, on every preset", () => {
  const source = [0, 1, 2, 3, 4, 5, 6].map((i) => `GET r${i + 1}, %${["index", "thread", "block", "blocksize", "lane", "warp", "core"][i]}`).join("\n")
    + "\nLI r9, 3\nSHL r8, r1, r9\n" + [0, 1, 2, 3, 4, 5, 6].map((i) => `ST r${i + 1}, [r8+${i}]`).join("\n") + "\nEXIT";
  for (const config of Object.values(PRESETS)) {
    const size = config.lanes * config.warps, threads = size * 3 + 1, m = run(source, { config, threads });
    for (let t = 0; t < threads; t++) {
      const inBlock = t % size, block = Math.floor(t / size);
      const [index, thread, b, blocksize, lane, warp, core] = m.state.memory.slice(t * 8, t * 8 + 7);
      assert.deepEqual([index, thread, b, blocksize, lane, warp], [t, inBlock, block, size, inBlock % config.lanes, Math.floor(inBlock / config.lanes)]);
      assert.ok(core < config.cores);
    }
  }
  assert.equal(run("NOP\nNOP\nGET r1, %clock\nST r1, [r0]\nEXIT").state.memory[0], 2);
});

test("a thread's own loads and stores stay in order", () => {
  const m = run("GET r1, %index\nLD r2, [r1]\nADDI r2, r2, 1\nST r2, [r1]\nLD r3, [r1]\nADDI r3, r3, 10\nST r3, [r1]\nEXIT", { threads: 64, memory: Array.from({ length: 64 }, (_, i) => i * 100) });
  assert.deepEqual([...m.state.memory.slice(0, 64)], Array.from({ length: 64 }, (_, i) => i * 100 + 11));
});

test("the totals of a core add up to the launch's cycles", () => {
  const m = run("GET r1, %index\nLD r2, [r1]\nRCP r3, r2\nST r3, [r1+64]\nEXIT", { threads: 100 });
  for (let core = 0; core < 4; core++) {
    const t = m.state.totals.slice(core * TOTALS, core * TOTALS + 7);
    assert.equal(t.reduce((a, b) => a + b), m.cycle);
  }
  assert.equal(total(m, TOTAL.loads), 100);
  assert.equal(total(m, TOTAL.stores), 100);
  assert.equal(total(m, TOTAL.lanes), 500);
  assert.equal(total(m, STATE.issued), 5 * 13, "13 warps of 5 instructions");
});

test("who wrote a word", () => {
  const m = run("GET r1, %index\nST r1, [r1+10]\nEXIT", { threads: 2, memory: [7, 7] });
  assert.deepEqual([0, 1, 2, 10, 11, 12].map((a) => m.state.writer[a]), [WRITER.host, WRITER.host, WRITER.nobody, 1, 1, WRITER.nobody]);
});

test("every failure is found, and says who and where", () => {
  /** @param {string} source @param {Parameters<typeof run>[1]} [options] */
  const failure = (source, options) => {
    const m = run(source, options), f = m.failure;
    assert.equal(m.status, STATUS.failed);
    assert.ok(f);
    assert.equal(m.run(100), STATUS.failed, "it doesn't go on");
    assert.equal(f.launch, 1);
    return [f.code, f.cycle, f.thread, f.pc, f.address];
  };
  // GET 0; LI is LUI 1 and ORI 5; ADD 9, LD 13. Threads 3 and up are outside.
  assert.deepEqual(failure("GET r1, %index\nLI r2, 65533\nADD r1, r1, r2\nLD r3, [r1]\nEXIT", { threads: 8 }), ["address-out-of-range", 13, 3, 4, 65536]);
  assert.deepEqual(failure("ST r0, [r0-1]\nEXIT"), ["address-out-of-range", 0, 0, 0, -1]);
  // Only threads 4 and up run past the end. GET 0, LI 1, SLT 5, BZ 9, EXIT 11, NOP 13.
  assert.deepEqual(failure("GET r1, %index\nLI r2, 4\nSLT r1, r1, r2\nBZ r1, on\nEXIT\non: NOP", { threads: 8 }), ["pc-out-of-program", 14, 4, 6, -1]);
  assert.deepEqual(failure("loop: BRA loop", { cycleLimit: 1000 }), ["cycle-limit", 1000, -1, -1, -1]);

  const raw = (/** @type {number[]} */ words) => {
    const m = createMachine(PRESETS.tiny);
    m.launch({ program: prepare(Int32Array.from(words)), bank: [], threads: 1 });
    m.run();
    return [m.failure?.code, m.failure?.pc, m.failure?.address];
  };
  const [exit, ldc] = program("EXIT\nLDC r1, c[0]").words;
  assert.deepEqual(raw([0, exit]), ["illegal-instruction", 0, -1]);
  assert.deepEqual(raw([ldc | 64, exit]), ["address-out-of-range", 0, 64]);
  assert.deepEqual(raw([exit, 0]), [undefined, undefined, undefined], "a wrong word that nobody reaches does no harm");
});

test("after a failure the machine can be looked at, and started again from a copy", () => {
  const m = createMachine(PRESETS.tiny), before = m.copy();
  m.launch({ program: prepare(program("LI r5, 1234\nMOV r6, r5\nLD r1, [r0-1]\nEXIT").words), bank: [], threads: 4 });
  m.run();
  const seen = machineState(m.config, m.copy());
  assert.equal(seen.now[NOW.status], STATUS.failed);
  assert.equal(seen.registers[5], 1234);
  assert.equal(seen.pc[0], 2, "the thread stands at the instruction that failed");
  m.restore(before);
  assert.equal(m.status, STATUS.idle);
  m.launch({ program: prepare(program("EXIT").words), bank: [], threads: 4 });
  assert.equal(m.run(), STATUS.done);
});

test("what the host does wrong is refused", () => {
  const m = createMachine(PRESETS.tiny), exit = prepare(program("loop: BRA loop").words);
  assert.throws(() => m.launch({ program: exit, bank: [], threads: 0 }), RangeError);
  assert.throws(() => m.launch({ program: exit, bank: [], threads: 8, blocksize: 8 }), /doesn't fit/);
  assert.throws(() => m.write(65535, [1, 2]), RangeError);
  m.launch({ program: exit, bank: [], threads: 1 });
  m.run(10);
  assert.throws(() => m.launch({ program: exit, bank: [], threads: 1 }), /hasn't ended/);
  assert.throws(() => m.write(0, [1]), /during a launch/);
  assert.throws(() => m.restore(createMachine(PRESETS.standard).copy()), RangeError);
  assert.throws(() => createMachine(PRESETS.standard).restore(createMachine(PRESETS.tiny).copy()), RangeError);
  assert.throws(() => configure("tiny", { cores: 9 }), RangeError);
  assert.throws(() => configure("tiny", { lanes: 2.5 }), RangeError);
  assert.equal(configure("standard", { lanes: 32 }).queue, 32, "a queue has room for a whole warp");
});

test("odd sizes work too", () => {
  const config = configure("standard", { cores: 3, lanes: 5, warps: 3, channels: 3, queue: 7, latency: 1, blocks: 2 });
  const m = run("GET r1, %index\nLD r2, [r1]\nADD r2, r2, r2\nST r2, [r1+200]\nEXIT", { config, threads: 101, blocksize: 7, memory: Array.from({ length: 101 }, (_, i) => i) });
  assert.deepEqual([...m.state.memory.slice(200, 301)], Array.from({ length: 101 }, (_, i) => 2 * i));
});
