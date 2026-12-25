// A laptop, made in code: every part is a slab with rounded, chamfered corners. The same
// triangles go to our own renderer (gl.js) and to three.js, to compare the two.
// x to the right, y up, z towards whoever sits at it; the hinge is at zero.

export const LEAN = 0.3, EYE = 1150;
export const BODY = { half: 204, deep: 268, thick: 13 };
export const LID = { half: 202, high: 270, thick: 6 };
export const SCREEN = { wide: 372, tall: 232.5, bottom: 22 };
export const CHIP = { side: 88, x: 137, z: 203 };

const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const rgb = (c) => [1, 3, 5].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2);

/** On the lid: across, up from the hinge, and out of its front. */
export const onLid = (u, v, out = 0) => [u, 3 + v * Math.cos(LEAN) + out * Math.sin(LEAN), -4 - v * Math.sin(LEAN) + out * Math.cos(LEAN)];
const onDeck = (x, z, y) => [x, y, z];

/** A rectangle with round corners, `n` steps each. */
function round(x0, y0, x1, y1, r, n = 5) {
  const rs = Array.isArray(r) ? r : [r, r, r, r], out = [];
  [[x1, y0, -1, 1, -90], [x1, y1, -1, -1, 0], [x0, y1, 1, -1, 90], [x0, y0, 1, 1, 180]].forEach(([x, y, sx, sy, from], k) => {
    for (let i = 0; i <= n; i++) { const a = ((from + (90 * i) / n) * Math.PI) / 180; out.push([x + sx * rs[k] + rs[k] * Math.cos(a), y + sy * rs[k] + rs[k] * Math.sin(a)]); }
  });
  return out;
}

