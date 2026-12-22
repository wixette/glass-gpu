// The laptop, the outermost level (U2), and the way from it to the picture and the chip.
// It is the only thing on the page in 3D: a few dozen flat faces, drawn on the canvas
// without a library. Its screen shows the GPU's own picture, and its chip the GPU's cores.
//
// Lengths are in units of the model: x to the right, y up, z towards whoever sits at it.
// The hinge is at zero, and the screen is 360 wide.
import { STATE } from "../gpu/machine.js";
import { t } from "../l10n/l10n.js";
import { AMBER, LOOK, css, font, text } from "./paint.js";
import { THEME } from "./theme.js";
import { GRID, UNWRITTEN, paintShapes } from "./views.js";

/** @typedef {[number, number, number]} P3 */
/** @typedef {[number, number]} P2 */
/** @typedef {import("./views.js").Picture} Picture */
/** @typedef {import("./views.js").Hit} Hit */

/**
 * From where the laptop is seen: the place looked at, which is at `cx`, `cy` on the canvas,
 * the turn around it and the height above it (radians), and how many pixels a unit has there.
 * @typedef {{target: P3, yaw: number, pitch: number, scale: number, cx: number, cy: number}} Pose
 */

/** How far away the eye is. It never moves nearer, it only sees larger, so nothing is ever behind it. */
const EYE = 1500;
/** How far the lid leans back. */
const LEAN = 0.27;
const LID = { half: 196, high: 273, thick: 7 };
const BODY = { half: 204, deep: 262, thick: 13 };
const SCREEN = { wide: 360, bottom: 31 };
/** The chip, where other laptops have the part one moves the pointer with. */
export const CHIP = { side: 104, z: 196, high: 7 };
const KEYS = { rows: 5, columns: 13, from: 16, to: 122, half: 180, high: 3 };
/** Where the light comes from. */
const LIGHT = unit([-0.35, 0.8, 0.5]);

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

/** A place on the lid: across from its middle, up from the hinge, and out of its front. @param {number} u @param {number} v @param {number} [out] @returns {P3} */
const onLid = (u, v, out = 0) => [u, 5 + v * Math.cos(LEAN) + out * Math.sin(LEAN), -5 - v * Math.sin(LEAN) + out * Math.cos(LEAN)];
/** A place on the screen, from its top left corner (0, 0) to its bottom right one (1, 1). @param {number} a @param {number} b @param {{width: number, height: number}} picture */
export const onScreen = (a, b, { width, height }) => onLid((a - 0.5) * SCREEN.wide, SCREEN.bottom + ((1 - b) * SCREEN.wide * height) / width);
/** A place on the chip's upper side, likewise. @param {number} a @param {number} b @returns {P3} */
export const onChip = (a, b) => [(a - 0.5) * CHIP.side, CHIP.high, CHIP.z + (b - 0.5) * CHIP.side];

/**
 * What a pose sees: where a place is on the canvas, and whether a face is turned to the eye.
 * @param {Pose} pose
 */
export function cameraOf({ target, yaw, pitch, scale, cx, cy }) {
  const sy = Math.sin(yaw), co = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
  /** @type {P3} */ const to = [sy * cp, sp, co * cp];
  /** @type {P3} */ const right = [co, 0, -sy];
  /** @type {P3} */ const up = [-sy * sp, cp, -co * sp];
  const eye = plus(target, [to[0] * EYE, to[1] * EYE, to[2] * EYE]);
  return {
    scale,
    /** @param {P3} p @returns {P2} */
    at(p) { const q = minus(p, target), k = (scale * EYE) / (EYE - dot(q, to)); return [cx + dot(q, right) * k, cy - dot(q, up) * k]; },
    /** @param {P3} place @param {P3} normal */
    sees: (place, normal) => dot(normal, minus(eye, place)) > 0,
  };
}
/** @typedef {ReturnType<typeof cameraOf>} Camera */

