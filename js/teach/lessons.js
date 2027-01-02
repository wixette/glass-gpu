// The lessons, as data (docs/ui-design.md, "Lessons"; E19, U12, U32). They are for someone who
// knows how a simple processor works, and nothing about GPUs, and answer one question: why is
// a GPU so fast? A step names the GPU, the level and the moment it starts from, and then asks
// for one thing. `check` looks at the machine, never at which control was used, so every way
// to do it counts.
//
// Texts are messages, step.<lesson>.<step>.<part>: title, text, task (or ask, option0…,
// find for a guess), done; an end has point0…, and `next`, the question that the next lesson
// answers; a quiz has, for each question, q0, its answers q0a, q0b…, and q0why. No number in them
// is typed in: `facts` and `values` measure each one in the simulation, and tests/teach/ checks
// that. A step explains one new word at most, `word` (U34); in the texts, [warps](warp) marks the
// first place in a step where a word comes up that has a meaning in References.
import { floatOf } from "../gpu/bits.js";
import { STATE } from "../gpu/machine.js";
import { BUDGET, WORKER, costOf } from "../run/gpu.js";
import { SCREEN } from "../workloads/screen.js";
import { POINTS, SIZES, WEIGHTS, data, learned, mlp, right, stepsTo } from "../workloads/mlp.js";

/** @typedef {import("../gpu/config.js").Config} Config */
/** @typedef {import("../ui/frozen.js").Frozen} Frozen */
/** @typedef {import("../ui/frozen.js").Thread} Thread */
/** @typedef {"laptop" | "picture" | "chip" | "core" | "program"} Level */
/** A GPU: a preset, with settings changed. @typedef {import("../run/gpu.js").Choice} Choice */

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
 * @property {number[] | null} hand  the neuron that the learner has set (U35)
 * @property {(kernel: string, pc: number) => string} code  an instruction, as text
 * @property {{original: string, runs: string, cost?: {is: number, was: number}} | null} program  the program that the learner changes (E23): the built-in text, the one that runs, and how many cycles a picture takes with each, once that is measured
 * @property {Int32Array | null} output  the last picture that the GPU has finished, without an error
 * @property {(make: (original: string) => string) => void} write  writes another text, made from the built-in one, and runs it
 * @property {() => Thread | null} thread  the selected one
 * @property {() => number} core            the selected core
 * @property {(level: Level) => void} go
 * @property {() => void} freeze
 * @property {(cycle: number) => void} seek
 * @property {() => void} play
 * @property {(trained: number) => void} run  lets the network learn on at full speed, after so many steps
 * @property {(hand: number[]) => void} turn  sets the neuron
 * @property {(parts: import("../run/gpu.js").Parts) => void} build  runs the learner's own GPU beside the Standard one (U36)
 * @property {(pixel: number) => void} selectPixel
 * @property {(launch: number, thread: number, jump?: boolean) => void} choose  a pixel's thread takes the time along to when it is written, unless `jump` is false
 * @property {(core: number) => void} pickCore
 */
/** Where a step began. @typedef {{cycle: number, pixel: number, core: number}} From */
/** Numbers for a text; those from 0 to 1 that are shares are written by the lesson as {share: x}. @typedef {Record<string, number | {share: number}>} Values */

