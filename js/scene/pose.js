// The laptop's sizes, and from where it is seen (U2, U47): plain numbers, without three.js, so
// that the page can work out where the screen and the chip are, whoever draws them.
//
// Lengths are in units of the model: x to the right, y up, z towards whoever sits at it. The
// hinge is at zero, and the screen is 372 wide.

/** @typedef {[number, number, number]} P3 */
/** @typedef {[number, number]} P2 */
/**
 * From where the laptop is seen: the place looked at, which is at `cx`, `cy` on the canvas; the
 * turn around it and the height above it (radians); how far away the eye is, and how many
 * pixels a unit has at the place looked at.
 * @typedef {{target: P3, yaw: number, pitch: number, eye: number, scale: number, cx: number, cy: number}} Pose
 */

/** How far away the eye is at first. */
export const EYE = 1150;
/** How far the lid leans back. */
export const LEAN = 0.3;
export const BODY = { half: 204, deep: 268, thick: 13 };
export const LID = { half: 202, high: 270, thick: 6 };
export const SCREEN = { wide: 372, bottom: 22 };
/** The chip, under a window in the right palm rest, where other laptops have a sticker. */
export const CHIP = { side: 88, x: 137, z: 203, high: 1.4 };
/** The place the laptop turns around. */
export const MIDDLE = /** @type {P3} */ ([0, 88, 90]);
/** At first it is seen from a little to the left and above. */
const REST = { yaw: -0.42, pitch: 0.5 };

/** @param {P3} a @param {P3} b @returns {P3} */
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** @param {P3} a @param {P3} b */
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** A place on the lid: across from its middle, up from the hinge, and out of its front. @param {number} u @param {number} v @param {number} [out] @returns {P3} */
export const onLid = (u, v, out = 0) => [u, 3 + v * Math.cos(LEAN) + out * Math.sin(LEAN), -4 - v * Math.sin(LEAN) + out * Math.cos(LEAN)];
/** How far the picture lies before the lid. */
export const GLASS = 1;
/** A place on the screen, from its top left corner (0, 0) to its bottom right one (1, 1). @param {number} a @param {number} b @param {{width: number, height: number}} picture */
export const onScreen = (a, b, { width, height }) => onLid((a - 0.5) * SCREEN.wide, SCREEN.bottom + ((1 - b) * SCREEN.wide * height) / width, GLASS);
/** A place on the chip's window, likewise. @param {number} a @param {number} b @returns {P3} */
export const onChip = (a, b) => [CHIP.x + (a - 0.5) * CHIP.side, CHIP.high, CHIP.z + (b - 0.5) * CHIP.side];

/** What a pose sees. @param {Pose} pose */
export function cameraOf({ target, yaw, pitch, eye, scale, cx, cy }) {
  const sy = Math.sin(yaw), co = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
  /** @type {P3} */ const to = [sy * cp, sp, co * cp];
  /** @type {P3} */ const right = [co, 0, -sy];
  /** @type {P3} */ const up = [-sy * sp, cp, -co * sp];
  /** @type {P3} */ const from = [target[0] + to[0] * eye, target[1] + to[1] * eye, target[2] + to[2] * eye];
  return {
    scale, from,
    /** Is a place in front of the eye, with some room between? @param {P3} p */
    before: (p) => dot(minus(p, target), to) < eye - 30,
    /** Where a place is on the canvas. @param {P3} p @returns {P2} */
    at(p) { const q = minus(p, target), k = (scale * eye) / Math.max(1, eye - dot(q, to)); return [cx + dot(q, right) * k, cy - dot(q, up) * k]; },
  };
}
/** @typedef {ReturnType<typeof cameraOf>} Camera */

/** Is the eye on the side of the lid where the screen is? @param {P3} from */
export const seesScreen = (from) => dot(minus(from, onLid(0, 0, GLASS)), [0, Math.sin(LEAN), Math.cos(LEAN)]) > 20;
/** Can the eye see the chip: from above the deck, and not through the lid? @param {P3} from */
export function seesChip(from) {
  const chip = onChip(0.5, 0.5), way = minus(from, chip);
  if (way[1] < 12) return false;
  // where the look from the chip to the eye crosses the lid's plane
  const out = /** @type {P3} */ ([0, Math.sin(LEAN), Math.cos(LEAN)]), t = dot(minus(onLid(0, 0), chip), out) / dot(way, out);
  if (!(t > 0 && t < 1)) return true;
  const x = chip[0] + way[0] * t, up = (chip[1] + way[1] * t - 3) / Math.cos(LEAN);
  return Math.abs(x) > LID.half || up > LID.high;
}

