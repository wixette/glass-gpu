// The neural network as the page draws it, beside the picture and never on it (U26, U30):
// lines for its weights, a small picture of the whole plane for each neuron, and the curve
// of its error. All of it is worked out here, from the weights that the GPU has in its memory.
import { dec, t, tn } from "../l10n/l10n.js";
import { HUES, SIZES, START, forward, neuronMaps, pointOf, pushes, weightsOf } from "../workloads/mlp.js";
import { box, css, text } from "./paint.js";
import { THEME } from "./theme.js";

/** The two kinds' colors, for the canvas: pink and green. */
export const KIND = HUES.map(([r, g, b]) => css((r << 16) | (g << 8) | b));

/** How many points each neuron's small picture is worked out at. */
const ACROSS = 24, DOWN = 15;
/** Where each layer's neurons begin among all of them. */
const FIRST = SIZES.map((_, l) => SIZES.slice(0, l).reduce((a, b) => a + b, 0));
/** The small pictures of the network drawn last. @type {{key: string, sheet: HTMLCanvasElement} | null} */
let kept = null;

/** The neurons' small pictures, one under the other. @param {number[]} w @param {{width: number, height: number}} size  the picture's */
function sheetOf(w, size) {
  const key = w.join();
  if (kept?.key === key) return kept.sheet;
  const sheet = kept?.sheet ?? document.createElement("canvas"), maps = neuronMaps(w, size, ACROSS, DOWN), last = SIZES.length - 1;
  sheet.width = ACROSS;
  sheet.height = DOWN * maps.length;
  const g = /** @type {CanvasRenderingContext2D} */ (sheet.getContext("2d")), image = g.createImageData(ACROSS, DOWN * maps.length);
  const low = [9, 18, 20], high = [233, 241, 241];
  SIZES.forEach((count, l) => {
    const mine = maps.slice(FIRST[l], FIRST[l] + count);
    // one scale for a whole layer, so that its neurons can be compared
    const most = Math.max(1e-6, ...mine.map((m) => m.reduce((a, b) => Math.max(a, Math.abs(b)), 0)));
    mine.forEach((m, j) => {
      const to = l === last ? HUES[j] : high;
      m.forEach((v, i) => {
        // an input goes from its smallest value to its largest; an answer is sure of itself from 1 on
        const k = l === 0 ? (v / most + 1) / 2 : l === last ? Math.max(0, Math.min(1, v)) : Math.sqrt(v / most);
        const at = ((FIRST[l] + j) * ACROSS * DOWN + i) * 4;
        for (let c = 0; c < 3; c++) image.data[at + c] = low[c] + (to[c] - low[c]) * k;
        image.data[at + 3] = 255;
      });
    });
  });
  g.putImageData(image, 0, 0);
  kept = { key, sheet };
  return sheet;
}

/**
 * The network, from its two inputs at the left to its two outputs at the right. A line is a
 * weight, as wide as the weight is large. With a pixel selected, its color says which way it
 * pushes that pixel's answer; it is gray and faint if nothing goes through it. A neuron's
 * picture is bright where its value is large; those that say something about the pixel have
 * a bright edge.
 * @param {CanvasRenderingContext2D} g @param {number} w @param {number} h
 * @param {Int32Array} words  the weights @param {number} pixel  -1 if none is selected @param {{width: number, height: number}} size  the picture's
 */
