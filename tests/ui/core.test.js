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
import { KERNELS } from "../kernels.js";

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
