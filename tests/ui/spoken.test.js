// What screen readers hear of the chip and the core is what the views show.
import assert from "node:assert/strict";
import { test } from "node:test";
import { PRESETS } from "../../js/gpu/config.js";
import { STATE, machineState } from "../../js/gpu/machine.js";
import { finish, openSession } from "../../js/run/session.js";
import { warpAt } from "../../js/ui/core.js";
import { frozenFrame } from "../../js/ui/frozen.js";
import { spokenCore, spokenWarp } from "../../js/ui/spoken.js";
import { cube } from "../../js/workloads/cube.js";
import { KERNELS } from "../kernels.js";

test("a core is said warp by warp", () => {
  assert.equal(spokenCore(8111, 2, [STATE.issued, STATE.memory, STATE.empty]), "Cycle 8,111. Core 3. Warp 1: running. Warp 2: waiting for memory. Warp 3: no threads.");
});

test("every warp in every state has a sentence without holes, with the numbers of its lane", () => {
  const s = openSession({ config: PRESETS.standard, workload: cube, programs: KERNELS }), view = frozenFrame(s.config, finish(s.freeze(0)), cube, s.params), heard = { numbers: 0, out: 0, waits: 0 };
  for (let cycle = view.first; cycle < view.end - 1; cycle += 211) {
    const before = machineState(s.config, finish(s.seek(cycle)).copy), after = machineState(s.config, finish(s.seek(cycle + 1)).copy), program = KERNELS[view.launches[view.trace.launchAt(cycle)].kernel];
    for (let place = 0; place < s.config.cores * s.config.warps; place++) {
      const warp = warpAt({ view, config: s.config, words: program.words, before, after, place, cycle });
      for (let lane = -1; lane < s.config.lanes; lane++) {
        const says = spokenWarp(cycle, warp, place % s.config.warps, lane, warp.pc >= 0 ? "FADD  r1, r2, r3" : undefined);
        assert.ok(!/undefined|NaN|\{|\}|\.\.|: ,|: \./.test(says), says);
        if (/Lane \d+: .*: [−\d]/.test(says)) heard.numbers++;
        if (/doesn’t take part/.test(says)) heard.out++;
        if (/waiting for/.test(says)) heard.waits++;
      }
    }
  }
  for (const [what, n] of Object.entries(heard)) assert.ok(n > 20, `${what}: ${n}`);
});
