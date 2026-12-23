// The laptop as an object of three.js (U47). It isn't any real laptop. It knows nothing of the
// page: any scene can take its group, light it, and give it a picture and a chip to show.
//
// It is made in code: every part is a slab with rounded corners, and with cut or round edges.
import * as THREE from "three";
import { BODY, CHIP, FACE, GLASS, LEAN, LID, SCREEN, coresOn } from "./pose.js";

/** @typedef {[number, number]} P2 */
/** @typedef {{fill: string | null, line: string | null}} Core  how one of the chip's cores looks: its color, or only its edge */

/** A rectangle with round corners: left, near, right, far; the radius, or one for each corner; and the steps in a corner. @param {number} x0 @param {number} y0 @param {number} x1 @param {number} y1 @param {number | number[]} r @param {number} [n] @returns {P2[]} */
function round(x0, y0, x1, y1, r, n = 5) {
  const rs = Array.isArray(r) ? r : [r, r, r, r];
  return [[x1, y0, -1, 1, -90], [x1, y1, -1, -1, 0], [x0, y1, 1, -1, 90], [x0, y0, 1, 1, 180]].flatMap(([x, y, sx, sy, from], k) =>
    Array.from({ length: n + 1 }, (_, i) => { const a = ((from + (90 * i) / n) * Math.PI) / 180; return /** @type {P2} */ ([x + sx * rs[k] + rs[k] * Math.cos(a), y + sy * rs[k] + rs[k] * Math.sin(a)]); }));
}

/** From across, along and out of a part to its place. @typedef {(x: number, y: number, h: number) => [number, number, number]} Place */
/** On the deck: across, towards the user, and up. @type {Place} */
const onDeck = (x, z, y) => [x, y, z];
/** On the lid, before it is leaned back: across, up, and out of its front. @type {Place} */
const flat = (x, y, out) => [x, y, out];

/** Faces that meet at less than this are one round surface, and others have an edge between them. */
const CREASE = Math.cos((32 * Math.PI) / 180);

