// What the picture, the timeline, the close-up and the laptop paint is what the recording says:
// each pixel's color, how much each core works, each state in each cycle, and where a press leads.
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { PRESETS } from "../../js/gpu/config.js";
import { STATE, machineState } from "../../js/gpu/machine.js";
import { setLocale } from "../../js/l10n/l10n.js";
import { finish, openSession } from "../../js/run/session.js";
import { chipPose, restPose, screenPose } from "../../js/scene/pose.js";
import { paintCore, registersOf, warpAt } from "../../js/ui/core.js";
import { frozenFrame } from "../../js/ui/frozen.js";
import { hitOf, inside, paintLaptop } from "../../js/ui/laptop.js";
import { AMBER, LOOK, SELECTED, css, surface } from "../../js/ui/paint.js";
import { THEME } from "../../js/ui/theme.js";
import { UNWRITTEN, overview, paintCloseup, paintFrozenTimeline, paintKey, paintPicture, paintRulers, paintRunningTimeline, paintSample, widthIn } from "../../js/ui/views.js";
import { cube } from "../../js/workloads/cube.js";
import { KERNELS } from "../kernels.js";
import { boxOf, canvas, page } from "./canvas.js";

/** @typedef {[number, number]} P2 */
const W = 48, H = 30, NAMES = ["Corners", "Triangles", "Pixels"];
page();
before(() => setLocale("en"));
/** @param {import("../../js/gpu/config.js").Config} config @param {{recordingLimit?: number}} [o] */
function open(config, o) {
  const s = openSession({ config, workload: cube, programs: KERNELS, ...o }), result = finish(s.freeze(0));
  return { s, result, view: frozenFrame(s.config, result, cube, s.params) };
}
const { s, result, view } = open(PRESETS.standard);
/** The color that lies on top at a place, painted in full. @param {import("./canvas.js").Shape[]} shapes @param {number} x @param {number} y */
const topAt = (shapes, x, y) => shapes.findLast((p) => p.kind === "fill" && inside(p.points, x, y))?.color;

test("every pixel has its color, on any screen, and one that isn't written has none", () => {
  const cycle = Math.round((view.launches[2].start + view.end) / 2), picture = { width: W, height: H, at: (/** @type {number} */ i) => view.pixel(i, cycle) };
  let unwritten = 0;
  for (const [scale, size] of [[1, 480], [2, 333], [1.5, 97]]) {
    const { g, shapes } = canvas({ scale, x: 7, y: 3 }), p = size / W;
    paintPicture(g, 10, 20, size, picture);
    for (let i = 0; i < W * H; i++) {
      const c = picture.at(i), x = (10 + ((i % W) + 0.5) * p) * scale + 7, y = (20 + (Math.floor(i / W) + 0.5) * p) * scale + 3;
      if (c === null) unwritten++;
      assert.equal(topAt(shapes, x, y), c === null ? UNWRITTEN : css(c), `pixel ${i} at ${scale}`);
    }
    // lines and pixels begin on whole pixels of the screen
    if (p > 6) for (const { points } of shapes) assert.ok(points.every(([x, y]) => Math.abs(x - Math.round(x)) < 1e-6 && Math.abs(y - Math.round(y)) < 1e-6));
  }
  assert.ok(unwritten > 100 && unwritten < 3 * W * H - 100);
});

test("the selection is outlined, and dim pixels are darker", () => {
  const { g, shapes } = canvas(), all = { width: W, height: H, at: () => 0xffffff };
  paintPicture(g, 0, 0, 480, all, { pixel: 5 * W + 7, triangle: [[1, 1], [20, 2], [10, 25]], corner: 2, dim: (i) => i === 3 });
  const marks = shapes.filter((p) => p.kind === "stroke" && p.color === SELECTED).map((p) => boxOf(p.points));
  assert.ok(marks.some((b) => b.x === 68.5 && b.y === 48.5 && b.w === 13 && b.h === 13), "around the pixel");
  assert.ok(marks.some((b) => b.x === 10 && b.y === 10 && b.w === 190 && b.h === 240), "the triangle");
  assert.ok(shapes.some((p) => p.kind === "fill" && p.color === SELECTED && boxOf(p.points).x === 92 && boxOf(p.points).y === 242), "the chosen corner is full");
  assert.equal(topAt(shapes, 45, 5), "#ffffff");
  assert.ok(parseInt(/** @type {string} */ (topAt(shapes, 35, 5)).slice(1, 3), 16) < 140);
});