/**
 * @typedef {object} Step
 * @property {string} id
 * @property {"task" | "guess" | "quiz" | "end"} kind
 * @property {Level} level
 * @property {string} [word]      the new word it explains: word.<word> has its meaning
 * @property {boolean} [folded]   the program's parts are folded away under their comments (U64), or none is
 * @property {"numbers" | "code"} [pane]  what a narrow core view shows first
 * @property {"neuron" | "gpu" | "walk" | "program"} [tools]  what the card has to turn: a neuron's weights, or the parts of a GPU; or arrows to go from pixel to pixel; or the program itself, which one writes in beside the card (E23)
 * @property {(original: string) => string} [text]  the text that it begins with, if that isn't what runs
 * @property {boolean} [shows]  and the cursor is on the line that is another
 * @property {boolean} [mine]     the network is the neuron that the learner has set, if there is one
 * @property {boolean | "always"} [secret]   the clock doesn't say how long the picture takes, until the step is done or at all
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
 * @property {"freeze" | "play" | "next" | "timeline" | "chip" | "run"} [use]  the control the step is about
 * @property {(s: Scene) => Values} [facts]   numbers for the text and the question
 * @property {number} [options]   a guess: how many answers
 * @property {(s: Scene) => number} [right]   which one is
 * @property {number[]} [answers]  a quiz: for each question, which of its three answers is right (U72)
 * @property {number[]} [marks]   a comparison: where each answer would end, in times the left GPU's cycles
 * @property {(s: Scene, from: From) => boolean} [check]
 * @property {(s: Scene, from: From) => void} [solve]
 * @property {(s: Scene, from: From) => Values} [values]  numbers for what it says when done
 * @property {number} [points]    an end: how many
 * @property {boolean} [note]     an end: where this GPU is simpler than a real one
 * @property {boolean} [next]     an end: it has a question that the next lesson answers
 */
/** `runs` is there if it isn't about the cube. @typedef {{id: string, number: number, minutes: number, runs?: "mlp" | "ripples", steps: Step[]}} Lesson */

// the lesson on changing a program (E23): what it writes, in the text that one sees. Numbers and
// remarks of the kernel are the same in every language
/** One line of the program becomes another. @param {string} from @param {string} to @returns {(text: string) => string} */
const line = (from, to) => (text) => text.replace(from, () => to);
const fast = line("-0.25", "-1.0 ");
export const WRITES = {
  blue: line("LI    r11, 200 ", "LI    r11, 0   "),
  close: line("LI    r10, 0.75", "LI    r10, 1.5 "),
  fast,
  wrong: (/** @type {string} */ text) => line("SIN   r8, r8", "SINE  r8, r8")(fast(text)),
  more: line("        SIN   r8, r8\n", "        SIN   r8, r8\n        FADD  r8, r8, r8          ; twice as strong\n"),
  back: line("-0.25", "0.25 "),
};
/** The blue of each pixel, and the waves from the middle to the edge, as the built-in program draws them, and the cycles that it takes. The tests measure them. */
export const BLUE = 200, WAVES = 3, PLAIN = 2412;
const blue = (/** @type {number} */ color) => color & 255;
/** Another program than the built-in one runs. @param {Scene} s */
const anew = (s) => !!s.program && s.program.runs !== s.program.original;
/** How many more cycles it takes. @param {Scene} s */
const extra = (s) => (s.program?.cost ? s.program.cost.is - s.program.cost.was : 0);
/** The waves from the middle to the right edge: how often the green goes past the middle of its range and back. @param {Scene} s */
export function waves(s) {
  const { width, height } = SCREEN, row = (height / 2) * width, high = (/** @type {number} */ x) => (((s.output?.[row + x] ?? 0) >> 8) & 255) > 130;
  let n = 0;
  for (let x = width / 2 + 1; x < width; x++) if (high(x) !== high(x - 1)) n++;
  return Math.round(n / 2);
}

/** The launches of a cube frame. */
const CORNERS = 0, TRIANGLES = 1, PIXELS = 2;
/** A pixel of the cube near the middle: the first of its warp. */
export const PIXEL = 15 * 48 + 24;
/** The thread, and so the pixel, to find in lesson 1: on the cube, a few rows and columns away. */
export const WANTED = 9 * 48 + 20;

/** @param {Scene} s */
const view = (s) => /** @type {Frozen} */ (s.view);
const standard = /** @type {Choice} */ ({ preset: "standard", changes: {} });
// from one worker to the Standard GPU, one part at a time (U33)
const FOUR = /** @type {Choice} */ ({ preset: "standard", changes: { lanes: 1, warps: 1 } });
const LANES = /** @type {Choice} */ ({ preset: "standard", changes: { warps: 1 } });
/** Cycles for the cube's first picture at each rung of that ladder, for texts that look back at the others. The tests measure them. */
export const LADDER = { worker: 1456394, cores: 365705, lanes: 49089, warps: 16595 };
/** Cycles for the same picture if the memory needed only one, on a GPU with one warp in a core and with four. The tests measure them. */
export const QUICK = { warp: 20326, warps: 9641 };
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
/** The load that lesson 3 begins with: the selected thread's first. @param {Scene} s */
const ourLoad = (s) => loadOf(view(s), placeOf(s), /** @type {Thread} */ (s.thread()).begun);

