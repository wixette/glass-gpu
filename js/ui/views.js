// What the stage and the player draw: the laptop (flat for now), the picture with its
// selection, and the timeline (docs/ui-design.md, Part 3). Everything comes from the
// simulation: a frame's result while the GPU runs, the recording once it is frozen.
import { STATE } from "../gpu/machine.js";
import { HUES } from "../workloads/mlp.js";
import { num, percent, t } from "../l10n/l10n.js";
import { AMBER, LOOK, SELECTED, box, css, font, paintState, text } from "./paint.js";
import { THEME } from "./theme.js";

/** @typedef {import("./frozen.js").Frozen} Frozen */
/** @typedef {import("./frozen.js").Thread} Thread */
/**
 * A place on a canvas that does something when selected. `spot` is the part of it under the
 * pointer, if it has parts, such as a pixel of the picture.
 * @typedef {{x: number, y: number, w: number, h: number, act: (x: number, y: number) => void, spot?: (x: number, y: number) => {x: number, y: number, w: number, h: number}}} Hit
 */

/**
 * A picture as it stands: each pixel's color, or null where it isn't written yet.
 * @typedef {{width: number, height: number, at: (i: number) => number | null}} Picture
 */

const UNWRITTEN = "#263034";
/** A color most of the way down to the well's. @param {string} color  as #rrggbb */
function darker(color) {
  const a = parseInt(color.slice(1), 16), b = parseInt(THEME.well.slice(1), 16);
  return css([16, 8, 0].reduce((sum, n) => sum | (Math.round(((a >> n) & 255) * 0.45 + ((b >> n) & 255) * 0.55) << n), 0));
}
/** The thin lines between the pixels, on every screen the picture is on: the laptop's, the picture view's. */
const GRID = "#0c0c0c";
/** The corners and triangles the GPU has written (U13): thin and gray, so that neither the cube's colors nor the white of a selection is mistaken for them. */
const SHAPE = "#d3dcdd";

/**
 * What the earlier stages wrote, over the pixels: points and triangles, in picture pixels.
 * A point of one of two sorts has its color; a `wrong` one says by how much.
 * @typedef {{points: {at: [number, number], color?: number, wrong?: number}[], triangles: {corners: [number, number][], shown: boolean}[]}} Shapes
 */
/**
 * How wide to draw a picture that has this much room. Its pixels are whole pixels of the
 * screen, unless too much of the room would be left over.
 * @param {number} w @param {number} h @param {{width: number, height: number}} picture
 */
export function widthIn(w, h, { width, height }) {
  const dpr = devicePixelRatio || 1, p = Math.max(1, Math.min(w / width, h / height) * dpr), whole = Math.floor(p);
  return ((whole / p > 0.8 ? whole : p) * width) / dpr;
}

/**
 * The picture, with the learner's selection: an outline around the pixel, and the
 * triangle and its corners if one of them is chosen. Inside the picture a selection is
 * outlined, never tinted, since the picture has colors of its own.
 * @param {CanvasRenderingContext2D} g @param {number} x0 @param {number} y0 @param {number} size  how wide @param {Picture} picture
 * @param {{pixel?: number, triangle?: number[][], corner?: number, dim?: (i: number) => boolean}} [sel]
 *   `dim`: which pixels are darker than the others;
 *   `triangle`: its three corners on the picture, in pixels; `corner`: which of them is chosen
 * @param {Shapes} [shapes]  drawn between the pixels and the selection
 */
