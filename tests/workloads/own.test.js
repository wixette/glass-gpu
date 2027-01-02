// "Your own picture" (U78): each example draws what its comments say, on every GPU, and the time is
// the picture's number.
import assert from "node:assert/strict";
import { test } from "node:test";
import { PRESETS } from "../../js/gpu/config.js";
import { cosine, sine } from "../../js/gpu/sfu.js";
import { finish, openSession } from "../../js/run/session.js";
import { EXAMPLES, own } from "../../js/workloads/own.js";
import { check } from "../../js/workloads/regions.js";
import { KERNELS } from "../kernels.js";

const f = Math.fround, { width, height } = own.defaults;
/** @param {string} example @param {keyof typeof PRESETS} gpu @param {number} start */
const open = (example, gpu = "standard", start = 0) => openSession({ config: PRESETS[gpu], workload: own, params: { start }, programs: { picture: KERNELS[example] } });

/** The same pictures in plain JavaScript: a pixel's color at a time. @type {Record<typeof EXAMPLES[number], (x: number, y: number, time: number) => number>} */
const SAME = {
  slide: (x, y, time) => (((x * 5 + time) & 255) << 16) | ((y * 8) << 8) | 96,
  ripples(x, y, time) {
    const square = f(f(f((y - 15) * (y - 15)) + f((x - 24) * (x - 24))) + f(0.0078125)), far = f(square * f(1 / Math.sqrt(square)));
    const wave = sine(f(f(far * 0.75) + f(time * -0.25)));
    return (40 << 16) | (Math.trunc(f(f(wave * 100) + 130)) << 8) | 200;
  },
  ball(x, y, time) {
    const turn = f(time * 0.125), dx = f(x - f(f(cosine(turn) * 12) + 24)), dy = f(y - f(f(sine(turn) * 7) + 15)), square = f(f(dy * dy) + f(dx * dx));
    if (square >= 36) return 0x1820;
    const red = Math.trunc(f(f(square * -5) + 250));
    return (red << 16) | ((red >> 1) << 8);
  },
};

for (const e of EXAMPLES) test(`${e}: every pixel is as in plain JavaScript, on every GPU`, () => {
  for (const gpu of /** @type {const} */ (["tiny", "standard", "big"])) for (const time of [0, 1, 33, 1000]) {
    const { output, failure } = finish(open(e, gpu, time).run());
    assert.equal(failure, null);
    assert.deepEqual([...output], Array.from({ length: width * height }, (_, i) => SAME[e](i % width, Math.floor(i / width), time)), `${gpu}, ${time}`);
  }
});

test("the time goes on by one with each picture, wherever one begins", () => {
  const s = open("slide"), later = open("slide", "standard", own.from(5, own.defaults).start);
  const first = Array.from({ length: 7 }, () => finish(s.run()).output);
  assert.deepEqual(finish(later.run()).output, first[5]);
  assert.deepEqual(finish(later.run()).output, first[6]);
  assert.deepEqual(own.from(2, own.from(3, own.defaults)), own.from(5, own.defaults));
});

test("every line of the examples is one instruction, so that the core view shows each once", () => {
  for (const e of EXAMPLES) assert.equal(new Set(KERNELS[e].lines).size, KERNELS[e].words.length, e);
});

test("what its memory holds is described without mistakes", () => assert.deepEqual(check(own.regions(own.defaults), own.kernels), []));