/** Has the learner selected a thread of another warp than the one the step began with, and is it that warp's turn? @param {Scene} s @param {number} pixel */
function othersTurn(s, pixel) {
  const th = s.thread(), { lanes } = s.config;
  return !!th && !s.pick && Math.floor(th.thread / lanes) !== Math.floor(pixel / lanes) && issues(s, placeOf(s), s.cycle);
}
/** Does a warp place run an instruction in this cycle? @param {Scene} s @param {number} place @param {number} cycle */
const issues = (s, place, cycle) => view(s).trace.statesAt(cycle)[place] === STATE.issued;
/** The warp place of a core that runs an instruction in this cycle, or -1. @param {Scene} s @param {number} core @param {number} cycle */
function runner(s, core, cycle) {
  for (let w = 0; w < s.config.warps; w++) if (issues(s, core * s.config.warps + w, cycle)) return core * s.config.warps + w;
  return -1;
}
/** Of some numbers, which one is closest to x, counted in times. @param {number[]} all @param {number} x */
const nearest = (all, x) => all.reduce((best, n, i) => (Math.abs(Math.log(x / n)) < Math.abs(Math.log(x / all[best])) ? i : best), 0);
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
/** The second GPU's picture. @param {Scene} s */
const second = (s) => /** @type {{view: Frozen, config: Config}} */ (s.other);
const ends = (/** @type {Scene} */ s) => Math.max(view(s).end, s.other?.view.end ?? 0);
/** Right and left: how many times as many cycles. @param {Scene} s */
const ratio = (s) => second(s).view.end / view(s).end;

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
const ANSWERS = 0, COLORS = 1, ERRORS = 0, WEIGHTS_MOVE = 1;
/** The network as it is when it has learned, and asked without learning on. */
const TRAINED = { train: false, trained: mlp.defaults.steps };
/** A step while there is still much to learn. */
const EARLY = { trained: 20 };
/** One step without its picture. @param {number} points  it learns from */
const step = (points) => ({ ...EARLY, picture: false, points });
/** A pixel far from the neuron's border. */
export const SURE = 5 * 48 + 24;
/** So many points right are enough: for the neuron that is set by hand, and for the network. */
const BY_HAND = 54;
const GOAL = 60;
/** The neuron as the learner finds it, and one that is good enough. */
const UNSET = [1.2, 0.4, 0];
export const SET = [0.4, -2, 0.2];
const hand = (/** @type {number[]} */ h) => ({ train: false, hand: h });
/** How many points the network of a frozen picture gets right. @param {Frozen} v */
const rightIn = (v) => learned(/** @type {Int32Array} */ (v.watchedAt(v.end))).right;
/** Steps after which there are, with some to spare; the tests check it. */
const NEARLY = 120;