/** Collects slabs of one material into one mesh. */
class Slabs {
  /** @type {number[]} */ points = [];
  /** Faces that another mesh has: they only count for how the ones beside them are lit. @type {number[]} */ others = [];
  /** @param {number[][]} abc @param {THREE.Vector3} middle  of the part, which every face looks away from @param {number[]} [to] */
  face([a, b, c], middle, to = this.points) {
    const [A, B, C] = [a, b, c].map((p) => new THREE.Vector3(...p)), n = B.clone().sub(A).cross(C.clone().sub(A));
    to.push(...(n.dot(A.clone().sub(middle)) < 0 ? [...a, ...c, ...b] : [...a, ...b, ...c]));
  }
  /**
   * A slab over an outline, from one height to another, its edges cut, or rounded.
   * @param {P2[]} shape @param {number} h0 @param {number} h1 @param {number} cut @param {Place} [on]
   * @param {object} [o]
   * @param {number} [o.low]  the lower edge's cut, if it is another
   * @param {number} [o.steps]  1: the edges are cut; more: they are round
   * @param {boolean} [o.open]  another mesh is its upper side
   */
  add(shape, h0, h1, cut, on = onDeck, { low = cut, steps = 1, open = false } = {}) {
    const n = shape.length, cx = shape.reduce((s, p) => s + p[0], 0) / n, cy = shape.reduce((s, p) => s + p[1], 0) / n;
    const wx = Math.max(...shape.map((p) => p[0])) - cx, wy = Math.max(...shape.map((p) => p[1])) - cy, middle = new THREE.Vector3(...on(cx, cy, (h0 + h1) / 2));
    const ring = (/** @type {number} */ by, /** @type {number} */ h) => shape.map(([x, y]) => on(cx + (x - cx) * (1 - by / wx), cy + (y - cy) * (1 - by / wy), h));
    const turns = Array.from({ length: steps + 1 }, (_, k) => ((k / steps) * Math.PI) / 2);
    const rings = [...turns.map((a) => ring(low * (1 - Math.sin(a)), h0 + low * (1 - Math.cos(a)))), ...turns.map((a) => ring(cut * (1 - Math.cos(a)), h1 - cut * (1 - Math.sin(a))))], ends = [on(cx, cy, h0), on(cx, cy, h1)], last = rings.length - 1;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      for (let r = 0; r < last; r++) { this.face([rings[r][i], rings[r][j], rings[r + 1][j]], middle); this.face([rings[r][i], rings[r + 1][j], rings[r + 1][i]], middle); }
      this.face([ends[0], rings[0][i], rings[0][j]], middle);
      this.face([ends[1], rings[last][i], rings[last][j]], middle, open ? this.others : this.points);
    }
    return this;
  }
  /** The sides of a hole in the deck, down to a depth, the upper edge cut. @param {P2[]} shape @param {number} depth @param {number} cut */
  hole(shape, depth, cut) {
    const n = shape.length, cx = shape.reduce((s, p) => s + p[0], 0) / n, cz = shape.reduce((s, p) => s + p[1], 0) / n, k = 1 - cut / (Math.max(...shape.map((p) => p[0])) - cx);
    const small = shape.map(([x, z]) => /** @type {P2} */ ([cx + (x - cx) * k, cz + (z - cz) * k])), rings = [shape.map(([x, z]) => [x, 0, z]), small.map(([x, z]) => [x, -cut, z]), small.map(([x, z]) => [x, -depth, z])];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, [x, z] = shape[i], out = new THREE.Vector3(cx + (x - cx) * 3, -depth * 3, cz + (z - cz) * 3);
      for (let r = 0; r < 2; r++) { this.face([rings[r][i], rings[r][j], rings[r + 1][j]], out); this.face([rings[r][i], rings[r + 1][j], rings[r + 1][i]], out); }
    }
    return this;
  }
  /** How each corner of each face is lit: like the faces around it that go on smoothly, the larger ones more. */
  normals() {
    const all = [...this.points, ...this.others], /** @type {Map<string, number[][]>} */ at = new Map(), own = [], out = [];
    const key = (/** @type {number} */ i) => `${Math.round(all[i] * 50)},${Math.round(all[i + 1] * 50)},${Math.round(all[i + 2] * 50)}`;
    for (let f = 0; f < all.length; f += 9) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = all.slice(f, f + 9), ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
      const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], size = Math.hypot(...n), one = size > 1e-9 ? [n[0] / size, n[1] / size, n[2] / size, size] : [0, 0, 0, 0];
      own.push(one);
      if (size > 1e-9) for (let k = 0; k < 9; k += 3) { const p = key(f + k), list = at.get(p); if (list) list.push(one); else at.set(p, [one]); }
    }
    for (let i = 0; i < this.points.length; i += 3) {
      const me = own[Math.floor(i / 9)], sum = [0, 0, 0];
      for (const n of at.get(key(i)) ?? []) if (n[0] * me[0] + n[1] * me[1] + n[2] * me[2] > CREASE) for (let k = 0; k < 3; k++) sum[k] += n[k] * n[3];
      const size = Math.hypot(...sum) || 1;
      out.push(sum[0] / size, sum[1] / size, sum[2] / size);
    }
    return out;
  }
  /** @param {string} name @param {THREE.Material} material @param {{casts?: boolean}} [o] */
  mesh(name, material, { casts = false } = {}) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.points, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.normals(), 3));
    const m = new THREE.Mesh(g, material);
    m.name = name; m.castShadow = casts; m.receiveShadow = true;
    return m;
  }
}

/** The keys, row by row: how wide each is. The arrows share the lower right corner. */
const ROWS = /** @type {{high: number, keys: (number | "left" | "both" | "right")[]}[]} */ ([
  { high: 0.6, keys: [1.5, ...Array(13).fill(1)] },
  { high: 1, keys: [...Array(13).fill(1), 1.5] },
  { high: 1, keys: [1.5, ...Array(13).fill(1)] },
  { high: 1, keys: [1.75, ...Array(11).fill(1), 1.75] },
  { high: 1, keys: [2.25, ...Array(10).fill(1), 2.25] },
  { high: 1, keys: [1, 1, 1, 1.25, 5, 1.25, 1, "left", "both", "right"] },
]);

/** What is printed on the chip: the same in every language. */
export const NAME = "GPU";

