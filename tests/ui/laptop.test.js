// The laptop is seen through one camera, so the ways into the screen and the chip end exactly
// where the flat views begin.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CHIP, between, cameraOf, chipPose, inside, onChip, onScreen, restPose, screenPose } from "../../js/ui/laptop.js";

const PICTURE = { width: 48, height: 30 };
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
    const cam = cameraOf(restPose(w, h));
    const screen = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => cam.at(onScreen(a, b, PICTURE))), chip = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => cam.at(onChip(a, b)));
    for (const [x, y] of [...screen, ...chip]) assert.ok(x > 0 && x < w && y > 0 && y < h, `${w} × ${h}: ${x}, ${y} is off the stage`);
    const middle = cam.at(onScreen(0.5, 0.5, PICTURE)), own = cam.at(onChip(0.5, 0.5));
    assert.ok(inside(screen, ...middle) && !inside(chip, ...middle), `${w} × ${h}: the screen`);
    assert.ok(inside(chip, ...own) && !inside(screen, ...own), `${w} × ${h}: the chip`);
  }
});

test("a way begins at one pose and ends at the other", () => {
  const a = restPose(860, 306), b = chipPose(860, 306);
  for (const [t, pose] of /** @type {const} */ ([[0, a], [1, b]])) {
    const got = cameraOf(between(a, b, t)), want = cameraOf(pose);
    for (const p of /** @type {[number, number, number][]} */ ([[0, 0, 0], [CHIP.side, 5, CHIP.z], [-196, 260, -70]])) near(got.at(p), want.at(p), `at ${t}`);
  }
});
