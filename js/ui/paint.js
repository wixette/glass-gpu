// Drawing on canvases: the one look of every state, at every size (docs/ui-design.md,
// Visual language), and text that never leaves the room it is given.
import { STATE } from "../gpu/machine.js";
import { THEME } from "./theme.js";

/** The machine's colors: teal computes, blue is memory. Bright works, dark waits, an outline is held back. */
export const LOOK = {
  [STATE.empty]: "#121e21",
  [STATE.issued]: "#78f3cf",
  [STATE.ready]: "#a7b5b3",
  [STATE.memory]: "#1c6ed0",
  [STATE.result]: "#2b9c7d",
  [STATE.full]: "#9690fb",
  [STATE.branch]: "#2b9c7d",
};
/** Requests: round dots. */
export const REQUEST = "#5b9df0";
/** The page's own color: where to act, and the moment on the timeline (U19). */
export const AMBER = THEME.amber;
/** A lane whose thread sits out: a gray of no color, so that it is never taken for a state. */
export const IDLE = "#565c5e";
/** The outline of a lane without a thread. */
export const LANE = "#35474c";
/** The learner's selection, in every view. */
export const SELECTED = "#fff";

export const FONT = '"Roboto Flex", system-ui, sans-serif';
/** For instructions: the same faces as --code in css/style.css. */
export const CODE = 'ui-monospace, "SF Mono", "Cascadia Mono", Menlo, Consolas, "Roboto Mono", monospace';

/**
 * A canvas, sized for the screen's pixels and cleared. Null if it has no room.
 * @param {HTMLCanvasElement} c
 * @returns {{g: CanvasRenderingContext2D, w: number, h: number} | null}
 */
export function surface(c) {
  const w = c.clientWidth, h = c.clientHeight, k = devicePixelRatio || 1;
  if (w < 8 || h < 8) return null;
  if (c.width !== Math.round(w * k) || c.height !== Math.round(h * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); }
  const g = /** @type {CanvasRenderingContext2D} */ (c.getContext("2d"));
  g.setTransform(k, 0, 0, k, 0, 0);
  g.clearRect(0, 0, w, h);
  g.textBaseline = "middle";
  return { g, w, h };
}

/** @param {number} size @param {number} [weight] @param {string} [face] */
export const font = (size, weight = 400, face = FONT) => `${weight} ${size}px ${face}`;

/**
 * Text that shrinks to "…" rather than leave its room. Returns its width.
 * @param {CanvasRenderingContext2D} g @param {string} s @param {number} x @param {number} y
 * @param {{size?: number, color?: string, align?: CanvasTextAlign, weight?: number, max?: number, face?: string}} [o]
 */
export function text(g, s, x, y, { size = 13, color = THEME.text, align = "left", weight = 400, max = 1e4, face = FONT } = {}) {
  g.font = font(size, weight, face);
  g.fillStyle = color;
  g.textAlign = align;
  let out = s;
  if (g.measureText(out).width > max) {
    while (out.length > 1 && g.measureText(out + "…").width > max) out = out.slice(0, -1);
    out += "…";
  }
  if (max > 8) g.fillText(out, x, y);
  return g.measureText(out).width;
}

/**
 * A rounded box, filled, outlined, or both.
 * @param {CanvasRenderingContext2D} g @param {number} x @param {number} y @param {number} w @param {number} h @param {number} r
 * @param {string | CanvasGradient | null} fill @param {string | null} [stroke] @param {number} [lw]
 */
export function box(g, x, y, w, h, r, fill, stroke = null, lw = 1) {
  if (w <= 0 || h <= 0) return;
  g.beginPath();
  g.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}

/** A request: a round dot. @param {CanvasRenderingContext2D} g @param {number} x @param {number} y @param {number} r @param {boolean} [full] */
export function paintRequest(g, x, y, r, full = true) {
  g.beginPath();
  g.arc(x, y, Math.max(1, r), 0, 7);
  if (full) { g.fillStyle = REQUEST; g.fill(); } else { g.strokeStyle = REQUEST; g.lineWidth = 1.5; g.stroke(); }
}

/**
 * The one way to draw a state: a thread (a square) or a moment on the timeline (a narrow
 * bar). Below about 5 px, outlines become filled, and dots are left out.
 * @param {CanvasRenderingContext2D} g @param {number} state @param {number} x @param {number} y @param {number} w @param {number} h
 */
export function paintState(g, state, x, y, w, h) {
  const square = w === h, r = square ? Math.min(5, w / 4) : 1, m = Math.min(w, h);
  if (state === STATE.empty) { if (m >= 5 && square) box(g, x + 0.5, y + 0.5, w - 1, h - 1, r, null, LANE); return; }
  const hollow = (state === STATE.ready || state === STATE.full) && m >= 5;
  if (hollow) { const lw = m >= 12 ? 2 : 1.4; box(g, x + lw / 2, y + lw / 2, w - lw, h - lw, r, null, LOOK[state], lw); }
  else {
    // light is work: a running thread shines a little on what is around it
    if (state === STATE.issued && square && m >= 9) box(g, x - 2, y - 2, w + 4, h + 4, r + 2, "rgba(120, 243, 207, .2)");
    box(g, x, y, w, h, r, LOOK[state]);
  }
  if (square && w >= 11 && (state === STATE.memory || state === STATE.full)) paintRequest(g, x + w / 2, y + h / 2, w / 5, state === STATE.memory);
}

/** A color of the page, as three numbers. @type {Map<string, number[]>} */ const parts = new Map();
/** @param {string} color  as #rrggbb @returns {number[]} */
function rgb(color) {
  let c = parts.get(color);
  if (!c) parts.set(color, c = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)));
  return c;
}
/**
 * A lane on its way from one state to the next (U46), as numbers that can be mixed: what it is
 * filled with, its edge, and how much of a request's dot it has.
 * @param {number} state @param {boolean} idle  its thread sits out @param {string} ground  what it lies on @param {number} size
 */
export function laneLook(state, idle, ground, size) {
  if (idle) return [...rgb(IDLE), ...rgb(IDLE), 0];
  if (state === STATE.empty) return [...rgb(ground), ...rgb(LANE), 0];
  if (size >= 5 && (state === STATE.ready || state === STATE.full)) return [...rgb(ground), ...rgb(LOOK[state]), 0];
  return [...rgb(LOOK[state]), ...rgb(LOOK[state]), state === STATE.memory ? 1 : 0];
}
/** Draws it. @param {CanvasRenderingContext2D} g @param {number[]} look @param {number} x @param {number} y @param {number} size */
export function paintLane(g, look, x, y, size) {
  const color = (/** @type {number} */ i) => `rgb(${Math.round(look[i])}, ${Math.round(look[i + 1])}, ${Math.round(look[i + 2])})`, r = Math.min(5, size / 4), lw = size >= 12 ? 2 : 1.4;
  if (size < 5) { box(g, x, y, size, size, 1, color(0)); return; }
  box(g, x, y, size, size, r, color(0));
  box(g, x + lw / 2, y + lw / 2, size - lw, size - lw, r, null, color(3), lw);
  if (size >= 11 && look[6] > 0.02) { g.globalAlpha = look[6]; paintRequest(g, x + size / 2, y + size / 2, size / 5); g.globalAlpha = 1; }
}

/** A color of the picture, 0xRRGGBB, for the canvas. @param {number} rgb */
export const css = (rgb) => "#" + (rgb & 0xffffff).toString(16).padStart(6, "0");
