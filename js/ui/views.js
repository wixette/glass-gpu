// What the stage and the player draw: the laptop (flat for now), the picture with its
// selection, and the timeline (docs/ui-design.md, Part 3). Everything comes from the
// simulation: a frame's result while the GPU runs, the recording once it is frozen.
import { STATE } from "../gpu/machine.js";
import { percent, t } from "../l10n/l10n.js";
import { LOOK, ORANGE, SELECTED, box, css, paintState, text } from "./paint.js";

/** @typedef {import("./frozen.js").FrozenCube} FrozenCube */
/** @typedef {import("./frozen.js").Thread} Thread */
/** A place on a canvas that does something when selected. @typedef {{x: number, y: number, w: number, h: number, act: (x: number, y: number) => void}} Hit */

/**
 * A picture as it stands: each pixel's color, or null where it isn't written yet.
 * @typedef {{width: number, at: (i: number) => number | null}} Picture
 */

const UNWRITTEN = "#2c2c2c";

/**
 * The picture, with the learner's selection: an outline around the pixel, and the
 * triangle and its corners if one of them is chosen. Inside the picture a selection is
 * outlined, never tinted, since the picture has colors of its own.
 * @param {CanvasRenderingContext2D} g @param {number} x0 @param {number} y0 @param {number} size @param {Picture} picture
 * @param {{pixel?: number, triangle?: number[][], corner?: number, dim?: (i: number) => boolean}} [sel]
 *   `triangle`: its three corners on the picture, in pixels; `corner`: which of them is chosen
 */
