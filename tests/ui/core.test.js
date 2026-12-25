// The core view's numbers: an instruction's result, computed again from the numbers shown
// for its inputs, is the result shown, in every lane (docs/ui-design.md, U10).
import assert from "node:assert/strict";
import { test } from "node:test";
import { bitsOf, floatOf } from "../../js/gpu/bits.js";
import { PRESETS } from "../../js/gpu/config.js";
import { STATE, machineState } from "../../js/gpu/machine.js";
import { finish, openSession } from "../../js/run/session.js";
import { registersOf, warpAt } from "../../js/ui/core.js";
import { frozenFrame } from "../../js/ui/frozen.js";
import { cube } from "../../js/workloads/cube.js";
import { KERNELS, program } from "../kernels.js";

const f = Math.fround;
/** @type {Record<string, (a: number, b: number, c: number) => number>} */
const INT = { ADD: (a, b) => (a + b) | 0, SUB: (a, b) => (a - b) | 0, MUL: (a, b) => Math.imul(a, b), AND: (a, b) => a & b, OR: (a, b) => a | b, SHL: (a, b) => a << (b & 31), SLT: (a, b) => (a < b ? 1 : 0) };
/** @type {Record<string, (a: number, b: number, c: number) => number>} */
const FLOAT = { FADD: (a, b) => f(a + b), FSUB: (a, b) => f(a - b), FMUL: (a, b) => f(a * b), FMIN: (a, b) => Math.min(a, b), FMAX: (a, b) => Math.max(a, b), FMAD: (a, b, c) => f(f(a * b) + c) };

test("every result in the sum is what its inputs give, in every lane", () => {
  for (const config of Object.values(PRESETS)) {
    const s = openSession({ config, workload: cube, programs: KERNELS }), result = finish(s.freeze(0)), view = frozenFrame(s.config, result, cube, s.params);
    let checked = 0;
    for (let cycle = view.first; cycle < view.end - 1; cycle += 13) {
      const before = machineState(s.config, finish(s.seek(cycle)).copy), after = machineState(s.config, finish(s.seek(cycle + 1)).copy);
      const words = KERNELS[view.launches[view.trace.launchAt(cycle)].kernel].words;
      for (let place = 0; place < s.config.cores * s.config.warps; place++) {
        const w = warpAt({ view, config: s.config, words, before, after, place, cycle });
        assert.equal(w.issued, w.state === STATE.issued);
        if (!w.issued || !w.instruction) continue;
        const name = w.instruction.instruction.name, run = INT[name] ?? FLOAT[name];
        if (!run) continue;
        const inputs = w.lines.slice(0, -1), out = w.lines.at(-1);
        assert.ok(out?.label.startsWith("="));
        for (let l = 0; l < s.config.lanes; l++) {
          const got = out?.cells[l];
          if (!got || !("bits" in got)) { assert.ok(!w.on(l)); continue; }
          const args = inputs.map((line) => { const c = line.cells[l]; assert.ok(c && "bits" in c && !c.wait, "an instruction issues only when its inputs are there"); return c.bits; });
          const want = INT[name] ? run(args[0], args[1], args[2]) : bitsOf(run(floatOf(args[0]), floatOf(args[1]), floatOf(args[2])));
          assert.equal(got.bits, want, `${name} in lane ${l}, cycle ${cycle}`);
          checked++;
        }
      }
    }
    assert.ok(checked > 200, `only ${checked} results checked`);
  }
});

test("a warp that waits says for what, and the lanes that sit out are the ones elsewhere in the code", () => {
  const s = openSession({ config: PRESETS.standard, workload: cube, programs: KERNELS }), result = finish(s.freeze(0)), view = frozenFrame(s.config, result, cube, s.params);
  const seen = new Set();
  for (let cycle = view.launches[2].start; cycle < view.end - 1; cycle += 37) {
    const before = machineState(s.config, finish(s.seek(cycle)).copy), after = machineState(s.config, finish(s.seek(cycle + 1)).copy);
    for (let place = 0; place < 16; place++) {
      const w = warpAt({ view, config: s.config, words: KERNELS.raster.words, before, after, place, cycle });
      seen.add(w.why[0]);
      if (w.why[0] === "why.memory") assert.ok(before.loading[place * 32 + Number(String(w.why[1].r).slice(1))] > 0);
      if (w.why[0] === "why.result") assert.ok(before.readyAt[place * 32 + Number(String(w.why[1].r).slice(1))] > before.now[1]);
      for (let l = 0; l < 8; l++) if (w.who && l < w.who.threads && w.pc >= 0 && !w.issued) assert.equal(w.on(l), before.pc[place * 8 + l] === w.pc);
    }
  }
  for (const k of ["why.issued", "why.ready", "why.memory", "why.result"]) assert.ok(seen.has(k), `never ${k}`);
});

