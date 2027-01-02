// A frozen frame of the cube: the triangle worked out again for each pixel is the one the
// kernel chose, every step of each pixel's trail is right (docs/mvp-plan.md, v0.0.2), and
// the corners and triangles appear on the picture when their threads write them (U13).
import assert from "node:assert/strict";
import { test } from "node:test";
import { assemble } from "../../js/gpu/asm.js";
import { PRESETS, configure } from "../../js/gpu/config.js";
import { STATE, machineState } from "../../js/gpu/machine.js";
import { finish, openSession } from "../../js/run/session.js";
import { warpAt } from "../../js/ui/core.js";
import { frozenFrame } from "../../js/ui/frozen.js";
import { BACKGROUND, CUBE, INDICES, TRIANGLES, cube, trianglesOf } from "../../js/workloads/cube.js";
import { mlp } from "../../js/workloads/mlp.js";
import { check, placeOf } from "../../js/workloads/regions.js";
import { KERNELS, SOURCES, program } from "../kernels.js";

/** @param {import("../../js/gpu/config.js").Config} config @param {Partial<import("../../js/workloads/cube.js").CubeParams>} [params] */
const open = (config, params) => openSession({ config, workload: cube, params, programs: KERNELS });
/** The launches of a cube frame. */
const LAUNCH = { corners: 0, triangles: 1, pixels: 2 };
/** @param {ReturnType<typeof open>} s @param {number} frame */
const frozen = (s, frame) => {
  for (let i = 0; i < frame; i++) finish(s.run());
  const result = finish(s.freeze(frame));
  return { result, view: frozenFrame(s.config, result, cube, s.params) };
};

test("the triangle worked out again gives the kernel's color for every pixel, a whole turn on every preset", () => {
  for (const config of Object.values(PRESETS)) {
    const s = open(config, { perTurn: 20 });
    for (let i = 0; i < 20; i++) {
      const { output } = finish(s.freeze(i));
      const { memory } = machineState(s.config, finish(s.seek(Infinity)).copy);
      const { triangle, color } = trianglesOf(memory.subarray(CUBE.triangles, CUBE.triangles + TRIANGLES * 16), s.params);
      assert.deepEqual(color, output, `${config.cores} cores, frame ${i}`);
      for (let p = 0; p < output.length; p++) assert.equal(triangle[p] < 0, output[p] === BACKGROUND);
    }
  }
});

test("the cube's description of its memory is good, and names every address in it", () => {
  const regions = cube.regions(cube.defaults);
  assert.deepEqual(check(regions, cube.kernels), []);
  assert.deepEqual(check([...regions, { ...regions[0], name: "again" }], cube.kernels), ["corners and again overlap"]);
  const at = placeOf(regions, CUBE.triangles + 5 * 16 + 2);
  assert.deepEqual(at && [at.region.name, at.record, at.word], ["triangles", 5, 2]);
  assert.equal(placeOf(regions, CUBE.indices), null, "the CPU's own words are in no region");
});

test("every pixel's trail is right, on every preset", () => {
  for (const config of Object.values(PRESETS)) for (const frame of [0, 7]) {
    const s = open(config), { result, view } = frozen(s, frame), { trace } = view;
    for (let p = 0; p < result.output.length; p++) assert.equal(view.pixel(p, view.end), result.output[p], "the picture is the one the kernel wrote");
    for (let p = 0; p < result.output.length; p++) {
      const { steps, none } = view.trail("pixels", p), [pixel] = steps[0].threads;
      const writer = trace.writerOf(CUBE.image + p);
      assert.ok(writer && writer.thread === p && writer.launch === LAUNCH.pixels, "the pixel's own thread wrote it");
      assert.equal(pixel.thread, p);
      assert.deepEqual(view.recordOf(LAUNCH.pixels, p), { held: view.image, record: p });
      assert.equal(pixel.made, writer.accepted);
      assert.equal(view.image?.appears[p], writer.accepted);
      assert.ok(pixel.begun >= 0 && pixel.begun <= pixel.made);
      assert.equal(pixel.core * s.config.warps + pixel.warp, trace.recording.requests.warp[writer.request], "it ran where the store came from");
      if (steps.length === 1) { assert.equal(none, "triangles"); assert.equal(result.output[p], BACKGROUND); continue; }
      assert.equal(steps.length, 3);
      assert.equal(none, null);
      const [triangle] = steps[1].threads, corners = steps[2].threads;
      // the pixel's thread loaded this triangle's color, which it does only when the pixel is inside
      const t = triangle.thread, colorWord = CUBE.triangles + t * 16 + 1;
      assert.deepEqual(steps[1].records, [t]);
      const load = trace.loadsOf(LAUNCH.pixels, p).find((a) => a.address === colorWord);
      assert.ok(load, `pixel ${p} never looked at triangle ${t}'s color`);
      assert.equal(load.value, result.output[p], "and that is the color it wrote");
      assert.equal(trace.sourceOf(load)?.thread, t, "which triangle's thread had written");
      assert.ok(triangle.made < pixel.begun);
      // and that triangle's thread read the corners the triangle is made of
      const from = new Set(trace.loadsOf(LAUNCH.triangles, t).filter((a) => a.address >= CUBE.screen && a.address < CUBE.triangles).map((a) => trace.sourceOf(a)?.thread));
      assert.deepEqual([...from].sort(), [...INDICES[t]].sort());
      assert.deepEqual(corners.map((c) => c.thread), INDICES[t]);
      assert.deepEqual(steps[2].records, INDICES[t]);
      for (const c of corners) assert.ok(c.made < triangle.begun);
    }
  }
});