test("a picture's pixels are whole pixels of the screen, where that doesn't waste much room", () => {
  assert.equal(widthIn(500, 400, { width: W, height: H }), 480);
  assert.equal(widthIn(500, 200, { width: W, height: H }), 288);
  assert.equal(widthIn(90, 90, { width: W, height: H }), 90, "a small one takes the room there is");
});

test("the numbers along the picture are apart, and those of the pixel are white", () => {
  for (const [size, small] of /** @type {[number, boolean][]} */ ([[480, false], [150, true], [900, false]])) for (const pixel of [-1, 0, 17 * W + 8, W * H - 1]) {
    const { g, texts } = canvas();
    paintRulers(g, 30, 30, size, { width: W, height: H }, pixel, small);
    assert.deepEqual(texts.filter((x) => x.color === "#fff").map((x) => x.says), pixel < 0 ? [] : [String(pixel % W), String(Math.floor(pixel / W))]);
    const across = texts.filter((x) => x.align === "center").sort((a, b) => a.x - b.x), down = texts.filter((x) => x.align === "right").sort((a, b) => a.y - b.y);
    for (let i = 1; i < across.length; i++) assert.ok(across[i].x > across[i - 1].x + across[i - 1].w, `${size}: ${across[i - 1].says} and ${across[i].says}`);
    for (let i = 1; i < down.length; i++) assert.ok(down[i].y - down[i - 1].y > 9);
  }
});

test("the running timeline gives each launch the room of its cycles", () => {
  const { g, shapes, texts } = canvas();
  paintRunningTimeline(g, 1000, 60, result, NAMES);
  const boxes = shapes.map((p) => boxOf(p.points));
  assert.equal(boxes.length, 3);
  result.launches.forEach((l, i) => assert.ok(Math.abs(boxes[i].w - (l.cycles / result.cycles) * 1000) <= 2.01, NAMES[i]));
  assert.ok(texts.some((x) => x.says === "Freeze the picture to see what each core does in every cycle"));
});

test("on the timeline, a core is as bright as it works, column by column", () => {
  const c = /** @type {any} */ (overview(view, 4, 700, 80)), rowH = 20;
  assert.equal(overview(view, 4, 700, 80), c, "drawn once for a size");
  const bright = new Float64Array(4);
  for (const p of c.shapes) if (p.color === LOOK[STATE.issued]) { const b = boxOf(p.points); bright[Math.floor((b.y + b.h / 2) / rowH)] += b.h / (rowH - 1); }
  for (let core = 0; core < 4; core++) {
    let works = 0;
    for (let cycle = view.first; cycle < view.end; cycle++) if (view.coreState(cycle, core) === STATE.issued) works++;
    assert.ok(Math.abs(bright[core] / 700 - works / (view.end - view.first)) < 0.005, `core ${core + 1}: ${bright[core] / 700}`);
  }
  assert.ok(Math.abs(bright.reduce((a, b) => a + b) / 2800 - view.busy) < 0.005, "all of them, as the page says it");
});

test("the frozen timeline: the moment, the launches and the selected thread are where they were", () => {
  const w = 1000, h = 99, rowH = 20, X = (/** @type {number} */ c) => (c / view.end) * w, thread = view.thread(2, 744), cycle = 9000;
  const { g, shapes, texts } = canvas(), labels = paintFrozenTimeline(g, w, h, view, 4, cycle, thread, NAMES);
  assert.deepEqual(labels.map((l) => l.launch), [0, 1, 2]);
  labels.forEach((l, i) => assert.ok(l.x + 4 >= X(view.launches[i].start) - 0.01 && l.x + l.w <= w));
  for (let i = 1; i < 3; i++) assert.ok(labels[i].x >= labels[i - 1].x + labels[i - 1].w - 0.01, "names are apart");
  const line = shapes.filter((p) => p.color === AMBER).map((p) => boxOf(p.points)).find((b) => b.w === 2);
  assert.ok(line && Math.abs(line.x + 1 - X(cycle + 0.5)) < 0.01, "the moment");
  const own = shapes.filter((p) => p.kind === "stroke" && p.color === SELECTED).map((p) => boxOf(p.points));
  assert.equal(own.length, 1);
  assert.ok(Math.abs(own[0].x - X(thread.begun)) < 0.01 && Math.abs(own[0].x + own[0].w - X(thread.made)) < 0.01, "from its start to its result");
  assert.equal(Math.floor((own[0].y - 19) / rowH), thread.core);
  assert.ok(texts.some((x) => x.says === `Cores work ${Math.round(view.busy * 100)}% of the time`));
});

