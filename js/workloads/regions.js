// How a workload says what its memory holds, and how it looks (docs/ui-design.md, U13).
// It is plain data, so it can cross to the Worker, be checked by tests, and later be
// written by a learner beside their own kernel. The page draws every region the same
// way, whatever the workload; anything it draws is memory, read as the region says.
//
// The kinds grow one at a time, each with the workload that needs it first: points,
// triangles and images with the cube; maps, plain numbers, and points of two sorts with
// the neural network.

/**
 * A region of memory: `count` records of `stride` words from `address`, written by the
 * kernel `by`; or by the CPU, before the first frame, if `by` is empty.
 * @typedef {{name: string, by: string, address: number, count: number, stride: number}} Records
 * @typedef {{x: number, y: number, step: number}} Plane
 */

/**
 * @typedef {Records & {kind: "points", x: number, y: number, plane?: Plane, sort?: {word: number, colors: number[]}, wrong?: number[]}} Points
 *   positions on the picture, in pixels, at words `x` and `y` of each record. With `plane`
 *   they are places in a plane instead, whose point (plane.x, plane.y) the first pixel
 *   shows, and `step` more each next one. `sort`: a word that is above 0 for the second of
 *   two kinds of points, and their colors. `wrong`: words that say how wrong the point is;
 *   the record is there once they are written
 * @typedef {Records & {kind: "triangles", corners: string, indices: number, shown: number}} Triangles
 *   each record a triangle whose three corners are records of the region `corners`, their
 *   numbers in a list of 3 words per triangle at `indices`. Word `shown` is 0 for a
 *   triangle that isn't drawn
 * @typedef {Records & {kind: "image", width: number, from?: string, uses?: number}} Image
 *   one word per pixel, 0xRRGGBB, row by row; `from` names the region its pixels are made from,
 *   and `uses` the word that only the record a pixel is made from is read for: the first, if it isn't said
 * @typedef {Records & {kind: "map", width: number}} Map
 *   one float per pixel, row by row: not a color yet
 * @typedef {Records & {kind: "numbers"}} Numbers
 *   numbers that have no place on the picture
 * @typedef {Points | Triangles | Image | Map | Numbers} Region
 */

/** The kinds there are now. */
export const KINDS = ["points", "triangles", "image", "map", "numbers"];

/**
 * Which region and record an address is in, or null.
 * @param {Region[]} regions @param {number} address
 * @returns {{region: Region, record: number, word: number} | null}
 */
export function placeOf(regions, address) {
  for (const region of regions) {
    const offset = address - region.address;
    if (offset >= 0 && offset < region.count * region.stride) return { region, record: Math.floor(offset / region.stride), word: offset % region.stride };
  }
  return null;
}

/**
 * Mistakes in a description: each is a sentence for the author. None for a good one.
 * @param {Region[]} regions
 * @param {string[]} kernels  the workload's
 */
export function check(regions, kernels) {
  /** @type {string[]} */ const out = [];
  const names = new Set(regions.map((r) => r.name));
  regions.forEach((r, i) => {
    if (!KINDS.includes(r.kind)) out.push(`${r.name}: no kind ${r.kind}`);
    if (r.by && !kernels.includes(r.by)) out.push(`${r.name}: no kernel ${r.by}`);
    if (!(r.count > 0 && r.stride > 0)) out.push(`${r.name}: no records`);
    for (const other of regions.slice(i + 1)) {
      if (r.address < other.address + other.count * other.stride && other.address < r.address + r.count * r.stride) out.push(`${r.name} and ${other.name} overlap`);
    }
    if (r.kind === "triangles" && !names.has(r.corners)) out.push(`${r.name}: no region ${r.corners}`);
    if (r.kind === "image" && r.from && !names.has(r.from)) out.push(`${r.name}: no region ${r.from}`);
    if ((r.kind === "image" || r.kind === "map") && r.count % r.width) out.push(`${r.name}: not a whole number of rows`);
  });
  return out;
}