export function paintPicture(g, x0, y0, size, picture, sel = {}) {
  const { width } = picture, p = size / width, gap = p > 6 ? 0.6 : 0;
  for (let i = 0; i < width * width; i++) {
    const c = picture.at(i);
    g.fillStyle = c === null ? UNWRITTEN : css(c);
    g.globalAlpha = sel.dim?.(i) ? 0.45 : 1;
    g.fillRect(x0 + (i % width) * p, y0 + Math.floor(i / width) * p, p - gap + (gap ? 0 : 0.4), p - gap + (gap ? 0 : 0.4));
  }
  g.globalAlpha = 1;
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

/**
 * A stand-in for the 3D laptop of v0.1.0: a flat screen, a flat body and the chip.
 * @param {CanvasRenderingContext2D} g @param {number} w @param {number} h @param {Picture} picture
 * @param {{openPicture: () => void}} acts
 * @returns {Hit[]}
 */
export function paintLaptop(g, w, h, picture, acts) {
  const k = Math.min((h - 24) / 400, (w - 24) / 560), X = (/** @type {number} */ x) => w / 2 + x * k, Y = (/** @type {number} */ y) => (h - 400 * k) / 2 + y * k, s = 226 * k;
  box(g, X(-190), Y(0), 380 * k, 262 * k, 14 * k, "#2e2e2e", "#555");
  box(g, X(-178), Y(12), 356 * k, 238 * k, 4, "#0c0c0c");
  paintPicture(g, X(0) - s / 2, Y(18), s, picture);
  g.strokeStyle = ORANGE; g.lineWidth = 2; g.strokeRect(X(0) - s / 2 - 2, Y(18) - 2, s + 4, s + 4);
  g.beginPath(); g.moveTo(X(-190), Y(270)); g.lineTo(X(190), Y(270)); g.lineTo(X(270), Y(400)); g.lineTo(X(-270), Y(400)); g.closePath();
  g.fillStyle = "#333"; g.fill(); g.strokeStyle = "#555"; g.lineWidth = 1; g.stroke();
  // the chip: it can't be opened yet, so it isn't orange
  const c = 92 * k;
  g.strokeStyle = "#8a8a8a"; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(X(0), Y(289)); g.lineTo(X(0), Y(250)); g.stroke(); g.setLineDash([]);
  box(g, X(0) - c / 2, Y(289), c, c, 6, "#1b1b1b", "#8a8a8a", 1.5);
  text(g, "GPU", X(0), Y(289) + c / 2, { size: Math.max(10, 18 * k), align: "center", weight: 600, color: "#c4c4c4" });
  if (w >= 480) {
    text(g, t("laptop.shows"), X(206), Y(100), { color: "#c4c4c4", max: w - X(206) - 8 });
    text(g, t("laptop.makes"), X(66), Y(322), { color: "#c4c4c4", max: w - X(66) - 8 });
    text(g, t("laptop.later"), X(66), Y(342), { size: 12, color: "#8c8c8c", max: w - X(66) - 8 });
  }
  return [{ x: X(-190), y: Y(0), w: 380 * k, h: 262 * k, act: acts.openPicture }];
}

/** The launches' names, as the timeline labels them. @param {number} i */
const launchName = (i) => t(["launch.corners", "launch.triangles", "launch.pixels"][i] ?? "launch.other");

/**
 * Labels above the timeline: where each launch begins. The two short ones share a label.
 * @param {CanvasRenderingContext2D} g @param {number[]} starts  in pixels @param {number} w @param {string} right  the text at the right end
 */
function labels(g, starts, w, right) {
  // the first two launches are short: their label may reach over the third's start
  const used = text(g, t("timeline.cornersTriangles"), 0, 6, { size: 12, color: "#a8a8a8", max: Math.min(190, w / 3) });
  const px = Math.max(starts[2] + 6, used + 14);
  const pw = text(g, launchName(2), px, 6, { size: 12, color: "#a8a8a8", max: w - px });
  text(g, right, w, 6, { size: 12, color: "#d0d0d0", align: "right", max: w - px - pw - 16 });
}

/**
 * The timeline while the GPU runs: only how long each launch of the last picture took.
 * @param {CanvasRenderingContext2D} g @param {number} w @param {number} h
 * @param {{cycles: number, launches: {cycles: number}[]}} frame
 */
export function paintRunningTimeline(g, w, h, frame) {
  const top = 16, scale = frame.cycles || 1;
  let at = 0;
  const starts = frame.launches.map((l) => { const x = (at / scale) * w; at += l.cycles; return x; });
  g.fillStyle = "#3a3a3a";
  starts.forEach((x, i) => g.fillRect(x + (i ? 1 : 0), top, (i + 1 < starts.length ? starts[i + 1] : w) - x - 1, h - top));
  labels(g, starts, w, "");
  if (h > 40) text(g, t("timeline.freezeFirst"), (starts[2] + w) / 2, (top + h) / 2, { color: "#c4c4c4", align: "center", max: w - starts[2] - 20 });
}

/** The order in which a column of many cycles is filled, from the bottom. */
const STACK = [STATE.issued, STATE.ready, STATE.full, STATE.result, STATE.branch, STATE.memory, STATE.empty];
/** @type {WeakMap<FrozenCube, Map<string, HTMLCanvasElement>>} */
const overviews = new WeakMap();

/**
 * One row for each core. Each column stands for some cycles; its bright part grows from the
 * bottom, as much as the core worked in them (U11). Drawn once for each size.
 * @param {FrozenCube} view @param {number} cores @param {number} w @param {number} h
 */
function overview(view, cores, w, h) {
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
 * @param {FrozenCube} view @param {number} cores @param {number} cycle @param {Thread | null} thread
 */
export function paintFrozenTimeline(g, w, h, view, cores, cycle, thread) {
  const top = 16, scale = view.end, X = (/** @type {number} */ c) => (c / scale) * w, rowH = (h - top) / cores;
  g.drawImage(overview(view, cores, Math.floor(w), Math.floor(h - top)), 0, top, Math.floor(w), Math.floor(h - top));
  const starts = view.launches.map((l) => X(l.start));
  labels(g, starts, w, w < 420 ? t("timeline.busyShort", { share: percent(view.busy) }) : t("timeline.busy", { share: percent(view.busy) }));
  g.fillStyle = "#fff";
  for (const x of starts.slice(1)) g.fillRect(x, top, 1, h - top);
  if (thread && thread.begun >= 0 && thread.made >= 0) box(g, X(thread.begun), top + thread.core * rowH + 0.5, Math.max(4, X(thread.made) - X(thread.begun)), rowH - 1.5, 2, null, SELECTED, 1.5);
  const x = X(cycle + 0.5);
  g.fillStyle = ORANGE;
  g.fillRect(x - 1, top - 2, 2, h - top + 2);
  g.beginPath(); g.moveTo(x - 5, top - 7); g.lineTo(x + 5, top - 7); g.lineTo(x, top); g.fill();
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
  else if (what === "now") { for (let i = 0; i < 12; i++) paintState(g, i < 5 ? STATE.memory : i % 3 ? STATE.result : STATE.issued, 6 + i * 7, y - 9, 6, 18); g.strokeStyle = ORANGE; g.lineWidth = 2; g.strokeRect(6 + 5 * 7 - 1.5, y - 12, 9, 24); }
  else { const s = Number(what); paintState(g, s, 4, y - 12, 24, 24); paintState(g, s, 38, y - 6, 12, 12); for (let i = 0; i < 5; i++) paintState(g, s, 60 + i * 7, y - 9, 6, 18); }
}
