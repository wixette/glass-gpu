// The neural network: its kernels against the reference, bit for bit, on every preset.
import assert from "node:assert/strict";
import { test } from "node:test";
import { floatOf } from "../../js/gpu/bits.js";
import { PRESETS } from "../../js/gpu/config.js";
import { createTrace } from "../../js/gpu/trace.js";
import { finish, openSession } from "../../js/run/session.js";
import { frozenFrame, givenPoints } from "../../js/ui/frozen.js";
import { check } from "../../js/workloads/regions.js";
import { HUES, MLP, SIZES, WEIGHTS, byHand, data, forward, gradient, loss, mapReference, mlp, neuronMaps, pictureReference, pointOf, pushes, right, stepsBefore, stepsTo, trainReference, weightsOf } from "../../js/workloads/mlp.js";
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

test("after its steps it begins again with the first weights, and goes on with them on another GPU", () => {
  const all = { ...mlp.defaults, steps: 6, trained: 3 };
  const s = openSession({ config: PRESETS.big, workload: mlp, params: all, programs: KERNELS });
  const seen = Array.from({ length: 9 }, () => weightsOf(finish(s.run()).output));
  let w = first;
  const by = [w];
  for (let i = 0; i < 6; i++) by.push((w = trainReference(w, samples, 0.1)));
  seen.forEach((x, n) => assert.deepEqual(x, by[stepsBefore(n, all) + 1], `frame ${n}`));
  // a frame that begins again can be run again, and says what it began with
  const { watched } = finish(s.freeze(3));
  assert.deepEqual([watched && weightsOf(watched.before), watched && weightsOf(watched.after)], [first, by[1]]);
  const t = openSession({ config: PRESETS.tiny, workload: mlp, params: mlp.from(7, all), programs: KERNELS });
  assert.deepEqual(weightsOf(finish(t.run()).output), seen[7]);
});

test("a step can learn from fewer points", () => {
  const s = openSession({ config: PRESETS.standard, workload: mlp, params: { points: 1 }, programs: KERNELS }), r = finish(s.run());
  assert.deepEqual(weightsOf(r.output), trainReference(first, samples.slice(0, 1), 0.1));
  assert.equal(r.launches[0].threads, 1);
});

test("its description of its memory is good, and a frozen step shows the points, their errors and the weights as they change", () => {
  const params = { ...mlp.defaults, picture: true, trained: 5 };
  assert.deepEqual(check(mlp.regions(params), mlp.kernels), []);
  const s = openSession({ config: PRESETS.standard, workload: mlp, params, programs: KERNELS });
  for (let i = 0; i < 3; i++) finish(s.run());
  const result = finish(s.freeze(2)), view = frozenFrame(s.config, result, mlp, s.params), [errors, weights, answers, colors] = view.launches;
  let w = first;
  for (let i = 0; i < 7; i++) w = trainReference(w, samples, 0.1);
  const words = (/** @type {number} */ c) => weightsOf(/** @type {Int32Array} */ (view.watchedAt(c))), after = trainReference(w, samples, 0.1);
  assert.deepEqual(words(errors.end), w, "nothing changes before the second stage");
  assert.deepEqual(words(view.end), after);
  const { appears } = /** @type {import("../../js/ui/frozen.js").Held} */ (view.held.get("weights")), when = [...appears].sort((x, y) => x - y);
  assert.ok(when[0] > weights.start && when[113] < weights.end);
  assert.deepEqual(words(when[57]), w.map((x, i) => (appears[i] <= when[57] ? after[i] : x)), "in between, some have changed");
  // the points are there from the start, as the CPU wrote them; the errors come as their threads write them
  const given = givenPoints(mlp, params);
  assert.equal(given.length, 64);
  const at = view.shapes(0).points;
  assert.deepEqual(at.map(({ at: a, color }) => ({ at: a, color })), given);
  given.forEach(({ at: [x, y], color }, i) => {
    const [px, py] = pointOf(Math.floor(y) * 48 + Math.floor(x), SCREEN), step = 2.4 / 29;
    assert.ok(Math.abs(px - samples[i][0]) <= step / 2 + 1e-6 && Math.abs(py - samples[i][1]) <= step / 2 + 1e-6, `point ${i} is on its pixel`);
    assert.equal(color, i % 2 ? 0x85c814 : 0xf57bec);
  });
  const wrong = view.shapes(errors.end).points.filter((p) => p.wrong !== undefined);
  assert.equal(wrong.length, 64);
  wrong.forEach((p, i) => { const [a, b] = forward(w, samples[i])[3]; assert.ok(Math.abs((p.wrong ?? 0) - Math.hypot(a - samples[i][2], b - samples[i][3])) < 1e-5); });
  // from a pixel to its answer
  const { steps } = view.trail("colors", 700);
  assert.deepEqual(steps.map((x) => [x.held.region.name, x.records[0], x.threads[0].launch]), [["colors", 700, 3], ["answers", 700, 2]]);
  assert.equal(floatOf(steps[1].held.word(700, 0)), mapReference(after, SCREEN)[700]);
  assert.ok(answers.end === colors.start && view.width === 48);
});

