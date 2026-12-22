// A small neural network (an MLP) that learns to tell two kinds of points apart: the
// CPU's side. It has 2 inputs, two layers of 8 neurons, and 2 outputs. A frame can be a
// step of training, a picture of what the network says of every point, or both. A picture
// takes two launches: the network's answers, one number per point, and then their colors,
// by a small kernel that is no part of the network (U26).
import { bitsOf, floatOf } from "../gpu/bits.js";
import { cosine, sine } from "../gpu/sfu.js";
import { SCREEN } from "./screen.js";

/** @typedef {import("../run/session.js").Command} Command */

/** Where everything is in memory, in words. */
export const MLP = {
  /** 114 floats: per layer and neuron its bias, then one weight per input. */
  weights: 0,
  /** 64 points, 4 floats each: x, y, and the two outputs they should give. */
  samples: 256,
  /** Per weight, where in a record its input and its error are. */
  table: 1024,
  /** What the gradient kernel writes: 40 words per point. */
  records: 2048,
  /** 8 words for each thread of the picture. */
  work: 8192,
  /** Two colors, 3 floats each: red, green, blue, 0 to 255. */
  hues: 1280,
  /** The network's answers: one float per point of the plane, above 0 for the second kind. */
  map: 32768,
  /** The picture: one word per pixel, 0xRRGGBB. */
  image: 36864,
};

/** Neurons in each layer; the first are the inputs. */
export const SIZES = [2, 8, 8, 2];
export const POINTS = 64;
export const WEIGHTS = 114;
/** Where each layer's weights start. */
export const START = [0, 24, 96];
/** Where each layer's values and errors are in a record. */
const VALUES = [1, 3, 11, 19], ERRORS = [0, 21, 29, 37];
/** The color of each kind of point (U29): #f57bec and #85c814. */
export const HUES = [[245, 123, 236], [133, 200, 20]];
/** An answer this far from 0, or farther, has its color at full brightness: it is as far as training aims for. */
const SURE = 2;
/** The picture shows the plane from -EDGE to EDGE from top to bottom, and as much more to the sides as it is wider. */
const EDGE = 1.2;
/** The point that the first pixel shows, and how far apart the points are. @param {{width: number, height: number}} size */
const plane = ({ width, height }) => { const step = (2 * EDGE) / (height - 1); return { x: (-step * (width - 1)) / 2, y: -EDGE, step }; };

/**
 * @typedef {object} MlpParams
 * @property {boolean} train    each frame is a step of training
 * @property {boolean} picture  each frame draws the picture (after the step, if there is one)
 * @property {number} trained   steps of training the network has had before frame 0
 * @property {number[] | null} hand  instead: one neuron, set by hand (U35): its weights for x and y, and its bias
 * @property {number} steps     after so many steps of training it begins again with the first weights (U28)
 * @property {number} points    how many of the points a step learns from
 * @property {number} rate      how far a step moves the weights
 * @property {number} width     of the picture, in points
 * @property {number} height
 */

/** The points and the first weights. The same every time, in every browser. */
export function data() {
  let seed = 7;
  const random = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) / 2 ** 24; };
  const noise = () => (random() - 0.5) * 0.15;
  // two half moons, one inside the other
  const samples = Array.from({ length: POINTS }, (_, i) => {
    const angle = Math.fround(Math.PI * random()), second = i % 2 === 1;
    const x = second ? 0.3 - cosine(angle) * 0.6 : cosine(angle) * 0.6 - 0.3;
    const y = second ? 0.2 - sine(angle) * 0.6 : sine(angle) * 0.6 - 0.2;
    return [x + noise(), y + noise(), second ? -1 : 1, second ? 1 : -1].map(Math.fround);
  });
  /** @type {number[]} */ const weights = [];
  for (let l = 0; l < 3; l++) {
    for (let j = 0; j < SIZES[l + 1]; j++) {
      weights.push(0);
      for (let i = 0; i < SIZES[l]; i++) weights.push(Math.fround((random() * 2 - 1) * Math.sqrt(3 / SIZES[l])));
    }
  }
  return { samples, weights };
}

/** For each weight: where its input and its neuron's error are in a record. A bias has the input 1, in word 0. */
function table() {
  /** @type {number[]} */ const out = [];
  for (let l = 0; l < 3; l++) for (let j = 0; j < SIZES[l + 1]; j++) for (let i = -1; i < SIZES[l]; i++) out.push(i < 0 ? 0 : VALUES[l] + i, ERRORS[l + 1] + j);
  return out;
}