test("where a lesson asks to drag the moment, its line has a handle that stays inside the timeline", () => {
  const w = 390, thread = view.thread(2, 744), handles = (/** @type {number} */ cycle, /** @type {boolean} */ grab) => {
    const { g, shapes } = canvas();
    paintFrozenTimeline(g, w, 48, view, 4, cycle, thread, NAMES, 0, grab);
    return shapes.filter((p) => p.kind === "fill" && p.color === AMBER).map((p) => boxOf(p.points)).filter((b) => b.w === 30);
  };
  assert.equal(handles(9000, false).length, 0);
  for (const cycle of [0, 9000, view.end - 1]) {
    const [b, ...more] = handles(cycle, true), x = Math.max(15, Math.min(w - 15, ((cycle + 0.5) / view.end) * w));
    assert.ok(b && !more.length && b.x >= 0 && b.x + b.w <= w && b.y >= 0 && b.y + b.h <= 48);
    assert.ok(Math.abs(b.x + 15 - x) < 0.6, "on the line");
  }
});

test("a recording without its beginning: the timeline begins with it, and says so (U70)", () => {
  const { view: part } = open(PRESETS.standard, { recordingLimit: 400000 });
  assert.ok(part.first > part.launches[2].start, "only the pixels are left");
  const { g, shapes, texts } = canvas(), labels = paintFrozenTimeline(g, 800, 99, part, 4, part.first, part.thread(2, 0), NAMES);
  assert.deepEqual(labels.map((l) => l.launch), [2]);
  assert.ok(texts.some((x) => x.says === `Recorded from cycle ${part.first.toLocaleString("en")}`));
  assert.ok(boxOf(shapes.filter((p) => p.color === AMBER)[0].points).x < 2, "its first cycle is at the left end");
  assert.ok(!shapes.some((p) => p.kind === "stroke" && p.color === SELECTED), "a thread from before has no place");
});

test("the close-up shows every warp's state in every cycle, and a press finds its cycle", () => {
  for (const [w, h, cycle] of [[900, 100, 9000], [340, 70, 3], [900, 100, view.end - 1]]) {
    const { g, shapes } = canvas(), { from, x0, cell } = paintCloseup(g, w, h, view, s.config, 1, cycle, 2), top = 14, rowH = Math.max(6, Math.min(14, (h - top) / 5));
    const mark = shapes.filter((p) => p.color === AMBER).map((p) => boxOf(p.points))[0];
    assert.equal(from + Math.floor((mark.x + mark.w / 2 - x0) / cell), cycle);
    const count = Math.floor((w - x0) / cell);
    for (let i = 0; i < count && from + i < view.end; i++) for (let k = 0; k <= 4; k++) {
      const state = k ? view.trace.statesAt(from + i)[4 + k - 1] : view.coreState(from + i, 1), x = x0 + i * cell, y = top + k * rowH;
      const here = shapes.filter((p) => p.color === LOOK[state] && p.points.every(([a, b]) => a >= x - 0.01 && a <= x + cell && b >= y && b <= y + rowH));
      if (state !== STATE.empty) assert.ok(here.length > 0, `cycle ${from + i}, row ${k}: ${state}`);
    }
  }
});

test("the legend and the samples in References show each state in its color", () => {
  const paint = (/** @type {(c: any) => void} */ how) => { const c = canvas(); how({ getContext: () => c.g }); return c.shapes; };
  for (const state of [STATE.issued, STATE.result, STATE.memory, STATE.ready, STATE.full]) {
    assert.ok(paint((c) => paintKey(c, state)).some((p) => p.color === LOOK[state]), `${state}`);
    assert.ok(paint((c) => paintSample(c, String(state))).filter((p) => p.color === LOOK[state]).length >= 7, `sample ${state}`);
  }
  for (const what of ["thread", "warp", "selected", "shapes", "sorts", "wrong", "now"]) assert.ok(paint((c) => paintSample(c, what)).length > 1, what);
});