export function paintPicture(g, x0, y0, size, picture, sel = {}, shapes) {
  const { width, height } = picture, p = size / width, lines = p > 6;
  // the edges of the pixels fall on whole pixels of the screen, so every line between them is
  // the same: one pixel of the screen wide, in the grid's color
  const m = g.getTransform(), k = m.a || 1, dot = 1 / k;
  const edge = (/** @type {number} */ v, /** @type {number} */ off) => (Math.round(v * k + off) - off) / k;
  const xs = Array.from({ length: width + 1 }, (_, i) => edge(x0 + i * p, m.e)), ys = Array.from({ length: height + 1 }, (_, i) => edge(y0 + i * p, m.f));
  if (lines) { g.fillStyle = GRID; g.fillRect(xs[0], ys[0], xs[width] - xs[0], ys[height] - ys[0]); }
  for (let i = 0; i < width * height; i++) {
    const c = picture.at(i), col = i % width, row = Math.floor(i / width);
    const color = c === null ? UNWRITTEN : css(c);
    // a darker color, not a thinner one: pixels overlap a little, which would show as a mesh
    g.fillStyle = sel.dim?.(i) ? darker(color) : color;
    const x = xs[col] + (lines && col ? dot : 0), y = ys[row] + (lines && row ? dot : 0);
    g.fillRect(x, y, xs[col + 1] - x + (lines ? 0 : 0.4), ys[row + 1] - y + (lines ? 0 : 0.4));
  }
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
      g.fillStyle = on ? SELECTED : THEME.page; g.fill();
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
 * @param {CanvasRenderingContext2D} g @param {number} x0 @param {number} y0 @param {number} size  how wide it is drawn @param {{width: number, height: number}} picture  in pixels
 * @param {number} pixel  the selected one, -1 if none @param {boolean} small
 */
export function paintRulers(g, x0, y0, size, { width, height }, pixel, small) {
  const p = size / width, size1 = small ? 10 : 11, apart = small ? 2.5 : 1.7, col = pixel < 0 ? -1 : pixel % width, row = pixel < 0 ? -1 : Math.floor(pixel / width);
  const marks = (/** @type {number} */ count, /** @type {number} */ own) => [...Array.from({ length: Math.ceil(count / 8) }, (_, i) => i * 8), count - 1].filter((v, i, all) => v !== own && (i === all.length - 1 || (count - 1 - v) * p > size1 * apart) && (own < 0 || Math.abs(v - own) * p > size1 * apart));
  const across = (/** @type {number} */ v, on = false) => text(g, num(v), x0 + (v + 0.5) * p, y0 - (small ? 6 : 9), { size: size1, align: "center", weight: on ? 600 : 400, color: on ? "#fff" : THEME.text3 });
  const down = (/** @type {number} */ v, on = false) => text(g, num(v), x0 - 5, y0 + (v + 0.5) * p, { size: size1, align: "right", weight: on ? 600 : 400, color: on ? "#fff" : THEME.text3 });
  for (const v of marks(width, col)) across(v);
  for (const v of marks(height, row)) down(v);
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
  for (const { at: c, color, wrong } of shapes.points) {
    if (color !== undefined) {
      // a light ring, so that a point can be seen on the ground of its own color
      const r = Math.max(1.6, Math.min(6, p * 0.34));
      g.beginPath(); g.arc(...at(c), r + 1.6, 0, 7); g.fillStyle = SHAPE; g.fill();
      g.beginPath(); g.arc(...at(c), r + 0.7, 0, 7); g.fillStyle = THEME.well; g.fill();
      g.beginPath(); g.arc(...at(c), r, 0, 7); g.fillStyle = css(color); g.fill();
      continue;
    }
    if (wrong !== undefined) {
      // the larger the circle around a point, the more wrong the network is there
      g.lineWidth = 1.2;
      g.beginPath(); g.arc(...at(c), Math.max(1.6, Math.min(6, p * 0.34)) + 1.6 + Math.min(3, wrong) * p * 0.6, 0, 7); g.stroke();
      continue;
    }
    g.beginPath();
    g.arc(...at(c), Math.max(2, Math.min(4, p * 0.35)), 0, 7);
    g.fillStyle = THEME.page; g.fill();
    g.lineWidth = 1.5; g.stroke();
  }
  g.restore();
}

/**
 * A stand-in for the 3D laptop of v0.1.0: a flat screen, a flat body, and the chip with its
 * cores. The two places to go to have an amber edge, and their names are on the laptop
 * itself, so that they have the same room at every size.
 * @param {CanvasRenderingContext2D} g @param {number} w @param {number} h @param {Picture} picture
 * @param {{openPicture: () => void, openChip: () => void}} acts
 * @param {number[]} cores  what each core does now
 * @param {Shapes} [shapes]  the corners and triangles written so far, as on the picture view (P10)
 * @returns {Hit[]}
 */
export function paintLaptop(g, w, h, picture, acts, cores, shapes) {
  // as large as fits, and then a little smaller, so that the picture fills the screen to its edges
  const H = 384, WIDE = 360, room = Math.min((h - 24) / H, (w - 24) / 580, 2.2), s = widthIn(WIDE * room, Infinity, picture), k = s / WIDE, X = (/** @type {number} */ x) => w / 2 + x * k, Y = (/** @type {number} */ y) => (h - H * k) / 2 + y * k;
  const dpr = devicePixelRatio || 1, tall = (s * picture.height) / picture.width;
  const label = { size: Math.max(11, Math.min(15, 13 * k)), color: THEME.text2 };
  const metal = (/** @type {number} */ from, /** @type {number} */ to, /** @type {string} */ a, /** @type {string} */ b) => { const m = g.createLinearGradient(0, Y(from), 0, Y(to)); m.addColorStop(0, a); m.addColorStop(1, b); return m; };
  // the lid
  box(g, X(-196), Y(0), 392 * k, 276 * k, 14 * k, null, THEME.edge, 2);
  box(g, X(-196), Y(0), 392 * k, 276 * k, 14 * k, metal(0, 276, THEME.control, THEME.raised));
  box(g, X(-186), Y(12), 372 * k, tall + 12 * k, 5 * k, "#030606");
  const px = Math.round((X(0) - s / 2) * dpr) / dpr, py = Math.round(Y(18) * dpr) / dpr;
  paintPicture(g, px, py, s, picture, {}, shapes);
  box(g, px - 1.5, py - 1.5, s + 3, tall + 3, 3, null, AMBER, 1.5);
  // under the picture, or beside a laptop too small for it
  if (22 * k >= label.size + 2) text(g, t("laptop.shows"), X(0), Y(262), { ...label, align: "center", max: 360 * k });
  else text(g, t("laptop.shows"), X(196) + 10, Y(132), { ...label, max: w - X(196) - 16 });
  // the body
  g.beginPath(); g.moveTo(X(-196), Y(281)); g.lineTo(X(196), Y(281)); g.lineTo(X(276), Y(H)); g.lineTo(X(-276), Y(H)); g.closePath();
  g.fillStyle = metal(281, H, THEME.raised, THEME.control); g.fill(); g.strokeStyle = THEME.edge; g.lineWidth = 1; g.stroke();
  // the chip, which can be opened: its cores, as many as this GPU has
  const c = 78 * k, cx = X(0) - c / 2, cy = Y(293), n = cores.length, cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols), pitch = (c * 0.74) / cols, cell = pitch * 0.76;
  box(g, cx, cy, c, c, 8 * k, THEME.well, AMBER, 1.5);
  cores.forEach((state, i) => paintState(g, state, X(0) + ((i % cols) - cols / 2) * pitch + (pitch - cell) / 2, cy + c / 2 + (Math.floor(i / cols) - rows / 2) * pitch + (pitch - cell) / 2, cell, cell));
  text(g, t("laptop.makes"), cx + c + 12 * k, cy + c / 2, { ...label, max: Math.max(175 * k, k < 0.6 ? w - cx - c - 12 * k - 6 : 0) });
  return [{ x: X(-196), y: Y(0), w: 392 * k, h: 276 * k, act: acts.openPicture, spot: () => ({ x: px - 1.5, y: py - 1.5, w: s + 3, h: tall + 3 }) }, { x: cx, y: cy, w: c * 2.6, h: c, act: acts.openChip, spot: () => ({ x: cx, y: cy, w: c, h: c }) }];
}