/** The picture on the screen: every pixel with thin lines around it, smooth at every size and angle. */
const pictureShader = () => new THREE.ShaderMaterial({
  uniforms: { picture: { value: null }, size: { value: new THREE.Vector2(1, 1) }, grid: { value: new THREE.Color(0) } },
  vertexShader: "varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  // the colors are the canvas's own, so they aren't touched by the light or the tone
  fragmentShader: `uniform sampler2D picture; uniform vec2 size; uniform vec3 grid; varying vec2 at;
    void main() {
      vec2 q = at * size, w = fwidth(q), f = abs(fract(q) - 0.5);
      vec3 c = texelFetch(picture, ivec2(clamp(q, vec2(0.0), size - 1.0)), 0).rgb;
      vec2 line = smoothstep(vec2(0.5) - w * 1.1, vec2(0.5) - w * 0.1, f);
      gl_FragColor = vec4(mix(c, grid, 0.8 * max(line.x, line.y) * smoothstep(0.3, 0.12, max(w.x, w.y))), 1.0);
    }`,
});

/** The chip's face is drawn on a canvas of this size. */
const PIXELS = 512;

/**
 * Builds the laptop. Its unit is a 372nd of the screen's width: about a millimeter.
 * @param {{amber?: string, white?: string}} [o]  the colors of the edges around the screen and the chip, the second for the one under the pointer
 */
