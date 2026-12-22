// The lessons, as data (docs/ui-design.md, "Lessons"; E19, U12). A step names the GPU, the
// level and the moment it starts from, and then asks for one thing. `check` looks at the
// machine, never at which control was used, so every way to do it counts.
//
// Texts are messages, step.<lesson>.<step>.<part>: title, text, task (or ask, option0…,
// find for a guess), done; an end has point0…. No number in them is typed in: `facts` and
// `values` measure each one in the simulation, and tests/teach/ checks that.
import { floatOf } from "../gpu/bits.js";
import { STATE } from "../gpu/machine.js";
import { POINTS, WEIGHTS, data, loss, mlp } from "../workloads/mlp.js";

/** @typedef {import("../gpu/config.js").Config} Config */
/** @typedef {import("../ui/frozen.js").Frozen} Frozen */
/** @typedef {import("../ui/frozen.js").Thread} Thread */
/** @typedef {"laptop" | "picture" | "chip" | "core"} Level */
/** A GPU: a preset, with settings changed. @typedef {import("../ui/gpu.js").Choice} Choice */

/**
 * What a lesson sees of the page, and can do on it. The page has one, and so have the tests.
 * @typedef {object} Scene
 * @property {Level} level
 * @property {boolean} live
 * @property {number} cycle
 * @property {number} pixel
 * @property {{launch: number, thread: number} | null} pick  a thread chosen that isn't the pixel's
 * @property {Frozen | null} view
 * @property {Config} config
 * @property {{view: Frozen, config: Config} | null} other  the second GPU of a comparison
 * @property {{step: number, error: number, right: number, all: number} | null} learned  the neural network after the last frame
 * @property {(kernel: string, pc: number) => string} code  an instruction, as text
 * @property {() => Thread | null} thread  the selected one
 * @property {() => number} core            the selected core
 * @property {(level: Level) => void} go
 * @property {() => void} freeze
 * @property {(cycle: number) => void} seek
 * @property {() => void} play
 * @property {(trained: number) => void} run  lets the network learn on at full speed, after so many steps
 * @property {(pixel: number) => void} selectPixel
 * @property {(launch: number, thread: number) => void} choose
 * @property {(core: number) => void} pickCore
 */
/** Where a step began. @typedef {{cycle: number, pixel: number, core: number}} From */
/** Numbers for a text; those from 0 to 1 that are shares are written by the lesson as {share: x}. @typedef {Record<string, number | {share: number}>} Values */

/**
 * @typedef {object} Step
 * @property {string} id
 * @property {"task" | "guess" | "end"} kind
 * @property {Level} level
 * @property {boolean} [live]     the GPU runs at full speed
 * @property {boolean} [anew]     and begins with its first frame
 * @property {boolean} [keep]     goes on with the picture that is frozen, if there is one
 * @property {Choice} [gpu]       the Standard GPU if it names none
 * @property {object} [params]    how what runs differs from what the page shows by itself
 * @property {Choice} [other]     a comparison: the GPU on the right
 * @property {object} [otherParams]  and what it runs
 * @property {number} [pixel]
 * @property {(s: Scene) => {launch: number, thread: number}} [pick]  the thread it starts with, if it isn't the pixel's
 * @property {(s: Scene) => number} [at]  the cycle it starts at; the frame's last if it names none
 * @property {number} [speed]     cycles per second
 * @property {Level[]} [knows]    the levels shown so far; the others are grayed
 * @property {"freeze" | "play" | "next" | "timeline" | "chip"} [use]  the control the step is about
 * @property {(s: Scene) => Values} [facts]   numbers for the text and the question
 * @property {number} [options]   a guess: how many answers
 * @property {(s: Scene) => number} [right]   which one is
 * @property {number[]} [marks]   a comparison: where each answer would end, in times the left GPU's cycles
 * @property {(s: Scene, from: From) => boolean} [check]
 * @property {(s: Scene, from: From) => void} [solve]
 * @property {(s: Scene, from: From) => Values} [values]  numbers for what it says when done
 * @property {number} [points]    an end: how many
 * @property {boolean} [note]     an end: where this GPU is simpler than a real one
 */
/** `runs` is there if it isn't about the cube. @typedef {{id: string, number: number, minutes: number, runs?: "mlp", steps: Step[]}} Lesson */