/** A launch's place above the timeline, where selecting its name goes to its start. @typedef {{x: number, w: number, launch: number}} Label */

/**
 * Labels above the timeline: each launch's name, where it begins. A short launch's name
 * reaches over the next one's start, which then moves along.
 * @param {CanvasRenderingContext2D} g @param {number[]} starts  in pixels @param {string[]} names @param {number} w
 * @param {string} right  the text at the right end
 * @param {boolean} [pressable]  names in amber: selecting one goes to its start
 * @returns {Label[]}
 */
function labels(g, starts, names, w, right, pressable = false) {
  /** @type {Label[]} */ const out = [];
  let used = 0;
  const rightW = right ? Math.min(w / 3, measure(g, right) + 16) : 0;
  // a last stage that begins under the text at the right keeps its name, if it fits behind it
  const end = starts.length - 1, last = starts[end], tail = right && last > w - rightW && last + measure(g, names[end]) <= w && last - rightW > (starts[end - 1] ?? 0) + 60, edge = tail ? last - 10 : w;
  starts.forEach((s, i) => {
    const x = Math.max(s, used ? used + 10 : 0), max = (tail && i === end ? w : edge - rightW) - x;
    if (max < 24) return;
    const to = x + text(g, names[i], x, 6, { size: 12, color: pressable ? THEME.amberText : THEME.text3, max: i + 1 < starts.length ? Math.min(max, 130) : max });
    out.push({ x: x - 4, w: to - x + 8, launch: i });
    used = to;
  });
  if (right) text(g, right, edge, 6, { size: 12, color: THEME.text2, align: "right", max: rightW - 16 });
  return out;
}

