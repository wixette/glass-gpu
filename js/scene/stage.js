// The laptop's stage (U47): three.js's renderer, a studio's light, and the camera, which is
// turned, moved and zoomed by hand as in the 8800 and Leibniz simulators. It draws on a canvas
// of its own, which the page copies into its view, under the names and the outlines.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createLaptop } from "./laptop.js";
import { BODY, EYE, MIDDLE, between } from "./pose.js";

/** @typedef {import("./pose.js").Pose} Pose */

const NEAREST = 420, FARTHEST = 2300;
/** How far the middle of the view can be moved from the laptop's own. */
const STRAY = 280;
/** If a frame takes longer than this while the camera moves, it does without shadows and fine pixels: in ms. */
const SLOW = 45;

/** What the metal reflects: a dim room with softboxes above left, at the right and behind. */
function studio() {
  const room = new THREE.Scene();
  room.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, color: 0x33464c })));
  for (const { w, h, light, at } of [{ w: 6, h: 3.5, light: 7, at: [-4, 6, 4] }, { w: 1.4, h: 5, light: 5, at: [6, 2.5, 1] }, { w: 8, h: 1.2, light: 4, at: [0, 4, -6] }]) {
    const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), box = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    m.color.setScalar(light); box.position.set(at[0], at[1], at[2]); box.lookAt(0, 0, 0);
    room.add(box);
  }
  return room;
}

