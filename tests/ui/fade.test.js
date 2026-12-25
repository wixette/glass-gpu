// While it plays, lanes fade from one state's color to the next (U46).
import assert from "node:assert/strict";
import { test } from "node:test";
import { STATE } from "../../js/gpu/machine.js";
import { createFade } from "../../js/ui/fade.js";
import { laneLook } from "../../js/ui/paint.js";

test("a lane goes toward its new color while it plays, and has it at once when it stops", () => {
  const f = createFade();
  f.begin(true, 0);
  assert.deepEqual(f.to(1, [0]), [0]);
  let last = 0;
  for (let at = 16; at <= 160; at += 16) { f.begin(true, at); const [v] = f.to(1, [100]); assert.ok(v > last && v < 100); last = v; }
  assert.ok(last > 40 && last < 70, `after 160 ms it is about half way: ${last}`);
  f.begin(true, 2000);
  assert.ok(f.to(1, [100])[0] > 99.9);
  f.begin(false, 2016);
  assert.equal(f.on, false);
  // playing again begins with the state's own color, not with what was mixed before
  f.begin(true, 5000);
  assert.deepEqual(f.to(1, [7]), [7]);
});

test("how fast it fades doesn't depend on how often it is drawn", () => {
  const at = (/** @type {number} */ step) => { const f = createFade(); f.begin(true, 0); f.to(1, [0]); let v = 0; for (let t = step; t <= 240; t += step) { f.begin(true, t); v = f.to(1, [1])[0]; } return v; };
  assert.ok(Math.abs(at(8) - at(48)) < 1e-9);
});

test("lanes are kept apart, and every look has numbers to mix", () => {
  const f = createFade();
  f.begin(true, 0);
  f.to(1, [0]); f.to(2, [50]);
  f.begin(true, 100);
  assert.deepEqual(f.to(2, [50]), [50]);
  for (const state of Object.values(STATE)) for (const size of [3, 8, 20]) { const look = laneLook(state, false, "#20292c", size); assert.equal(look.length, 7); assert.ok(look.every(Number.isFinite), `state ${state}, size ${size}`); }
});