/** The launches of a cube frame. */
const CORNERS = 0, TRIANGLES = 1, PIXELS = 2;
/** A pixel of the cube near the middle: the first of its warp. */
export const PIXEL = 15 * 48 + 24;
/** The thread, and so the pixel, to find in lesson 1: on the cube, a few rows and columns away. */
export const WANTED = 9 * 48 + 20;

/** @param {Scene} s */
const view = (s) => /** @type {Frozen} */ (s.view);
const standard = /** @type {Choice} */ ({ preset: "standard", changes: {} });
const round = (/** @type {number} */ x) => Math.round(x * 10) / 10;

/** The selected thread's warp place. @param {Scene} s */
function placeOf(s) {
  const th = /** @type {Thread} */ (s.thread());
  return th.core * s.config.warps + th.warp;
}

/** The n-th instruction a warp place issues after a cycle. @param {Frozen} v @param {number} place @param {number} cycle @param {number} [n] */
function nextIssue(v, place, cycle, n = 1) {
  const { issues } = v.trace.recording;
  for (let i = v.trace.issuesIn(cycle + 1, v.end)[0]; i < issues.cycle.length; i++) if (issues.warp[i] === place && --n === 0) return issues.cycle[i];
  return v.end - 1;
}

/** The first load a warp place asks for, from a cycle on: when it is queued, and accepted. @param {Frozen} v @param {number} place @param {number} cycle */
function loadOf(v, place, cycle) {
  const { requests: q } = v.trace.recording;
  const i = q.queued.findIndex((at, r) => at >= cycle && q.warp[r] === place && !q.store[r]);
  return { queued: q.queued[i], accepted: q.accepted[i] };
}
/** The load that lesson 3 is about: the selected thread's first. @param {Scene} s */
const ourLoad = (s) => loadOf(view(s), placeOf(s), /** @type {Thread} */ (s.thread()).begun);

const WAITS = [STATE.memory, STATE.result, STATE.full, STATE.branch];
/** Does every warp of a core wait? @param {Scene} s @param {number} core @param {number} cycle */
function allWait(s, core, cycle) {
  const { warps } = s.config, now = view(s).trace.statesAt(cycle);
  for (let w = 0; w < warps; w++) if (!WAITS.includes(now[core * warps + w])) return false;
  return true;
}
/** Do all cores run an instruction? @param {Scene} s @param {number} cycle */
function allWork(s, cycle) {
  for (let k = 0; k < s.config.cores; k++) if (view(s).coreState(cycle, k) !== STATE.issued) return false;
  return true;
}
/** The first cycle from `from` on where something is so. @param {Scene} s @param {number} from @param {(cycle: number) => boolean} so */
function find(s, from, so) {
  for (let c = from; c < view(s).end; c++) if (so(c)) return c;
  return from;
}

const shapes = (/** @type {Scene} */ s, cycle = s.cycle) => view(s).shapes(cycle);
const ends = (/** @type {Scene} */ s) => Math.max(view(s).end, s.other?.view.end ?? 0);
/** Right and left: how many times as many cycles. @param {Scene} s */
const ratio = (s) => /** @type {{view: Frozen}} */ (s.other).view.end / view(s).end;

/** How many channels take a request in a cycle, on average over the cycles in which any does. @param {Frozen} v */
function channelsAtOnce(v) {
  const { requests: q } = v.trace.recording, at = new Map();
  for (let r = 0; r < q.accepted.length; r++) at.set(q.accepted[r], (at.get(q.accepted[r]) ?? new Set()).add(q.channel[r]));
  let sum = 0;
  for (const set of at.values()) sum += set.size;
  return sum / at.size;
}

// ---- the neural network
/** The launches of a frame that only asks the network, and of one that trains it. */
const ANSWERS = 0, ERRORS = 0, WEIGHTS_MOVE = 1;
/** The network as it is when it has learned, and asked without learning on. */
const TRAINED = { train: false, trained: mlp.defaults.steps };
/** A step while there is still much to learn. */
const EARLY = { trained: 20 };
/** One step without its picture. @param {number} points  it learns from */
const step = (points) => ({ ...EARLY, picture: false, points });
/** Where lesson 4 begins: far from the seam. */
export const SURE = 5 * 48 + 24;
/** So many points right are enough, in lesson 5. */
export const GOAL = 60;
/** Steps after which there are, with some to spare; the tests check it. */
const NEARLY = 120;

