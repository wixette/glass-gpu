// The turning cube: the CPU's side. Each frame launches three kernels: one thread per
// corner, one per triangle, one per pixel.
import { bitsOf } from "../gpu/bits.js";
import { cosine, sine } from "../gpu/sfu.js";
import { SCREEN } from "./screen.js";

/** @typedef {import("../run/session.js").Command} Command */

/** Where everything is in memory, in words. */
export const CUBE = {
  /** 8 corners, 3 floats each. */
  corners: 0,
  /** 12 triangles, 3 corner numbers each. */
  indices: 64,
  /** 6 faces, 3 floats each: red, green, blue, 0 to 255. */
  colors: 128,
  /** What the vertex kernel writes: 8 words per corner. */
  screen: 256,
  /** What the triangle kernel writes: 16 words per triangle. */
  triangles: 512,
  /** The picture: one word per pixel, 0xRRGGBB. */
  image: 1024,
};

export const TRIANGLES = 12;
export const BACKGROUND = 0x101820;

/** Corner i is at x = ±1 by bit 0 of i, y by bit 1, z by bit 2. */
export const CORNERS = Array.from({ length: 8 }, (_, i) => [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1]);
/** Two triangles per face, with the corners in clockwise order seen from outside. */
export const INDICES = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]]
  .flatMap(([a, b, c, d]) => [[a, b, c], [a, c, d]]);
const COLORS = [[230, 80, 60], [240, 180, 50], [80, 180, 90], [60, 140, 220], [150, 90, 200], [240, 240, 240]];
const LIGHT = [-0.4, 0.6, -0.693];

/**
 * @typedef {object} CubeParams
 * @property {number} width     of the picture, in pixels
 * @property {number} height
 * @property {number} start     the angle of frame 0, in radians
 * @property {number} perTurn   frames in one turn. The angle starts over after each, so it stays exact
 * @property {number} tilt      how far it leans toward the viewer
 * @property {number} distance  from the eye to the cube's center. From 4.75 on, every corner
 *   stays inside the picture however the cube is turned
 * @property {boolean} cull     leave out the triangles that face away
 */

/** The cube's angle in a frame. @param {number} frame @param {CubeParams} p */
const angleOf = (frame, p) => p.start + ((frame % p.perTurn) * 2 * Math.PI) / p.perTurn;

/** @satisfies {import("../run/session.js").Workload<CubeParams>} */
export const cube = {
  kernels: ["vertex", "triangle", "raster"],

  defaults: /** @type {CubeParams} */ ({ ...SCREEN, start: 0.6, perTurn: 60, tilt: 0.5, distance: 4.75, cull: true }),

  /** @returns {Command[]} */
  setup() {
    return [
      { write: CUBE.corners, words: CORNERS.flat().map(bitsOf) },
      { write: CUBE.indices, words: INDICES.flat() },
      { write: CUBE.colors, words: COLORS.flat().map(bitsOf) },
    ];
  },

  /** @param {number} number @param {CubeParams} p @returns {Command[]} */
  frame(number, p) {
    return [
      {
        launch: "vertex", threads: CORNERS.length,
        args: {
          corners: CUBE.corners, out: CUBE.screen, angle_y: bitsOf(angleOf(number, p)), angle_x: bitsOf(p.tilt),
          distance: bitsOf(p.distance), scale: bitsOf(p.height * 1.2), center_x: bitsOf(p.width / 2), center_y: bitsOf(p.height / 2),
        },
      },
      {
        launch: "triangle", threads: TRIANGLES,
        args: {
          indices: CUBE.indices, corners: CUBE.screen, out: CUBE.triangles, colors: CUBE.colors, cull: p.cull ? 1 : 0,
          light_x: bitsOf(LIGHT[0]), light_y: bitsOf(LIGHT[1]), light_z: bitsOf(LIGHT[2]),
        },
      },
      {
        launch: "raster", threads: p.width * p.height,
        args: { triangles: CUBE.triangles, count: TRIANGLES, width: p.width, image: CUBE.image, background: BACKGROUND },
      },
    ];
  },

  /** @param {CubeParams} p */
  output: (p) => ({ address: CUBE.image, words: p.width * p.height }),

  /** Parameters whose frame 0 is what frame n is: to go on with the same picture on another GPU. @param {number} n @param {CubeParams} p @returns {CubeParams} */
  from: (n, p) => ({ ...p, start: angleOf(n, p) }),

  /**
   * What the memory holds, and how it looks on the picture (U13): the corners on the
   * screen, the triangles, and the pixels, each written by one kernel.
   * @param {CubeParams} p
   * @returns {import("./regions.js").Region[]}
   */
  regions: (p) => [
    { name: "corners", kind: "points", by: "vertex", address: CUBE.screen, count: CORNERS.length, stride: 8, x: 0, y: 1 },
    { name: "triangles", kind: "triangles", by: "triangle", address: CUBE.triangles, count: TRIANGLES, stride: 16, corners: "corners", indices: CUBE.indices, shown: 0 },
    { name: "pixels", kind: "image", by: "raster", address: CUBE.image, count: p.width * p.height, stride: 1, width: p.width, from: "triangles", uses: 1 },
  ],

  /**
   * Which record of the region it comes from made each record, where the memory alone
   * can't say: the pixel kernel reads every triangle and keeps the nearest one's color.
   * @param {string} region @param {(address: number) => number} read  memory at the frame's end @param {CubeParams} p
   * @returns {Int8Array | null}
   */
  madeFrom(region, read, p) {
    if (region !== "pixels") return null;
    return trianglesOf(Int32Array.from({ length: TRIANGLES * 16 }, (_, k) => read(CUBE.triangles + k)), p).triangle;
  },
};

