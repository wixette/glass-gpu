// Until the machine is settled, whole workloads are compared with the engine that tested
// coalescing (experiments/coalescing): another program for the same rules. It differs in
// one thing: it keeps its turns from one launch to the next, and asks warp 1 first. So
// each launch here runs on a new engine, and it is told to start with warp 0.
import assert from "node:assert/strict";
import { test } from "node:test";
import { PRESETS, configure } from "../../js/gpu/config.js";
import { STATE, STATUS, TOTAL, TOTALS, createMachine, prepare } from "../../js/gpu/machine.js";
import { cube } from "../../js/workloads/cube.js";
import { mlp } from "../../js/workloads/mlp.js";
import { KERNELS, program } from "../kernels.js";

/** @type {any} */
const prototype = await import(new URL("../../experiments/coalescing/engine.js", import.meta.url).href);
/** @type {any} */
const interpreter = await import(new URL("../../experiments/isa-check/isa.mjs", import.meta.url).href);

test("every launch takes the same cycles and gives the same memory as on the prototype", () => {
  for (const config of Object.values(PRESETS)) {
    const blocksize = config.lanes * config.warps;
    const settings = { ...config, sfu: config.special, occupy: 1, merge: 8, qcap: config.queue, blocksize };
    for (const commands of [
      [...cube.setup(), ...[0, 7, 20].flatMap((n) => cube.frame(n, cube.defaults))],
      [...mlp.setup(mlp.defaults), ...[0, 1, 2].flatMap((n) => mlp.frame(n, { ...mlp.defaults, picture: n === 2 }))],
    ]) {
      const machine = createMachine(config);
      for (const c of commands) {
        if ("write" in c) { machine.write(c.write, c.words); continue; }
        const { words, args } = KERNELS[c.launch], bank = args.map((a) => c.args[a]);
        const other = prototype.createEngine(settings);
        const start = other.snapshot();
        start.state[13].fill(config.warps - 1); // the last warp that had its turn
        other.restore(start);
        other.mem.set(machine.state.memory);
        other.begin(prototype.decodeProgram(words), Int32Array.from(bank), c.threads, blocksize);
        other.run(1e7);
        machine.launch({ program: prepare(words), bank, threads: c.threads, blocksize });
        machine.run();
        assert.equal(machine.cycle, other.cycle, `${c.launch}, ${config.cores} cores: cycles`);
        assert.deepEqual(machine.state.memory, other.mem, `${c.launch}: memory`);
        const sum = (/** @type {number} */ which) => Array.from({ length: config.cores }, (_, i) => machine.state.totals[i * TOTALS + which]).reduce((a, b) => a + b);
        assert.deepEqual([STATE.issued, TOTAL.lanes, TOTAL.loads, TOTAL.stores, TOTAL.requests].map(sum), [...other.totals.slice(0, 5)].map((_, i, t) => t[[0, 1, 2, 3, 4][i]]), c.launch);
      }
    }
  }
});

// Random programs on random machines, against the interpreter that checked the
// instruction set (experiments/isa-check), which knows nothing of time. Each thread
// computes, branches and loops on its own numbers, reads what all share, and writes only
// its own 16 words, so every order of events must give the same result.
test("random programs give the same results on any machine", () => {
  let seed = 2026;
  const random = (/** @type {number} */ n) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor((seed / 2 ** 32) * n); };
  const pick = (/** @type {string[]} */ list) => list[random(list.length)];
  const THREE = ["ADD", "SUB", "MUL", "DIV", "REM", "AND", "OR", "SHL", "SHR", "SLT", "SEQ", "FADD", "FSUB", "FMUL", "FMIN", "FMAX", "FSLT", "FSLE"];
  const r = () => `r${random(12)}`, to = () => `r${1 + random(11)}`;
  const SHARED = 1024, OWN = 4096;

  for (let round = 0; round < 150; round++) {
    let labels = 0;
    /** @param {number} depth @returns {string[]} */
    const block = (depth) => Array.from({ length: 2 + random(6) }, () => {
      const kind = random(depth < 3 ? 12 : 9), label = `x${labels++}`;
      if (kind < 3) return [`${pick(THREE)} ${to()}, ${r()}, ${r()}`];
      if (kind === 3) return [`${pick(["FMAD", "SEL"])} ${to()}, ${r()}, ${r()}, ${r()}`];
      if (kind === 4) return [`${pick(["I2F", "F2I", "RCP", "RSQRT", "SIN", "COS"])} ${to()}, ${r()}`];
      if (kind === 5) return [`LI ${to()}, ${pick(["7", "-3", "0.8", "123456", "1.0"])}`, `GET ${to()}, %${pick(["index", "thread", "block", "blocksize"])}`];
      if (kind === 6) return [`ST ${r()}, [r13+${random(16)}]`];
      if (kind === 7) return [`LD ${to()}, [r13+${random(16)}]`];
      if (kind === 8) return [`LI r12, ${SHARED - 1}`, `AND r12, r12, ${r()}`, `LD ${to()}, [r12+0]`];
      if (kind === 9) return [`${pick(["BZ", "BNZ"])} ${r()}, ${label}`, ...block(depth + 1), `${label}:`];
      if (kind === 10) return [`BZ ${r()}, ${label}`, ...block(depth + 1), `BRA ${label}e`, `${label}:`, ...block(depth + 1), `${label}e:`];
      return [`LI r${14 + depth}, ${1 + random(3)}`, `${label}:`, ...block(depth + 1), `ADDI r${14 + depth}, r${14 + depth}, -1`, `BNZ r${14 + depth}, ${label}`];
    }).flat();
    const source = ["GET r1, %index", "LI r2, 4", "SHL r13, r1, r2", `LI r3, ${OWN}`, "ADD r13, r13, r3", ...block(0),
      ...Array.from({ length: 12 }, (_, i) => `ST r${i}, [r13+${i}]`), "EXIT"].join("\n");
    const p = program(source, `round ${round}`);

    const config = configure("standard", { cores: 1 + random(8), lanes: 1 + random(32), warps: 1 + random(8), blocks: 1 + random(8), channels: 1 + random(32), queue: 1 + random(64), latency: 1 + random(60), alu: 1 + random(8), special: 1 + random(30), branch: 1 + random(5) });
    const threads = 1 + random(300), blocksize = 1 + random(config.lanes * config.warps);
    const machine = createMachine(config), shared = Int32Array.from({ length: SHARED }, () => random(2 ** 32));
    machine.write(0, shared);
    machine.launch({ program: prepare(p.words), bank: [], threads, blocksize });
    assert.equal(machine.run(), STATUS.done, source);

    const memory = new Int32Array(65536);
    memory.set(shared);
    interpreter.launch(memory, { name: "random", words: p.words, args: [] }, {}, threads, { blocksize, lanes: 8 });
    assert.deepEqual(machine.state.memory, memory, `round ${round}\n${source}`);
  }
});
