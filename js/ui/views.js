// What the stage and the player draw: the laptop (flat for now), the picture with its
// selection, and the timeline (docs/ui-design.md, Part 3). Everything comes from the
// simulation: a frame's result while the GPU runs, the recording once it is frozen.
import { STATE } from "../gpu/machine.js";
import { num, percent, t } from "../l10n/l10n.js";
import { LOOK, ORANGE, SELECTED, box, css, paintState, text } from "./paint.js";

/** @typedef {import("./frozen.js").Frozen} Frozen */
/** @typedef {import("./frozen.js").Thread} Thread */
/** A place on a canvas that does something when selected. @typedef {{x: number, y: number, w: number, h: number, act: (x: number, y: number) => void}} Hit */

/**
 * A picture as it stands: each pixel's color, or null where it isn't written yet.
 * @typedef {{width: number, at: (i: number) => number | null}} Picture
 */

const UNWRITTEN = "#2c2c2c";
/** The thin lines between the pixels, on every screen the picture is on: the laptop's, the picture view's. */
const GRID = "#0c0c0c";
/** The corners and triangles the GPU has written (U13): thin and gray, so that neither the cube's colors nor the white of a selection is mistaken for them. */
const SHAPE = "#d8d8d8";

/**
 * What the earlier stages wrote, over the pixels: points and triangles, in picture pixels.
 * @typedef {{points: {at: [number, number]}[], triangles: {corners: [number, number][], shown: boolean}[]}} Shapes
 */
/**
 * The picture, with the learner's selection: an outline around the pixel, and the
 * triangle and its corners if one of them is chosen. Inside the picture a selection is
 * outlined, never tinted, since the picture has colors of its own.
 * @param {CanvasRenderingContext2D} g @param {number} x0 @param {number} y0 @param {number} size @param {Picture} picture
 * @param {{pixel?: number, triangle?: number[][], corner?: number, dim?: (i: number) => boolean}} [sel]
 *   `triangle`: its three corners on the picture, in pixels; `corner`: which of them is chosen
 * @param {Shapes} [shapes]  drawn between the pixels and the selection
 */
export function paintPicture(g, x0, y0, size, picture, sel = {}, shapes) {
  const { width } = picture, p = size / width, lines = p > 6;
  // the edges of the pixels fall on whole pixels of the screen, so every line between them is
  // the same: one pixel of the screen wide, in the grid's color
  const m = g.getTransform(), k = m.a || 1, dot = 1 / k;
  const edge = (/** @type {number} */ v, /** @type {number} */ off) => (Math.round(v * k + off) - off) / k;
  const xs = Array.from({ length: width + 1 }, (_, i) => edge(x0 + i * p, m.e)), ys = Array.from({ length: width + 1 }, (_, i) => edge(y0 + i * p, m.f));
  if (lines) { g.fillStyle = GRID; g.fillRect(xs[0], ys[0], xs[width] - xs[0], ys[width] - ys[0]); }
  for (let i = 0; i < width * width; i++) {
    const c = picture.at(i), col = i % width, row = Math.floor(i / width);
    g.fillStyle = c === null ? UNWRITTEN : css(c);
    g.globalAlpha = sel.dim?.(i) ? 0.45 : 1;
    const x = xs[col] + (lines && col ? dot : 0), y = ys[row] + (lines && row ? dot : 0);
    g.fillRect(x, y, xs[col + 1] - x + (lines ? 0 : 0.4), ys[row + 1] - y + (lines ? 0 : 0.4));
  }
  g.globalAlpha = 1;
  if (shapes) paintShapes(g, x0, y0, size / width, shapes);
  if (sel.triangle) {
    const at = (/** @type {number[]} */ c) => /** @type {[number, number]} */ ([x0 + c[0] * p, y0 + c[1] * p]);
    g.lineJoin = "round";
    g.beginPath();
    sel.triangle.forEach((c, i) => (i ? g.lineTo(...at(c)) : g.moveTo(...at(c))));
    g.closePath();
    g.strokeStyle = "#000"; g.lineWidth = 5; g.stroke();
    g.strokeStyle = SELECTED; g.lineWidth = 2; g.stroke();
    sel.triangle.forEach((c, i) => {
      const on = sel.corner === i;
      g.beginPath();
      g.arc(...at(c), on ? 8 : 5, 0, 7);
      g.fillStyle = on ? SELECTED : "#1f1f1f"; g.fill();
      g.strokeStyle = on ? "#000" : SELECTED; g.lineWidth = 2; g.stroke();
    });
  }
  if (sel.pixel !== undefined) {
    const x = x0 + (sel.pixel % width) * p, y = y0 + Math.floor(sel.pixel / width) * p;
    g.lineWidth = 2;
    g.strokeStyle = "#000"; g.strokeRect(x - 3, y - 3, p + 6, p + 6);
    g.strokeStyle = SELECTED; g.strokeRect(x - 1.5, y - 1.5, p + 3, p + 3);
  }
}

