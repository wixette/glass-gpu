// The session: whatever way a frame or a cycle is reached, it is the same.
import assert from "node:assert/strict";
import { test } from "node:test";
import { PRESETS } from "../../js/gpu/config.js";
import { NOW, STATUS, machineState } from "../../js/gpu/machine.js";
import { finish, openSession } from "../../js/run/session.js";
import { cube } from "../../js/workloads/cube.js";
import { mlp } from "../../js/workloads/mlp.js";
import { KERNELS, program } from "../kernels.js";

const open = (more = {}) => openSession({ config: PRESETS.standard, workload: cube, programs: KERNELS, ...more });
/** @param {ReturnType<typeof open>} s @param {number} c */
const at = (s, c) => Buffer.from(finish(s.seek(c)).copy);

test("a frame run again, or frozen, equals its first run", () => {
  const s = openSession({ config: PRESETS.standard, workload: mlp, programs: KERNELS });
  const first = Array.from({ length: 6 }, () => finish(s.run()));
  assert.equal(s.frames, 6);
  for (const n of [3, 0, 5, 5, 2]) {
    assert.deepEqual(finish(s.run(n)), first[n]);
    const { recording, ...frozen } = finish(s.freeze(n));
    assert.deepEqual(frozen, first[n]);
    assert.equal(recording.end, first[n].cycles);
  }
  assert.equal(s.frames, 6);
  assert.equal(finish(s.run()).frame, 6);
  assert.throws(() => finish(s.run(9)), RangeError);
});

test("any cycle, reached in any way, is the same machine", () => {
  const s = open();
  const { cycles, launches } = finish(s.freeze(0));
  const wanted = [0, 1, 2, launches[0].cycles - 1, launches[0].cycles, launches[0].cycles + 1, 4095, 4096, 4097, 8000, cycles - 1, cycles];
  const forward = wanted.map((c) => at(s, c));
  for (const i of [...wanted.keys()].reverse()) assert.ok(at(s, wanted[i]).equals(forward[i]), `cycle ${wanted[i]}, going back`);
  // without any copies on the way
  const other = open({ copiesLimit: 1 });
  finish(other.freeze(0));
  assert.equal(other.copies.stops, 1);
  for (const i of [7, 3, 11, 0, 9]) assert.ok(at(other, wanted[i]).equals(forward[i]), `cycle ${wanted[i]}, without copies`);
  // step by step
  for (let c = 4090; c < 4100; c++) at(s, c);
  assert.ok(at(s, 4097).equals(forward[8]));
});

test("where two launches meet, the next one has begun", () => {
  const s = open(), { launches, cycles } = finish(s.freeze(0));
  const meet = finish(s.seek(launches[0].cycles));
  assert.deepEqual([meet.kernel, meet.start], ["triangle", launches[0].cycles]);
  const { now } = machineState(s.config, meet.copy);
  assert.deepEqual([now[NOW.status], now[NOW.cycle], now[NOW.launch]], [STATUS.running, 0, 2]);
  const last = finish(s.seek(cycles));
  assert.deepEqual([last.kernel, last.start], ["raster", cycles - launches[2].cycles]);
  assert.equal(machineState(s.config, last.copy).now[NOW.status], STATUS.done);
});

test("copies are used again if they are given back", () => {
  const s = open();
  finish(s.freeze(0));
  const { copy } = finish(s.seek(500)), kept = Buffer.from(copy.slice(0));
  assert.equal(finish(s.seek(900, copy)).copy, copy);
  assert.ok(Buffer.from(finish(s.seek(500, copy)).copy).equals(kept));
});

test("old frames stay within reach when their copies don't fit any more", () => {
  const s = open({ copiesLimit: 3 * 2 ** 20 });
  const cycles = Array.from({ length: 25 }, () => finish(s.run()).cycles);
  assert.ok(s.copies.starts <= 6, `${s.copies.starts} copies`);
  for (const n of [17, 3, 24, 0]) assert.equal(finish(s.run(n)).cycles, cycles[n]);
});

test("a run that is dropped in the middle leaves no trace", () => {
  const s = open(), clean = open();
  const expected = [0, 1, 2].map(() => finish(clean.run()));
  for (const steps of [1, 2, 4]) { const run = s.run(); for (let i = 0; i < steps; i++) run.next(); }
  assert.equal(s.frames, 0);
  assert.deepEqual(finish(s.run()), expected[0]);
  const freeze = s.freeze(0);
  freeze.next(); freeze.next();
  assert.deepEqual(finish(s.run()), expected[1]);
  finish(s.freeze(1));
  s.seek(9000).next();
  assert.deepEqual(finish(s.run()), expected[2]);
});

test("launch numbers lead back to their frames", () => {
  const s = open();
  for (let i = 0; i < 4; i++) finish(s.run());
  assert.deepEqual([0, 1, 3, 4, 12, 13].map(s.frameOf), [-1, 0, 0, 1, 3, -1]);
});

test("a kernel that fails can be frozen and looked at", () => {
  const broken = { ...KERNELS, triangle: program(".args indices, corners, out, colors, cull, light_x, light_y, light_z\nLI r1, 5\nLDC r2, c[out]\nLD r3, [r2-9999]\nEXIT") };
  const s = open({ programs: broken });
  const result = finish(s.run());
  assert.ok(result.failure);
  assert.deepEqual([result.failure.code, result.failure.kernel, result.failure.pc, result.failure.address], ["address-out-of-range", "triangle", 2, 512 - 9999]);
  assert.equal(s.frames, 0);
  const { recording, ...frozen } = finish(s.freeze(0));
  assert.deepEqual(frozen, result);
  assert.equal(recording.end, result.cycles);
  const { copy, kernel } = finish(s.seek(Infinity));
  assert.equal(kernel, "triangle");
  assert.equal(machineState(s.config, copy).registers[1], 5);
  finish(s.seek(3));
  assert.deepEqual(finish(s.run()), result, "and it fails again in the same way");
});

test("an endless loop stops at the cycle limit, and gives way on the way there", () => {
  const endless = { ...KERNELS, vertex: program(`.args corners, out, angle_y, angle_x, distance, scale, center_x, center_y\nloop: BRA loop`) };
  const s = open({ programs: endless, cycleLimit: 20000 });
  const run = s.run();
  let pauses = 0, step = run.next();
  while (!step.done) { pauses++; step = run.next(); }
  assert.equal(pauses, 5);
  assert.equal(step.value.failure?.code, "cycle-limit");
  assert.equal(step.value.cycles, 20000);
});

test("a wrong workload is refused", () => {
  assert.throws(() => open({ programs: {} }), /no program for vertex/);
  const wrong = { ...cube, frame: () => [{ launch: "vertex", threads: 8, args: { corners: 0 } }] };
  assert.throws(() => finish(open({ workload: wrong }).run()), /needs the argument out/);
});