/** A sheet with its corners cut off, counterclockwise seen from the side that `on` faces. @param {number} x0 @param {number} y0 @param {number} x1 @param {number} y1 @param {number} cut @param {(x: number, y: number) => P3} on */
const sheet = (x0, y0, x1, y1, cut, on) => [[x0 + cut, y0], [x1 - cut, y0], [x1, y0 + cut], [x1, y1 - cut], [x1 - cut, y1], [x0 + cut, y1], [x0, y1 - cut], [x0, y0 + cut]].map(([x, y]) => on(x, y));
const lidSheet = sheet(-LID.half, 0, LID.half, LID.high, 11, (x, y) => onLid(x, y, -LID.thick));
const bodySheet = sheet(-BODY.half, -BODY.deep, BODY.half, 0, 11, (x, y) => [x, -BODY.thick, -y]);
/** A flat square on the deck. @param {number} x0 @param {number} z0 @param {number} x1 @param {number} z1 @param {number} y @returns {P3[]} */
const flat = (x0, z0, x1, z1, y) => [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]];
const lidOut = /** @type {P3} */ ([0, LID.thick * Math.sin(LEAN), LID.thick * Math.cos(LEAN)]);

/**
 * The laptop as it stands on the stage: seen from a little to the left and above, as large
 * as the room lets it be.
 * @param {number} w @param {number} h @param {number} [beside]  room to leave at its right, if there is any @returns {Pose}
 */
export function restPose(w, h, beside = 0) {
  /** @type {Pose} */ const pose = { target: [0, 95, 60], yaw: -0.3, pitch: 0.46, scale: 1, cx: 0, cy: 0 };
  const cam = cameraOf(pose), all = [...lidSheet, ...lidSheet.map((p) => plus(p, lidOut)), ...bodySheet, ...bodySheet.map((p) => plus(p, [0, BODY.thick, 0]))].map(cam.at);
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const scale = Math.max(0.05, Math.min((w - 24) / (x1 - x0), (h - 20) / (y1 - y0), 2.4));
  const left = Math.min(beside, Math.max(0, w - 24 - scale * (x1 - x0))) / 2;
  return { ...pose, scale, cx: w / 2 - left - (scale * (x0 + x1)) / 2, cy: h / 2 - (scale * (y0 + y1)) / 2 };
}
/** The names' size on a laptop of this scale. @param {number} k */
const labelSize = (k) => Math.max(11, Math.min(15, 13 * k));
/** Where the chip's name begins, and whether it has room there, on the deck. */
const NAME = CHIP.side / 2 + 13;
/** @param {CanvasRenderingContext2D} g @param {number} k  the scale @returns {{wide: number, fits: boolean}} */
function chipName(g, k) {
  g.font = font(labelSize(k));
  const wide = g.measureText(t("laptop.makes")).width;
  return { wide, fits: wide <= (BODY.half - NAME - 8) * k };
}
/** The same, with room beside the laptop for names that don't fit on it. @param {CanvasRenderingContext2D} g @param {number} w @param {number} h */
export function namedPose(g, w, h) {
  const pose = restPose(w, h), { wide, fits } = chipName(g, pose.scale);
  return fits ? pose : restPose(w, h, wide + 16);
}
/**
 * Straight in front of the screen, where the picture is exactly where the picture view has it.
 * @param {{x: number, y: number, w: number, h: number}} room  the picture's place there @param {{width: number, height: number}} picture @returns {Pose}
 */
export const screenPose = (room, picture) => ({ target: onScreen(0.5, 0.5, picture), yaw: 0, pitch: LEAN, scale: room.w / SCREEN.wide, cx: room.x + room.w / 2, cy: room.y + room.h / 2 });
/** Straight above the chip. @param {number} w @param {number} h @returns {Pose} */
export const chipPose = (w, h) => ({ target: onChip(0.5, 0.5), yaw: 0, pitch: Math.PI / 2, scale: (Math.min(w, h) * 0.86) / CHIP.side, cx: w / 2, cy: h / 2 });
/** On the way from one pose to another. @param {Pose} a @param {Pose} b @param {number} t  0 to 1 @returns {Pose} */
export function between(a, b, t) {
  const k = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2, mix = (/** @type {number} */ x, /** @type {number} */ y) => x + (y - x) * k;
  return {
    target: [mix(a.target[0], b.target[0]), mix(a.target[1], b.target[1]), mix(a.target[2], b.target[2])],
    yaw: mix(a.yaw, b.yaw), pitch: mix(a.pitch, b.pitch), scale: a.scale * (b.scale / a.scale) ** k, cx: mix(a.cx, b.cx), cy: mix(a.cy, b.cy),
  };
}