export function paintNetwork(g, w, h, words, pixel, size) {
  const weights = weightsOf(words), sheet = sheetOf(weights, size), last = SIZES.length - 1;
  const gap = Math.max(1.5, Math.min(6, h * 0.022)), tall = Math.min((h - 2 - 7 * gap) / 8, (w * 0.14) / 1.6), pitch = Math.min(tall * 1.55, (h - 2 - tall) / 7);
  /** Inputs and outputs are few, and drawn larger. @param {number} l */
  const highOf = (l) => (l === 0 || l === last ? tall * 1.6 : tall);
  const wide = SIZES.map((_, l) => highOf(l) * 1.6), space = (w - 2 - wide.reduce((a, b) => a + b, 0)) / last;
  const left = wide.map((_, l) => 1 + wide.slice(0, l).reduce((a, b) => a + b, 0) + l * space);
  /** The middle of a neuron. @param {number} l @param {number} j */
  const middle = (l, j) => h / 2 + (j - (SIZES[l] - 1) / 2) * (SIZES[l] === 2 ? pitch * 3.2 : pitch);
  const point = pixel < 0 ? null : pointOf(pixel, size), push = point && pushes(weights, point), values = point && forward(weights, point);

  /** @type {{l: number, i: number, j: number, size: number, way: number}[]} */ const lines = [];
  for (let l = 0; l < last; l++) for (let j = 0; j < SIZES[l + 1]; j++) for (let i = 0; i < SIZES[l]; i++) {
    const k = START[l] + j * (SIZES[l] + 1) + 1 + i;
    lines.push({ l, i, j, size: Math.abs(weights[k]), way: push ? Math.sign(push[k]) : 0 });
  }
  // the thin and the gray ones first, so that the others lie on top of them
  lines.sort((a, b) => Math.abs(a.way) - Math.abs(b.way) || a.size - b.size);
  const scale = Math.min(1.15, Math.max(0.6, h / 170));
  for (const { l, i, j, size: s, way } of lines) {
    const x0 = left[l] + wide[l], x1 = left[l + 1], y0 = middle(l, i), y1 = middle(l + 1, j), bend = (x1 - x0) * 0.45;
    g.beginPath();
    g.moveTo(x0, y0);
    g.bezierCurveTo(x0 + bend, y0, x1 - bend, y1, x1, y1);
    g.lineWidth = Math.max(0.4, Math.min(4, s * 2.2)) * scale;
    g.globalAlpha = way ? 0.95 : point ? 0.22 : 0.2 + 0.6 * Math.min(1, s / 1.4);
    g.strokeStyle = way ? KIND[way > 0 ? 1 : 0] : THEME.text2;
    g.stroke();
  }
  g.globalAlpha = 1;
  g.imageSmoothingEnabled = true;
  SIZES.forEach((count, l) => {
    for (let j = 0; j < count; j++) {
      const high = highOf(l), x = left[l], y = middle(l, j) - high / 2, r = Math.min(3, high / 5);
      const on = values && (l === 0 || values[l][j] > 0);
      g.save();
      g.beginPath();
      g.roundRect(x, y, wide[l], high, r);
      g.clip();
      g.drawImage(sheet, 0, (FIRST[l] + j) * DOWN + 0.5, ACROSS, DOWN - 1, x, y, wide[l], high);
      g.restore();
      box(g, x, y, wide[l], high, r, null, on ? "#fff" : THEME.edge, on && high >= 10 ? 1.5 : 1);
      // the pixel's place, on every small picture that has room for it
      if (pixel >= 0 && high >= 13) {
        const px = x + (((pixel % size.width) + 0.5) / size.width) * wide[l], py = y + ((Math.floor(pixel / size.width) + 0.5) / size.height) * high;
        g.beginPath(); g.arc(px, py, 2.2, 0, 7);
        g.fillStyle = "#000"; g.fill();
        g.beginPath(); g.arc(px, py, 1.3, 0, 7);
        g.fillStyle = "#fff"; g.fill();
      }
    }
  });
}

/** The room above the curve, as above the timeline. */
const TOP = 19;

/**
 * The error after each step so far, where the timeline is once the GPU is frozen.
 * @param {CanvasRenderingContext2D} g @param {number} w @param {number} h
 * @param {ArrayLike<number>} curve  the error after 0, 1, 2 … steps; NaN where it isn't known
 * @param {{step: number, error: number, right: number, all: number}} now @param {number} taken  room at the top right that something else needs
 */
export function paintCurve(g, w, h, curve, now, taken) {
  const steps = curve.length - 1, X = (/** @type {number} */ n) => 4 + (n / steps) * (w - 9), Y = (/** @type {number} */ v) => h - 3 - Math.min(1, v / 1.15) * (h - TOP - 6);
  box(g, 0, TOP, w, h - TOP, 3, THEME.well);
  const roomy = h - TOP >= 34;
  for (let n = 100; n < steps; n += 100) {
    g.fillStyle = THEME.line;
    g.fillRect(Math.round(X(n)), TOP, 1, h - TOP);
    if (roomy) text(g, t("learn.steps", { n }), X(n) + 5, TOP + 9, { size: 11, color: THEME.text3, max: X(100) - X(0) - 10 });
  }
  const said = { error: dec(now.error, 2), right: now.right, all: now.all };
  text(g, w - taken < 420 ? t("learn.nowShort", said) : tn("learn.now", now.step, said), 0, 6, { size: 12, color: THEME.text2, max: w - taken });
  g.beginPath();
  let open = false;
  for (let n = 0; n <= now.step; n++) {
    if (Number.isNaN(curve[n])) { open = false; continue; }
    if (open) g.lineTo(X(n), Y(curve[n])); else g.moveTo(X(n), Y(curve[n]));
    open = true;
  }
  g.strokeStyle = THEME.text; g.lineWidth = 2; g.lineJoin = "round"; g.stroke();
  g.beginPath(); g.arc(X(now.step), Y(now.error), 3.5, 0, 7);
  g.fillStyle = THEME.amber; g.fill();
}