test("registers are read as fractions when every instruction that writes them makes one", () => {
  const regs = new Map(registersOf(KERNELS.vertex.words).map(({ r, float }) => [r, float]));
  assert.equal(regs.get(1), false, "r1: the index");
  assert.equal(regs.get(10), true, "r10: x turned");
  assert.equal(regs.get(4), null, "r4: loaded, so it depends on the number");
});

/** Half of the threads go one way with a load and a result still on their way to all of them, and only that half loads another number and works out a third. */
const PARTS = program(`
.args triangles, count, width, image, background
        GET   r1, %index
        LDC   r5, c[triangles]
        LI    r6, 1
        AND   r2, r1, r6
        ADDI  r3, r1, 100
        LD    r3, [r5+1]
        SIN   r9, r1
        BNZ   r2, odd
        LD    r4, [r5+2]
        SIN   r7, r1
        ADDI  r7, r7, 5
        ADD   r4, r4, r3
odd:    ADDI  r8, r3, 7
        ADD   r8, r8, r9
        EXIT`, "raster");

test("a thread keeps its numbers, and what is on its way to it is what arrives, whether it sits out or runs something else (U58, U59)", () => {
  /** @param {Record<string, import("../../js/gpu/asm.js").Program>} programs @param {number} n  the picture @param {number} skip  cycles after the launch begins @param {number} many */
  const follow = (programs, n, skip, many) => {
    const s = openSession({ config: PRESETS.standard, workload: cube, programs });
    for (let i = 0; i < n; i++) finish(s.run());
    const result = finish(s.freeze(n)), view = frozenFrame(s.config, result, cube, s.params), { words } = programs.raster, used = registersOf(words), start = view.launches[2].start + skip;
    /** @type {Map<string, {bits: number, thread: number}>} */ const coming = new Map();
    const seen = { held: 0, landed: 0, computed: 0, othersLoads: 0, othersResults: 0, began: 0, besidesLoads: 0, besidesResults: 0 };
    let before = machineState(s.config, finish(s.seek(start)).copy);
    for (let cycle = start; cycle < start + many; cycle++) {
      const after = machineState(s.config, finish(s.seek(cycle + 1)).copy);
      for (let place = 0; place < 16; place++) {
        const w = warpAt({ view, config: s.config, words, before, after, place, cycle });
        for (let l = 0; l < 8; l++) for (const { r } of used) {
          const key = `${place} ${l} ${r}`, reg = place * 32 + r, at = (place * 8 + l) * 32 + r, was = coming.get(key);
          if (was && (w.threadOf(l) !== was.thread || before.loading[reg] === 0)) {
            if (w.threadOf(l) === was.thread) { assert.equal(before.registers[at], was.bits, `r${r} of thread ${was.thread}, cycle ${cycle}`); seen.landed++; }
            coming.delete(key);
          }
          // it may arrive and be written over in the same cycle: then there is nothing left to compare
          if (w.issued && r === w.target) coming.delete(key);
          const besides = w.on(l) && w.issued && r !== w.target && !w.sources.includes(r);
          if ((w.on(l) && !besides) || !w.who || l >= w.who.threads) continue;
          const c = w.heldBy(l, r, false);
          assert.ok(c && "bits" in c);
          if (besides && c.wait) seen[c.wait === STATE.memory ? "besidesLoads" : "besidesResults"]++;
          if (c.wait === STATE.memory) { coming.set(key, { bits: c.bits, thread: w.threadOf(l) }); continue; }
          if (!before.live[place] && after.live[place]) { assert.deepEqual([c.bits, c.wait], [after.registers[at], 0]); seen.began++; continue; }
          assert.equal(c.bits, before.registers[at]);
          if (c.wait === STATE.result) seen.computed++;
          else if (before.loading[reg] > 0) seen.othersLoads++;
          else if (before.readyAt[reg] > before.now[1]) seen.othersResults++;
          else seen.held++;
        }
      }
      before = after;
    }
    return { s, view, words, seen };
  };
  const { seen } = follow({ ...KERNELS, raster: PARTS }, 0, 0, 400);
  for (const [what, n] of Object.entries(seen)) assert.ok(n > 10, `${what}: only ${n} checked`);

  const { s, view, words, seen: real } = follow(KERNELS, 33, 5000, 200);
  assert.ok(real.held > 1000);
  // the thread of the README's pictures, in a cycle in which it sits out
  const [before, after] = [6114, 6115].map((c) => machineState(s.config, finish(s.seek(c)).copy));
  const w = Array.from({ length: 16 }, (_, place) => warpAt({ view, config: s.config, words, before, after, place, cycle: 6114 })).find((x) => x.who && x.who.thread <= 598 && 598 < x.who.thread + x.who.threads);
  assert.ok(w?.who);
  const lane = 598 - w.who.thread, r1 = w.heldBy(lane, 1, false), r3 = w.heldBy(lane, 3, true);
  assert.ok(!w.on(lane) && r1 && "bits" in r1 && r3 && "bits" in r3);
  assert.deepEqual([r1.bits, floatOf(r3.bits)], [598, 22.5]);
});
