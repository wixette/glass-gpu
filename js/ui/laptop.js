// The laptop on the page, the outermost level (U2, U47), and the way from it to the picture and
// the chip. js/scene draws it with three.js; here are the names and the outlines over it, and
// what can be selected. Until three.js is there, and where the browser has no WebGL, a simpler
// drawing of a few dozen flat faces has its place: the same laptop, seen from the same side.
import { STATE } from "../gpu/machine.js";
import { t } from "../l10n/l10n.js";
import { BODY, CHIP, LEAN, LID, SCREEN, cameraOf, onChip, onLid, onScreen, outline, restPose, seesChip, seesScreen } from "../scene/pose.js";
import { AMBER, LOOK, box, css, font, text } from "./paint.js";
import { THEME } from "./theme.js";
import { GRID, UNWRITTEN, paintShapes } from "./views.js";

/** @typedef {import("../scene/pose.js").P3} P3 */
/** @typedef {import("../scene/pose.js").P2} P2 */
/** @typedef {import("../scene/pose.js").Pose} Pose */
/** @typedef {import("../scene/pose.js").Camera} Camera */
/** @typedef {import("./views.js").Picture} Picture */
/** @typedef {import("./views.js").Hit} Hit */

/** @param {P3} a @param {P3} b @returns {P3} */
const plus = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** @param {P3} a @param {P3} b @returns {P3} */
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** @param {P3} a @param {P3} b */
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** @param {P3} a @param {P3} b @returns {P3} */
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** @param {P3} a @returns {P3} */
function unit(a) { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; }

// ---- where the names go: beside the laptop where the stage is wide, else above and below it
const NAMES = /** @type {const} */ (["laptop.shows", "laptop.makes"]);
/** @param {number} w @param {number} h */
const nameSize = (w, h) => (Math.min(w, h) < 260 ? 12 : 13);
/** Is there room at the side? @param {CanvasRenderingContext2D} g @param {number} w @param {number} h */
function atSide(g, w, h) {
  g.font = font(nameSize(w, h), 600);
  const wide = Math.max(...NAMES.map((n) => g.measureText(t(n)).width)) + 44;
  return { wide, fits: w - h * 1.1 > wide };
}
/** The laptop as it stands on the stage at first, with room for the names. @param {CanvasRenderingContext2D} g @param {number} w @param {number} h @returns {Pose} */
export function homePose(g, w, h) {
  const { wide, fits } = atSide(g, w, h);
  return restPose(w, h, fits ? { right: wide } : { above: 22, below: 22 });
}

/**
 * The names, upright however the laptop is turned, each at the end of a thin line from its part
 * to outside the laptop.
 * @param {CanvasRenderingContext2D} g @param {number} w @param {number} h @param {Camera} cam @param {Picture} picture @param {{screen: boolean, chip: boolean}} sees
 */