export function buildMesh() {
  /** position 3, normal 3, color 3, gloss, light of its own, shade */
  const data = [];
  const tri = (a, b, c, m, middle, shade) => {
    let n = unit(cross(minus(b, a), minus(c, a)));
    if (dot(n, minus(a, middle)) < 0) { n = n.map((v) => -v); [b, c] = [c, b]; }
    for (const p of [a, b, c]) data.push(...p, ...n, ...m.color, m.gloss, m.glow ?? 0, shade?.(p) ?? 1);
  };
  /** A slab over an outline, from one height to another, with its upper and lower edges cut. */
  const slab = (outline, h0, h1, cut, m, on = onDeck, { low = cut, shade } = {}) => {
    const cx = outline.reduce((s, p) => s + p[0], 0) / outline.length, cy = outline.reduce((s, p) => s + p[1], 0) / outline.length;
    const wx = Math.max(...outline.map((p) => p[0])) - cx, wy = Math.max(...outline.map((p) => p[1])) - cy;
    const ring = (by, h) => outline.map(([x, y]) => on(cx + (x - cx) * (1 - by / wx), cy + (y - cy) * (1 - by / wy), h));
    const rings = [ring(low, h0), ring(0, h0 + low), ring(0, h1 - cut), ring(cut, h1)], middle = on(cx, cy, (h0 + h1) / 2);
    for (let r = 0; r < 3; r++) for (let i = 0; i < outline.length; i++) {
      const j = (i + 1) % outline.length, [a, b, c, d] = [rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i]];
      tri(a, b, c, m, middle, shade); tri(a, c, d, m, middle, shade);
    }
    for (const [k, h] of [[0, h0], [3, h1]]) { const o = on(cx, cy, h); for (let i = 0; i < outline.length; i++) tri(o, rings[k][i], rings[k][(i + 1) % outline.length], m, middle, shade); }
  };
  const metal = { color: rgb("#8b9a9f"), gloss: 0.5 }, dark = { color: rgb("#0a1012"), gloss: 0.35 }, key = { color: rgb("#222d32"), gloss: 0.5 }, soft = { color: rgb("#2a383e"), gloss: 0.5 };
  const glass = { color: rgb("#04080a"), gloss: 1 }, pad = { color: rgb("#84959b"), gloss: 0.6 }, rubber = { color: rgb("#0a0f11"), gloss: 0.05 }, hole = { color: rgb("#1a2427"), gloss: 0.1 };

  // the body: thinner towards the front, on four feet
  const { half, deep, thick } = BODY;
  slab(round(-half, 0, half, deep, [16, 16, 5, 5].map((r, i) => [5, 16, 16, 5][i])), -thick, 0, 1.6, metal, (x, z, y) => [x, y < -4 ? y + 4 * (z / deep) : y, z], { low: 6 });
  for (const x of [-170, 170]) for (const z of [22, deep - 26]) slab(round(x - 14, z - 3, x + 14, z + 3, 3, 3), -thick - 2.4, -thick + 2, 0.6, rubber);
  // the notch where a finger opens it
  slab(round(-30, deep - 5, 30, deep + 0.6, 2, 2), -3.4, 0.25, 0.5, { color: rgb("#5f7076"), gloss: 0.3 });
  // sockets on both sides
  for (const [x, zs] of [[-half, [[30, 12], [50, 12], [76, 7]]], [half, [[34, 12], [58, 16]]]]) for (const [z, w] of zs) slab(round(z, -7.4, z + w, -3.4, 1.9, 3), -1, 0.35, 0.1, rubber, (u, v, h) => [x + Math.sign(x) * h, v, u]);

  // the hinge, a bar between the two
  const bar = (x0, x1, r, m) => { const n = 14, at = (i, x) => [x, 1.5 + r * Math.sin((i * 2 * Math.PI) / n), -1 + r * Math.cos((i * 2 * Math.PI) / n)]; for (let i = 0; i < n; i++) { const mid = [(x0 + x1) / 2, 1.5, -1]; tri(at(i, x0), at(i + 1, x0), at(i + 1, x1), m, mid); tri(at(i, x0), at(i + 1, x1), at(i, x1), m, mid); } };
  bar(-150, 150, 5.2, dark);

  // the keyboard, in its dark tray
  const X = 152, Z0 = 24, unitW = (2 * X) / 14.5, rowH = 20.4;
  slab(round(-X - 5, Z0 - 5, X + 5, Z0 + 5.6 * rowH + 4, 6), -1, 0.35, 0.3, dark);
  const rows = [[0.6, [1.5, ...Array(13).fill(1)]], [1, [...Array(13).fill(1), 1.5]], [1, [1.5, ...Array(13).fill(1)]], [1, [1.75, ...Array(11).fill(1), 1.75]], [1, [2.25, ...Array(10).fill(1), 2.25]], [1, [1, 1, 1, 1.25, 5, 1.25, 1, "left", "both", "right"]]];
  let z = Z0;
  const cap = (x0, z0, x1, z1, m) => slab(round(x0 + 1.1, z0 + 1.1, x1 - 1.1, z1 - 1.1, 2.2, 2), 0.2, 3.4, 1, m, onDeck, { low: 0, shade: (p) => (p[1] < 1 ? 0.35 : 1) });
  rows.forEach(([high, keys], r) => {
    let x = -X;
    keys.forEach((k, i) => {
      const w = (typeof k === "number" ? k : 1) * unitW, d = high * rowH, m = k !== 1 || r === 0 ? soft : key;
      if (k === "left" || k === "right") cap(x, z + d / 2, x + w, z + d, soft);
      else if (k === "both") { cap(x, z, x + w, z + d / 2, soft); cap(x, z + d / 2, x + w, z + d, soft); }
      else cap(x, z, x + w, z + d, m);
      x += w;
    });
    z += high * rowH;
  });
  // the speakers beside it
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) for (let j = 0; j < 19; j++) { const x = s * (167 + i * 7), y = Z0 + 3 + j * 6; slab(round(x - 1.3, y - 1.3, x + 1.3, y + 1.3, 1.2, 1), -1, 0.2, 0.05, hole); }
  // the pad, and the window over the chip
  slab(round(-76, 152, 76, 252, 6), -1, 0.4, 0.4, pad);
  const h = CHIP.side / 2;
  slab(round(CHIP.x - h - 2, CHIP.z - h - 2, CHIP.x + h + 2, CHIP.z + h + 2, 9), -1, 0.5, 0.4, { color: rgb("#566469"), gloss: 0.5 });
  slab(round(CHIP.x - h, CHIP.z - h, CHIP.x + h, CHIP.z + h, 8), -1, 1, 0.8, { ...glass, gloss: 0.55 });
  // the chip's contacts, along its four sides
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const at = -h + 12 + (i * (CHIP.side - 24)) / 8, off = s * (h - 5); for (const [x, z, a, b] of [[at, off, 1.5, 2.6], [off, at, 2.6, 1.5]]) slab(round(CHIP.x + x - a, CHIP.z + z - b, CHIP.x + x + a, CHIP.z + z + b, 0.5, 1), 0.9, 1.3, 0.05, { color: rgb("#8a7a4c"), gloss: 0.8 }); }

  // the lid
  slab(round(-LID.half, 0, LID.half, LID.high, [4, 15, 15, 4]), -LID.thick, 0, 1.4, metal, onLid);
  slab(round(-LID.half + 3, 5, LID.half - 3, LID.high - 3, [3, 12, 12, 3]), -0.5, 0.7, 0.4, glass, onLid);
  slab(round(-2, LID.high - 11, 2, LID.high - 7, 2, 3), 0, 0.9, 0.1, { color: rgb("#1d3038"), gloss: 1 }, onLid);
  // a cube on its back: the first thing the GPU draws
  const R = 25, corner = (k, r = R) => [-r * Math.sin((k * Math.PI) / 3), 150 + r * Math.cos((k * Math.PI) / 3)];
  [["#b9e8dc", 5, 0, 1], ["#3f9c86", 1, 2, 3], ["#1c6ed0", 3, 4, 5]].forEach(([c, a, b, d]) => {
    const pts = [[0, 150], corner(a), corner(b), corner(d)], mx = pts.reduce((x, p) => x + p[0], 0) / 4, my = pts.reduce((x, p) => x + p[1], 0) / 4;
    slab(pts.map(([x, y]) => [mx + (x - mx) * 0.93, my + (y - my) * 0.93]), -LID.thick - 0.7, -LID.thick + 1, 0.3, { color: rgb(c), gloss: 0.6, glow: 0.35 }, onLid);
  });
  return new Float32Array(data);
}