/** The weights after a number of steps, each worked out once. @type {{rate: number, after: number[][]}} */
let known = { rate: NaN, after: [] };
/** @param {number} n @param {number} rate */
function trained(n, rate) {
  const { samples, weights } = data();
  if (known.rate !== rate) known = { rate, after: [weights] };
  while (known.after.length <= n) known.after.push(trainReference(known.after[known.after.length - 1], samples, rate));
  return known.after[n];
}

/** How many steps of training it takes until so many points are right. @param {number} goal */
export function stepsTo(goal) {
  const { rate, steps } = mlp.defaults, { samples } = data();
  let n = 0;
  while (n < steps && right(trained(n, rate), samples) < goal) n++;
  return n;
}

/**
 * The network with all its weights 0, except those that make one neuron of it (U35): its answer
 * is a·x + b·y + c. A neuron here can't say less than 0, so one says how far the sum is above
 * 0, another how far below, and the rest only passes the two on to the outputs.
 * @param {number[]} hand  a, b, c
 */
export function byHand([a, b, c]) {
  const w = new Array(WEIGHTS).fill(0), at = (/** @type {number} */ l, /** @type {number} */ j, /** @type {number} */ i) => START[l] + j * (SIZES[l] + 1) + i;
  [c, a, b].forEach((v, i) => { w[at(0, 0, i)] = v; w[at(0, 1, i)] = -v; });
  // green from the first of them, pink from the second
  w[at(1, 0, 1)] = w[at(1, 1, 2)] = w[at(2, 1, 1)] = w[at(2, 0, 2)] = 1;
  return w.map(Math.fround);
}

/** How many steps the network has had before a frame. @param {number} n @param {MlpParams} p */
export const stepsBefore = (n, p) => (p.train ? (p.trained + n) % p.steps : p.trained);

/** @satisfies {import("../run/session.js").Workload<MlpParams>} */
export const mlp = {
  kernels: ["mlp_gradient", "mlp_update", "mlp_infer", "mlp_color"],

  defaults: /** @type {MlpParams} */ ({ train: true, picture: false, trained: 0, hand: null, steps: 400, points: POINTS, rate: 0.1, ...SCREEN }),

  /** @param {MlpParams} p @returns {Command[]} */
  setup(p) {
    return [
      { write: MLP.weights, words: (p.hand ? byHand(p.hand) : trained(p.trained, p.rate)).map(bitsOf) },
      { write: MLP.samples, words: data().samples.flat().map(bitsOf) },
      { write: MLP.table, words: table() },
      { write: MLP.hues, words: HUES.flat().map(bitsOf) },
    ];
  },

  /** @param {number} number @param {MlpParams} p @returns {Command[]} */
  frame(number, p) {
    /** @type {Command[]} */ const out = [];
    if (p.train) {
      if (number && stepsBefore(number, p) === 0) out.push({ write: MLP.weights, words: data().weights.map(bitsOf) });
      out.push(
        { launch: "mlp_gradient", threads: p.points, args: { weights: MLP.weights, samples: MLP.samples, records: MLP.records } },
        { launch: "mlp_update", threads: WEIGHTS, args: { weights: MLP.weights, table: MLP.table, records: MLP.records, batch: p.points, rate: bitsOf(p.rate / p.points) } },
      );
    }
    if (p.picture) {
      const { x, y, step } = plane(p);
      out.push({
        launch: "mlp_infer", threads: p.width * p.height,
        args: { weights: MLP.weights, work: MLP.work, width: p.width, map: MLP.map, start_x: bitsOf(x), start_y: bitsOf(y), step: bitsOf(step) },
      }, {
        launch: "mlp_color", threads: p.width * p.height,
        args: { map: MLP.map, image: MLP.image, hues: MLP.hues, gain: bitsOf(1 / SURE) },
      });
    }
    return out;
  },

  /** @param {MlpParams} p */
  output: (p) => (p.picture ? { address: MLP.image, words: p.width * p.height } : { address: MLP.weights, words: WEIGHTS }),

  /** The page draws the network, and works out its error, from its weights (U30). */
  watch: () => ({ address: MLP.weights, words: WEIGHTS }),

  /** @param {number} n @param {MlpParams} p @returns {MlpParams} */
  from: (n, p) => ({ ...p, trained: stepsBefore(n, p) }),

  /**
   * What the memory holds: the points, which the CPU wrote; in a step of training, each
   * point's errors and the weights; in a picture, the network's answers and their colors.
   * @param {MlpParams} p
   * @returns {import("./regions.js").Region[]}
   */
  regions(p) {
    const at = plane(p), pixels = p.width * p.height, place = { stride: 4, x: 0, y: 1, plane: at };
    /** @type {import("./regions.js").Region[]} */ const out = [
      { name: "samples", kind: "points", by: "", address: MLP.samples, count: p.points, ...place, sort: { word: 3, colors: HUES.map(([r, g, b]) => (r << 16) | (g << 8) | b) } },
    ];
    if (p.train) {
      out.push(
        { name: "errors", kind: "points", by: "mlp_gradient", address: MLP.records, count: p.points, stride: 40, x: 1, y: 2, plane: at, wrong: [ERRORS[3], ERRORS[3] + 1] },
        { name: "weights", kind: "numbers", by: "mlp_update", address: MLP.weights, count: WEIGHTS, stride: 1 },
      );
    }
    if (p.picture) {
      out.push(
        { name: "answers", kind: "map", by: "mlp_infer", address: MLP.map, count: pixels, stride: 1, width: p.width },
        { name: "colors", kind: "image", by: "mlp_color", address: MLP.image, count: pixels, stride: 1, width: p.width, from: "answers" },
      );
    }
    return out;
  },

  /** Each pixel is colored by its own answer. @param {string} region @param {(address: number) => number} _read @param {MlpParams} p */
  madeFrom: (region, _read, p) => (region === "colors" ? Int16Array.from({ length: p.width * p.height }, (_, i) => i) : null),
};

