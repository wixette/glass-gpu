// The neural network: its kernels against the reference, bit for bit, on every preset.
import assert from "node:assert/strict";
import { test } from "node:test";
import { floatOf } from "../../js/gpu/bits.js";
import { PRESETS } from "../../js/gpu/config.js";
import { createTrace } from "../../js/gpu/trace.js";
import { finish, openSession } from "../../js/run/session.js";
import { HUES, MLP, WEIGHTS, data, gradient, loss, mapReference, mlp, pictureReference, right, trainReference, weightsOf } from "../../js/workloads/mlp.js";
import { SCREEN } from "../../js/workloads/screen.js";
import { KERNELS } from "../kernels.js";

const { samples, weights: first } = data();

test("the reference's gradient is the slope of the loss", () => {
  const g = gradient(first, samples), h = 1e-6;
  assert.equal(g.length, WEIGHTS);
  g.forEach((slope, i) => {
    const at = (/** @type {number} */ d) => loss(first.map((w, k) => (k === i ? w + d : w)), samples) * samples.length;
    assert.ok(Math.abs((at(h) - at(-h)) / (2 * h) - slope) < 1e-4, `weight ${i}`);
  });
});

test("training is identical to the reference on every preset, and it learns", () => {
  let expected = first;
  /** @type {number[][]} */ const steps = [];
  for (let i = 0; i < 200; i++) steps.push((expected = trainReference(expected, samples, 0.1)));
  for (const [name, count] of /** @type {const} */ ([["tiny", 5], ["standard", 200], ["big", 5]])) {
    const s = openSession({ config: PRESETS[name], workload: mlp, programs: KERNELS });
    for (let i = 0; i < count; i++) {
      const { output, failure } = finish(s.run());
      assert.equal(failure, null);
      assert.deepEqual(weightsOf(output), steps[i], `${name}, step ${i}`);
    }
  }
  assert.ok(right(first, samples) < 50 && right(expected, samples) >= 60, `${right(first, samples)} -> ${right(expected, samples)} of 64 points`);
  assert.ok(loss(expected, samples) < loss(first, samples) / 3, `${loss(first, samples)} -> ${loss(expected, samples)}`);
});

test("the picture is identical to the reference on every preset", () => {
  let weights = first;
  for (let i = 0; i < 20; i++) weights = trainReference(weights, samples, 0.1);
  const expected = pictureReference(weights, mlp.defaults);
  for (const config of Object.values(PRESETS)) {
    const s = openSession({ config, workload: mlp, params: { train: false, picture: true, trained: 20 }, programs: KERNELS });
    assert.deepEqual(finish(s.run()).output, expected);
  }
  // a frame can be a step and its picture
  const both = openSession({ config: PRESETS.big, workload: mlp, params: { picture: true, trained: 19 }, programs: KERNELS });
  const { output, launches } = finish(both.run());
  assert.deepEqual(output, expected);
  assert.deepEqual(launches.map((l) => l.kernel), ["mlp_gradient", "mlp_update", "mlp_infer", "mlp_color"]);
});

test("a pixel's hue is the network's answer, and its brightness how far the answer is from 0", () => {
  let weights = first;
  for (let i = 0; i < 100; i++) weights = trainReference(weights, samples, 0.1);
  const map = mapReference(weights, mlp.defaults), picture = pictureReference(weights, mlp.defaults);
  const s = openSession({ config: PRESETS.standard, workload: mlp, params: { train: false, picture: true, trained: 100 }, programs: KERNELS });
  const { recording } = finish(s.freeze(finish(s.run()).frame)), stores = createTrace(s.config, recording).storesOf(0);
  assert.deepEqual(Float32Array.from(map, (_, i) => floatOf(/** @type {{value: number}} */ (stores.get(MLP.map + i)).value)), map, "the kernel's answers");
  const parts = (/** @type {number} */ c) => [c >> 16, (c >> 8) & 255, c & 255];
  let kinds = 0;
  map.forEach((v, i) => {
    const kind = v > 0 ? 1 : 0, shade = 0.2 + 0.8 * Math.min(Math.abs(v) / 2, 1);
    kinds |= 1 << kind;
    parts(picture[i]).forEach((c, k) => assert.ok(Math.abs(c - HUES[kind][k] * shade) <= 1.01, `pixel ${i}`));
  });
  assert.equal(kinds, 3, "both kinds are on it");
});

test("its picture fills the screen, and shows the plane without stretching it", () => {
  const { width, height } = mlp.defaults, [c] = mlp.frame(0, { ...mlp.defaults, train: false, picture: true });
  assert.deepEqual({ width, height }, SCREEN);
  if (!("launch" in c)) throw new Error("not a launch");
  const [x, y, step] = [c.args.start_x, c.args.start_y, c.args.step].map(floatOf);
  assert.equal(c.threads, width * height);
  // the first and the last point are as far from the middle, in both directions
  assert.ok(Math.abs(x + (step * (width - 1)) / 2) < 1e-6 && Math.abs(y + (step * (height - 1)) / 2) < 1e-6);
  assert.ok(samples.every(([a, b]) => Math.abs(a) < -x && Math.abs(b) < -y), "every point of the data is on it");
});