/** A pool of light that the laptop stands in: without it, its shadow would fall on black. */
function pool() {
  const c = document.createElement("canvas"), g = c.getContext("2d");
  c.width = c.height = 256;
  if (g) { const r = g.createRadialGradient(128, 128, 0, 128, 128, 128); for (const [at, a] of [[0, 0.5], [0.45, 0.3], [0.75, 0.09], [1, 0]]) r.addColorStop(at, `rgba(104, 148, 158, ${a})`); g.fillStyle = r; g.fillRect(0, 0, 256, 256); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(1240, 1240), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
}

/**
 * Throws if there is no WebGL.
 * @param {{changed: () => void, still?: boolean}} o  `changed`: the camera moved, draw again; `still`: nothing glides on its own
 */
export function createStage({ changed, still = false }) {
  // asked for here, since three.js would report an error where there is none
  const open = (/** @type {WebGLContextAttributes} */ o) => document.createElement("canvas").getContext("webgl2", { alpha: true, stencil: false, ...o });
  let quick = open({ antialias: true, failIfMajorPerformanceCaveat: true });
  // some browsers draw on the processor without calling that a caveat
  if (quick && /swiftshader|llvmpipe|software|basic render/i.test(String(quick.getParameter(quick.getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL ?? quick.RENDERER)))) { quick.getExtension("WEBGL_lose_context")?.loseContext(); quick = null; }
  const context = quick ?? open({ antialias: false });
  if (!context) throw new Error("no WebGL");
  const renderer = new THREE.WebGLRenderer({ canvas: context.canvas, context, antialias: !!quick, alpha: true });
  // it keeps the hue of colors that are bright, as in the series
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = !!quick;
  // neither the light nor the parts move, so the shadow is drawn once
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  const scene = new THREE.Scene(), laptop = createLaptop(), room = studio(), pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(room, 0.03).texture;
  pmrem.dispose();
  room.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); o.material.dispose(); } });
  scene.add(laptop.group);

  const key = new THREE.DirectionalLight(0xfff4e6, 1.7);
  key.position.set(-380, 700, 470); key.target.position.set(0, 0, 120); key.castShadow = !!quick;
  key.shadow.mapSize.set(2048, 2048); key.shadow.normalBias = 0.7; key.shadow.radius = 5;
  Object.assign(key.shadow.camera, { left: -460, right: 460, top: 460, bottom: -460, near: 100, far: 1700 });
  scene.add(key, key.target);
  // from behind, so that the back of the lid isn't lost in the dark
  const back = new THREE.DirectionalLight(0xcfe6ee, 1.1);
  back.position.set(320, 420, -900); scene.add(back);
  const floor = -BODY.thick - 2.6, light = pool(), shade = new THREE.Mesh(new THREE.PlaneGeometry(1240, 1240), new THREE.ShadowMaterial({ opacity: 0.5 }));
  light.position.set(-20, floor - 1, 130); shade.position.set(0, floor, 130); shade.receiveShadow = true;
  for (const m of [light, shade]) m.rotation.x = -Math.PI / 2;
  light.renderOrder = -2; shade.renderOrder = -1;
  scene.add(light, shade);

  // ---- the camera by hand
  const camera = new THREE.PerspectiveCamera(30, 1, 40, 4000), controls = new OrbitControls(camera);
  controls.enableDamping = !still;
  controls.screenSpacePanning = true;
  controls.minDistance = NEAREST; controls.maxDistance = FARTHEST;
  // down to just above the table
  controls.maxPolarAngle = Math.PI * 0.49;
  /** Where the page puts the laptop at first. @type {Pose | null} */ let rest = null;
  /** The reader has turned, moved or zoomed it: the camera is theirs, until it is reset. */
  let theirs = false;
  /** The page itself moves the camera. */ let ours = false;
  let asked = 0, dirty = false, held = false;
  /** On the way to a pose that a key or a button asked for. @type {{from: Pose, to: Pose, start: number, ms: number, home: boolean} | null} */ let glide = null;

  /** @param {Pose} p */
  function take({ target, yaw, pitch, eye }) {
    ours = true;
    controls.target.set(...target);
    camera.position.setFromSphericalCoords(eye, Math.PI / 2 - pitch, yaw).add(controls.target);
    controls.update();
    ours = false;
  }
  /** The camera as a pose. A nearer eye sees larger. @returns {Pose | null} */
  function now() {
    if (!rest || !theirs) return rest;
    const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target)), { x, y, z } = controls.target;
    return { ...rest, target: [x, y, z], yaw: s.theta, pitch: Math.PI / 2 - s.phi, eye: s.radius, scale: (rest.scale * rest.eye) / s.radius };
  }
  function ask() { asked ||= requestAnimationFrame(frame); }
  function frame(/** @type {number} */ time) {
    asked = 0;
    if (glide || held) pace(time);
    if (glide) {
      const at = Math.min(1, (time - glide.start) / glide.ms);
      take(between(glide.from, glide.to, at));
      dirty = true;
      if (at === 1) { if (glide.home) theirs = false; glide = null; } else ask();
    } else if (theirs) controls.update();
    // the middle of the view stays near the laptop, so that it can't be lost
    const off = controls.target.clone().sub(new THREE.Vector3(...MIDDLE)), far = off.length();
    if (far > STRAY) { off.multiplyScalar(STRAY / far - 1); controls.target.add(off); camera.position.add(off); dirty = true; }
    if (dirty) { dirty = false; changed(); }
  }
  controls.addEventListener("start", () => { held = true; });
  controls.addEventListener("end", () => { held = false; ask(); });
  controls.addEventListener("change", () => { if (ours) return; glide = null; theirs = dirty = true; ask(); });
  /** @param {Pose} to @param {number} ms @param {boolean} [home] */
  function go(to, ms, home = false) {
    const from = now();
    if (!from) return;
    theirs = true;
    glide = { from, to, start: performance.now(), ms: still ? 1 : ms, home };
    ask();
  }
  /** Where the camera is, or is on its way to. */
  const next = () => glide?.to ?? now();
  /** @param {number} v @param {number} a @param {number} b */
  const within = (v, a, b) => Math.max(a, Math.min(b, v));

  /** How long the last frames of a movement took, in ms. */ const gaps = /** @type {number[]} */ ([]);
  /** Without a graphics chip, or on a slow one. */ let lite = !quick;
  let last = 0, lost = false;
  /** One more frame of a movement. @param {number} time */
  function pace(time) {
    const gap = time - last;
    last = time;
    if (lite || gap <= 0 || gap > 400) return;
    gaps.push(gap);
    if (gaps.length > 15) gaps.shift();
    // the one in the middle: a pause in a drag, or a hitch, says nothing
    if (gaps.length < 15 || [...gaps].sort((a, b) => a - b)[7] < SLOW) return;
    lite = true;
    renderer.shadowMap.enabled = key.castShadow = false;
    scene.traverse((o) => { if (o instanceof THREE.Mesh) o.material.needsUpdate = true; });
  }
  renderer.domElement.addEventListener("webglcontextlost", () => { lost = true; changed(); });
  renderer.domElement.addEventListener("webglcontextrestored", () => { lost = false; renderer.shadowMap.needsUpdate = true; changed(); });

  return {
    laptop,
    /** False while the browser has taken WebGL away. */
    get works() { return !lost; },
    get theirs() { return theirs; },
    get held() { return held; },
    get lite() { return lite; },
    gaps, pace,
    /**
     * From where the laptop is seen in this room: as the page puts it, or as the reader turned it.
     * @param {Pose} home  where it is at first @param {number} w @param {number} h @returns {Pose}
     */
    look(home, w, h) {
      rest = home;
      // the controls measure a drag by the camera's own angle and shape
      camera.fov = (2 * Math.atan(h / 2 / (home.scale * EYE)) * 180) / Math.PI; camera.aspect = w / h;
      // a drag turns it as far on a low stage as on a high one: once around needs more than the width
      controls.rotateSpeed = (Math.max(0.0055, Math.min(0.011, 3.6 / w)) * h) / (2 * Math.PI);
      if (!theirs) take(home);
      return now() ?? home;
    },
    /** Draws it. @param {Pose} pose @param {number} w @param {number} h @returns {HTMLCanvasElement} */
    draw({ target, yaw, pitch, eye, scale, cx, cy }, w, h) {
      const k = lite ? 1 : Math.min(devicePixelRatio || 1, 2), size = renderer.getSize(new THREE.Vector2());
      if (renderer.getPixelRatio() !== k) renderer.setPixelRatio(k);
      if (size.x !== w || size.y !== h) renderer.setSize(w, h, false);
      const view = new THREE.PerspectiveCamera((2 * Math.atan(h / 2 / (scale * eye)) * 180) / Math.PI, w / h, Math.max(20, eye - 900), eye + 1400), at = new THREE.Vector3(...target);
      view.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h);
      view.position.setFromSphericalCoords(eye, Math.PI / 2 - pitch, yaw).add(at);
      // from straight above, what is up on the canvas is the laptop's far side
      view.up.set(-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch));
      view.lookAt(at);
      renderer.render(scene, view);
      return renderer.domElement;
    },
    /** @param {HTMLElement | null} e  that is dragged on; null: none */
    drag(e) {
      if (controls.domElement === e) return;
      if (controls.domElement) controls.disconnect();
      controls.domElement = /** @type {any} */ (e);
      if (e) controls.connect(e);
    },
    /** @param {number} yaw @param {number} pitch  in radians */
    turn(yaw, pitch) { const p = next(); if (p) go({ ...p, yaw: p.yaw + yaw, pitch: within(p.pitch + pitch, Math.PI / 2 - controls.maxPolarAngle, Math.PI / 2 - 0.02) }, 180); },
    /** @param {number} factor  above 1: nearer */
    zoom(factor) { const p = next(); if (p) { const eye = within(p.eye / factor, NEAREST, FARTHEST); go({ ...p, eye, scale: (p.scale * p.eye) / eye }, 180); } },
    /** Moves the laptop on the canvas. @param {number} x @param {number} y  in pixels */
    move(x, y) {
      const p = next();
      if (!p) return;
      const right = new THREE.Vector3(Math.cos(p.yaw), 0, -Math.sin(p.yaw)), up = new THREE.Vector3(-Math.sin(p.yaw) * Math.sin(p.pitch), Math.cos(p.pitch), -Math.cos(p.yaw) * Math.sin(p.pitch));
      const { x: a, y: b, z: c } = new THREE.Vector3(...p.target).addScaledVector(right, -x / p.scale).addScaledVector(up, y / p.scale);
      go({ ...p, target: [a, b, c] }, 180);
    },
    /** Back to where it was at first. @param {boolean} [atOnce] */
    reset(atOnce = false) {
      if (atOnce) { glide = null; theirs = false; if (rest) take(rest); } else if (theirs && rest) go(rest, 400, true);
    },
  };
}
/** @typedef {ReturnType<typeof createStage>} Stage */