/**
 * The same picture in plain JavaScript, for the tests (D18). It is written from the
 * geometry, not from the kernels, but rounds to float32 after every step as they do.
 * @param {number} frame @param {CubeParams} p
 */
export function cubeReference(frame, p) {
  const f = Math.fround, { width, height } = p;
  const ay = f(angleOf(frame, p)), ax = f(p.tilt), scale = f(height * 1.2), centerX = f(width / 2), centerY = f(height / 2), light = LIGHT.map(f);
  const [sy, cy, sx, cx] = [sine(ay), cosine(ay), sine(ax), cosine(ax)];
  const dot = (/** @type {number[]} */ a, /** @type {number[]} */ b) => f(f(a[2] * b[2]) + f(f(a[1] * b[1]) + f(a[0] * b[0])));

  const corners = CORNERS.map(([x, y, z]) => {
    const x1 = f(f(z * sy) + f(x * cy)), z1 = f(f(z * cy) - f(x * sy)); // turned about y
    const y1 = f(f(y * cx) - f(z1 * sx)), z2 = f(f(f(z1 * cx) + f(y * sx)) + f(p.distance)); // leaned, and moved away
    const w = f(1 / z2), k = f(w * scale);
    return { x: f(f(x1 * k) + centerX), y: f(centerY - f(y1 * k)), w, p: [x1, y1, z2] };
  });

  const triangles = INDICES.map((numbers, t) => {
    const [a, b, c] = numbers.map((i) => corners[i]);
    const u = b.p.map((v, i) => f(v - a.p[i])), v = c.p.map((q, i) => f(q - a.p[i]));
    const normal = [0, 1, 2].map((i) => { const j = (i + 1) % 3, k = (i + 2) % 3; return f(f(u[j] * v[k]) - f(u[k] * v[j])); });
    if (p.cull && dot(normal, a.p) >= 0) return null;
    const facing = Math.max(f(dot(normal, light) * f(1 / Math.sqrt(dot(normal, normal)))), 0);
    const shade = f(f(facing * f(0.8)) + f(0.2));
    const color = COLORS[t >> 1].reduce((sum, part) => (sum << 8) | Math.trunc(f(part * shade)), 0);
    const area = f(1 / f(f(f(b.x - a.x) * f(c.y - a.y)) - f(f(b.y - a.y) * f(c.x - a.x))));
    // a plane through the picture that is 1 at one corner and 0 along the edge between the others
    const weight = (/** @type {{x: number, y: number}} */ from, /** @type {{x: number, y: number}} */ to) => {
      const px = f(f(from.y - to.y) * area), py = f(f(to.x - from.x) * area);
      return [px, py, f(0 - f(f(py * from.y) + f(px * from.x)))];
    };
    const weights = [weight(b, c), weight(c, a), weight(a, b)];
    const depth = [0, 1, 2].map((i) => f(f(weights[2][i] * c.w) + f(f(weights[1][i] * b.w) + f(weights[0][i] * a.w))));
    return { color, weights, depth };
  });

  return Int32Array.from({ length: width * height }, (_, i) => {
    const x = (i % width) + 0.5, y = Math.floor(i / width) + 0.5;
    const at = (/** @type {number[]} */ plane) => f(f(plane[1] * y) + f(f(plane[0] * x) + plane[2]));
    let nearest = 0, color = BACKGROUND;
    for (const t of triangles) {
      if (!t || t.weights.some((w) => at(w) < 0)) continue;
      const depth = at(t.depth);
      if (nearest < depth) { nearest = depth; color = t.color; }
    }
    return color;
  });
}

/**
 * Which triangle made each pixel, or -1 for the background. The raster kernel keeps only
 * the color, so this does its work again in JavaScript, step for step and with the same
 * float32 rounding, from the triangles as the triangle kernel wrote them (U8). The tests
 * check that it gives the kernel's color for every pixel.
 * @param {ArrayLike<number>} records  the words at CUBE.triangles: 16 per triangle
 * @param {{width: number, height: number}} size  the picture's
 * @returns {{triangle: Int8Array, color: Int32Array}}
 */
export function trianglesOf(records, { width, height }) {
  const f = Math.fround, bits = new Int32Array(1), float = new Float32Array(bits.buffer);
  const word = (/** @type {number} */ i) => { bits[0] = records[i]; return float[0]; };
  const triangle = new Int8Array(width * height).fill(-1), color = new Int32Array(width * height).fill(BACKGROUND);
  for (let i = 0; i < width * height; i++) {
    const x = f((i % width) + 0.5), y = f(Math.floor(i / width) + 0.5);
    let nearest = 0;
    for (let t = 0; t < TRIANGLES; t++) {
      const r = t * 16;
      if (records[r] === 0) continue; // facing away
      // a*x + b*y + c, as two FMADs: the product is rounded, then the sum
      const at = (/** @type {number} */ k) => f(f(word(r + k + 1) * y) + f(f(word(r + k) * x) + word(r + k + 2)));
      if (at(2) < 0 || at(5) < 0 || at(8) < 0) continue;
      const depth = at(11);
      if (nearest < depth) { nearest = depth; triangle[i] = t; color[i] = records[r + 1]; }
    }
  }
  return { triangle, color };
}