/** The room that the numbers of the rows and columns take, left of the picture and above it. @param {boolean} small */
export const rulerRoom = (small) => (small ? { left: 18, top: 12 } : { left: 26, top: 18 });

/**
 * Numbers along the picture's left and top edges, counted from zero, as in the kernels.
 * Those of the selected pixel are white.
 * @param {CanvasRenderingContext2D} g @param {number} x0 @param {number} y0 @param {number} size @param {number} width  in pixels
 * @param {number} pixel  the selected one, -1 if none @param {boolean} small
 */
export function paintRulers(g, x0, y0, size, width, pixel, small) {
  const p = size / width, size1 = small ? 10 : 11, apart = small ? 2.5 : 1.7, col = pixel < 0 ? -1 : pixel % width, row = pixel < 0 ? -1 : Math.floor(pixel / width);
  const marks = (/** @type {number} */ own) => [0, 8, 16, 24, width - 1].filter((v) => v < width && v !== own && (own < 0 || Math.abs(v - own) * p > size1 * apart));
  const across = (/** @type {number} */ v, on = false) => text(g, num(v), x0 + (v + 0.5) * p, y0 - (small ? 6 : 9), { size: size1, align: "center", weight: on ? 600 : 400, color: on ? "#fff" : "#8c8c8c" });
  const down = (/** @type {number} */ v, on = false) => text(g, num(v), x0 - 5, y0 + (v + 0.5) * p, { size: size1, align: "right", weight: on ? 600 : 400, color: on ? "#fff" : "#8c8c8c" });
  for (const v of marks(col)) across(v);
  for (const v of marks(row)) down(v);
  if (pixel >= 0) { across(col, true); down(row, true); }
}

/**
 * The triangles, then the points. A triangle that isn't drawn, because it faces away, is
 * dashed and fainter: its thread wrote only that.
 * @param {CanvasRenderingContext2D} g @param {number} x0 @param {number} y0 @param {number} p  size of a pixel @param {Shapes} shapes
 */
function paintShapes(g, x0, y0, p, shapes) {
  const at = (/** @type {[number, number]} */ c) => /** @type {[number, number]} */ ([x0 + c[0] * p, y0 + c[1] * p]);
  g.save();
  g.lineJoin = "round";
  g.strokeStyle = SHAPE;
  g.lineWidth = 1;
  for (const shown of [false, true]) {
    g.globalAlpha = shown ? 0.7 : 0.35;
    g.setLineDash(shown ? [] : [3, 3]);
    g.beginPath();
    for (const tri of shapes.triangles) {
      if (tri.shown !== shown) continue;
      tri.corners.forEach((c, i) => (i ? g.lineTo(...at(c)) : g.moveTo(...at(c))));
      g.closePath();
    }
    g.stroke();
  }
  g.setLineDash([]);
  g.globalAlpha = 1;
  for (const { at: c } of shapes.points) {
    g.beginPath();
    g.arc(...at(c), Math.max(2, Math.min(4, p * 0.35)), 0, 7);
    g.fillStyle = "#1f1f1f"; g.fill();
    g.lineWidth = 1.5; g.stroke();
  }
  g.restore();
}

/**
 * A stand-in for the 3D laptop of v0.1.0: a flat screen, a flat body and the chip.
 * @param {CanvasRenderingContext2D} g @param {number} w @param {number} h @param {Picture} picture
 * @param {{openPicture: () => void, openChip: () => void}} acts
 * @param {Shapes} [shapes]  the corners and triangles written so far, as on the picture view (P10)
 * @returns {Hit[]}
 */