/** Between two of the page's colors. @param {string} a @param {string} b @param {number} k */
function mixed(a, b, k) {
  const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
  return css([16, 8, 0].reduce((sum, n) => sum | (Math.round(((x >> n) & 255) * (1 - k) + ((y >> n) & 255) * k) << n), 0));
}
/** How a face of the case looks in the light. @param {P3} normal */
const metal = (normal) => mixed(THEME.panel, "#48626a", Math.max(0, dot(unit(normal), LIGHT)) ** 1.4 * 0.8 + 0.06);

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
    if (cam.sees(p, normal)) face(g, [p, base[next], top[next], top[i]].map(cam.at), look(normal), edge);
  });
  if (cam.sees(top[0], up)) face(g, top.map(cam.at), look(up), edge);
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

/** The chip on the deck, and its cores, as many as this GPU has. @param {CanvasRenderingContext2D} g @param {Camera} cam @param {number[]} cores  what each does now */
function paintChipOn(g, cam, cores) {
  const n = cores.length, columns = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / columns), pitch = 0.78 / columns, cell = pitch * 0.78, half = CHIP.side / 2;
  // light is work: it falls on the deck around the chip
  const busy = cores.filter((s) => s === STATE.issued).length / n;
  if (busy) {
    const [x, y] = cam.at([0, 0, CHIP.z]), r = cam.scale * CHIP.side * 1.15, low = Math.max(0.3, Math.hypot(...minus2(cam.at([0, 0, CHIP.z + 10]), [x, y])) / (cam.scale * 10));
    g.save(); g.translate(x, y); g.scale(1, low);
    const glow = g.createRadialGradient(0, 0, r * 0.4, 0, 0, r);
    glow.addColorStop(0, `rgba(120, 243, 207, ${0.24 * busy})`); glow.addColorStop(1, "rgba(120, 243, 207, 0)");
    g.fillStyle = glow; g.fillRect(-r, -r, 2 * r, 2 * r);
    g.restore();
  }
  solid(g, cam, flat(-half, CHIP.z - half, half, CHIP.z + half, 0), [0, CHIP.high, 0], (normal) => (normal[1] > 0 ? THEME.well : THEME.page), THEME.edge);
  cores.forEach((state, i) => {
    const x = 0.5 + ((i % columns) - columns / 2) * pitch + (pitch - cell) / 2, y = 0.5 + (Math.floor(i / columns) - rows / 2) * pitch + (pitch - cell) / 2;
    const tile = [onChip(x, y), onChip(x + cell, y), onChip(x + cell, y + cell), onChip(x, y + cell)].map(cam.at);
    if (state === STATE.empty) face(g, tile, null, THEME.edge);
    else if (state === STATE.ready || state === STATE.full) face(g, tile, null, LOOK[state], 1.5);
    else face(g, tile, LOOK[state]);
  });
  return [onChip(0, 0), onChip(1, 0), onChip(1, 1), onChip(0, 1)].map(cam.at);
}
/** @param {P2} a @param {P2} b @returns {P2} */
const minus2 = (a, b) => [a[0] - b[0], a[1] - b[1]];

/**
 * Text that lies on the laptop: along a direction there, and upright, so that it can be read.
 * @param {CanvasRenderingContext2D} g @param {Camera} cam @param {string} s @param {P3} from @param {P3} along @param {P3 | null} up  null: upright on the page @param {Parameters<typeof text>[4]} o
 */
function write(g, cam, s, from, along, up, o) {
  const [x, y] = cam.at(from), a = minus2(cam.at(plus(from, along)), [x, y]), l = Math.hypot(...a), b = up ? minus2([x, y], cam.at(plus(from, up))) : /** @type {P2} */ ([0, 1]), m = Math.hypot(...b);
  g.save();
  g.transform(a[0] / l, a[1] / l, b[0] / m, b[1] / m, x, y);
  text(g, s, 0, 0, o);
  g.restore();
}