test("the corners and triangles appear on the picture as their threads write them", () => {
  for (const config of Object.values(PRESETS)) {
    const s = open(config), { view } = frozen(s, 3), { trace } = view, [corners, triangles] = view.launches;
    assert.deepEqual(view.shapes(-1), { points: [], triangles: [] });
    const firstStore = (/** @type {number} */ l) => Math.min(...[...trace.storesOf(l).values()].map((a) => a.accepted));
    assert.equal(view.shapes(firstStore(LAUNCH.corners) - 1).points.length, 0);
    const afterCorners = view.shapes(corners.end - 1);
    assert.equal(afterCorners.points.length, 8);
    assert.equal(afterCorners.triangles.length, 0);
    const all = view.shapes(triangles.end - 1);
    assert.equal(all.triangles.length, TRIANGLES);
    // a triangle is drawn when its thread wrote 1 as its first word: the ones facing the eye
    const facing = all.triangles.filter((x) => x.shown);
    assert.ok(facing.length >= 2 && facing.length <= 6, `${facing.length} triangles face the eye`);
    for (const x of all.triangles) assert.equal(x.shown, trace.writerOf(CUBE.triangles + x.record * 16)?.value === 1);
    // each corner appears when the second of its two words is in memory, and sits on the picture
    for (const { record, at: [x, y] } of afterCorners.points) {
      const words = [0, 1].map((w) => trace.writerOf(CUBE.screen + record * 8 + w));
      assert.equal(view.held.get("corners")?.appears[record], Math.max(...words.map((a) => a?.accepted ?? Infinity)));
      assert.ok(x > 0.5 && x < s.params.width - 0.5 && y > 0.5 && y < s.params.height - 0.5);
    }
    // a triangle's corners are the points it was made from
    for (const x of all.triangles) assert.deepEqual(x.corners, INDICES[x.record].map((k) => view.pointAt("corners", k)));
  }
});

test("the cores' looks count every instruction once", () => {
  for (const config of Object.values(PRESETS)) {
    const s = open(config), { result, view } = frozen(s, 0);
    let issued = 0;
    for (let c = view.first; c < view.end; c++) for (let k = 0; k < config.cores; k++) issued += view.coreState(c, k) === STATE.issued ? 1 : 0;
    assert.equal(issued, result.recording.issues.cycle.length);
    assert.equal(view.busy, issued / (view.end * config.cores));
    assert.equal(view.done(view.end - 1), result.output.length);
    assert.equal(view.done(view.launches[LAUNCH.pixels].start - 1), 0);
  }
});