test("the pictures of the neurons, and where each weight pushes an answer, are the network's", () => {
  let w = first;
  for (let i = 0; i < 150; i++) w = trainReference(w, samples, 0.1);
  // on the picture's own points they are the values that the kernel works out
  const maps = neuronMaps(w, SCREEN, 48, 30);
  assert.equal(maps.length, SIZES.reduce((a, b) => a + b));
  for (const i of [0, 47, 700, 1439]) forward(w, pointOf(i, SCREEN)).flat().forEach((v, n) => assert.ok(Math.abs(v - maps[n][i]) < 1e-4, `neuron ${n}, pixel ${i}`));
  // a weight's push is what it adds to the answer: its size times how fast the answer changes with it
  for (const i of [100, 700, 1300]) {
    const point = pointOf(i, SCREEN), push = pushes(w, point), answer = (/** @type {number[]} */ v) => { const [a, b] = forward(v, point, (x) => x)[3]; return b - a; }, h = 1e-6;
    let bias = 0;
    push.forEach((p, k) => {
      if ([0, 24, 96].some((s, l) => k >= s && k < [24, 96, 114][l] && (k - s) % [3, 9, 9][l] === 0)) { assert.equal(p, 0); bias++; return; }
      const slope = (answer(w.map((v, n) => (n === k ? v + h : v))) - answer(w.map((v, n) => (n === k ? v - h : v)))) / (2 * h);
      assert.ok(Math.abs(p - w[k] * slope) < 1e-3, `weight ${k} at pixel ${i}: ${p}, ${w[k] * slope}`);
    });
    assert.equal(bias, 18);
  }
});

test("one neuron, set by hand, draws one straight border (U35)", () => {
  const hand = [0.4, -2, 0.2], w = byHand(hand), size = mlp.defaults, map = mapReference(w, size);
  map.forEach((v, i) => { const [x, y] = pointOf(i, size); assert.ok(Math.abs(v - (hand[0] * x + hand[1] * y + hand[2])) < 1e-5, `pixel ${i}`); });
  // the GPU does the same, with the kernels it always has
  const s = openSession({ config: PRESETS.standard, workload: mlp, params: { train: false, picture: true, hand }, programs: KERNELS });
  assert.deepEqual(finish(s.run()).output, pictureReference(w, size));
  // no straight line gets all points right, and the network does
  let best = 0;
  for (let k = 0; k < 120; k++) for (let c = -1.5; c <= 1.5; c += 0.1) best = Math.max(best, right(byHand([Math.cos((k * Math.PI) / 60), Math.sin((k * Math.PI) / 60), c]), samples));
  assert.ok(best > 54 && best < 64, `${best} of 64`);
});

test("so many steps until so many points are right", () => {
  let w = first, n = 0;
  while (right(w, samples) < 60) { w = trainReference(w, samples, 0.1); n++; }
  assert.equal(stepsTo(60), n);
});