function paintNames(g, w, h, cam, picture, sees) {
  const size = nameSize(w, h), side = atSide(g, w, h).fits, shape = outline(cam), high = size + 9;
  /** Where a straight line from a place leaves the laptop. @param {P2} p @param {0 | 1} axis  0: to the right, 1: up or down @param {1 | -1} way */
  const leaves = (p, axis, way) => shape.reduce((far, a, i) => {
    const b = shape[(i + 1) % shape.length], o = 1 - axis;
    if (a[o] > p[o] === b[o] > p[o]) return far;
    const at = a[axis] + ((b[axis] - a[axis]) * (p[o] - a[o])) / (b[o] - a[o]);
    return way > 0 ? Math.max(far, at) : Math.min(far, at);
  }, p[axis]);
  /** @type {number[]} */ const taken = [];
  for (const part of /** @type {const} */ (["screen", "chip"])) {
    if (!sees[part]) continue;
    const name = t(part === "screen" ? "laptop.shows" : "laptop.makes"), corners = (part === "screen" ? [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => onScreen(a, b, picture)) : [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => onChip(a, b))).map(cam.at);
    // from the middle of the edge that is nearest to the name
    const edges = corners.map((a, i) => { const b = corners[(i + 1) % 4]; return /** @type {P2} */ ([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); });
    const last = (/** @type {0 | 1} */ axis, /** @type {1 | -1} */ way) => edges.reduce((best, e) => (e[axis] * way > best[axis] * way ? e : best));
    g.font = font(size, 600);
    const wide = g.measureText(name).width + 14;
    /** @type {1 | -1} */ let way = part === "screen" ? -1 : 1;
    if (side) {
      // at the right, unless the line would cross much of the laptop and the way to the left is shorter
      const a = last(0, 1), b = last(0, -1), right = leaves(a, 0, 1) - a[0], left = b[0] - leaves(b, 0, -1);
      way = right > left + 60 && leaves(b, 0, -1) - wide - 22 > 0 ? -1 : 1;
    }
    const from = last(side ? 0 : 1, way);
    let x, y;
    if (side) {
      x = way > 0 ? Math.min(w - wide - 4, leaves(from, 0, 1) + 18) : leaves(from, 0, -1) - 18 - wide; y = Math.max(high / 2 + 3, Math.min(h - high / 2 - 3, from[1]));
      if (taken.length && Math.abs(taken[0] - y) < high + 3) y = taken[0] + (y < taken[0] ? -1 : 1) * (high + 3);
      taken.push(y);
    } else { x = Math.max(4, Math.min(w - wide - 4, from[0] - wide / 2)); y = Math.max(high / 2 + 1, Math.min(h - high / 2 - 1, leaves(from, 1, way) + way * (high / 2 + 3))); }
    const to = /** @type {P2} */ (side ? [way > 0 ? x : x + wide, y] : [from[0], y - (way * high) / 2]);
    if ((side ? to[0] - from[0] : to[1] - from[1]) * way > 6) {
      g.beginPath(); g.moveTo(...from); g.lineTo(...to); g.strokeStyle = AMBER; g.globalAlpha = 0.7; g.lineWidth = 1; g.stroke(); g.globalAlpha = 1;
      g.beginPath(); g.arc(...from, 2, 0, 7); g.fillStyle = AMBER; g.fill();
    }
    g.globalAlpha = 0.82; box(g, x, y - high / 2, wide, high, 5, THEME.well); g.globalAlpha = 1;
    text(g, name, x + 7, y + 0.5, { size, weight: 600, color: THEME.text });
  }
}

// ---- the simpler drawing
/** Where the light comes from. */
const LIGHT = unit([-0.45, 0.75, 0.5]);
const KEYS = { rows: 5, columns: 14, from: 24, to: 138, half: 152, high: 3 };
/** @param {Camera} cam @param {P3} place @param {P3} normal */
const sees = (cam, place, normal) => dot(normal, minus(cam.from, place)) > 0;
/** A sheet with its corners cut off, counterclockwise seen from the side that `on` faces. @param {number} x0 @param {number} y0 @param {number} x1 @param {number} y1 @param {number} cut @param {(x: number, y: number) => P3} on */
const sheet = (x0, y0, x1, y1, cut, on) => [[x0 + cut, y0], [x1 - cut, y0], [x1, y0 + cut], [x1, y1 - cut], [x1 - cut, y1], [x0 + cut, y1], [x0, y1 - cut], [x0, y0 + cut]].map(([x, y]) => on(x, y));
const lidSheet = sheet(-LID.half, 0, LID.half, LID.high, 9, (x, y) => onLid(x, y, -LID.thick));
const bodySheet = sheet(-BODY.half, -BODY.deep, BODY.half, 0, 9, (x, y) => [x, -BODY.thick, -y]);
/** A flat square on the deck. @param {number} x0 @param {number} z0 @param {number} x1 @param {number} z1 @param {number} y @returns {P3[]} */
const flat = (x0, z0, x1, z1, y) => [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]];
const lidOut = /** @type {P3} */ ([0, LID.thick * Math.sin(LEAN), LID.thick * Math.cos(LEAN)]);

/** Between two of the page's colors. @param {string} a @param {string} b @param {number} k */
function mixed(a, b, k) {
  const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
  return css([16, 8, 0].reduce((sum, n) => sum | (Math.round(((x >> n) & 255) * (1 - k) + ((y >> n) & 255) * k) << n), 0));
}
/** How a face of the case looks in the light. @param {P3} normal */
const metal = (normal) => mixed("#3c4a4e", "#93a3a8", Math.max(0, dot(unit(normal), LIGHT)));

/** @param {CanvasRenderingContext2D} g @param {P2[]} points @param {string | CanvasGradient | null} fill @param {string | null} [stroke] @param {number} [wide] */
function face(g, points, fill, stroke = null, wide = 1) {
  g.beginPath();
  points.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)));
  g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = wide; g.stroke(); }
}