export function paintLaptop(g, w, h, picture, acts, shapes) {
  const k = Math.min((h - 24) / 400, (w - 24) / 560), X = (/** @type {number} */ x) => w / 2 + x * k, Y = (/** @type {number} */ y) => (h - 400 * k) / 2 + y * k, s = 226 * k;
  box(g, X(-190), Y(0), 380 * k, 262 * k, 14 * k, "#2e2e2e", "#555");
  box(g, X(-178), Y(12), 356 * k, 238 * k, 4, "#0c0c0c");
  paintPicture(g, X(0) - s / 2, Y(18), s, picture, {}, shapes);
  g.strokeStyle = ORANGE; g.lineWidth = 2; g.strokeRect(X(0) - s / 2 - 2, Y(18) - 2, s + 4, s + 4);
  g.beginPath(); g.moveTo(X(-190), Y(270)); g.lineTo(X(190), Y(270)); g.lineTo(X(270), Y(400)); g.lineTo(X(-270), Y(400)); g.closePath();
  g.fillStyle = "#333"; g.fill(); g.strokeStyle = "#555"; g.lineWidth = 1; g.stroke();
  // the chip, which can be opened
  const c = 92 * k;
  g.strokeStyle = "#8a8a8a"; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(X(0), Y(289)); g.lineTo(X(0), Y(250)); g.stroke(); g.setLineDash([]);
  box(g, X(0) - c / 2, Y(289), c, c, 6, "#1b1b1b", ORANGE, 2);
  text(g, "GPU", X(0), Y(289) + c / 2, { size: Math.max(10, 18 * k), align: "center", weight: 600, color: "#e6e6e6" });
  if (w >= 480) {
    text(g, t("laptop.shows"), X(206), Y(100), { color: "#c4c4c4", max: w - X(206) - 8 });
    text(g, t("laptop.makes"), X(66), Y(322), { color: "#c4c4c4", max: w - X(66) - 8 });
  }
  return [{ x: X(-190), y: Y(0), w: 380 * k, h: 262 * k, act: acts.openPicture }, { x: X(0) - c / 2, y: Y(289), w: c, h: c, act: acts.openChip }];
}

/** A launch's place above the timeline, where selecting its name goes to its start. @typedef {{x: number, w: number, launch: number}} Label */

/**
 * Labels above the timeline: each launch's name, where it begins. A short launch's name
 * reaches over the next one's start, which then moves along.
 * @param {CanvasRenderingContext2D} g @param {number[]} starts  in pixels @param {string[]} names @param {number} w
 * @param {string} right  the text at the right end
 * @param {boolean} [pressable]  names in orange: selecting one goes to its start
 * @returns {Label[]}
 */
function labels(g, starts, names, w, right, pressable = false) {
  /** @type {Label[]} */ const out = [];
  let used = 0;
  const rightW = right ? Math.min(w / 3, measure(g, right) + 16) : 0;
  starts.forEach((s, i) => {
    const x = Math.max(s, used ? used + 10 : 0), max = w - rightW - x;
    if (max < 24) return;
    const end = x + text(g, names[i], x, 6, { size: 12, color: pressable ? ORANGE : "#a8a8a8", max: i + 1 < starts.length ? Math.min(max, 130) : max });
    out.push({ x: x - 4, w: end - x + 8, launch: i });
    used = end;
  });
  if (right) text(g, right, w, 6, { size: 12, color: "#d0d0d0", align: "right", max: rightW - 16 });
  return out;
}

/** @param {CanvasRenderingContext2D} g @param {string} s */
function measure(g, s) {
  g.font = '12px "Roboto Flex", system-ui, sans-serif';
  return g.measureText(s).width;
}

/**
 * The timeline while the GPU runs: only how long each launch of the last picture took.
 * @param {CanvasRenderingContext2D} g @param {number} w @param {number} h
 * @param {{cycles: number, launches: {cycles: number}[]}} frame @param {string[]} names  the launches'
 */
export function paintRunningTimeline(g, w, h, frame, names) {
  const top = 16, scale = frame.cycles || 1;
  let at = 0;
  const starts = frame.launches.map((l) => { const x = (at / scale) * w; at += l.cycles; return x; });
  g.fillStyle = "#3a3a3a";
  starts.forEach((x, i) => g.fillRect(x + (i ? 1 : 0), top, (i + 1 < starts.length ? starts[i + 1] : w) - x - 1, h - top));
  labels(g, starts, names, w, "");
  const last = starts.at(-1) ?? 0;
  if (h > 40) text(g, t("timeline.freezeFirst"), (last + w) / 2, (top + h) / 2, { color: "#c4c4c4", align: "center", max: w - last - 20 });
}