test("the chip in a cycle has every instruction, block and request where the recording says", () => {
  for (const config of Object.values(PRESETS)) {
    const s = open(config), { view } = frozen(s, 1), { recording } = view.trace, { requests, issues } = recording;
    for (let c = view.first; c < view.end; c += 7) {
      const chip = view.chipAt(c), [i0, i1] = view.trace.issuesIn(c, c + 1), launch = view.launches[chip.launch];
      assert.equal(chip.places.filter((p) => p.issued).length, i1 - i0);
      for (let i = i0; i < i1; i++) assert.equal(chip.places[issues.warp[i]].mask, issues.mask[i]);
      const taken = chip.queue.filter((b) => b.taken).length;
      assert.equal(chip.queue.length, Math.ceil(launch.threads / launch.blocksize));
      assert.ok(chip.waiting >= 0 && chip.waiting <= launch.threads - (taken ? 1 : 0));
      // a request waits for its channel from the cycle it is made until it is taken, and then travels
      for (let r = 0; r < requests.queued.length; r++) {
        const q = requests.queued[r], a = requests.accepted[r], m = chip.memory[requests.channel[r]];
        if (q > c) break;
        const waits = a > c, travels = a <= c && a + s.config.latency > c;
        if (waits) assert.ok(m.queue.includes(requests.warp[r]));
        if (travels) assert.ok(m.pipe.some((p) => p.place === requests.warp[r] && p.age === c - a));
      }
      for (const m of chip.memory) for (const p of m.pipe) assert.ok(p.age >= 0 && p.age < s.config.latency);
    }
    // played fast, the channels say how many requests they took in the cycles of one screen frame
    const c = Math.floor((view.first + view.end) / 2), fast = view.chipAt(c, 50);
    const took = Array.from({ length: s.config.channels }, (_, m) => [...requests.accepted].filter((a, r) => a > c - 50 && a <= c && requests.channel[r] === m).length);
    assert.deepEqual(fast.memory.map((m) => m.taken), took);
  }
});

test("a thread's moment to be seen at work has it in its core, on every preset", () => {
  for (const config of Object.values(PRESETS)) {
    const { view } = frozen(open(config), 0);
    view.launches.forEach((l, launch) => {
      for (let i = 0; i < l.threads; i++) {
        const th = view.thread(launch, i), at = view.workOf(th);
        assert.ok(at >= th.begun && at < view.end - 1 && view.isIn(th, at), `${config.cores} cores, launch ${launch}, thread ${i}, cycle ${at}`);
      }
    });
  }
});

test("a core names a thread that is in it in any cycle, and none only when it is empty", () => {
  for (const config of Object.values(PRESETS)) {
    const { view } = frozen(open(config), 0);
    for (let cycle = view.first; cycle < view.end; cycle += 97) for (let core = 0; core < config.cores; core++) {
      const th = view.threadIn(core, cycle), any = view.trace.statesAt(cycle).subarray(core * config.warps, (core + 1) * config.warps).some((s) => s !== STATE.empty);
      assert.equal(!!th, any, `${config.cores} cores, core ${core}, cycle ${cycle}`);
      if (th) assert.ok(th.core === core && view.isIn(th, cycle));
    }
    assert.equal(view.threadIn(0, view.end - 1), null, "in the last cycle everyone has left");
  }
});

test("a frame too long to be recorded whole: its picture and its trails are those of the whole one", () => {
  for (const [workload, params, recordingLimit] of /** @type {[any, object, number][]} */ ([[cube, {}, 2 ** 20], [mlp, { picture: true }, 2 ** 21]])) {
    const config = configure("standard", { cores: 2, latency: 96 });
    const [whole, part] = [undefined, recordingLimit].map((limit) => {
      const s = openSession({ config, workload, params, programs: KERNELS, recordingLimit: limit });
      return frozenFrame(s.config, finish(s.freeze(0)), workload, s.params);
    });
    const { first, end } = part, image = /** @type {import("../../js/ui/frozen.js").Held} */ (part.image), name = image.region.name;
    assert.ok(first > end / 4, `${first} of ${end}`);
    assert.equal(part.done(end - 1), image.region.count, "all of it is done at the end");
    let early = 0;
    for (let p = 0; p < image.region.count; p++) {
      for (const cycle of [first, Math.round((first + end) / 2), end - 1]) assert.equal(part.pixel(p, cycle), whole.pixel(p, cycle));
      const a = part.trail(name, p), b = whole.trail(name, p);
      assert.deepEqual(a.steps.map((x) => x.threads), b.steps.map((x) => x.threads));
      const th = a.steps[0].threads[0];
      assert.equal(part.isEarly(th), th.made < first);
      assert.ok(part.workOf(th) >= first);
      if (part.isEarly(th)) early++; else assert.equal(part.workOf(th), Math.max(first, whole.workOf(th)));
    }
    if (workload === cube) assert.ok(early > 0 && early < image.region.count, `${early}`);
    assert.deepEqual(part.watchedAt(first), whole.watchedAt(first));
    assert.equal(whole.isEarly(whole.thread(0, 0)), false);
  }
});