/** Where the GPU of one's own begins, and one that is good enough for the first of the three goals, in cycles. */
export const GOALS = [30000, 20000, 18000];
export const START_PARTS = { cores: 4, lanes: 8, warps: 1, channels: 4 };
const ENOUGH = { cores: 4, lanes: 8, warps: 2, channels: 2 };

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
    // a GPU is far faster than one worker with the same clock. How?
    id: "look", number: 0, minutes: 5,
    steps: [
      {
        id: "freeze", kind: "task", level: "laptop", live: true, use: "freeze", word: "cycle", knows: ["laptop", "picture"],
        check: (s) => !s.live && !!s.view,
        solve: (s) => s.freeze(),
        values: (s) => ({ cycles: view(s).end }),
      },
      {
        id: "pixel", kind: "task", level: "picture", keep: true, pixel: 0, word: "thread", knows: ["laptop", "picture"],
        check: (s) => !s.pick && s.pixel !== 0 && view(s).trail("pixels", s.pixel).steps.length > 1,
        solve: (s) => s.selectPixel(PIXEL),
        values: (s) => { const th = /** @type {Thread} */ (s.thread()); return { thread: th.thread, at: th.made }; },
      },
      {
        id: "time", kind: "task", level: "picture", keep: true, use: "timeline", knows: ["laptop", "picture"],
        // not at the end, where the line that is to be dragged is hard to see
        at: (s) => { const { start, end } = view(s).launches[PIXELS]; return Math.round(start + (end - start) * 0.8); },
        check: (s) => view(s).done(s.cycle) < (view(s).width * view(s).height) / 2,
        solve: (s) => s.seek(Math.round((view(s).launches[PIXELS].start * 2 + view(s).end) / 3)),
        values: (s) => ({ at: s.cycle, done: view(s).done(s.cycle) }),
      },
      {
        id: "race", kind: "guess", level: "picture", use: "play", speed: 3000, options: 3, knows: ["laptop", "picture"],
        other: WORKER, at: () => 0,
        facts: (s) => ({ half: (view(s).width * view(s).height) / 2, some: 100, few: 10 }),
        right: (s) => nearest([(view(s).width * view(s).height) / 2, 100, 10], second(s).view.done(view(s).end - 1)),
        check: (s) => s.cycle >= view(s).end - 1,
        solve: (s) => s.play(),
        values: (s) => ({ done: second(s).view.done(view(s).end - 1), right: second(s).view.end, times: Math.round(ratio(s)) }),
      },
      { id: "end", kind: "end", level: "laptop", points: 3, note: true, next: true },
    ],
  },
  {
    // a core as one knows it from a simple processor, and one thread before a thousand (P7)
    id: "worker", number: 1, minutes: 6,
    steps: [
      {
        id: "begin", kind: "task", level: "core", gpu: WORKER, use: "next", folded: false, pane: "code", secret: "always", word: "core", knows: ["laptop", "picture", "core"],
        at: (s) => /** @type {Thread} */ (s.thread()).begun,
        facts: () => ({ thread: PIXEL }),
        check: (s, from) => s.cycle >= nextIssue(view(s), placeOf(s), from.cycle, 3),
        solve: (s, from) => s.seek(nextIssue(view(s), placeOf(s), from.cycle, 3)),
        values: (s) => ({ x: PIXEL % view(s).width, y: Math.floor(PIXEL / view(s).width) }),
      },
      {
        id: "finish", kind: "task", level: "core", gpu: WORKER, use: "play", speed: 300, folded: true, pane: "code", secret: "always", knows: ["laptop", "picture", "core"],
        at: (s) => nextIssue(view(s), placeOf(s), /** @type {Thread} */ (s.thread()).begun, 3),
        facts: (s) => ({ thread: PIXEL, triangles: view(s).launches[TRIANGLES].threads }),
        check: (s) => s.cycle >= view(s).thread(PIXELS, PIXEL).made,
        solve: (s) => s.play(),
        values: (s) => { const th = view(s).thread(PIXELS, PIXEL); return { took: th.made - th.begun }; },
      },
      {
        id: "whole", kind: "guess", level: "picture", gpu: WORKER, pixel: 0, use: "play", speed: 300000, options: 3, secret: true, knows: ["laptop", "picture", "core"],
        at: (s) => view(s).launches[PIXELS].start,
        facts: (s) => { const th = view(s).thread(PIXELS, PIXEL); return { next: PIXEL + 1, took: th.made - th.begun, few: 10000, some: 100000, many: 1000000 }; },
        right: (s) => nearest([10000, 100000, 1000000], view(s).end),
        check: (s) => s.cycle >= view(s).end - 1,
        solve: (s) => s.play(),
        values: (s) => ({ all: view(s).end }),
      },
      {
        id: "number", kind: "task", level: "picture", gpu: WORKER, tools: "walk", knows: ["laptop", "picture", "core"],
        facts: (s) => { const { width } = view(s); return { thread: WANTED, x: WANTED % width, y: Math.floor(WANTED / width), one: 1 }; },
        check: (s) => !s.pick && s.pixel === WANTED,
        solve: (s) => s.selectPixel(WANTED),
      },
      { id: "end", kind: "end", level: "picture", gpu: WORKER, points: 3, next: true, facts: () => ({ more: 4 }) },
    ],
  },
  {
    // two ways to do much at once: more cores, and lanes that share each instruction
    id: "many", number: 2, minutes: 9,
    steps: [
      {
        id: "cores", kind: "guess", level: "chip", use: "play", speed: 60000, options: 3, marks: [1, 1 / 2, 1 / 4], knows: ["laptop", "picture", "chip"],
        gpu: WORKER, other: FOUR, at: () => 0,
        facts: (s) => ({ left: view(s).end, many: second(s).config.cores }),
        right: (s) => nearest([1, 1 / 2, 1 / 4], ratio(s)),
        check: (s) => s.cycle >= second(s).view.end - 1,
        solve: (s) => s.play(),
        values: (s) => ({ right: second(s).view.end, times: round(1 / ratio(s)) }),
      },
      {
        id: "lanes", kind: "guess", level: "chip", use: "play", speed: 10000, options: 3, marks: [1, 1 / 2, 1 / 8], word: "lane", knows: ["laptop", "picture", "chip"],
        gpu: FOUR, other: LANES, at: () => 0,
        facts: (s) => ({ left: view(s).end, many: second(s).config.lanes }),
        right: (s) => nearest([1, 1 / 2, 1 / 8], ratio(s)),
        check: (s) => s.cycle >= second(s).view.end - 1,
        solve: (s) => s.play(),
        values: (s) => ({ right: second(s).view.end, times: round(1 / ratio(s)) }),
      },
      {
        id: "warp", kind: "task", level: "core", gpu: LANES, use: "next", folded: false, word: "warp",
        at: (s) => /** @type {Thread} */ (s.thread()).begun,
        check: (s, from) => s.cycle >= nextIssue(view(s), placeOf(s), from.cycle, 3),
        solve: (s, from) => s.seek(nextIssue(view(s), placeOf(s), from.cycle, 3)),
        values: (s) => { const th = /** @type {Thread} */ (s.thread()), first = th.thread - th.lane; return { first, last: first + s.config.lanes - 1 }; },
      },
      {
        id: "door", kind: "task", level: "core", gpu: LANES, folded: false,
        at: (s) => nextIssue(view(s), placeOf(s), /** @type {Thread} */ (s.thread()).begun, 3),
        facts: (s) => ({ x: PIXEL % view(s).width, y: Math.floor(PIXEL / view(s).width) }),
        check: (s, from) => !s.pick && s.pixel === from.pixel + 1,
        solve: (s, from) => s.choose(PIXELS, from.pixel + 1, false),
      },
      {
        id: "check", kind: "quiz", level: "core", gpu: LANES, folded: false, answers: [1, 2, 0],
        at: (s) => nextIssue(view(s), placeOf(s), /** @type {Thread} */ (s.thread()).begun, 3),
        facts: (s) => ({ needed: view(s).launches[PIXELS].threads / s.config.lanes, some: 3, others: s.config.lanes - 3 }),
      },
      { id: "end", kind: "end", level: "laptop", gpu: LANES, points: 3, next: true, facts: (s) => ({ lanes: s.config.lanes, times: Math.round(LADDER.worker / LADDER.lanes), all: Math.round(LADDER.worker / LADDER.warps) }) },
    ],
  },
  {
    // memory takes long, and other warps fill the time: the last part of the answer
    id: "wait", number: 3, minutes: 10,
    steps: [
      {
        id: "ask", kind: "guess", level: "core", gpu: LANES, use: "next", options: 3, folded: false,
        at: (s) => ourLoad(s).queued,
        facts: () => ({ some: 6, many: 100 }),
        right: (s) => { const { queued } = ourLoad(s); return nearest([1, 6, 100], (nextIssue(view(s), placeOf(s), queued) - queued) / s.config.alu); },
        check: (s, from) => s.cycle >= nextIssue(view(s), placeOf(s), from.cycle),
        solve: (s, from) => s.seek(nextIssue(view(s), placeOf(s), from.cycle)),
        values: (s, from) => ({ wait: nextIssue(view(s), placeOf(s), from.cycle) - from.cycle }),
      },
      {
        id: "way", kind: "task", level: "chip", gpu: LANES, use: "play", speed: 30, word: "channel",
        at: (s) => ourLoad(s).queued,
        check: (s) => s.cycle >= ourLoad(s).accepted + s.config.latency,
        solve: (s) => s.play(),
        values: (s) => { const q = ourLoad(s), queue = q.accepted - q.queued; return { queue, total: queue + s.config.latency }; },
      },
      {
        id: "turns", kind: "task", level: "core", folded: false,
        at: (s) => { const place = placeOf(s), core = s.core(); return find(s, ourLoad(s).queued + 1, (c) => view(s).trace.statesAt(c)[place] === STATE.memory && runner(s, core, c) >= 0); },
        check: (s, from) => othersTurn(s, from.pixel),
        solve: (s, from) => { const v = view(s), who = v.trace.warpIn(runner(s, from.core, s.cycle), s.cycle); if (who) s.choose(PIXELS, who.thread, false); },
        values: (s) => ({ other: /** @type {Thread} */ (s.thread()).warp + 1 }),
      },
      {
        id: "four", kind: "guess", level: "chip", use: "play", speed: 3000, options: 3, marks: [1, 1 / 3, 1 / 4],
        gpu: LANES, other: standard, at: () => 0,
        facts: (s) => ({ instructions: view(s).trace.recording.issues.cycle.length, left: view(s).end, some: 3, many: second(s).config.warps }),
        right: (s) => nearest([1, 1 / 3, 1 / 4], ratio(s)),
        check: (s) => s.cycle >= second(s).view.end - 1,
        solve: (s) => s.play(),
        values: (s) => ({ right: second(s).view.end, times: round(1 / ratio(s)), busy: { share: second(s).view.busy }, before: { share: view(s).busy } }),
      },
      {
        id: "check", kind: "quiz", level: "core", folded: false, answers: [2, 1, 0],
        at: (s) => ourLoad(s).queued,
        facts: (s) => ({ busy: { share: view(s).busy }, less: round(QUICK.warp / QUICK.warps), now: round(LADDER.lanes / LADDER.warps) }),
      },
      {
        id: "end", kind: "end", level: "laptop", points: 3, note: true, next: true,
        facts: () => ({ byCores: round2(LADDER.worker / LADDER.cores), byLanes: round2(LADDER.cores / LADDER.lanes), byWarps: round2(LADDER.lanes / LADDER.warps), all: Math.round(LADDER.worker / LADDER.warps) }),
      },
    ],
  },
  {
    // what comes before the pixels, and how they build on each other
    id: "stages", number: 4, minutes: 7,
    steps: [
      {
        id: "corners", kind: "task", level: "picture", use: "play", speed: 30, at: () => 0, word: "stage",
        facts: (s) => ({ corners: view(s).launches[CORNERS].threads }),
        check: (s) => shapes(s).points.length === view(s).launches[CORNERS].threads,
        solve: (s) => s.play(),
        values: (s) => ({ at: lastOf(s, "corners") }),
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
        id: "crowd", kind: "task", level: "chip", use: "play", speed: 300,
        at: (s) => Math.round((view(s).launches[TRIANGLES].start + view(s).launches[TRIANGLES].end) / 2),
        check: (s) => allWork(s, s.cycle),
        solve: (s) => s.play(),
        values: (s) => ({ threads: view(s).launches.reduce((n, l) => n + l.threads, 0) }),
      },
      { id: "end", kind: "end", level: "picture", points: 3, note: true, next: true },
    ],
  },
  {
    // a neuron is something one can set by hand; a network is more of them than one has hands for (U35)
    id: "neuron", number: 5, minutes: 9, runs: "mlp",
    steps: [
      {
        id: "hand", kind: "task", level: "picture", live: true, tools: "neuron", mine: true, params: hand(UNSET), word: "neuron",
        facts: () => ({ points: POINTS, goal: BY_HAND }),
        check: (s) => !!s.hand && (s.learned?.right ?? 0) >= BY_HAND,
        solve: (s) => s.turn(SET),
        values: (s) => ({ right: s.learned?.right ?? 0 }),
      },
      {
        id: "undecided", kind: "task", level: "picture", mine: true, params: hand(SET), pixel: SURE, tools: "walk", word: "weight",
        facts: (s) => ({ far: round2(far(s)), near: 0.1 }),
        check: (s, from) => !s.pick && s.pixel !== from.pixel && far(s) < 0.1,
        solve: (s) => { const map = /** @type {import("../ui/frozen.js").Held} */ (view(s).held.get("answers")); s.selectPixel(Array.from({ length: map.region.count }, (_, i) => i).findIndex((i) => { const v = Math.abs(floatOf(map.word(i, 0))); return i > PIXEL - 240 && v > 0.02 && v < 0.09; })); },
        values: (s) => ({ answer: round2(far(s)) }),
      },
      {
        id: "more", kind: "guess", level: "picture", mine: true, params: hand(SET), other: standard, otherParams: TRAINED, use: "play", speed: 1000, options: 3, word: "network",
        at: (s) => view(s).launches[COLORS].start,
        facts: (s) => { const yours = rightIn(view(s)); return { points: POINTS, yours, some: Math.min(POINTS - 1, yours + 2), neurons: SIZES.slice(1).reduce((a, b) => a + b, 0) }; },
        right: (s) => { const yours = rightIn(view(s)); return [yours, Math.min(POINTS - 1, yours + 2), POINTS].indexOf(rightIn(second(s).view)); },
        check: (s) => s.cycle >= second(s).view.end - 1,
        solve: (s) => s.play(),
        values: (s) => ({ right: rightIn(second(s).view) }),
      },
      {
        id: "sum", kind: "task", level: "core", params: TRAINED, use: "next", folded: false,
        pick: (s) => ({ launch: ANSWERS, thread: s.pixel }),
        at: (s) => sumsOf(s).first,
        check: (s) => s.thread()?.launch === ANSWERS && sumsOf(s, /** @type {Thread} */ (s.thread()).thread).cycles.includes(s.cycle),
        solve: (s) => s.seek(sumsOf(s).cycles[0]),
        values: (s) => ({ sums: sumsOf(s, /** @type {Thread} */ (s.thread()).thread).cycles.length, all: allSums(s), weights: WEIGHTS }),
      },
      { id: "check", kind: "quiz", level: "picture", mine: true, params: hand(SET), answers: [2, 1] },
      { id: "end", kind: "end", level: "picture", params: TRAINED, points: 3, note: true, next: true, facts: () => ({ weights: WEIGHTS }) },
    ],
  },
  {
    // what one has just done by hand, done by the GPU, again and again
    id: "learning", number: 6, minutes: 10, runs: "mlp",
    steps: [
      {
        id: "run", kind: "guess", level: "picture", live: true, anew: true, options: 3, word: "step",
        facts: () => { const { samples, weights } = data(); return { points: POINTS, goal: GOAL, weights: WEIGHTS, first: right(weights, samples), few: 10, some: 150, many: 10000 }; },
        right: () => nearest([10, 150, 10000], stepsTo(GOAL)),
        check: (s) => (s.learned?.right ?? 0) >= GOAL,
        solve: (s) => s.run(NEARLY),
        values: (s) => ({ right: s.learned?.right ?? 0, step: s.learned?.step ?? 0 }),
      },
      {
        id: "errors", kind: "task", level: "picture", params: EARLY, use: "play", speed: 3000, at: () => 0, word: "error",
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
        id: "batch", kind: "guess", level: "chip", use: "play", speed: 3000, options: 3, marks: [2, 8, 64], word: "batch",
        params: step(1), other: standard, otherParams: step(POINTS), at: () => 0,
        facts: (s) => ({ many: s.other?.view.launches[ERRORS].threads ?? 0, left: view(s).end, some: 8 }),
        right: (s) => (ratio(s) < 2 ? 0 : Math.abs(ratio(s) - 8) < 1 ? 1 : 2),
        check: (s) => s.cycle >= ends(s) - 1,
        solve: (s) => s.play(),
        values: (s) => ({ right: ends(s), times: round(ratio(s)) }),
      },
      { id: "check", kind: "quiz", level: "picture", params: { trained: mlp.defaults.steps - 1 }, answers: [1, 0, 2] },
      { id: "end", kind: "end", level: "picture", params: { trained: mlp.defaults.steps - 1 }, points: 3, note: true, next: true, facts: () => ({ weights: WEIGHTS }) },
    ],
  },
  {
    // everything has its price (U36)
    id: "build", number: 7, minutes: 10,
    steps: [
      {
        id: "channels", kind: "guess", level: "chip", use: "play", speed: 300, options: 3, marks: [1 / 8, 1 / 2, 1],
        gpu: { preset: "big", changes: { channels: 4 } }, other: { preset: "big", changes: {} }, at: () => 0,
        facts: (s) => ({ left: view(s).end, few: s.config.channels, many: second(s).config.channels, times: second(s).config.channels / s.config.channels }),
        right: (s) => nearest([1 / 8, 1 / 2, 1], ratio(s)),
        check: (s) => s.cycle >= ends(s) - 1,
        solve: (s) => s.play(),
        values: (s) => { const v = second(s).view; return { right: v.end, saved: { share: 1 - ratio(s) }, used: round(channelsAtOnce(v)) }; },
      },
      {
        id: "yours", kind: "task", level: "chip", tools: "gpu", speed: 3000,
        at: (s) => Math.round(view(s).end / 2),
        facts: (s) => ({ budget: BUDGET, standard: costOf(s.config), left: view(s).end, goal: GOALS[0] }),
        check: (s) => !!s.other && s.cycle >= s.other.view.end - 1 && s.other.view.end < GOALS[0],
        solve: (s) => s.build(ENOUGH),
        values: (s) => ({ right: second(s).view.end, cost: costOf(second(s).config), second: GOALS[1], third: GOALS[2] }),
      },
      { id: "end", kind: "end", level: "laptop", points: 3, note: true, next: true, facts: () => ({ all: Math.round(LADDER.worker / LADDER.warps) }) },
    ],
  },
  {
    // until here one changed the GPU; now what it does (E23)
    id: "change", number: 8, minutes: 10, runs: "ripples",
    steps: [
      {
        id: "read", kind: "task", level: "program", live: true, tools: "program", use: "run",
        facts: () => ({ pixels: SCREEN.width * SCREEN.height }),
        check: (s) => anew(s) && !!s.output?.every((c) => blue(c) !== BLUE),
        solve: (s) => s.write(WRITES.blue),
        values: (s) => ({ blue: blue(s.output?.[0] ?? 0) }),
      },
      {
        id: "waves", kind: "guess", level: "program", live: true, tools: "program", use: "run", options: 3,
        right: () => 1,
        check: (s) => anew(s) && waves(s) >= WAVES + 2,
        solve: (s) => s.write(WRITES.close),
        values: (s) => ({ now: waves(s), was: WAVES }),
      },
      {
        // a mistake, and something that one sees when it is put right
        id: "mistake", kind: "task", level: "program", live: true, tools: "program", use: "run", text: WRITES.wrong,
        check: (s) => anew(s) && /^\s*SIN\b/m.test(s.program?.runs ?? "") && !!s.output,
        solve: (s) => s.write(WRITES.fast),
      },
      {
        id: "cost", kind: "guess", level: "program", live: true, tools: "program", use: "run", options: 3, text: WRITES.more, shows: true,
        facts: () => ({ pixels: SCREEN.width * SCREEN.height, left: PLAIN }),
        right: () => 1,
        check: (s) => !!s.output && extra(s) > 0,
        solve: (s) => s.write(WRITES.more),
        values: (s) => ({ more: extra(s) }),
      },
      {
        id: "yours", kind: "task", level: "program", live: true, tools: "program", use: "run",
        facts: () => ({ pixels: SCREEN.width * SCREEN.height }),
        check: (s) => anew(s) && !!s.output && !!s.program?.cost,
        solve: (s) => s.write(WRITES.back),
        values: (s) => ({ now: s.program?.cost?.is ?? 0 }),
      },
      { id: "end", kind: "end", level: "laptop", live: true, points: 3, note: true },
    ],
  },
];
