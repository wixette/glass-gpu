// The logo (U49): a pane of glass over a chip, and under the glass its cores. This is its only
// drawing: the files in images/ (tools/logo.mjs), the laptop's lid and the name on its GPU are
// made from it. Where each version is used: docs/ui-design.md, "The logo".

/** @typedef {[number, number, number]} Corner  its place, and its radius */
/** @typedef {{of: "chip" | "pane" | "edge" | "core", rings: Corner[][]}} Part  an outline, and maybe a hole in it; only right angles */

/** The icon is this large, with y down. */
export const BOX = 64;
/** @param {number} x @param {number} y @param {number} side @param {number} r @returns {Corner[]} */
const square = (x, y, side, r) => [[x, y, r], [x + side, y, r], [x + side, y + side, r], [x, y + side, r]];

/**
 * The parts of the icon, from back to front. At 24 pixels or less the cores stand further
 * apart, with square corners: then every edge is on a multiple of 4, a whole pixel at 16.
 * @param {{small?: boolean}} [o] @returns {Part[]}
 */
export function parts({ small = false } = {}) {
  const [from, side, step, r] = small ? [28, 8, 16, 0] : [29, 9, 13, 1.8];
  return [
    { of: "chip", rings: [[[4, 20, 8], [16, 20, 0], [16, 48, 0], [44, 48, 0], [44, 60, 8], [4, 60, 8]]] },
    { of: "pane", rings: [square(22, 6, 36, 6)] },
    { of: "edge", rings: [square(20, 4, 40, 8), square(24, 8, 32, 4)] },
    ...[0, 1, 2, 3].map((i) => /** @type {Part} */ ({ of: "core", rings: [square(from + (i % 2) * step, from - 16 + (i >> 1) * step, side, r)] })),
  ];
}
/** The parts in one color: the pane is clear then. @param {{small?: boolean}} [o] */
export const plain = (o) => parts(o).filter((p) => p.of !== "pane");

/** For each corner, where its arc begins and ends. @param {Corner[]} ring */
const arcs = (ring) => ring.map(([x, y, r], i) => {
  const to = (/** @type {Corner} */ [a, b]) => { const d = Math.hypot(a - x, b - y); return /** @type {[number, number]} */ ([x + ((a - x) / d) * r, y + ((b - y) / d) * r]); };
  return { x, y, r, from: to(ring[(i + ring.length - 1) % ring.length]), to: to(ring[(i + 1) % ring.length]) };
});
/** A part as an SVG path; its hole needs the even-odd rule. @param {Part} part */
export const pathOf = ({ rings }) => rings.map((ring) => `${arcs(ring).map(({ r, from, to }, i) => `${i ? "L" : "M"}${from.join(" ")}${r ? `A${r} ${r} 0 0 1 ${to.join(" ")}` : ""}`).join("")}Z`).join("");
/** An outline as points, with so many steps in each round corner. @param {Corner[]} ring @param {number} [n] @returns {[number, number][]} */
export const pointsOf = (ring, n = 8) => arcs(ring).flatMap(({ x, y, r, from, to }) => {
  if (!r) return [/** @type {[number, number]} */ ([x, y])];
  // the arc's middle is across from the corner
  const cx = from[0] + to[0] - x, cy = from[1] + to[1] - y;
  return Array.from({ length: n + 1 }, (_, k) => { const a = (k / n) * (Math.PI / 2); return /** @type {[number, number]} */ ([cx + (from[0] - cx) * Math.cos(a) + (to[0] - cx) * Math.sin(a), cy + (from[1] - cy) * Math.cos(a) + (to[1] - cy) * Math.sin(a)]); });
});

/** The capitals' upper edge, and the line they stand on. */
export const CAPITALS = { top: 10, line: 40 };
/** @typedef {{path: string, x: number, line: number}} Letter  a line of this width along a path, whose own 0 is at x */
/**
 * The name in our own lettering: "Glass" thin and clear, "GPU" solid. It is a drawing, and
 * the same in every language.
 * @returns {{glass: Letter[], gpu: Letter[], from: number, wide: number}}  with where "GPU" begins, and how wide all of it is
 */
export function lettering() {
  const { top, line } = CAPITALS, thin = 3, thick = 7;
  let x = 0;
  /** @param {string} path @param {number} w @param {number} wide @param {number} gap @returns {Letter} */
  const put = (path, w, wide, gap) => { const l = { path, x: x + w / 2, line: w }; x += wide + w + gap; return l; };
  const G = (/** @type {number} */ w) => { const r = 15 - w / 2, k = Math.SQRT1_2 * r; return /** @type {const} */ ([`M${(r + k).toFixed(2)} ${(25 - k).toFixed(2)}A${r} ${r} 0 1 0 ${2 * r} 25H${r + 1}`, w, 2 * r]); };
  const h = thin / 2, a = 10.5 - h, low = line - h;
  const s = `M11.6 24.2C10.8 21.8 8.8 ${19 + h} 6 ${19 + h}C2.8 ${19 + h} .6 22 .6 24.4C.6 27.2 3 28.4 6.2 29.3C9.8 30.3 12.2 31.5 12.2 34.3C12.2 37 9.6 ${low} 6.2 ${low}C3 ${low} .8 37.2 0 34.6`;
  const glass = [
    put(...G(thin), 4.5), put(`M0 8V${line}`, thin, 0, 4.5),
    put(`M${2 * a} 19V${line}M${2 * a} 29.5A${a} ${a} 0 1 0 0 29.5A${a} ${a} 0 1 0 ${2 * a} 29.5`, thin, 2 * a, 4.5),
    put(s, thin, 12.2, 3.6), put(s, thin, 12.2, 11),
  ];
  const from = x, H = thick / 2, bowl = 6.35, u = 9.2;
  const gpu = [
    put(...G(thick), 3.6),
    put(`M0 ${line}V${top + H}H10A${bowl} ${bowl} 0 0 1 10 ${top + H + 2 * bowl}H0`, thick, 10 + bowl, 3.2),
    put(`M0 ${top}V${line - H - u}A${u} ${u} 0 0 0 ${2 * u} ${line - H - u}V${top}`, thick, 2 * u, 0),
  ];
  return { glass, gpu, from, wide: x };
}

/**
 * The icon and "GPU" side by side in one color, as they are printed on the chip.
 * @param {CanvasRenderingContext2D} g @param {number} x  the middle @param {number} y  the middle @param {number} high  the letters' height @param {string} color
 */
export function printName(g, x, y, high, color) {
  const { gpu, from, wide } = lettering(), k = high / (CAPITALS.line - CAPITALS.top), icon = (high * 1.45) / 56, gap = high * 0.34, all = 56 * icon + gap + (wide - from) * k;
  g.save();
  g.fillStyle = g.strokeStyle = color; g.lineCap = "butt"; g.lineJoin = "round";
  g.translate(x - all / 2, y);
  g.save(); g.scale(icon, icon); g.translate(-4, -BOX / 2); for (const p of plain()) g.fill(new Path2D(pathOf(p)), "evenodd"); g.restore();
  g.translate(56 * icon + gap, 0); g.scale(k, k); g.translate(-from, -(CAPITALS.top + CAPITALS.line) / 2);
  for (const l of gpu) { g.save(); g.translate(l.x, 0); g.lineWidth = l.line; g.stroke(new Path2D(l.path)); g.restore(); }
  g.restore();
}