test("a frame in which a kernel fails can be looked at up to there", () => {
  const program = assemble("GET r1, %index\nLDC r2, c[image]\nADD r2, r2, r1\nLI r3, 7\nST r3, [r2]\nLI r4, 700\nSLT r5, r1, r4\nBNZ r5, fine\nLD r6, [r0-1]\nfine: EXIT\n.args triangles, count, width, image, background", "raster");
  assert.deepEqual(program.errors, []);
  const s = openSession({ config: PRESETS.standard, workload: cube, programs: { ...KERNELS, raster: program } }), result = finish(s.freeze(0)), view = frozenFrame(s.config, result, cube, s.params);
  assert.equal(view.failure?.code, "address-out-of-range");
  assert.equal(view.failure?.kernel, "raster");
  const done = view.done(view.end - 1), all = result.output.length;
  assert.ok(done > 100 && done < all, `${done} of ${all}`);
  for (let p = 0; p < all; p++) {
    const written = view.pixel(p, view.end - 1) !== null, { steps } = view.trail("pixels", p);
    assert.equal(steps[0].threads.length, written ? 1 : 0, "a pixel that wasn't written has nobody who made it");
  }
  // the thread that failed is in its core, at the end
  const th = view.thread(LAUNCH.pixels, /** @type {any} */ (view.failure).thread);
  assert.ok(view.isIn(th, view.end - 1));
  const before = machineState(s.config, finish(s.seek(view.end - 1)).copy), after = machineState(s.config, finish(s.seek(view.end)).copy);
  const why = Array.from({ length: 16 }, (_, place) => warpAt({ view, config: s.config, words: program.words, before, after, place, cycle: view.end - 1 }).why[0]);
  assert.deepEqual(why.flatMap((w, place) => (w === "why.failed" ? [place] : [])), [th.core * 4 + th.warp], "its warp, and no other, says that it stopped the GPU");
  assert.equal(frozenFrame(s.config, finish(openSession({ config: PRESETS.standard, workload: cube, programs: KERNELS }).freeze(0)), cube, s.params).failure, null);
});

test("a pixel of a changed program is said to be made from a triangle only if its thread read that triangle (U80)", () => {
  /** @param {Record<string, string>} own  the kernels in place of ours */
  const freeze = (own) => {
    const changed = Object.fromEntries(Object.entries(own).map(([k, source]) => [k, program(source, k)])), s = openSession({ config: PRESETS.standard, workload: cube, programs: { ...KERNELS, ...changed } }), result = finish(s.freeze(0));
    assert.equal(result.failure, null);
    return { was: frozenFrame(s.config, result, cube, s.params), now: frozenFrame(s.config, result, cube, s.params, Object.keys(own)) };
  };
  const steps = (/** @type {ReturnType<typeof frozenFrame>} */ v, /** @type {number} */ p) => { const { steps: all, none } = v.trail("pixels", p); return { all: all.map((x) => [x.held.region.name, x.records]), none }; };
  // another shade of the same cube: nothing else is different
  const shade = freeze({ raster: SOURCES.raster.replace("        LDC   r2, c[image]", "        ADDI  r7, r7, 1\n        LDC   r2, c[image]") });
  for (let p = 0; p < 1440; p++) assert.deepEqual(steps(shade.now, p), steps(shade.was, p), `${p}`);
  // a picture that has nothing to do with the cube
  const flat = freeze({ raster: ".args triangles, count, width, image, background\nGET r1, %index\nLDC r2, c[image]\nADD r2, r2, r1\nST r1, [r2]\nEXIT" }), middle = 15 * 48 + 24;
  assert.equal(steps(flat.was, middle).all.length, 3, "where the cube would be");
  for (const p of [0, middle]) assert.deepEqual(steps(flat.now, p), { all: [["pixels", [p]]], none: null });
  // triangles that cover everything, and were made from no corner
  const args = /^\.args.*$/m.exec(SOURCES.triangle)?.[0], ones = [0, 1, 4, 7, 10, 13].map((w) => `ST r3, [r2+${w}]`).join("\n");
  const made = freeze({ triangle: `${args}\nGET r1, %index\nLI r4, 16\nMUL r1, r1, r4\nLDC r2, c[out]\nADD r2, r2, r1\nLI r3, 1.0\n${ones}\nEXIT` });
  assert.equal(steps(made.was, 0).all.length, 3);
  assert.deepEqual(steps(made.now, 0), { all: [["pixels", [0]], ["triangles", [0]]], none: null });
});