/** The corners of the whole laptop. @type {P3[]} */
const CORNERS = [-1, 1].flatMap((x) => [[x * BODY.half, -BODY.thick - 2, 0], [x * BODY.half, -BODY.thick - 2, BODY.deep], [x * BODY.half, 0, BODY.deep], [x * BODY.half, 0, 0], onLid(x * LID.half, LID.high), onLid(x * LID.half, LID.high, -LID.thick)].map((p) => /** @type {P3} */ (p)));
/** The laptop's outline on the canvas: the smallest shape without dents that holds it. @param {Camera} cam @returns {P2[]} */
export function outline(cam) {
  const all = CORNERS.map(cam.at).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  /** @param {P2[]} points */
  const half = (points) => { /** @type {P2[]} */ const out = []; for (const p of points) { while (out.length > 1) { const [a, b] = out.slice(-2); if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break; out.pop(); } out.push(p); } return out.slice(0, -1); };
  return [...half(all), ...half([...all].reverse())];
}

/**
 * The laptop as it stands on the stage at first: as large as the room lets it be, in its middle.
 * @param {number} w @param {number} h
 * @param {{right?: number, above?: number, below?: number}} [room]  to leave for the names: at the right only if there is any
 * @returns {Pose}
 */
export function restPose(w, h, { right = 0, above = 0, below = 0 } = {}) {
  /** @type {Pose} */ const pose = { target: MIDDLE, ...REST, eye: EYE, scale: 1, cx: 0, cy: 0 };
  const all = CORNERS.map(cameraOf(pose).at), xs = all.map((p) => p[0]), ys = all.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const scale = Math.max(0.05, Math.min((w - 24) / (x1 - x0), (h - 20 - above - below) / (y1 - y0), 2.4));
  const left = Math.min(right, Math.max(0, w - 24 - scale * (x1 - x0))) / 2;
  return { ...pose, scale, cx: w / 2 - left - (scale * (x0 + x1)) / 2, cy: (h + above - below) / 2 - (scale * (y0 + y1)) / 2 };
}
/**
 * Straight in front of the screen, where the picture is exactly where the picture view has it.
 * @param {{x: number, y: number, w: number, h: number}} room  the picture's place there @param {{width: number, height: number}} picture @returns {Pose}
 */
export const screenPose = (room, picture) => ({ target: onScreen(0.5, 0.5, picture), yaw: 0, pitch: LEAN, eye: EYE, scale: room.w / SCREEN.wide, cx: room.x + room.w / 2, cy: room.y + room.h / 2 });
/** Straight above the chip. @param {number} w @param {number} h @returns {Pose} */
export const chipPose = (w, h) => ({ target: onChip(0.5, 0.5), yaw: 0, pitch: Math.PI / 2, eye: EYE, scale: (Math.min(w, h) * 0.86) / CHIP.side, cx: w / 2, cy: h / 2 });

/** On the way from one pose to another, the shorter way round. @param {Pose} a @param {Pose} b @param {number} t  0 to 1 @returns {Pose} */
export function between(a, b, t) {
  const k = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2, mix = (/** @type {number} */ x, /** @type {number} */ y) => x + (y - x) * k;
  const turn = b.yaw - a.yaw - 2 * Math.PI * Math.round((b.yaw - a.yaw) / (2 * Math.PI));
  return {
    target: [mix(a.target[0], b.target[0]), mix(a.target[1], b.target[1]), mix(a.target[2], b.target[2])],
    yaw: a.yaw + turn * k, pitch: mix(a.pitch, b.pitch), eye: a.eye * (b.eye / a.eye) ** k, scale: a.scale * (b.scale / a.scale) ** k, cx: mix(a.cx, b.cx), cy: mix(a.cy, b.cy),
  };
}