/** The point of the plane that a pixel shows, as the kernel works it out. @param {number} i @param {{width: number, height: number}} size */
export function pointOf(i, size) {
  const f = Math.fround, at = plane(size), step = f(at.step);
  return [i % size.width, Math.floor(i / size.width)].map((v, k) => f(f(v * step) + f([at.x, at.y][k])));
}

// The same in plain JavaScript (D18), rounding to float32 after every step as the kernels do.
// With `round` left out of `gradient` it computes in double precision, so that a test can
// compare it with the slope of the loss itself.

/** @typedef {(v: number) => number} Round */

/** The values of all layers for one point. @param {number[]} w @param {number[]} point @param {Round} [r] */
export function forward(w, point, r = Math.fround) {
  const values = [point.slice(0, 2)];
  for (let l = 0; l < 3; l++) {
    values.push(Array.from({ length: SIZES[l + 1] }, (_, j) => {
      let at = START[l] + j * (SIZES[l] + 1), sum = w[at];
      for (const v of values[l]) sum = r(r(w[++at] * v) + sum);
      return l < 2 ? Math.max(sum, 0) : sum;
    }));
  }
  return values;
}

/** How much each weight adds to the loss, summed over all points. @param {number[]} w @param {number[][]} samples @param {Round} [r] */
export function gradient(w, samples, r = (v) => v) {
  const all = samples.map((s) => {
    const values = forward(w, s, r);
    /** @type {number[][]} */ const errors = [];
    errors[3] = values[3].map((v, j) => r(v - s[2 + j]));
    for (let l = 2; l > 0; l--) {
      errors[l] = values[l].map((v, i) => {
        let sum = 0;
        errors[l + 1].forEach((e, j) => { sum = r(r(w[START[l] + j * 9 + 1 + i] * e) + sum); });
        return v > 0 ? sum : 0;
      });
    }
    return { values, errors };
  });
  /** @type {number[]} */ const out = [];
  for (let l = 0; l < 3; l++) {
    for (let j = 0; j < SIZES[l + 1]; j++) {
      for (let i = -1; i < SIZES[l]; i++) {
        let sum = 0;
        for (const { values, errors } of all) sum = r(r((i < 0 ? 1 : values[l][i]) * errors[l + 1][j]) + sum);
        out.push(sum);
      }
    }
  }
  return out;
}

/** The weights after one more step. @param {number[]} w @param {number[][]} samples @param {number} rate */
export function trainReference(w, samples, rate) {
  const f = Math.fround, g = gradient(w, samples, f), step = f(rate / samples.length);
  return w.map((v, i) => f(v - f(g[i] * step)));
}