export function createLaptop({ amber = "#ffb224", white = "#e9f1f1" } = {}) {
  const group = new THREE.Group(), lid = new THREE.Group();
  group.name = "laptop"; lid.name = "lid";
  const metal = new THREE.MeshStandardMaterial({ color: 0x98a6aa, metalness: 0.55, roughness: 0.44 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0c1214, metalness: 0.1, roughness: 0.6 });
  const key = new THREE.MeshStandardMaterial({ color: 0x222c30, metalness: 0, roughness: 0.55 });
  const soft = new THREE.MeshStandardMaterial({ color: 0x2c383d, metalness: 0, roughness: 0.55 });
  const pad = new THREE.MeshStandardMaterial({ color: 0x8b999e, metalness: 0.45, roughness: 0.32 });
  const rim = new THREE.MeshStandardMaterial({ color: 0x5b696e, metalness: 0.6, roughness: 0.35 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x030506, metalness: 0, roughness: 0.12 });
  const pane = new THREE.MeshStandardMaterial({ color: 0xc4e4ea, metalness: 0, roughness: 0.1, transparent: true, opacity: 0.14, depthWrite: false });
  const board = new THREE.MeshStandardMaterial({ color: 0x0f3029, metalness: 0, roughness: 0.75 });
  // it takes no light, or the glow just above it would leave a spot
  const plastic = new THREE.MeshBasicMaterial({ color: 0x161e21, toneMapped: false });
  const gold = new THREE.MeshStandardMaterial({ color: 0xb79a55, metalness: 0.9, roughness: 0.35 });
  const lit = { screen: new THREE.MeshBasicMaterial({ color: amber, toneMapped: false }), chip: new THREE.MeshBasicMaterial({ color: amber, toneMapped: false }) };
  const { half, deep, thick } = BODY;

  // the body: thinner towards the front, on four feet
  const base = round(-half, 0, half, deep, [5, 16, 16, 5], 12), edge0 = 1.6;
  group.add(new Slabs().add(base, -thick, 0, edge0, (x, z, y) => [x, y < -4 ? y + 4 * (z / deep) : y, z], { low: 6, steps: 4, open: true }).mesh("body", metal, { casts: true }));
  // its upper side has three holes: the keys stand in one, the pad lies in one, and through one the GPU can be seen
  const across = 152, from = 24, unit = (2 * across) / 14.5, row = 20.4, h = CHIP.side / 2;
  const tray = round(-across - 5, from - 5, across + 5, from + 5.6 * row + 4, 6, 8), bed = round(-77, 151, 77, 253, 7, 8), opening = round(CHIP.x - h, CHIP.z - h, CHIP.x + h, CHIP.z + h, 7, 8);
  const flatOf = (/** @type {P2[]} */ shape) => shape.map(([x, z]) => new THREE.Vector2(x, -z)), top = new THREE.Shape(flatOf(base.map(([x, z]) => [x * (1 - edge0 / half), deep / 2 + (z - deep / 2) * (1 - edge0 / (deep / 2))])));
  top.holes.push(...[tray, bed, opening].map((s) => new THREE.Path(flatOf(s))));
  const deck = new THREE.Mesh(new THREE.ShapeGeometry(top), metal), under = new THREE.Mesh(deck.geometry, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: THREE.DoubleSide }));
  // its shadow in the holes comes from a sheet a little below it, or it would throw stripes on itself
  under.name = "deck's shadow"; under.rotation.x = -Math.PI / 2; under.position.y = -1; under.castShadow = true;
  deck.name = "deck"; deck.rotation.x = -Math.PI / 2; deck.receiveShadow = true;
  group.add(deck, under, new Slabs().hole(tray, 3.6, 0.5).hole(bed, 2.6, 0.3).hole(opening, 7.5, 0.8).mesh("sides of the holes", rim));
  const holes = new Slabs();
  for (const x of [-170, 170]) for (const z of [22, deep - 26]) holes.add(round(x - 14, z - 3, x + 14, z + 3, 3, 3), -thick - 2.4, -thick + 2, 0.6);
  // sockets on both sides
  for (const { x, at } of [{ x: -half, at: [[30, 12], [50, 12], [76, 7]] }, { x: half, at: [[34, 12], [58, 16]] }]) for (const [z, w] of at) holes.add(round(z, -7.4, z + w, -3.4, 1.9, 3), -1, 0.35, 0.1, (u, v, h) => [x + Math.sign(x) * h, v, u]);
  // the speakers
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) for (let j = 0; j < 19; j++) { const x = s * (167 + i * 7), z = 27 + j * 6; holes.add(round(x - 1.3, z - 1.3, x + 1.3, z + 1.3, 1.2, 1), -1, 0.2, 0.05); }
  // the floors under the keys and around the pad
  holes.add(tray, -4.2, -3.4, 0.1).add(bed, -3.4, -2.4, 0.1);
  group.add(holes.mesh("trays, sockets and feet", dark));
  // the notch where a finger opens it
  group.add(new Slabs().add(round(-30, deep - 5, 30, deep + 0.6, 2, 2), -3.4, 0.25, 0.5).mesh("notch", rim));

  // the keys, level with the deck: letters are darker than what is around them
  const letters = new Slabs(), others = new Slabs();
  const cap = (/** @type {Slabs} */ to, /** @type {number} */ x0, /** @type {number} */ z0, /** @type {number} */ x1, /** @type {number} */ z1) => to.add(round(x0 + 1.1, z0 + 1.1, x1 - 1.1, z1 - 1.1, 2.2, 3), -3.4, 0.2, 0.9, onDeck, { low: 0 });
  let z = from;
  ROWS.forEach(({ high, keys }, r) => {
    let x = -across; const d = high * row;
    for (const k of keys) {
      const w = (typeof k === "number" ? k : 1) * unit;
      if (typeof k === "number") cap(k === 1 && r > 0 && r < 5 ? letters : others, x, z, x + w, z + d);
      else { cap(others, x, z + d / 2, x + w, z + d); if (k === "both") cap(others, x, z, x + w, z + d / 2); }
      x += w;
    }
    z += d;
  });
  group.add(letters.mesh("letter keys", key), others.mesh("other keys", soft));
  // the pad lies a little lower than the deck
  group.add(new Slabs().add(round(-75.8, 152.2, 75.8, 251.8, 6, 8), -2.6, -1.1, 0.3).mesh("pad", pad));

  // the GPU: a board below the deck, on it the chip, and over it a window that closes level with the deck
  const chip = new THREE.Group(), p = h * FACE.package;
  chip.name = "chip"; chip.position.set(CHIP.x, 0, CHIP.z);
  chip.add(new Slabs().add(round(-h, -h, h, h, 7, 8), -8, -7, 0.1).mesh("board", board), new Slabs().add(round(-p, -p, p, p, 3), -7.2, -4, 0.7).mesh("package", plastic));
  const contacts = new Slabs(), out = (h + p) / 2 - 0.4;
  for (let i = 0; i < 13; i++) for (const s of [-1, 1]) { const at = -p + 5 + (i * (2 * p - 10)) / 12, off = s * out; for (const [x, y, a, b] of [[at, off, 1.3, 2.2], [off, at, 2.2, 1.3]]) contacts.add(round(x - a, y - b, x + a, y + b, 0.5, 1), -7.2, -6.2, 0.1); }
  chip.add(contacts.mesh("contacts", gold));
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = PIXELS;
  const face = new THREE.CanvasTexture(canvas); face.colorSpace = THREE.SRGBColorSpace; face.anisotropy = 8;
  const cores = new THREE.Mesh(new THREE.PlaneGeometry(2 * p, 2 * p), new THREE.MeshBasicMaterial({ map: face, transparent: true, toneMapped: false }));
  cores.name = "cores and name"; cores.rotation.x = -Math.PI / 2; cores.position.y = -3.9;
  chip.add(cores);
  const window = new Slabs().add(round(-h, -h, h, h, 7, 8), -1.2, -0.2, 0.1).mesh("window", pane);
  window.renderOrder = 1; chip.add(window);
  // light is work: it falls on the board and the sides around the chip
  const glow = new THREE.PointLight(0x78f3cf, 0, 120, 1.2);
  glow.position.y = -1.5; chip.add(glow);
  group.add(chip);

  // the hinge, and the lid that turns on it
  const hinge = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.2, 300, 14), dark);
  hinge.name = "hinge"; hinge.rotation.z = Math.PI / 2; hinge.position.set(0, 1.5, -1); group.add(hinge);
  lid.position.set(0, 3, -4); lid.rotation.x = -LEAN;
  lid.add(new Slabs().add(round(-LID.half, 0, LID.half, LID.high, [4, 15, 15, 4], 12), -LID.thick, 0, 1.4, flat, { steps: 4 }).mesh("lid's case", metal, { casts: true }));
  lid.add(new Slabs().add(round(-LID.half + 3, 5, LID.half - 3, LID.high - 3, [3, 12, 12, 3], 12), -0.5, 0.15, 0.05, flat).mesh("glass", glass));
  lid.add(new Slabs().add(round(-2, LID.high - 11, 2, LID.high - 7, 2, 3), 0, 0.8, 0.1, flat).mesh("camera", soft));
  // on its back a cube, the first thing the GPU draws
  const R = 25, corner = (/** @type {number} */ k) => /** @type {P2} */ ([-R * Math.sin((k * Math.PI) / 3), 150 + R * Math.cos((k * Math.PI) / 3)]);
  for (const [name, color, ...ks] of /** @type {[string, number, number, number, number][]} */ ([["cube's top", 0xb9e8dc, 5, 0, 1], ["cube's left", 0x3f9c86, 1, 2, 3], ["cube's right", 0x1c6ed0, 3, 4, 5]])) {
    const shape = [/** @type {P2} */ ([0, 150]), ...ks.map(corner)], mx = shape.reduce((s, p) => s + p[0], 0) / 4, my = shape.reduce((s, p) => s + p[1], 0) / 4;
    lid.add(new Slabs().add(shape.map(([x, y]) => [mx + (x - mx) * 0.93, my + (y - my) * 0.93]), -LID.thick - 0.7, -LID.thick + 1, 0.3, flat).mesh(name, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.25, roughness: 0.4 })));
  }
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), pictureShader());
  screen.name = "screen"; screen.scale.set(SCREEN.wide, 1, 1); screen.position.z = GLASS; lid.add(screen);
  const shine = new THREE.PointLight(0xffffff, 0, 420, 1);
  shine.position.set(0, 130, 40); lid.add(shine);
  group.add(lid);

  /** A thin frame around one of the two places, as one flat shape with a hole. @param {"screen" | "chip"} of @param {number} w @param {number} d @param {number} wide @param {number} r */
  const frame = (of, w, d, wide, r) => {
    const s = new THREE.Shape(round(-w / 2 - wide, -d / 2 - wide, w / 2 + wide, d / 2 + wide, r + wide, 8).map(([x, y]) => new THREE.Vector2(x, y)));
    s.holes.push(new THREE.Path(round(-w / 2, -d / 2, w / 2, d / 2, r, 8).map(([x, y]) => new THREE.Vector2(x, y))));
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s), lit[of]);
    m.name = `${of}'s edge`;
    return m;
  };
  const edge = frame("chip", CHIP.side, CHIP.side, 2, 7);
  edge.rotation.x = -Math.PI / 2; edge.position.y = CHIP.high + 0.3; chip.add(edge);
  /** @type {THREE.Mesh | null} */ let around = null;

  /** @type {THREE.DataTexture | null} */ let texture = null;
  let drawn = "";
  const { uniforms } = screen.material;
  return {
    group,
    /**
     * What the screen shows: its pixels, from the top left one, as red, green, blue and 255.
     * @param {Uint8Array} rgba @param {number} width @param {number} height @param {string} grid  the color of the lines between them
     */
    show(rgba, width, height, grid) {
      if (!texture || texture.image.width !== width || texture.image.height !== height) {
        texture?.dispose();
        texture = new THREE.DataTexture(new Uint8Array(rgba.length), width, height);
        // the first row of the data is at the top
        const uv = screen.geometry.getAttribute("uv");
        for (let i = 0; i < 4; i++) uv.setY(i, i < 2 ? 0 : 1);
        const tall = (SCREEN.wide * height) / width;
        screen.scale.y = tall; screen.position.y = SCREEN.bottom + tall / 2;
        uniforms.picture.value = texture; uniforms.size.value.set(width, height);
        if (around) { lid.remove(around); around.geometry.dispose(); }
        around = frame("screen", SCREEN.wide, tall, 1.8, 0.5);
        around.position.set(0, SCREEN.bottom + tall / 2, GLASS); lid.add(around);
      }
      /** @type {Uint8Array} */ (texture.image.data).set(rgba);
      texture.needsUpdate = true;
      const line = parseInt(grid.slice(1), 16);
      uniforms.grid.value.setRGB((line >> 16) / 255, ((line >> 8) & 255) / 255, (line & 255) / 255, THREE.LinearSRGBColorSpace);
      // a bright picture lights the keys
      const sum = [0, 0, 0];
      for (let i = 0; i < rgba.length; i += 4) for (let c = 0; c < 3; c++) sum[c] += (rgba[i + c] / 255) ** 2.2;
      const n = rgba.length / 4;
      shine.color.setRGB(sum[0] / n, sum[1] / n, sum[2] / n); shine.intensity = 260;
    },
    /** Which of the two places the pointer is on: its edge is white then. @param {"screen" | "chip" | null} place */
    mark(place) { for (const of of /** @type {const} */ (["screen", "chip"])) lit[of].color.set(of === place ? white : amber); },
    /** What the chip does: each of its cores, and which share of them runs. @param {Core[]} all @param {number} busy  0 to 1 */
    work(all, busy) {
      glow.intensity = 70 * busy;
      const now = JSON.stringify(all), g = canvas.getContext("2d");
      if (now === drawn || !g) return;
      drawn = now;
      // the canvas covers the package only
      const on = (/** @type {number} */ a) => ((a - (1 - FACE.package) / 2) / FACE.package) * PIXELS, places = coresOn(all.length);
      g.clearRect(0, 0, PIXELS, PIXELS);
      g.fillStyle = "#e9f1f1"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `700 ${(FACE.name.high / FACE.package) * PIXELS * 1.25}px "Helvetica Neue", Arial, sans-serif`;
      g.fillText(NAME, PIXELS / 2, on(FACE.name.y));
      all.forEach(({ fill, line }, i) => {
        const x = on(places[i].x), y = on(places[i].y), cell = (places[i].side / FACE.package) * PIXELS, wide = cell * 0.07;
        g.beginPath(); g.roundRect(x + wide / 2, y + wide / 2, cell - wide, cell - wide, cell * 0.12);
        if (fill) { g.fillStyle = fill; g.fill(); }
        if (line) { g.strokeStyle = line; g.lineWidth = wide; g.stroke(); }
      });
      face.needsUpdate = true;
    },
  };
}
/** @typedef {ReturnType<typeof createLaptop>} Laptop */