const round2 = (/** @type {number} */ x) => Math.round(x * 100) / 100;
/** How far the network's answer for a pixel is from 0. @param {Scene} s */
const far = (s) => Math.abs(floatOf(/** @type {import("../ui/frozen.js").Held} */ (view(s).held.get("answers")).word(s.pixel, 0)));

/**
 * What the thread of a pixel's answer adds up: the cycles in which its warp asks for its
 * first weight, and in which it multiplies and adds from then on.
 * @param {Scene} s @param {number} [pixel]
 */
function sumsOf(s, pixel = s.pixel) {
  const v = view(s), th = v.thread(ANSWERS, pixel), place = th.core * s.config.warps + th.warp, { issues } = v.trace.recording;
  let first = -1;
  /** @type {number[]} */ const cycles = [], pcs = [];
  for (let i = v.trace.issuesIn(th.begun, th.made)[0]; i < issues.cycle.length && issues.cycle[i] <= th.made; i++) {
    if (issues.warp[i] !== place) continue;
    const what = s.code(v.launches[ANSWERS].kernel, issues.pc[i]);
    if (first < 0 && what.startsWith("LD ")) first = issues.cycle[i];
    if (first >= 0 && what.startsWith("FMAD ")) { cycles.push(issues.cycle[i]); pcs.push(issues.pc[i]); }
  }
  return { first, cycles, pcs: new Set(pcs) };
}
/** How often all threads of the stage multiply and add. @param {Scene} s */
function allSums(s) {
  const v = view(s), { pcs } = sumsOf(s, PIXEL), { issues } = v.trace.recording, { start, end } = v.launches[ANSWERS];
  let sum = 0;
  for (let i = v.trace.issuesIn(start, end)[0]; i < issues.cycle.length && issues.cycle[i] < end; i++) {
    if (pcs.has(issues.pc[i])) for (let m = issues.mask[i]; m; m &= m - 1) sum++;
  }
  return sum;
}
/** The points whose errors have been found. @param {Scene} s */
const found = (s) => shapes(s).points.filter((p) => p.wrong !== undefined).length;
/** The cycle in which the last record of a region is written. @param {Scene} s @param {string} name */
const lastOf = (s, name) => Math.max(.../** @type {import("../ui/frozen.js").Held} */ (view(s).held.get(name)).appears);
/** How the weights change in a step. @param {Scene} s */
function moves(s) {
  const from = /** @type {Int32Array} */ (view(s).watchedAt(-1)), to = /** @type {Int32Array} */ (view(s).watchedAt(view(s).end));
  const all = Array.from(from, (w, i) => floatOf(to[i]) - floatOf(w));
  return { up: all.filter((d) => d > 0).length, down: all.filter((d) => d < 0).length, still: all.filter((d) => d === 0).length };
}