/** The order in which a column of many cycles is filled, from the bottom. */
const STACK = [STATE.issued, STATE.ready, STATE.full, STATE.result, STATE.branch, STATE.memory, STATE.empty];
/** @type {WeakMap<Frozen, Map<string, HTMLCanvasElement>>} */
const overviews = new WeakMap();

/**
 * One row for each core. Each column stands for some cycles; its bright part grows from the
 * bottom, as much as the core worked in them (U11). Drawn once for each size.
 * @param {Frozen} view @param {number} cores @param {number} w @param {number} h
 */
export function overview(view, cores, w, h) {
  const key = `${w}x${h}`, known = overviews.get(view) ?? new Map();
  overviews.set(view, known);
  const had = known.get(key);
  if (had) return had;
  const c = document.createElement("canvas"), k = devicePixelRatio || 1;
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  const g = /** @type {CanvasRenderingContext2D} */ (c.getContext("2d"));
  g.scale(k, k);
  const rowH = h / cores, per = (view.end - view.first) / w, count = new Array(7);
  for (let x = 0; x < w; x++) {
    const c0 = view.first + Math.floor(x * per), c1 = Math.max(c0 + 1, view.first + Math.floor((x + 1) * per));
    for (let core = 0; core < cores; core++) {
      count.fill(0);
      for (let cycle = c0; cycle < Math.min(c1, view.end); cycle++) count[view.coreState(cycle, core)]++;
      let y = (core + 1) * rowH - 1;
      for (const s of STACK) {
        const hh = (count[s] / (c1 - c0)) * (rowH - 1);
        g.fillStyle = LOOK[s];
        g.fillRect(x, y - hh, 1, hh);
        y -= hh;
      }
    }
  }
  known.clear();
  known.set(key, c);
  return c;
}

/**
 * The timeline of a frozen frame: what each core did, where the launches begin, the
 * selected thread from its start to its result, and the moment.
 * @param {CanvasRenderingContext2D} g @param {number} w @param {number} h
 * @param {Frozen} view @param {number} cores @param {number} cycle @param {Thread | null} thread @param {string[]} names  the launches'
 * @returns {Label[]}
 */
export function paintFrozenTimeline(g, w, h, view, cores, cycle, thread, names) {
  const top = 16, scale = view.end, X = (/** @type {number} */ c) => (c / scale) * w, rowH = (h - top) / cores;
  g.drawImage(overview(view, cores, Math.floor(w), Math.floor(h - top)), 0, top, Math.floor(w), Math.floor(h - top));
  const starts = view.launches.map((l) => X(l.start));
  const named = labels(g, starts, names, w, w < 420 ? t("timeline.busyShort", { share: percent(view.busy) }) : t("timeline.busy", { share: percent(view.busy) }), true);
  g.fillStyle = "#fff";
  for (const x of starts.slice(1)) g.fillRect(x, top, 1, h - top);
  if (thread && thread.begun >= 0 && thread.made >= 0) box(g, X(thread.begun), top + thread.core * rowH + 0.5, Math.max(4, X(thread.made) - X(thread.begun)), rowH - 1.5, 2, null, SELECTED, 1.5);
  const x = X(cycle + 0.5);
  g.fillStyle = ORANGE;
  g.fillRect(x - 1, top - 2, 2, h - top + 2);
  g.beginPath(); g.moveTo(x - 5, top - 7); g.lineTo(x + 5, top - 7); g.lineTo(x, top); g.fill();
  return named;
}

/**
 * The close-up under the timeline (U11): single cycles around the moment, with the selected
 * core on top and its warps below. The core goes on while its warps take turns.
 * @param {CanvasRenderingContext2D} g @param {number} w @param {number} h
 * @param {Frozen} view @param {import("../gpu/config.js").Config} config @param {number} core @param {number} cycle @param {number} warp  selected, inside the core; -1 if none
 * @returns {{from: number, x0: number, cell: number}}  where the cycles are, to select one
 */
