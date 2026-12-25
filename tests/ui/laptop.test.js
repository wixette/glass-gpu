// The laptop is seen through one camera, whoever draws it, so the ways into the screen and the
// chip end exactly where the flat views begin.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CHIP, CORNERS, EYE, FACE, between, cameraOf, chipPose, coresOn, onChip, onScreen, restPose, screenPose, seesChip, seesScreen } from "../../js/scene/pose.js";
import { inside } from "../../js/ui/laptop.js";

const PICTURE = { width: 48, height: 30 };
/** @typedef {[number, number]} P2 */
/** @param {number[]} a @param {number[]} b @param {string} what */
const near = (a, b, what) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-6, `${what}: ${a} is not ${b}`));

test("at the end of the way into the screen, every pixel is where the picture view has it", () => {
  for (const room of [{ x: 40, y: 32, w: 480, h: 300 }, { x: 20, y: 14, w: 141.5, h: 88.4375 }]) {
    const cam = cameraOf(screenPose(room, PICTURE));
    for (const x of [0, 1, 24, 47, 48]) for (const y of [0, 7, 30]) near(cam.at(onScreen(x / 48, y / 30, PICTURE)), [room.x + (x / 48) * room.w, room.y + (y / 30) * room.h], `pixel ${x}, ${y}`);
  }
});

test("the way into the chip ends straight above it: a square in the middle", () => {
  const cam = cameraOf(chipPose(600, 300)), side = 300 * 0.86;
  near(cam.at(onChip(0, 0)), [300 - side / 2, 150 - side / 2], "its far left corner");
  near(cam.at(onChip(1, 1)), [300 + side / 2, 150 + side / 2], "its near right corner");
});

test("the laptop fits into every stage, and the screen and the chip are apart on it", () => {
  for (const [w, h] of [[1200, 700], [860, 306], [376, 150], [420, 152], [300, 600]]) {
    const cam = cameraOf(restPose(w, h)), corners = [[0, 0], [1, 0], [1, 1], [0, 1]], at = `${w} × ${h}`;
    const screen = corners.map(([a, b]) => cam.at(onScreen(a, b, PICTURE))), chip = corners.map(([a, b]) => cam.at(onChip(a, b)));
    for (const [x, y] of CORNERS.map(cam.at)) assert.ok(x > 0 && x < w && y > 0 && y < h, `${at}: ${x}, ${y} is off the stage`);
    const middle = cam.at(onScreen(0.5, 0.5, PICTURE)), own = cam.at(onChip(0.5, 0.5));
    assert.ok(inside(screen, ...middle) && !inside(chip, ...middle), `${at}: the screen`);
    assert.ok(inside(chip, ...own) && !inside(screen, ...own), `${at}: the chip`);
  }
});

test("a way begins at one pose and ends at the other, the shorter way round", () => {
  const a = { ...restPose(860, 306), yaw: 3, eye: 600 }, b = { ...chipPose(860, 306), yaw: -3 };
  for (const [t, pose] of /** @type {const} */ ([[0, a], [1, b]])) {
    const got = cameraOf(between(a, b, t)), want = cameraOf(pose);
    for (const p of /** @type {[number, number, number][]} */ ([[0, 0, 0], [CHIP.side, 5, CHIP.z], [-196, 260, -70]])) near(got.at(p), want.at(p), `at ${t}`);
  }
  assert.ok(Math.abs(between(a, b, 0.5).yaw - Math.PI) < 0.01);
});

test("what can't be seen can't be selected: the screen from behind, the chip through the lid or from below", () => {
  const from = (/** @type {number} */ yaw, /** @type {number} */ pitch) => cameraOf({ ...restPose(860, 306), yaw, pitch, eye: EYE }).from;
  for (const [yaw, pitch, screen, chip, what] of /** @type {[number, number, boolean, boolean, string][]} */ ([
    [-0.42, 0.5, true, true, "at first"], [0, 1.5, true, true, "from above"], [Math.PI, 0.35, false, false, "from behind, low"], [Math.PI, 1, false, true, "from behind, high"],
    [Math.PI - 0.9, 0.4, false, true, "from behind, past the lid"], [0, -0.2, true, false, "from below"],
  ])) assert.deepEqual([seesScreen(from(yaw, pitch)), seesChip(from(yaw, pitch))], [screen, chip], what);
});

test("the cores are on the chip, apart from one another and from its name", () => {
  const edge = (1 - FACE.package) / 2;
  for (let n = 1; n <= 8; n++) {
    const all = coresOn(n);
    assert.equal(all.length, n);
    all.forEach((a, i) => {
      assert.ok(a.x > edge && a.y > edge && a.x + a.side < 1 - edge && a.y + a.side < FACE.name.y - FACE.name.high / 2, `core ${i + 1} of ${n}`);
      for (const b of all.slice(0, i)) assert.ok(Math.abs(a.x - b.x) > a.side - 1e-9 || Math.abs(a.y - b.y) > a.side - 1e-9, `${n} cores overlap`);
    });
  }
});