test("the laptop without three.js: the picture on its screen, the cores on its chip, and the places to press", () => {
  const picture = { width: W, height: H, at: (/** @type {number} */ i) => result.output[i] }, cores = [STATE.issued, STATE.memory, STATE.ready, STATE.empty];
  for (const [w, h] of [[860, 306], [376, 150]]) {
    const { g, shapes } = canvas(), { screen, chip } = paintLaptop(g, w, h, restPose(w, h), { stage: null, picture, cores });
    assert.ok(screen && chip);
    const [a, b, , d] = screen, spot = (/** @type {number} */ u, /** @type {number} */ v) => /** @type {P2} */ ([a[0] + (b[0] - a[0]) * u + (d[0] - a[0]) * v, a[1] + (b[1] - a[1]) * u + (d[1] - a[1]) * v]);
    // seen at an angle, a pixel's place is only nearly here: the colors of most must agree
    let same = 0;
    for (let i = 0; i < W * H; i++) if (topAt(shapes, ...spot(((i % W) + 0.5) / W, (Math.floor(i / W) + 0.5) / H)) === css(result.output[i])) same++;
    assert.ok(same > W * H * 0.8, `${same} pixels of the picture`);
    for (const c of [0, 1]) assert.ok(shapes.some((p) => p.kind === "fill" && p.color === LOOK[cores[c]] && p.points.every((q) => inside(chip, ...q))), `core ${c + 1}`);
    assert.ok(shapes.some((p) => p.kind === "stroke" && p.color === LOOK[STATE.ready] && p.points.every((q) => inside(chip, ...q))), "a core that waits for its turn is outlined");
    const hit = hitOf("chip", chip, () => {});
    assert.ok(chip.every(([x, y]) => x >= hit.x && x <= hit.x + hit.w && y >= hit.y && y <= hit.y + hit.h));
  }
  // from behind, the screen can't be pressed; inside the screen, the chip can't
  const behind = paintLaptop(canvas().g, 860, 306, { ...restPose(860, 306), yaw: Math.PI }, { stage: null, picture, cores });
  assert.equal(behind.screen, null);
  assert.ok(paintLaptop(canvas().g, 600, 300, chipPose(600, 300), { stage: null, picture, cores }).chip);
  assert.ok(paintLaptop(canvas().g, 600, 400, screenPose({ x: 60, y: 50, w: 480, h: 300 }, picture), { stage: null, picture, cores }).screen);
});

test("the laptop with three.js gets the picture's bytes, and how much of the chip works", () => {
  /** @type {any[]} */ const got = [];
  const stage = /** @type {any} */ ({ works: true, laptop: { show: (/** @type {any[]} */ ...a) => got.push(a), work: (/** @type {any[]} */ ...a) => got.push(a), mark: (/** @type {any} */ a) => got.push(a) }, draw: () => "drawn" });
  const { g, images, shapes } = canvas();
  paintLaptop(g, 860, 306, restPose(860, 306), { stage, picture: { width: W, height: H, at: (i) => (i ? result.output[i] : null) }, cores: [STATE.issued, STATE.issued, STATE.memory, STATE.empty], over: "chip", shapes: { points: [{ at: [3, 3] }], triangles: [] } });
  const [[bytes, width, height], [looks, works], over] = got, none = parseInt(UNWRITTEN.slice(1), 16);
  assert.deepEqual([width, height, works, over, images[0][0]], [W, H, 0.5, "chip", "drawn"]);
  for (let i = 0; i < W * H; i++) assert.equal((bytes[i * 4] << 16) | (bytes[i * 4 + 1] << 8) | bytes[i * 4 + 2], i ? result.output[i] & 0xffffff : none);
  assert.deepEqual(looks.map((/** @type {any} */ l) => l.fill), [LOOK[STATE.issued], LOOK[STATE.issued], LOOK[STATE.memory], null]);
  assert.ok(shapes.length > 0, "the corners lie over it");
});