export function paintCloseup(g, w, h, view, config, core, cycle, warp) {
  const { warps } = config, top = 14, label = Math.min(84, w * 0.22), rowH = Math.max(6, Math.min(14, (h - top) / (warps + 1))), cell = rowH >= 10 ? 11 : 8;
  const count = Math.max(1, Math.floor((w - label) / cell)), from = Math.max(view.first, Math.min(view.end - count, cycle - Math.floor(count / 2))), x0 = label;
  const size = Math.min(cell - 2, rowH - 2);
  text(g, t("closeup.core", { n: core + 1 }), 0, top + rowH / 2, { size: 12, weight: 600, color: "#d8d8d8", max: label - 6 });
  for (let k = 0; k < warps; k++) text(g, t("closeup.warp", { n: k + 1 }), 0, top + (k + 1.5) * rowH, { size: 12, color: k === warp ? "#fff" : "#a8a8a8", weight: k === warp ? 600 : 400, max: label - 6 });
  for (let i = 0; i < count && from + i < view.end; i++) {
    const c = from + i, x = x0 + i * cell, states = view.trace.statesAt(c);
    if (c % 10 === 0 && i < count - 2) text(g, num(c), x, 6, { size: 10, color: "#8c8c8c" });
    paintState(g, view.coreState(c, core), x, top + (rowH - size) / 2, size, size);
    for (let k = 0; k < warps; k++) paintState(g, states[core * warps + k], x, top + (k + 1) * rowH + (rowH - size) / 2, size, size);
  }
  if (warp >= 0) box(g, label - 4, top + (warp + 1) * rowH, w - label + 4, rowH, 3, null, "#555", 1);
  const x = x0 + (cycle - from) * cell;
  box(g, x - 1.5, top - 2, size + 3, h - top + 2, 3, null, ORANGE, 2);
  return { from, x0, cell };
}

/** The legend under the timeline, one sample for each state. @param {HTMLCanvasElement} c @param {number} state */
export function paintKey(c, state) {
  const g = /** @type {CanvasRenderingContext2D} */ (c.getContext("2d")), k = devicePixelRatio || 1;
  c.width = 14 * k; c.height = 14 * k;
  g.scale(k, k);
  paintState(g, state, 0, 0, 14, 14);
}

/**
 * Samples for "Colors and shapes" in References.
 * @param {HTMLCanvasElement} c @param {string} what
 */
export function paintSample(c, what) {
  const w = 96, h = 44, k = devicePixelRatio || 1, g = /** @type {CanvasRenderingContext2D} */ (c.getContext("2d"));
  c.width = w * k; c.height = h * k;
  g.scale(k, k);
  const y = h / 2;
  if (what === "thread") { paintState(g, STATE.empty, 8, y - 12, 24, 24); paintState(g, STATE.issued, 56, y - 12, 24, 24); }
  else if (what === "warp") { box(g, 1, y - 7.5, 94, 15, 7, "#3c3c3c"); for (let i = 0; i < 8; i++) paintState(g, STATE.issued, 4 + i * 11.5, y - 3.75, 7.5, 7.5); }
  else if (what === "selected") { paintState(g, STATE.memory, 36, y - 12, 24, 24); box(g, 34, y - 14, 28, 28, 7, null, SELECTED, 2); }
  else if (what === "shapes") {
    g.fillStyle = "#101820"; g.fillRect(0, 0, w, h);
    paintShapes(g, 0, 0, 1, { triangles: [{ corners: [[10, 36], [40, 8], [52, 38]], shown: true }, { corners: [[52, 38], [40, 8], [86, 14]], shown: false }], points: [[10, 36], [40, 8], [52, 38], [86, 14]].map((at) => ({ at: /** @type {[number, number]} */ (at) })) });
  }
  else if (what === "now") { for (let i = 0; i < 12; i++) paintState(g, i < 5 ? STATE.memory : i % 3 ? STATE.result : STATE.issued, 6 + i * 7, y - 9, 6, 18); g.strokeStyle = ORANGE; g.lineWidth = 2; g.strokeRect(6 + 5 * 7 - 1.5, y - 12, 9, 24); }
  else { const s = Number(what); paintState(g, s, 4, y - 12, 24, 24); paintState(g, s, 38, y - 6, 12, 12); for (let i = 0; i < 5; i++) paintState(g, s, 60 + i * 7, y - 9, 6, 18); }
}