/**
 * The laptop. The two places to go to have an amber edge, and their names are on the laptop
 * itself, unless it is too small for them.
 * @param {CanvasRenderingContext2D} g @param {number} w @param {Pose} pose @param {Picture} picture
 * @param {number[]} cores  what each core does now
 * @param {import("./views.js").Shapes} [shapes]  the corners and triangles written so far, as on the picture view (P10)
 * @param {boolean} [names]  false on the way, where nobody reads
 * @returns {{screen: P2[], chip: P2[]}}  where the two places are
 */
export function paintLaptop(g, w, pose, picture, cores, shapes, names = true) {
  const cam = cameraOf(pose), k = pose.scale, label = { size: labelSize(k), color: THEME.text2 };
  g.lineJoin = "round";
  // the lid, and on it the screen
  solid(g, cam, lidSheet, lidOut);
  const inset = 7, tall = (SCREEN.wide * picture.height) / picture.width;
  face(g, sheet(-SCREEN.wide / 2 - inset, SCREEN.bottom - inset, SCREEN.wide / 2 + inset, SCREEN.bottom + tall + inset, 3, onLid).map(cam.at), "#030606");
  const screen = paintScreen(g, cam, picture, shapes);
  face(g, screen, null, AMBER, 1.5);
  // the body, with its keys and the chip
  solid(g, cam, bodySheet, [0, BODY.thick, 0]);
  if (cam.sees([0, 0, 0], [0, 1, 0])) {
    face(g, flat(-KEYS.half - 4, KEYS.from - 4, KEYS.half + 4, KEYS.to + 4, 0).map(cam.at), THEME.panel);
    const dx = (2 * KEYS.half) / KEYS.columns, dz = (KEYS.to - KEYS.from) / KEYS.rows;
    for (let r = 0; r < KEYS.rows; r++) for (let c = 0; c < KEYS.columns; c++) {
      // the last row has a space bar, as wide as five keys
      if (r === KEYS.rows - 1 && c > 4 && c < 9) continue;
      const wide = r === KEYS.rows - 1 && c === 4 ? 5 : 1, x = -KEYS.half + c * dx, z = KEYS.from + r * dz;
      solid(g, cam, flat(x + 2, z + 2, x + wide * dx - 2, z + dz - 2, 0), [0, KEYS.high, 0], (normal) => (normal[1] > 0 ? THEME.control : THEME.page), null);
    }
  }
  const chip = paintChipOn(g, cam, cores);
  face(g, chip, null, AMBER, 1.5);
  if (names) {
    // under the picture, or beside a laptop too small for it
    if (20 * k >= label.size) write(g, cam, t("laptop.shows"), onLid(0, 12), [10, 0, 0], minus(onLid(0, 10), onLid(0, 0)), { ...label, align: "center", max: SCREEN.wide * k * 0.92 });
    else { const [x, y] = cam.at(onLid(LID.half, LID.high * 0.55)); text(g, t("laptop.shows"), x + 9, y, { ...label, max: w - x - 14 }); }
    if (chipName(g, k).fits) write(g, cam, t("laptop.makes"), [NAME, 0, CHIP.z], [10, 0, 0], null, label);
    else { const x = cam.at([BODY.half, 0, BODY.deep - 11])[0], y = cam.at(onChip(1, 0.5))[1]; text(g, t("laptop.makes"), x + 9, y, { ...label, max: w - x - 14 }); }
  }
  return { screen, chip };
}

/** Whether a place is inside a shape. @param {P2[]} shape @param {number} x @param {number} y */
export const inside = (shape, x, y) => shape.reduce((is, [x0, y0], i) => { const [x1, y1] = shape[(i + 1) % shape.length]; return y0 > y !== y1 > y && x < ((x1 - x0) * (y - y0)) / (y1 - y0) + x0 ? !is : is; }, false);

/** A shape that can be selected. @param {P2[]} shape @param {() => void} act @returns {Hit} */
export function hitOf(shape, act) {
  const xs = shape.map((p) => p[0]), ys = shape.map((p) => p[1]), x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y, act, shape };
}