/** The network's answers for every point of the picture. @param {number[]} w @param {{width: number, height: number}} size */
export function mapReference(w, size) {
  return Float32Array.from({ length: size.width * size.height }, (_, i) => {
    const [a, b] = forward(w, pointOf(i, size))[3];
    return b - a;
  });
}

/** The picture: the answers as colors. @param {number[]} w @param {{width: number, height: number}} size */
export function pictureReference(w, size) {
  const f = Math.fround;
  return Int32Array.from(mapReference(w, size), (v) => {
    const shade = f(f(Math.min(f(Math.abs(v) * f(1 / SURE)), 1) * f(0.8)) + f(0.2));
    return HUES[v > 0 ? 1 : 0].reduce((sum, part) => (sum << 8) | Math.trunc(f(part * shade)), 0);
  });
}

/** How wrong the network is: half the squared error, averaged over the points. @param {number[]} w @param {number[][]} samples */
export const loss = (w, samples) =>
  samples.reduce((sum, s) => sum + forward(w, s, (v) => v)[3].reduce((q, v, j) => q + (v - s[2 + j]) ** 2 / 2, 0), 0) / samples.length;

/** How many points it puts on the right side. @param {number[]} w @param {number[][]} samples */
export const right = (w, samples) => samples.filter((s) => { const [a, b] = forward(w, s, Math.fround)[3]; return (b > a) === (s[3] > 0); }).length;

/** The weights in a copy of the output. @param {Int32Array} words */
export const weightsOf = (words) => Array.from(words.subarray(0, WEIGHTS), floatOf);

/**
 * What each neuron says of the whole plane: for each of the 20 (inputs, two layers, outputs),
 * `width` × `height` values. The picture's own edges, with fewer points in between.
 * @param {ArrayLike<number>} w @param {{width: number, height: number}} size  the picture's @param {number} width @param {number} height
 */
export function neuronMaps(w, size, width, height) {
  const at = plane(size), all = SIZES.reduce((a, b) => a + b), points = width * height, out = Array.from({ length: all }, () => new Float32Array(points));
  const dx = (at.step * (size.width - 1)) / (width - 1), dy = (at.step * (size.height - 1)) / (height - 1), value = new Float64Array(all);
  for (let i = 0; i < points; i++) {
    value[0] = at.x + (i % width) * dx;
    value[1] = at.y + Math.floor(i / width) * dy;
    let k = 0, from = 0, to = SIZES[0];
    for (let l = 0; l < 3; l++) {
      for (let j = 0; j < SIZES[l + 1]; j++) {
        let sum = w[k++];
        for (let n = 0; n < SIZES[l]; n++) sum += w[k++] * value[from + n];
        value[to + j] = l < 2 && sum < 0 ? 0 : sum;
      }
      from = to;
      to += SIZES[l + 1];
    }
    for (let n = 0; n < all; n++) out[n][i] = value[n];
  }
  return out;
}

/**
 * Where each weight pushes the answer for one point: its share of it, above 0 toward the
 * second kind, below 0 toward the first. 0 if nothing goes through it: its input is 0, or
 * its neuron's sum is below 0. In the order of the weights; the biases are 0 here.
 * @param {number[]} w @param {number[]} point
 */
export function pushes(w, point) {
  const values = forward(w, point), out = new Float64Array(WEIGHTS);
  /** How much the answer changes with each neuron of the next layer. */
  let slope = [-1, 1];
  for (let l = 2; l >= 0; l--) {
    const inner = new Array(SIZES[l]).fill(0);
    for (let j = 0; j < SIZES[l + 1]; j++) {
      const open = l === 2 || values[l + 1][j] > 0 ? slope[j] : 0;
      for (let i = 0; i < SIZES[l]; i++) {
        const k = START[l] + j * (SIZES[l] + 1) + 1 + i;
        out[k] = w[k] * values[l][i] * open;
        inner[i] += w[k] * open;
      }
    }
    slope = inner;
  }
  return out;
}

/** What a network can do: its mean error over the points, and how many of them it gets right. @param {Int32Array} words  its weights, as memory has them */
export function learned(words) {
  const w = weightsOf(words), { samples } = data();
  return { error: loss(w, samples), right: right(w, samples), all: samples.length };
}
