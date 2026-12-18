// A frozen frame of the cube: the triangle worked out again for each pixel is the one the
// kernel chose, and every step of each pixel's trail is right (docs/mvp-plan.md, v0.0.2).
import assert from "node:assert/strict";
import { test } from "node:test";
import { PRESETS } from "../../js/gpu/config.js";
import { STATE, machineState } from "../../js/gpu/machine.js";
import { finish, openSession } from "../../js/run/session.js";
import { LAUNCH, frozenCube } from "../../js/ui/frozen.js";
import { BACKGROUND, CUBE, INDICES, TRIANGLES, cube, trianglesOf } from "../../js/workloads/cube.js";
import { KERNELS } from "../kernels.js";

/** @param {import("../../js/gpu/config.js").Config} config @param {Partial<import("../../js/workloads/cube.js").CubeParams>} [params] */
const open = (config, params) => openSession({ config, workload: cube, params, programs: KERNELS });

test("the triangle worked out again gives the kernel's color for every pixel, a whole turn on every preset", () => {
  for (const config of Object.values(PRESETS)) {
    const s = open(config, { perTurn: 20 });
    for (let i = 0; i < 20; i++) {
      const { output } = finish(s.freeze(i));
      const { memory } = machineState(s.config, finish(s.seek(Infinity)).copy);
      const { triangle, color } = trianglesOf(memory.subarray(CUBE.triangles, CUBE.triangles + TRIANGLES * 16), s.params.width);
      assert.deepEqual(color, output, `${config.cores} cores, frame ${i}`);
      for (let p = 0; p < output.length; p++) assert.equal(triangle[p] < 0, output[p] === BACKGROUND);
    }
  }
});

test("every pixel's trail is right, on every preset", () => {
  for (const config of Object.values(PRESETS)) for (const frame of [0, 7]) {
    const s = open(config);
    for (let i = 0; i < frame; i++) finish(s.run());
    const result = finish(s.freeze(frame)), view = frozenCube(s.config, result, s.params.width), { trace } = view;
    assert.deepEqual(view.color, result.output, "the picture is the one the kernel wrote");
    for (let p = 0; p < view.color.length; p++) {
      const { pixel, triangle, corners } = view.trail(p);
      const writer = trace.writerOf(CUBE.image + p);
      assert.ok(writer && writer.thread === p && writer.launch === LAUNCH.pixels, "the pixel's own thread wrote it");
      assert.equal(pixel.made, writer.accepted);
      assert.ok(pixel.begun >= 0 && pixel.begun <= pixel.made);
      assert.equal(pixel.core * s.config.warps + pixel.warp, trace.recording.requests.warp[writer.request], "it ran where the store came from");
      if (!triangle) { assert.equal(view.color[p], BACKGROUND); continue; }
      // the pixel's thread loaded this triangle's color, which it does only when the pixel is inside
      const t = triangle.thread, colorWord = CUBE.triangles + t * 16 + 1;
      const load = trace.loadsOf(LAUNCH.pixels, p).find((a) => a.address === colorWord);
      assert.ok(load, `pixel ${p} never looked at triangle ${t}'s color`);
      assert.equal(load.value, view.color[p], "and that is the color it wrote");
      assert.equal(trace.sourceOf(load)?.thread, t, "which triangle's thread had written");
      assert.ok(triangle.made < pixel.begun);
      // and that triangle's thread read the corners the triangle is made of
      const from = new Set(trace.loadsOf(LAUNCH.triangles, t).filter((a) => a.address >= CUBE.screen && a.address < CUBE.triangles).map((a) => trace.sourceOf(a)?.thread));
      assert.deepEqual([...from].sort(), [...INDICES[t]].sort());
      assert.deepEqual(corners.map((c) => c.thread), INDICES[t]);
      for (const c of corners) assert.ok(c.made < triangle.begun);
    }
  }
});

test("the cores' looks count every instruction once", () => {
  for (const config of Object.values(PRESETS)) {
    const s = open(config), result = finish(s.freeze(0)), view = frozenCube(s.config, result, s.params.width);
    let issued = 0;
    for (let c = view.first; c < view.end; c++) for (let k = 0; k < config.cores; k++) issued += view.coreState(c, k) === STATE.issued ? 1 : 0;
    assert.equal(issued, result.recording.issues.cycle.length);
    assert.equal(view.busy, issued / (view.end * config.cores));
    assert.equal(view.done(view.end - 1), view.color.length);
    assert.equal(view.done(view.launches[LAUNCH.pixels].start - 1), 0);
  }
});

test("the corners are where the vertex kernel put them", () => {
  const s = open(PRESETS.standard), view = frozenCube(s.config, finish(s.freeze(0)), 32);
  for (const [x, y] of view.corners) assert.ok(x > 0.5 && x < 31.5 && y > 0.5 && y < 31.5);
});
