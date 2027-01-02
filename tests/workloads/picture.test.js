// The programs with one kernel (U78): each draws what its comments say, on every GPU, and the time is
// the picture's number.
import assert from "node:assert/strict";
import { test } from "node:test";
import { PRESETS } from "../../js/gpu/config.js";
import { cosine, sine } from "../../js/gpu/sfu.js";
import { finish, openSession } from "../../js/run/session.js";
import { picture } from "../../js/workloads/picture.js";
import { check } from "../../js/workloads/regions.js";
import { KERNELS } from "../kernels.js";

const f = Math.fround, { width, height } = picture.defaults;
/** @param {string} example @param {keyof typeof PRESETS} gpu @param {number} start */
const open = (example, gpu = "standard", start = 0) => openSession({ config: PRESETS[gpu], workload: picture, params: { start }, programs: { picture: KERNELS[example] } });

/** The same pictures in plain JavaScript: a pixel's color at a time. @type {Record<string, (x: number, y: number, time: number) => number>} */
const SAME = {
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
  cylinder(px, py, time) {
    const x = f(px - 23.5), y = f(py - 14.5), turn = f(time * 0.0625), c = cosine(turn), s = sine(turn), mad = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ d) => f(f(a * b) + d), one = (/** @type {number} */ v) => f(1 / v);
    const along = f(mad(y, 0.78125, f(x * 0.625)) * c), away = mad(y, y, f(x * x));
    // how far a point of the ray is from the axis, squared: a·z² − 2·b·z + d
    const d = mad(f(along * along), -1, f(away - 64)), a = mad(f(s * s), -1, 1), b = f(along * s), root = f(f(b * b) - f(a * d));
    if (root < 0) return 0x1820;
    const z = f(f(b - f(f(1 / Math.sqrt(root)) * root)) * one(a)), at = mad(z, s, along);
    if (f(at * at) < 121) return Math.trunc(f(f(f(at * s) - z) * 30)) * 0x0101;
    const flat = f(f((at > 0 ? 11 : -11) - along) * one(s));
    if (mad(flat, flat, away) >= 185) return 0x1820;
    return Math.abs(Math.trunc(f(240 * s))) * 0x010100;
  },
};
const EXAMPLES = Object.keys(SAME);

for (const e of EXAMPLES) test(`${e}: every pixel is as in plain JavaScript, on every GPU`, () => {
  for (const gpu of /** @type {const} */ (["tiny", "standard", "big"])) for (const time of [0, 1, 33, 1000]) {
    const { output, failure } = finish(open(e, gpu, time).run());
    assert.equal(failure, null);
    assert.deepEqual([...output], Array.from({ length: width * height }, (_, i) => SAME[e](i % width, Math.floor(i / width), time)), `${gpu}, ${time}`);
  }
});

test("the time goes on by one with each picture, wherever one begins", () => {
  const s = open("ball"), later = open("ball", "standard", picture.from(5, picture.defaults).start);
  const first = Array.from({ length: 7 }, () => finish(s.run()).output);
  assert.deepEqual(finish(later.run()).output, first[5]);
  assert.deepEqual(finish(later.run()).output, first[6]);
  assert.deepEqual(picture.from(2, picture.from(3, picture.defaults)), picture.from(5, picture.defaults));
});

test("every line of these kernels is one instruction, so that the core view shows each once", () => {
  for (const e of EXAMPLES) assert.equal(new Set(KERNELS[e].lines).size, KERNELS[e].words.length, e);
});

test("what its memory holds is described without mistakes", () => assert.deepEqual(check(picture.regions(picture.defaults), picture.kernels), []));
