// The engine against a second model of the same GPU (model.js), on random programs, sizes and
// launches: every state and queue in every cycle, all of memory, the totals and the errors.
//
//     PROGRAMS=5000 SEED=7 node --test tests/gpu/model.test.js    (many more, or others)
import assert from "node:assert/strict";
import { test } from "node:test";
import { assemble, listing } from "../../js/gpu/asm.js";
import { configure } from "../../js/gpu/config.js";
import { STATE, STATUS, TOTAL, TOTALS, createMachine, prepare } from "../../js/gpu/machine.js";
import { OWN, randomFrom, randomSource, runModel } from "./model.js";

const PROGRAMS = Number(process.env.PROGRAMS ?? 250), SEED = Number(process.env.SEED ?? 1), LIMIT = 20000;
const STATES = Object.entries(STATE).sort((a, b) => a[1] - b[1]).map(([name]) => name);

test("the engine does what a second model does, in every cycle", () => {
  /** @type {Record<string, number>} */ const ends = {};
  /** @type {Set<string>} */ const seen = new Set();
  for (let n = 0; n < PROGRAMS; n++) {
    const seed = SEED * 100003 + n * 7919, random = randomFrom(seed), { int, next, pick } = random;
    for (let i = 0; i < 5; i++) next(); // the first ones of seeds that are close are close
    const c = configure("standard", { cores: int(1, 8), lanes: pick([1, 2, 3, 4, 5, 8, 16, 32]), warps: int(1, 8), blocks: int(1, 4), channels: pick([1, 2, 3, 4, 8, 32]), queue: int(1, 40), latency: pick([1, 2, 6, 24, 96]), alu: int(1, 6), special: int(1, 20), branch: int(1, 4) });
    const source = randomSource(random), { words, errors } = assemble(source), room = c.lanes * c.warps;
    assert.deepEqual(errors, []);
    const blocksize = next() < 0.5 ? room : int(1, room), threads = int(1, Math.min(300, room * c.cores * 2 + 3)), bank = Array.from({ length: 64 }, () => int(-5, 99999));
    const start = Int32Array.from({ length: OWN + threads * 32 }, () => (next() * 2 ** 32) | 0), machine = createMachine(c, { cycleLimit: LIMIT });
    machine.write(0, start);
    const what = `program ${n}, seed ${seed}: ${JSON.stringify(c)}, ${threads} threads in blocks of ${blocksize}`;

    /** @type {{states: string, queues: string}[]} */ const cycles = [];
    const nothing = () => {};
    machine.record({ block: nothing, issue: nothing, request: nothing, access: nothing, accept: nothing, cycle: (_, states, queues) => { cycles.push({ states: Array.from(states, (s) => STATES[s]).join(), queues: queues.join() }); } });
    machine.launch({ program: prepare(words), bank: Int32Array.from(bank), threads, blocksize });
    // at once, or in slices, with the machine put aside and taken up again between them
    if (next() < 0.5) machine.run();
    else while (machine.run(int(1, 50)) === STATUS.running) if (next() < 0.1) machine.restore(machine.copy(), prepare(words));

    const model = runModel(c, { words, bank, threads, blocksize, memory: Int32Array.from({ length: machine.state.memory.length }, (_, i) => start[i] ?? 0), limit: LIMIT });
    for (let i = 0; i < Math.min(cycles.length, model.cycles.length); i++) {
      const { states, queues } = model.cycles[i];
      if (cycles[i].states !== states.join() || cycles[i].queues !== queues.join()) assert.deepEqual({ cycle: i, ...cycles[i] }, { cycle: i, states: states.join(), queues: queues.join() }, what);
      for (const s of states) seen.add(s);
    }
    assert.equal(machine.cycle, model.cycle, what);
    const f = machine.failure, m = model.failure;
    assert.equal(f?.code, m?.code, what);
    if (f && m && m.code !== "cycle-limit") assert.deepEqual([f.thread, f.pc, f.cycle], [m.thread, m.pc, m.cycle], what);
    const wrong = machine.state.memory.findIndex((v, i) => v !== model.memory[i]);
    assert.equal(wrong, -1, `${what}: address ${wrong}`);
    const total = (/** @type {keyof typeof model.totals} */ k) => Array.from({ length: c.cores }, (_, core) => machine.state.totals[core * TOTALS + TOTAL[k]]).reduce((a, b) => a + b);
    assert.deepEqual(Object.fromEntries(Object.keys(model.totals).map((k) => [k, total(/** @type {keyof typeof model.totals} */ (k))])), model.totals, what);
    ends[m?.code ?? "done"] = (ends[m?.code ?? "done"] ?? 0) + 1;

    // the listing of a program is that program
    if (!source.includes("NOP")) assert.deepEqual(assemble(listing(words)).words, words, what);
  }
  assert.deepEqual([...seen].sort(), [...STATES].sort(), "every state came");
  for (const e of ["done", "address-out-of-range", "pc-out-of-program", "cycle-limit"]) assert.ok(ends[e] > 0, `${e} came`);
});