/** The cores under the window: drawn anew when what they do changes. @param {{color: string, on: boolean}[]} cores */
export function buildCores(cores) {
  const n = cores.length, columns = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / columns), pitch = (CHIP.side * 0.72) / columns, cell = pitch * 0.8, data = [];
  cores.forEach(({ color, on }, i) => {
    const x = CHIP.x + ((i % columns) - columns / 2) * pitch + (pitch - cell) / 2, z = CHIP.z + (Math.floor(i / columns) - rows / 2) * pitch + (pitch - cell) / 2;
    const o = round(x, z, x + cell, z + cell, cell * 0.14, 3), c = rgb(color);
    for (let k = 0; k < o.length; k++) for (const p of [[x + cell / 2, z + cell / 2], o[(k + 1) % o.length], o[k]]) data.push(p[0], 1.35, p[1], 0, 1, 0, ...c, 0.6, on ? 0.9 : 0.3, 1);
  });
  return new Float32Array(data);
}

/** Where a place is on the canvas. */
export function cameraOf({ target, yaw, pitch, scale, cx, cy }) {
  const sy = Math.sin(yaw), co = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch), to = [sy * cp, sp, co * cp], right = [co, 0, -sy], up = [-sy * sp, cp, -co * sp];
  return { to, right, up, eye: target.map((v, i) => v + to[i] * EYE), at(p) { const q = minus(p, target), k = (scale * EYE) / (EYE - dot(q, to)); return [cx + dot(q, right) * k, cy - dot(q, up) * k]; } };
}

/** The laptop as large as it can be in a room, and in its middle. */
export function restPose(w, h, yaw, pitch) {
  const pose = { target: [0, 88, 90], yaw, pitch, scale: 1, cx: 0, cy: 0 }, cam = cameraOf(pose), all = [];
  for (const x of [-1, 1]) all.push([x * BODY.half, -16, 0], [x * BODY.half, -16, BODY.deep], [x * BODY.half, 0, BODY.deep], onLid(x * LID.half, LID.high), onLid(x * LID.half, LID.high, -LID.thick));
  const at = all.map(cam.at), xs = at.map((p) => p[0]), ys = at.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const scale = Math.min((w - 28) / (x1 - x0), (h - 28) / (y1 - y0), 2.6);
  return { ...pose, scale, cx: w / 2 - (scale * (x0 + x1)) / 2, cy: h / 2 - (scale * (y0 + y1)) / 2 };
}