/**
 * A sheet made thick: the sides that can be seen, then its upper side.
 * @param {CanvasRenderingContext2D} g @param {Camera} cam @param {P3[]} base @param {P3} up
 * @param {(normal: P3) => string} [look] @param {string | null} [edge]
 */
function solid(g, cam, base, up, look = metal, edge = THEME.edge) {
  const top = base.map((p) => plus(p, up));
  base.forEach((p, i) => {
    const next = (i + 1) % base.length, normal = cross(minus(base[next], p), up);
    if (sees(cam, p, normal)) face(g, [p, base[next], top[next], top[i]].map(cam.at), look(normal), edge);
  });
  if (sees(cam, top[0], up)) face(g, top.map(cam.at), look(up), edge);
}

/** The picture on the screen: each pixel where it is, seen from the side. @param {CanvasRenderingContext2D} g @param {Camera} cam @param {Picture} picture @param {import("./views.js").Shapes} [shapes] */
function paintScreen(g, cam, picture, shapes) {
  const { width, height } = picture, p = (cam.scale * SCREEN.wide) / width, dpr = devicePixelRatio || 1;
  // the same thin lines between the pixels as on the picture view, or a little overlap where there is no room for them
  const gap = p > 6 ? 0.5 / dpr / p : -0.2 / p, at = (/** @type {number} */ x, /** @type {number} */ y) => cam.at(onScreen(x / width, y / height, picture));
  const corners = /** @type {P2[]} */ ([at(0, 0), at(width, 0), at(width, height), at(0, height)]);
  face(g, corners, GRID);
  for (let i = 0; i < width * height; i++) {
    const c = picture.at(i), x = i % width, y = Math.floor(i / width);
    g.fillStyle = c === null ? UNWRITTEN : css(c);
    g.beginPath();
    g.moveTo(...at(x + gap, y + gap)); g.lineTo(...at(x + 1 - gap, y + gap)); g.lineTo(...at(x + 1 - gap, y + 1 - gap)); g.lineTo(...at(x + gap, y + 1 - gap));
    g.fill();
  }
  if (shapes) paintShapes(g, ([x, y]) => at(x, y), p, shapes);
  return corners;
}

/** How one of the chip's cores looks: what it does now, in the colors of the lanes. @param {number} state */
const coreLook = (state) => (state === STATE.empty ? { fill: null, line: THEME.edge } : state === STATE.ready || state === STATE.full ? { fill: null, line: LOOK[state] } : { fill: LOOK[state], line: null });

/** @param {CanvasRenderingContext2D} g @param {Camera} cam @param {number[]} cores */
function paintChipOn(g, cam, cores) {
  const n = cores.length, columns = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / columns), pitch = 0.74 / columns, cell = pitch * 0.82, h = CHIP.side / 2;
  solid(g, cam, flat(CHIP.x - h, CHIP.z - h, CHIP.x + h, CHIP.z + h, 0), [0, CHIP.high, 0], () => THEME.page, null);
  cores.forEach((state, i) => {
    const x = 0.5 + ((i % columns) - columns / 2) * pitch + (pitch - cell) / 2, y = 0.5 + (Math.floor(i / columns) - rows / 2) * pitch + (pitch - cell) / 2, { fill, line } = coreLook(state);
    face(g, [onChip(x, y), onChip(x + cell, y), onChip(x + cell, y + cell), onChip(x, y + cell)].map(cam.at), fill, line, 1.2);
  });
}