/** @param {CanvasRenderingContext2D} g @param {string} s */
function measure(g, s) {
  g.font = font(12);
  return g.measureText(s).width;
}

/** The room of the names above the timeline, and of the moment's mark under them. */
const TOP = 19;

/**
 * The timeline while the GPU runs: only how long each launch of the last picture took.
 * @param {CanvasRenderingContext2D} g @param {number} w @param {number} h
 * @param {{cycles: number, launches: {cycles: number}[]}} frame @param {string[]} names  the launches'
 */
export function paintRunningTimeline(g, w, h, frame, names) {
  const top = TOP, scale = frame.cycles || 1;
  let at = 0;
  const starts = frame.launches.map((l) => { const x = (at / scale) * w; at += l.cycles; return x; });
  starts.forEach((x, i) => box(g, x + (i ? 1 : 0), top, (i + 1 < starts.length ? starts[i + 1] : w) - x - 1, h - top, 3, THEME.raised));
  labels(g, starts, names, w, "");
  // in the longest launch, which has the most room
  const ends = [...starts.slice(1), w], long = starts.reduce((best, x, i) => (ends[i] - x > ends[best] - starts[best] ? i : best), 0), from = starts[long] ?? 0, to = ends[long];
  if (h > 40) text(g, t("timeline.freezeFirst"), (from + to) / 2, (top + h) / 2, { color: THEME.text2, align: "center", max: to - from - 20 });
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
 * @param {number} [taken]  room at the right end that something else needs: on a phone, the clock
 * @returns {Label[]}
 */
export function paintFrozenTimeline(g, w, h, view, cores, cycle, thread, names, taken = 0) {
  const top = TOP, scale = view.end, X = (/** @type {number} */ c) => (c / scale) * w, rowH = (h - top) / cores;
  box(g, 0, top, w, h - top, 3, THEME.well);
  g.drawImage(overview(view, cores, Math.floor(w), Math.floor(h - top)), 0, top, Math.floor(w), Math.floor(h - top));
  const starts = view.launches.map((l) => X(l.start));
  const named = labels(g, starts, names, w - taken, w < 420 ? t("timeline.busyShort", { share: percent(view.busy) }) : t("timeline.busy", { share: percent(view.busy) }), true);
  g.fillStyle = "#fff";
  for (const x of starts.slice(1)) g.fillRect(Math.round(x), top, 1, h - top);
  if (thread && thread.begun >= 0 && thread.made >= 0) box(g, X(thread.begun), top + thread.core * rowH + 0.5, Math.max(4, X(thread.made) - X(thread.begun)), rowH - 1.5, 2, null, SELECTED, 1.5);
  paintNow(g, Math.max(1, Math.min(w - 1, X(cycle + 0.5))), top - 6, h, w);
  return named;
}

/**
 * The moment: a line, and a mark on top of it that stays inside the timeline.
 * @param {CanvasRenderingContext2D} g @param {number} x @param {number} y @param {number} h  the timeline's @param {number} w
 */
export function paintNow(g, x, y, h, w) {
  g.fillStyle = "rgba(8, 16, 18, .75)"; g.fillRect(x - 2, y, 4, h - y);
  g.fillStyle = AMBER; g.fillRect(x - 1, y, 2, h - y);
  box(g, Math.max(0, Math.min(w - 10, x - 5)), y, 10, 5, 2, AMBER);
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
  text(g, t("closeup.core", { n: core + 1 }), 0, top + rowH / 2, { size: 12, weight: 600, color: THEME.text, max: label - 6 });
  for (let k = 0; k < warps; k++) text(g, t("closeup.warp", { n: k + 1 }), 0, top + (k + 1.5) * rowH, { size: 12, color: k === warp ? "#fff" : THEME.text2, weight: k === warp ? 600 : 400, max: label - 6 });
  for (let i = 0; i < count && from + i < view.end; i++) {
    const c = from + i, x = x0 + i * cell, states = view.trace.statesAt(c);
    if (c % 10 === 0 && i < count - 2) text(g, num(c), x, 6, { size: 11, color: THEME.text3 });
    paintState(g, view.coreState(c, core), x, top + (rowH - size) / 2, size, size);
    for (let k = 0; k < warps; k++) paintState(g, states[core * warps + k], x, top + (k + 1) * rowH + (rowH - size) / 2, size, size);
  }
  if (warp >= 0) box(g, label - 4, top + (warp + 1) * rowH, w - label + 4, rowH, 3, null, THEME.edge, 1);
  const x = x0 + (cycle - from) * cell;
  box(g, x - 1.5, top - 2, size + 3, h - top + 2, 3, null, AMBER, 2);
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
  else if (what === "warp") { box(g, 1, y - 7.5, 94, 15, 7, THEME.control); for (let i = 0; i < 8; i++) paintState(g, STATE.issued, 4 + i * 11.5, y - 3.75, 7.5, 7.5); }
  else if (what === "selected") { paintState(g, STATE.memory, 36, y - 12, 24, 24); box(g, 34, y - 14, 28, 28, 7, null, SELECTED, 2); }
  else if (what === "shapes") {
    g.fillStyle = "#101820"; g.fillRect(0, 0, w, h);
    paintShapes(g, 0, 0, 1, { triangles: [{ corners: [[10, 36], [40, 8], [52, 38]], shown: true }, { corners: [[52, 38], [40, 8], [86, 14]], shown: false }], points: [[10, 36], [40, 8], [52, 38], [86, 14]].map((at) => ({ at: /** @type {[number, number]} */ (at) })) });
  }
  else if (what === "sorts" || what === "wrong") {
    g.fillStyle = "#101820"; g.fillRect(0, 0, w, h);
    const at = [[16, 26], [48, 18], [80, 28]].map((c, i) => ({ at: /** @type {[number, number]} */ (c.map((v) => v / 10)), color: (HUES[i % 2][0] << 16) | (HUES[i % 2][1] << 8) | HUES[i % 2][2] }));
    paintShapes(g, 0, 0, 10, { triangles: [], points: what === "sorts" ? at : [...at, ...at.map((p, i) => ({ at: p.at, wrong: [0.3, 1, 2][i] }))] });
  }
  else if (what === "now") { for (let i = 0; i < 12; i++) paintState(g, i < 5 ? STATE.memory : i % 3 ? STATE.result : STATE.issued, 6 + i * 7, y - 9, 6, 18); g.strokeStyle = AMBER; g.lineWidth = 2; g.strokeRect(6 + 5 * 7 - 1.5, y - 12, 9, 24); }
  else { const s = Number(what); paintState(g, s, 4, y - 12, 24, 24); paintState(g, s, 38, y - 6, 12, 12); for (let i = 0; i < 5; i++) paintState(g, s, 60 + i * 7, y - 9, 6, 18); }
}