/** @type {Lesson[]} */
export const LESSONS = [
  {
    id: "look", number: 0, minutes: 5,
    steps: [
      {
        id: "freeze", kind: "task", level: "laptop", live: true, use: "freeze",
        check: (s) => !s.live && !!s.view,
        solve: (s) => s.freeze(),
        values: (s) => ({ cycles: view(s).end }),
      },
      {
        id: "pixel", kind: "task", level: "picture", keep: true, pixel: 0,
        check: (s) => !s.pick && s.pixel !== 0 && view(s).trail("pixels", s.pixel).steps.length > 1,
        solve: (s) => s.selectPixel(PIXEL),
        values: (s) => { const th = /** @type {Thread} */ (s.thread()); return { thread: th.thread, core: th.core + 1, at: th.made }; },
      },
      {
        id: "time", kind: "task", level: "picture", keep: true, use: "timeline",
        check: (s) => view(s).done(s.cycle) < (view(s).width * view(s).height) / 2,
        solve: (s) => s.seek(Math.round((view(s).launches[PIXELS].start * 2 + view(s).end) / 3)),
        values: (s) => ({ at: s.cycle, done: view(s).done(s.cycle) }),
      },
      {
        id: "chip", kind: "task", level: "picture", keep: true, use: "chip",
        at: (s) => Math.round((view(s).launches[PIXELS].start + view(s).end) / 2),
        check: (s) => s.level === "chip",
        solve: (s) => s.go("chip"),
      },
      { id: "end", kind: "end", level: "laptop", keep: true, points: 3 },
    ],
  },
  {
    id: "pixels", number: 1, minutes: 10,
    steps: [
      {
        id: "play", kind: "task", level: "picture", knows: ["laptop", "picture"], use: "play", speed: 3000,
        at: (s) => view(s).launches[PIXELS].start,
        check: (s, from) => s.cycle > from.cycle + 3000,
        solve: (s) => s.play(),
        values: (s) => ({ done: view(s).done(s.cycle) }),
      },
      {
        id: "number", kind: "task", level: "picture", knows: ["laptop", "picture"],
        facts: (s) => { const { width } = view(s); return { thread: WANTED, x: WANTED % width, y: Math.floor(WANTED / width), one: 1 }; },
        check: (s) => !s.pick && s.pixel === WANTED,
        solve: (s) => s.selectPixel(WANTED),
      },
      {
        id: "core", kind: "task", level: "chip", knows: ["laptop", "picture", "chip"],
        at: (s) => /** @type {Thread} */ (s.thread()).begun,
        check: (s, from) => s.core() !== from.core,
        solve: (s, from) => s.pickCore((from.core + 2) % s.config.cores),
        values: (s) => ({ core: s.core() + 1, count: view(s).coresOf().filter((k) => k === s.core()).length }),
      },
      {
        id: "step", kind: "task", level: "core", use: "next",
        at: (s) => /** @type {Thread} */ (s.thread()).begun,
        check: (s, from) => s.cycle >= nextIssue(view(s), placeOf(s), from.cycle, 3),
        solve: (s, from) => s.seek(nextIssue(view(s), placeOf(s), from.cycle, 3)),
        values: (s) => { const th = /** @type {Thread} */ (s.thread()), first = th.thread - th.lane; return { first, last: first + s.config.lanes - 1 }; },
      },
      {
        id: "next", kind: "task", level: "core",
        at: (s) => nextIssue(view(s), placeOf(s), /** @type {Thread} */ (s.thread()).begun, 3),
        facts: (s) => ({ x: PIXEL % view(s).width, y: Math.floor(PIXEL / view(s).width) }),
        check: (s, from) => !s.pick && s.pixel === from.pixel + 1,
        solve: (s, from) => s.choose(PIXELS, from.pixel + 1),
      },
      { id: "end", kind: "end", level: "picture", points: 3, note: true },
    ],
  },
  {
    id: "stages", number: 2, minutes: 10,
    steps: [
      {
        id: "corners", kind: "task", level: "picture", use: "play", speed: 30, at: () => 0,
        facts: (s) => ({ corners: view(s).launches[CORNERS].threads }),
        check: (s) => shapes(s).points.length === view(s).launches[CORNERS].threads,
        solve: (s) => s.play(),
        values: (s) => ({ at: Math.max(.../** @type {import("../ui/frozen.js").Held} */ (view(s).held.get("corners")).appears) }),
      },
      {
        id: "triangles", kind: "guess", level: "picture", use: "play", speed: 300, options: 3,
        at: (s) => view(s).launches[TRIANGLES].start,
        facts: (s) => { const n = view(s).launches[TRIANGLES].threads; return { triangles: n, half: n / 2, quarter: n / 4 }; },
        right: (s) => { const n = view(s).launches[TRIANGLES].threads, shown = shapes(s, view(s).end).triangles.filter((x) => x.shown).length; return [n, n / 2, n / 4].indexOf(shown); },
        check: (s) => shapes(s).triangles.length === view(s).launches[TRIANGLES].threads,
        solve: (s) => s.play(),
        values: (s) => { const all = shapes(s, view(s).end).triangles, shown = all.filter((x) => x.shown).length; return { shown, hidden: all.length - shown }; },
      },
      {
        id: "trail", kind: "task", level: "picture",
        check: (s) => s.pick?.launch === CORNERS,
        solve: (s) => s.choose(CORNERS, view(s).trail("pixels", s.pixel).steps[2].records[0]),
        values: (s) => { const [, tri, corners] = view(s).trail("pixels", s.pixel).steps, [a, b, c] = corners.records; return { triangle: tri.records[0] + 1, a: a + 1, b: b + 1, c: c + 1 }; },
      },
      {
        id: "crowd", kind: "task", level: "chip",
        at: (s) => Math.round((view(s).launches[TRIANGLES].start + view(s).launches[TRIANGLES].end) / 2),
        check: (s) => allWork(s, s.cycle),
        solve: (s) => s.seek(find(s, view(s).launches[PIXELS].start, (c) => allWork(s, c))),
        values: (s) => ({ threads: view(s).launches.reduce((n, l) => n + l.threads, 0) }),
      },
      { id: "end", kind: "end", level: "picture", points: 3, note: true },
    ],
  },
  {
    id: "memory", number: 3, minutes: 15,
    steps: [
      {
        id: "ask", kind: "task", level: "core", use: "next",
        at: (s) => ourLoad(s).queued,
        check: (s, from) => s.cycle >= nextIssue(view(s), placeOf(s), from.cycle),
        solve: (s, from) => s.seek(nextIssue(view(s), placeOf(s), from.cycle)),
        values: (s, from) => ({ wait: nextIssue(view(s), placeOf(s), from.cycle) - from.cycle }),
      },
      {
        id: "way", kind: "task", level: "chip", use: "play", speed: 30,
        at: (s) => ourLoad(s).queued,
        check: (s) => s.cycle >= ourLoad(s).accepted + s.config.latency,
        solve: (s) => s.play(),
        values: (s) => { const q = ourLoad(s), queue = q.accepted - q.queued; return { queue, total: queue + s.config.latency }; },
      },
      {
        id: "turns", kind: "task", level: "core",
        at: (s) => ourLoad(s).queued,
        check: (s) => allWait(s, s.core(), s.cycle),
        solve: (s) => s.seek(find(s, s.cycle, (c) => allWait(s, s.core(), c))),
        values: (s) => {
          let works = 0;
          for (let c = 0; c < view(s).end; c++) if (view(s).coreState(c, s.core()) === STATE.issued) works++;
          return { core: s.core() + 1, idle: { share: 1 - works / view(s).end } };
        },
      },
      {
        id: "one", kind: "guess", level: "chip", use: "play", speed: 3000, options: 3, marks: [1, 3, 4],
        gpu: standard, other: { preset: "standard", changes: { warps: 1 } }, at: () => 0,
        facts: (s) => ({ instructions: view(s).trace.recording.issues.cycle.length, left: view(s).end, some: 3, all: s.config.warps }),
        right: (s) => [1, 3, 4].indexOf(Math.round(ratio(s))),
        check: (s) => s.cycle >= ends(s) - 1,
        solve: (s) => s.play(),
        values: (s) => ({ right: ends(s), times: round(ratio(s)), busy: { share: view(s).busy }, busyOne: { share: s.other?.view.busy ?? 0 } }),
      },
      {
        id: "channels", kind: "guess", level: "chip", use: "play", speed: 300, options: 3, marks: [1 / 8, 1 / 2, 1],
        gpu: { preset: "big", changes: { channels: 4 } }, other: { preset: "big", changes: {} }, at: () => 0,
        facts: (s) => ({ left: view(s).end, few: s.config.channels, many: s.other?.config.channels ?? 0, times: (s.other?.config.channels ?? 0) / s.config.channels }),
        right: (s) => [1 / 8, 1 / 2, 1].findIndex((m) => Math.abs(m - ratio(s)) < 0.1),
        check: (s) => s.cycle >= ends(s) - 1,
        solve: (s) => s.play(),
        values: (s) => { const v = /** @type {{view: Frozen}} */ (s.other).view; return { right: v.end, saved: { share: 1 - ratio(s) }, used: round(channelsAtOnce(v)) }; },
      },
      { id: "end", kind: "end", level: "laptop", points: 3, note: true },
    ],
  },
  {
    id: "network", number: 4, minutes: 10, runs: "mlp",
    steps: [
      {
        id: "seam", kind: "task", level: "picture", params: TRAINED, pixel: SURE,
        facts: (s) => ({ far: round(far(s)) }),
        check: (s) => !s.pick && far(s) < 0.5,
        solve: (s) => { const map = /** @type {import("../ui/frozen.js").Held} */ (view(s).held.get("answers")), all = Array.from({ length: map.region.count }, (_, i) => Math.abs(floatOf(map.word(i, 0)))); s.selectPixel(all.indexOf(Math.min(...all))); },
        values: (s) => ({ near: round2(far(s)) }),
      },
      {
        id: "who", kind: "task", level: "picture", params: TRAINED, keep: true,
        check: (s) => s.pick?.launch === ANSWERS,
        solve: (s) => s.choose(ANSWERS, s.pixel),
        values: (s) => { const th = /** @type {Thread} */ (s.thread()); return { thread: th.thread, core: th.core + 1, at: th.made, later: /** @type {Thread} */ (view(s).image?.thread(th.thread)).made }; },
      },
      {
        id: "sum", kind: "task", level: "core", params: TRAINED, keep: true, use: "next",
        pick: (s) => ({ launch: ANSWERS, thread: s.pixel }),
        at: (s) => sumsOf(s).first,
        check: (s) => s.thread()?.launch === ANSWERS && sumsOf(s, /** @type {Thread} */ (s.thread()).thread).cycles.includes(s.cycle),
        solve: (s) => s.seek(sumsOf(s).cycles[0]),
        values: (s) => ({ sums: sumsOf(s, /** @type {Thread} */ (s.thread()).thread).cycles.length }),
      },
      {
        id: "count", kind: "guess", level: "chip", params: TRAINED, use: "play", speed: 3000, options: 3,
        at: (s) => view(s).launches[ANSWERS].end - 9000,
        facts: (s) => { const sums = sumsOf(s, PIXEL).cycles.length; return { sums, all: sums * view(s).width * view(s).height, weights: WEIGHTS }; },
        right: (s) => { const sums = sumsOf(s, PIXEL).cycles.length, pixels = view(s).width * view(s).height; return [sums, pixels, sums * pixels].indexOf(allSums(s)); },
        check: (s) => s.cycle >= view(s).launches[ANSWERS].end,
        solve: (s) => s.play(),
      },
      { id: "end", kind: "end", level: "picture", params: TRAINED, points: 3, note: true, facts: () => ({ weights: WEIGHTS }) },
    ],
  },
  {
    id: "learning", number: 5, minutes: 10, runs: "mlp",
    steps: [
      {
        id: "run", kind: "task", level: "picture", live: true, anew: true,
        facts: () => ({ points: POINTS, goal: GOAL }),
        check: (s) => (s.learned?.right ?? 0) >= GOAL,
        solve: (s) => s.run(NEARLY),
        values: (s) => { const { samples, weights } = data(); return { right: s.learned?.right ?? 0, step: s.learned?.step ?? 0, error: round2(s.learned?.error ?? 0), first: round2(loss(weights, samples)) }; },
      },
      {
        id: "errors", kind: "task", level: "picture", params: EARLY, use: "play", speed: 3000, at: () => 0,
        facts: (s) => ({ points: view(s).launches[ERRORS].threads }),
        check: (s) => found(s) === view(s).launches[ERRORS].threads,
        solve: (s) => s.play(),
        values: (s) => ({ at: lastOf(s, "errors") }),
      },
      {
        id: "weights", kind: "task", level: "chip", params: EARLY, use: "play", speed: 300,
        at: (s) => view(s).launches[WEIGHTS_MOVE].start,
        facts: (s) => ({ points: view(s).launches[ERRORS].threads, weights: view(s).launches[WEIGHTS_MOVE].threads }),
        check: (s) => s.cycle >= lastOf(s, "weights"),
        solve: (s) => s.play(),
        values: moves,
      },
      {
        id: "batch", kind: "guess", level: "chip", use: "play", speed: 3000, options: 3, marks: [2, 8, 64],
        params: step(1), other: standard, otherParams: step(POINTS), at: () => 0,
        facts: (s) => ({ many: s.other?.view.launches[ERRORS].threads ?? 0, left: view(s).end, some: 8 }),
        right: (s) => (ratio(s) < 2 ? 0 : Math.abs(ratio(s) - 8) < 1 ? 1 : 2),
        check: (s) => s.cycle >= ends(s) - 1,
        solve: (s) => s.play(),
        values: (s) => ({ right: ends(s), times: round(ratio(s)) }),
      },
      { id: "end", kind: "end", level: "picture", params: { trained: mlp.defaults.steps - 1 }, points: 3, note: true, facts: () => ({ weights: WEIGHTS }) },
    ],
  },
];
