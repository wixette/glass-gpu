// The laptop on the page, the outermost level (U2, U47), and the way from it to the picture and
// the chip. js/scene draws it with three.js; here is what can be
// selected on it. Where the browser has no WebGL, a simpler drawing of a few dozen flat faces has
// its place: the same laptop, seen from the same side.
import { STATE } from "../gpu/machine.js";
import { BODY, FACE, LEAN, LID, SCREEN, cameraOf, coresOn, onChip, onLid, onScreen, seesChip, seesScreen } from "../scene/pose.js";
import { AMBER, LOOK, css, text } from "./paint.js";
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

/** The chip under its window, and its name. @param {CanvasRenderingContext2D} g @param {Camera} cam @param {number[]} cores */
function paintChipOn(g, cam, cores) {
  const m = (1 - FACE.package) / 2, square = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ side) => [onChip(x, y), onChip(x + side, y), onChip(x + side, y + side), onChip(x, y + side)].map(cam.at);
  face(g, square(0, 0, 1), "#0f3029");
  face(g, square(m, m, FACE.package), "#161e21");
  coresOn(cores.length).forEach(({ x, y, side }, i) => { const { fill, line } = coreLook(cores[i]); face(g, square(x, y, side), fill, line, 1.2); });
  // the name lies on the chip: 100 units of the text are its side
  const [o, a, b] = [onChip(0, 0), onChip(1, 0), onChip(0, 1)].map(cam.at);
  g.save();
  g.transform((a[0] - o[0]) / 100, (a[1] - o[1]) / 100, (b[0] - o[0]) / 100, (b[1] - o[1]) / 100, ...o);
  text(g, "GPU", 50, FACE.name.y * 100, { size: FACE.name.high * 125, weight: 700, color: THEME.text, align: "center" });
  g.restore();
}

/** @param {CanvasRenderingContext2D} g @param {Camera} cam @param {Picture} picture @param {number[]} cores @param {import("./views.js").Shapes | undefined} shapes @param {"screen" | "chip" | null} over */
function paintFlat(g, cam, picture, cores, shapes, over) {
  g.lineJoin = "round";
  // the lid, and on it the screen
  solid(g, cam, lidSheet, lidOut);
  const tall = (SCREEN.wide * picture.height) / picture.width;
  face(g, sheet(-LID.half + 4, 6, LID.half - 4, SCREEN.bottom + tall + 11, 7, onLid).map(cam.at), "#030606");
  face(g, paintScreen(g, cam, picture, shapes), null, over === "screen" ? THEME.text : AMBER, 1.5);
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
  face(g, [onChip(0, 0), onChip(1, 0), onChip(1, 1), onChip(0, 1)].map(cam.at), null, over === "chip" ? THEME.text : AMBER, 1.5);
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
 * The laptop. The two places to go to have an amber edge.
 * @param {CanvasRenderingContext2D} g @param {number} w @param {number} h @param {Pose} pose
 * @param {object} o
 * @param {import("../scene/stage.js").Stage | null} o.stage  three.js, once it is there
 * @param {Picture} o.picture
 * @param {number[]} o.cores  what each core does now
 * @param {import("./views.js").Shapes} [o.shapes]  the corners and triangles written so far, as on the picture view (P10)
 * @param {"screen" | "chip" | null} [o.over]  the one the pointer is on: its edge is white
 * @returns {{screen: P2[] | null, chip: P2[] | null}}  where the two places are, if they can be seen
 */
export function paintLaptop(g, w, h, pose, { stage, picture, cores, shapes, over = null }) {
  const cam = cameraOf(pose), corners = /** @type {P2[]} */ ([[0, 0], [1, 0], [1, 1], [0, 1]]);
  const screenAt = corners.map(([a, b]) => onScreen(a, b, picture)), chipAt = corners.map(([a, b]) => onChip(a, b));
  const seen = { screen: seesScreen(cam.from) && screenAt.every(cam.before), chip: seesChip(cam.from) && chipAt.every(cam.before) };
  if (stage?.works) {
    stage.laptop.show(rgbaOf(picture), picture.width, picture.height, GRID);
    stage.laptop.work(cores.map(coreLook), cores.filter((s) => s === STATE.issued).length / Math.max(1, cores.length));
    stage.laptop.mark(over);
    g.drawImage(stage.draw(pose, w, h), 0, 0, w, h);
    if (shapes && seen.screen) paintShapes(g, ([x, y]) => cam.at(onScreen(x / picture.width, y / picture.height, picture)), (cam.scale * SCREEN.wide) / picture.width, shapes);
  } else paintFlat(g, cam, picture, cores, shapes, over);
  return { screen: seen.screen ? screenAt.map(cam.at) : null, chip: seen.chip ? chipAt.map(cam.at) : null };
}

/** Whether a place is inside a shape. @param {P2[]} shape @param {number} x @param {number} y */
export const inside = (shape, x, y) => shape.reduce((is, [x0, y0], i) => { const [x1, y1] = shape[(i + 1) % shape.length]; return y0 > y !== y1 > y && x < ((x1 - x0) * (y - y0)) / (y1 - y0) + x0 ? !is : is; }, false);

/** One of the laptop's places, to be selected. @param {"screen" | "chip"} part @param {P2[]} shape @param {() => void} act @returns {Hit} */
export function hitOf(part, shape, act) {
  const xs = shape.map((p) => p[0]), ys = shape.map((p) => p[1]), x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y, act, shape, part };
}