/** @param {CanvasRenderingContext2D} g @param {Camera} cam @param {Picture} picture @param {number[]} cores @param {import("./views.js").Shapes} [shapes] */
function paintFlat(g, cam, picture, cores, shapes) {
  g.lineJoin = "round";
  // the lid, and on it the screen
  solid(g, cam, lidSheet, lidOut);
  const tall = (SCREEN.wide * picture.height) / picture.width;
  face(g, sheet(-LID.half + 4, 6, LID.half - 4, SCREEN.bottom + tall + 11, 7, onLid).map(cam.at), "#030606");
  face(g, paintScreen(g, cam, picture, shapes), null, AMBER, 1.5);
  // the body, with its keys, the pad and the chip
  solid(g, cam, bodySheet, [0, BODY.thick, 0]);
  if (!sees(cam, [0, 0, 0], [0, 1, 0])) return;
  face(g, flat(-KEYS.half - 5, KEYS.from - 5, KEYS.half + 5, KEYS.to + 5, 0).map(cam.at), "#0c1214");
  const dx = (2 * KEYS.half) / KEYS.columns, dz = (KEYS.to - KEYS.from) / KEYS.rows;
  for (let r = 0; r < KEYS.rows; r++) for (let c = 0; c < KEYS.columns; c++) {
    // the last row has a space bar, as wide as five keys
    if (r === KEYS.rows - 1 && c > 4 && c < 9) continue;
    const wide = r === KEYS.rows - 1 && c === 4 ? 5 : 1, x = -KEYS.half + c * dx, z = KEYS.from + r * dz;
    solid(g, cam, flat(x + 1.5, z + 1.5, x + wide * dx - 1.5, z + dz - 1.5, 0), [0, KEYS.high, 0], (normal) => (normal[1] > 0 ? THEME.control : THEME.page), null);
  }
  face(g, flat(-76, 152, 76, 252, 0).map(cam.at), "#7e8d92");
  paintChipOn(g, cam, cores);
  face(g, [onChip(0, 0), onChip(1, 0), onChip(1, 1), onChip(0, 1)].map(cam.at), null, AMBER, 1.5);
}

/** The last picture that three.js was given, as bytes. @type {Uint8Array | null} */ let bytes = null;
/** @param {Picture} picture */
function rgbaOf({ width, height, at }) {
  const n = width * height, none = parseInt(UNWRITTEN.slice(1), 16);
  if (bytes?.length !== n * 4) bytes = new Uint8Array(n * 4).fill(255);
  for (let i = 0; i < n; i++) { const c = at(i) ?? none; bytes[i * 4] = c >> 16; bytes[i * 4 + 1] = (c >> 8) & 255; bytes[i * 4 + 2] = c & 255; }
  return bytes;
}

/**
 * The laptop. The two places to go to have an amber edge and a name.
 * @param {CanvasRenderingContext2D} g @param {number} w @param {number} h @param {Pose} pose
 * @param {object} o
 * @param {import("../scene/stage.js").Stage | null} o.stage  three.js, once it is there
 * @param {Picture} o.picture
 * @param {number[]} o.cores  what each core does now
 * @param {import("./views.js").Shapes} [o.shapes]  the corners and triangles written so far, as on the picture view (P10)
 * @param {boolean} [o.names]  false on the way, where nobody reads
 * @returns {{screen: P2[] | null, chip: P2[] | null}}  where the two places are, if they can be seen
 */
export function paintLaptop(g, w, h, pose, { stage, picture, cores, shapes, names = true }) {
  const cam = cameraOf(pose), corners = /** @type {P2[]} */ ([[0, 0], [1, 0], [1, 1], [0, 1]]);
  const screenAt = corners.map(([a, b]) => onScreen(a, b, picture)), chipAt = corners.map(([a, b]) => onChip(a, b));
  const seen = { screen: seesScreen(cam.from) && screenAt.every(cam.before), chip: seesChip(cam.from) && chipAt.every(cam.before) };
  if (stage?.works) {
    stage.laptop.show(rgbaOf(picture), picture.width, picture.height, GRID);
    stage.laptop.work(cores.map(coreLook), cores.filter((s) => s === STATE.issued).length / Math.max(1, cores.length));
    g.drawImage(stage.draw(pose, w, h), 0, 0, w, h);
    if (shapes && seen.screen) paintShapes(g, ([x, y]) => cam.at(onScreen(x / picture.width, y / picture.height, picture)), (cam.scale * SCREEN.wide) / picture.width, shapes);
  } else paintFlat(g, cam, picture, cores, shapes);
  if (names) paintNames(g, w, h, cam, picture, seen);
  return { screen: seen.screen ? screenAt.map(cam.at) : null, chip: seen.chip ? chipAt.map(cam.at) : null };
}

/** Whether a place is inside a shape. @param {P2[]} shape @param {number} x @param {number} y */
export const inside = (shape, x, y) => shape.reduce((is, [x0, y0], i) => { const [x1, y1] = shape[(i + 1) % shape.length]; return y0 > y !== y1 > y && x < ((x1 - x0) * (y - y0)) / (y1 - y0) + x0 ? !is : is; }, false);

/** A shape that can be selected. @param {P2[]} shape @param {() => void} act @returns {Hit} */
export function hitOf(shape, act) {
  const xs = shape.map((p) => p[0]), ys = shape.map((p) => p[1]), x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y, act, shape };
}
