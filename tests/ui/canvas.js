// A canvas for tests, which writes down what is painted, with the transform worked in: every
// filled and outlined shape as its corners, every text with its place. No pixels.

/** @typedef {[number, number]} P2 */
/** @typedef {{kind: "fill" | "stroke", color: string, points: P2[], alpha: number, wide: number, dashed: boolean}} Shape */
/** @typedef {{says: string, x: number, y: number, w: number, align: string, color: string, weight: number}} Text */

/** The box around some points. @param {P2[]} points */
export function boxOf(points) {
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]), x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** @param {{scale?: number, x?: number, y?: number}} [o]  the transform to begin with */
export function canvas({ scale = 1, x = 0, y = 0 } = {}) {
  /** @type {Shape[]} */ const shapes = [];
  /** @type {Text[]} */ const texts = [];
  /** @type {any[][]} */ const images = [];
  let m = [scale, 0, 0, scale, x, y], dash = /** @type {number[]} */ ([]);
  /** @type {P2[]} */ let path = [];
  /** @type {any[]} */ const kept = [];
  const at = (/** @type {number} */ px, /** @type {number} */ py) => /** @type {P2} */ ([m[0] * px + m[2] * py + m[4], m[1] * px + m[3] * py + m[5]]);
  const rect = (/** @type {number} */ px, /** @type {number} */ py, /** @type {number} */ w, /** @type {number} */ h) => [at(px, py), at(px + w, py), at(px + w, py + h), at(px, py + h)];
  const add = (/** @type {"fill" | "stroke"} */ kind, /** @type {P2[]} */ points) => { if (points.length) shapes.push({ kind, color: String(kind === "fill" ? g.fillStyle : g.strokeStyle), points, alpha: g.globalAlpha, wide: g.lineWidth, dashed: dash.length > 0 }); };
  const size = () => Number(/([\d.]+)px/.exec(g.font)?.[1] ?? 10);
  /** @type {any} */ const g = {
    font: "10px x", fillStyle: "#000", strokeStyle: "#000", lineWidth: 1, globalAlpha: 1, textAlign: "left", textBaseline: "middle", lineJoin: "miter",
    save() { kept.push([[...m], g.globalAlpha, dash]); }, restore() { [m, g.globalAlpha, dash] = kept.pop(); },
    getTransform: () => ({ a: m[0], b: m[1], c: m[2], d: m[3], e: m[4], f: m[5] }),
    setTransform(/** @type {number[]} */ ...to) { m = to; },
    transform(/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ c, /** @type {number} */ d, /** @type {number} */ e, /** @type {number} */ f) { m = [m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * d, m[1] * c + m[3] * d, ...at(e, f)]; },
    scale(/** @type {number} */ a, /** @type {number} */ d) { g.transform(a, 0, 0, d, 0, 0); }, translate(/** @type {number} */ e, /** @type {number} */ f) { g.transform(1, 0, 0, 1, e, f); },
    setLineDash(/** @type {number[]} */ to) { dash = to; },
    beginPath() { path = []; }, closePath() {},
    moveTo(/** @type {number} */ px, /** @type {number} */ py) { path.push(at(px, py)); }, lineTo(/** @type {number} */ px, /** @type {number} */ py) { path.push(at(px, py)); },
    quadraticCurveTo(/** @type {number} */ _x, /** @type {number} */ _y, /** @type {number} */ px, /** @type {number} */ py) { path.push(at(px, py)); },
    bezierCurveTo(/** @type {number[]} */ ...c) { path.push(at(c[4], c[5])); },
    roundRect(/** @type {number} */ px, /** @type {number} */ py, /** @type {number} */ w, /** @type {number} */ h) { path.push(...rect(px, py, w, h)); }, rect(/** @type {number} */ px, /** @type {number} */ py, /** @type {number} */ w, /** @type {number} */ h) { path.push(...rect(px, py, w, h)); },
    arc(/** @type {number} */ px, /** @type {number} */ py, /** @type {number} */ r) { path.push(...rect(px - r, py - r, 2 * r, 2 * r)); },
    fill(/** @type {any} */ other) { if (!other) add("fill", path.slice()); }, stroke() { add("stroke", path.slice()); },
    fillRect(/** @type {number} */ px, /** @type {number} */ py, /** @type {number} */ w, /** @type {number} */ h) { add("fill", rect(px, py, w, h)); }, strokeRect(/** @type {number} */ px, /** @type {number} */ py, /** @type {number} */ w, /** @type {number} */ h) { add("stroke", rect(px, py, w, h)); },
    clearRect() {}, clip() {},
    createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }),
    measureText: (/** @type {string} */ s) => ({ width: s.length * size() * 0.56 }),
    fillText(/** @type {string} */ says, /** @type {number} */ px, /** @type {number} */ py) {
      const w = says.length * size() * 0.56, [ax, ay] = at(px, py);
      texts.push({ says, x: g.textAlign === "right" ? ax - w * m[0] : g.textAlign === "center" ? ax - (w * m[0]) / 2 : ax, y: ay, w: w * m[0], align: g.textAlign, color: String(g.fillStyle), weight: Number(/^\d+/.exec(g.font)?.[0] ?? 400) });
    },
    drawImage(/** @type {any[]} */ ...a) { images.push(a); },
  };
  return { g: /** @type {CanvasRenderingContext2D} */ (g), shapes, texts, images };
}

/** What a page has and a test hasn't: how dense the screen is, and new canvases. Each of these keeps what was painted on it. */
export function page() {
  Object.assign(globalThis, {
    devicePixelRatio: 1,
    Path2D: class {}, // the letters of the logo, which aren't written down
    document: { createElement() { const c = canvas(); return { width: 0, height: 0, getContext: () => c.g, ...c }; } },
  });
}
