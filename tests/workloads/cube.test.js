// The cube: its kernels against the reference, bit for bit, on every preset.
import assert from "node:assert/strict";
import { test } from "node:test";
import { floatOf } from "../../js/gpu/bits.js";
import { PRESETS, configure } from "../../js/gpu/config.js";
import { machineState } from "../../js/gpu/machine.js";
import { finish, openSession } from "../../js/run/session.js";
import { CUBE, cube, cubeReference } from "../../js/workloads/cube.js";
import { KERNELS } from "../kernels.js";

/** @param {import("../../js/gpu/config.js").Config} config @param {Partial<import("../../js/workloads/cube.js").CubeParams>} [params] */
const open = (config, params) => openSession({ config, workload: cube, params, programs: KERNELS });

test("a whole turn is identical to the reference, on every preset", () => {
  for (const config of Object.values(PRESETS)) {
    const s = open(config, { perTurn: 12 });
    for (let i = 0; i < 12; i++) {
      const { output, failure } = finish(s.run());
      assert.equal(failure, null);
      assert.deepEqual(output, cubeReference(i, s.params), `${config.cores} cores, frame ${i}`);
    }
  }
});

test("leaving out the triangles that face away changes no pixel, and saves time", () => {
  const all = open(PRESETS.standard, { cull: false }), some = open(PRESETS.standard);
  for (let i = 0; i < 5; i++) {
    const a = finish(all.run()), b = finish(some.run());
    assert.deepEqual(a.output, b.output);
    assert.ok(b.cycles < a.cycles);
  }
});

test("other sizes and cameras", () => {
  for (const params of [{ width: 16, height: 16 }, { width: 64, height: 40, distance: 6 }, { width: 20, height: 33 }, { tilt: -0.9, start: 100 }]) {
    const s = open(PRESETS.standard, params);
    assert.deepEqual(finish(s.run()).output, cubeReference(0, s.params));
  }
});

test("the corners stay inside the picture, however the cube is turned", () => {
  for (const tilt of [0, 0.6155, 1.5708]) {
    const s = open(PRESETS.standard, { tilt, perTurn: 16 });
    for (let i = 0; i < 16; i++) {
      finish(s.freeze(i));
      const { cycle, copy } = finish(s.seek(Infinity));
      assert.ok(cycle > 0);
      const { memory } = machineState(s.config, copy);
      for (let c = 0; c < 8; c++) for (const axis of [0, 1]) {
        const at = floatOf(memory[CUBE.screen + c * 8 + axis]);
        assert.ok(at > 0.5 && at < [s.params.width, s.params.height][axis] - 0.5, `tilt ${tilt}, frame ${i}, corner ${c}: ${at}`);
      }
    }
  }
});

test("the turn repeats exactly", () => {
  const s = open(configure("big"), { perTurn: 4 });
  const frames = Array.from({ length: 8 }, () => finish(s.run()).output);
  for (let i = 0; i < 4; i++) assert.deepEqual(frames[i], frames[i + 4]);
});