test("a canvas is as sharp as the screen, and one without room isn't painted", () => {
  const c = { clientWidth: 300, clientHeight: 100, width: 0, height: 0, getContext: () => canvas().g };
  globalThis.devicePixelRatio = 2;
  try { assert.deepEqual([surface(/** @type {any} */ (c))?.w, c.width, c.height], [300, 600, 200]); } finally { globalThis.devicePixelRatio = 1; }
  assert.equal(surface(/** @type {any} */ ({ ...c, clientHeight: 0 })), null);
});

test("the core: a press on a lane finds it, its numbers are written, and nothing leaves the drawing", () => {
  // a cycle in which the core is full, and the selected warp waits for memory
  let cycle = view.launches[2].start;
  while (!(view.trace.statesAt(cycle)[9] === STATE.memory && [8, 10, 11].every((p) => view.trace.statesAt(cycle)[p] !== STATE.empty))) cycle++;
  const { config } = s, { words } = KERNELS.raster, code = Array.from(words, (_, pc) => ({ text: `LINE${pc} ; note`, pc })), registers = registersOf(words);
  const was = machineState(config, finish(s.seek(cycle)).copy), after = machineState(config, finish(s.seek(cycle + 1)).copy);
  const warps = Array.from({ length: 4 }, (_, k) => warpAt({ view, config, words, before: was, after, place: 8 + k, cycle }));
  for (const [w, h, small, pane, lane] of /** @type {[number, number, boolean, "numbers" | "code" | "registers", number][]} */ ([[560, 430, false, "numbers", 3], [560, 430, false, "code", 3], [900, 700, false, "numbers", -1], [376, 260, true, "numbers", 5], [376, 260, true, "registers", 5], [376, 260, true, "code", 5], [560, 400, false, "numbers", 0]])) {
    /** @type {number[][]} */ const picked = [];
    const { g, texts, shapes } = canvas(), where = `${w} × ${h}, ${pane}`;
    const { hits, code: room } = paintCore(g, w, h, { config, core: 2, warps, selected: 1, lane, kernel: "raster", code, registers, pane, small, beside: false, pickLane: (place, l) => picked.push([place, l]) });
    assert.equal(!!room, pane === "code", where);
    for (const x of texts) assert.ok(x.x >= -1 && x.x + x.w <= w + 3 && x.y > 0 && x.y < h, `${where}: “${x.says}” at ${x.x}, ${x.y}`);
    if (small && pane !== "numbers") { assert.equal(hits.length, 0); if (pane === "code") continue; }
    else {
      assert.equal(hits.length, 4);
      hits.forEach((hit, k) => {
        // along the row, a press goes from lane to lane, and marks the one that is painted there
        /** @type {Map<number, number>} */ const lanes = new Map();
        for (let x = 0; x < w; x++) {
          const mark = /** @type {any} */ (hit.spot)(x, 0);
          hit.act(x, hit.y + 1);
          const [place, l] = /** @type {number[]} */ (picked.pop());
          assert.equal(place, 8 + k, where);
          if (mark.w < w / 2) { assert.equal(lanes.get(l) ?? mark.x, mark.x); lanes.set(l, mark.x); }
        }
        assert.deepEqual([...lanes.keys()], [0, 1, 2, 3, 4, 5, 6, 7], where);
        const painted = shapes.map((p) => boxOf(p.points));
        for (const [l, x] of lanes) if (view.trace.statesAt(cycle)[8 + k] !== STATE.empty) assert.ok(painted.some((b) => Math.abs(b.x - x) < 1.1 && b.w > 5 && b.w < 32 && b.y >= hit.y && b.y + b.h <= hit.y + hit.h), `${where}: lane ${l}`);
      });
      const at = warps[1];
      assert.ok(at.pc < 0 || texts.some((x) => x.says === `LINE${at.pc}`), where);
      assert.ok(shapes.some((p) => p.color === THEME.raised), "the selected warp stands out");
    }
    // all registers that the program uses, for a selected thread
    const named = texts.filter((x) => /^r\d+$/.test(x.says)).map((x) => x.says);
    if (lane >= 0 && pane !== "code" && (!small || pane === "registers")) for (const { r } of registers) assert.ok(named.includes(`r${r}`), `${where}: r${r}`);
    if (lane < 0) assert.ok(texts.some((x) => x.says === "Select a thread above to see its registers."), where);
  }
});
