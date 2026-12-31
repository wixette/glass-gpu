// The page: its state, and what each control does (docs/ui-design.md, Part 3). The views
// draw; this decides what they show.
//
// While the GPU runs, the page asks the Worker for one frame at a time and shows each
// result. Freezing runs the frame on the screen again, recording everything; from then on
// the views read the recording, at the cycle the player is at.
import { disassemble } from "../gpu/asm.js";
import { STATE, machineState } from "../gpu/machine.js";
import { LOCALES, LOCALE_NAMES, about as said, brief, dec, isLocale, listed, loadLocale, locale, num, setLocale, t, tn } from "../l10n/l10n.js";
import { ICONS } from "../../vendor/material-symbols/icons.js";
import { paintChip } from "./chip.js";
import { codePanel } from "./code.js";
import { paintCompare, paintTwoTimelines } from "./compare.js";
import { createFade } from "./fade.js";
import { paintCore, registersOf, warpAt } from "./core.js";
import { createDropdown, createSelect } from "./dropdown.js";
import { BUDGET, RUNS, SETTINGS, builtOf, costOf, costsOf, isWorker, knownRun, searchOf } from "../run/gpu.js";
import { PRESETS } from "../gpu/config.js";
import { GOALS, LESSONS, START_PARTS } from "../teach/lessons.js";
import { createPlayer, readLog } from "../teach/player.js";
import { frozenFrame, givenPoints } from "./frozen.js";
import { floatOf } from "../gpu/bits.js";
import { POINTS, WEIGHTS, learned, stepsBefore } from "../workloads/mlp.js";
import { KIND, paintCurve, paintNetwork } from "./network.js";
import { PARTS, cardOf, listOf, wayIn } from "./lessons.js";
import { refsOf } from "./refs.js";
import { surface, text } from "./paint.js";
import { THEME } from "./theme.js";
import { between, chipPose, restPose, screenPose } from "../scene/pose.js";
import { spokenCore, spokenWarp } from "./spoken.js";
import { hitOf, inside, paintLaptop } from "./laptop.js";
import { hashOf, placeOf, setupOf } from "./link.js";
import { paintCloseup, paintFrozenTimeline, paintKey, paintPicture, paintRulers, paintRunningTimeline, paintSample, rulerRoom, widthIn } from "./views.js";

/** @typedef {import("../run/client.js").Client} Client */
/** @typedef {import("../run/session.js").FrameResult} FrameResult */
/** @typedef {import("./frozen.js").Frozen} Frozen */
/** @typedef {import("./frozen.js").Thread} Thread */
/** @typedef {import("./views.js").Hit} Hit */
/** @typedef {import("./views.js").Picture} Picture */

/** @typedef {"laptop" | "picture" | "chip" | "core"} Level */

/** Time between two pictures while the GPU runs, at least: about 20 a second. */
const PACE = 50;
/** A dock with less height than this for its text is very low, in pixels. */
const LOW = 200;
/** Cycles per second while playing a frozen frame. */
const SPEEDS = [30, 300, 3000];
const STORE = "glass-gpu.";

/** @param {string} id */
const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
const canvas = (/** @type {string} */ id) => /** @type {HTMLCanvasElement} */ ($(id));
// the same conditions as in css/style.css
const side = matchMedia("(max-height: 520px) and (orientation: landscape)");
/** A phone, upright: words are short, and the parts of a core take turns. */
const phone = () => innerWidth < 600 && !side.matches;
/** The dock is under the machine, not beside it. */
const below = () => (innerWidth < 900 || innerHeight >= innerWidth) && !side.matches;
/** The reader's system asks for less motion. */
const STILL = matchMedia("(prefers-reduced-motion: reduce)");
/** How long the way between the laptop and what is on or in it takes, in ms. */
const TRIP = 900;
const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));

/** An icon of Material Symbols, as inline SVG. @param {keyof typeof ICONS} name */
export const icon = (name) => `<svg class="icon" viewBox="0 -960 960 960" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;

/**
 * @param {object} o
 * @param {Client} o.client  with the workload open
 * @param {import("../gpu/config.js").Config} o.config
 * @param {{width: number, height: number}} o.params  the picture's size among them
 * @param {Record<string, {words: Int32Array, code: string[], plain?: {of: Int8Array, count: number, errors: string[]}}>} o.programs
 *   every workload's kernels, assembled; each instruction's line of source; and which of the kernel's parts it belongs to (U15)
 * @param {import("../run/gpu.js").Choice} o.choice  what runs, and on which GPU
 * @param {(choice: import("../run/gpu.js").Choice, params: object) => Promise<{config: import("../gpu/config.js").Config, params: any}>} o.reopen  opens it again, or something else; `params` are the ones that differ from how it runs on the page
 * @param {(choice: import("../run/gpu.js").Choice, params: object) => Promise<{config: import("../gpu/config.js").Config, result: FrameResult & {recording: import("../gpu/trace.js").Recording}} | null>} o.record  records its first frame, for a comparison
 * @param {string} o.version
 */
export function startPage({ client, config, params, programs, choice, reopen, record, version }) {
  const W = params.width, H = params.height, PIXELS = W * H, MIDDLE = Math.floor(H / 2) * W + Math.floor(W / 2);
  /** @type {import("./frozen.js").Described} */ let workload = RUNS[choice.runs ?? "cube"].workload;
  /** What runs, and how it differs from what the page shows by itself, as one text. @param {import("../run/gpu.js").Choice} c @param {object} [p] */
  const keyOf = (c, p = {}) => JSON.stringify([c.runs ?? "cube", p]);
  /**
   * What the session was opened with: from the start, or going on from another GPU. It is
   * `free` if it is what the page shows by itself; a lesson may ask for something else.
   * `base` is how many pictures came before its first.
   */
  let opened = { key: keyOf(choice), free: true, base: 0 };
  /**
   * What the reader chose to run, and on which GPU: the address names it. `choice` is what runs now; in a
   * lesson that is the step's own, and leaving the lesson brings this one back (U67).
   */
  let chosen = choice;
  /** Is the network learning, a step in each frame? */
  const learns = () => choice.runs === "mlp" && /** @type {any} */ (params).train;
  /** The points that are on the picture from the start: what the CPU wrote. */
  let given = givenPoints(workload, params);
  /** A launch's name, from the region its kernel writes. @param {string} kernel */
  const stageName = (kernel) => { const r = workload.regions?.(params).find((x) => x.by === kernel); return r ? t(`region.${r.name}.stage`) : t("launch.other"); };
  /** @type {import("./views.js").Label[]} */ let stageLabels = [];
  const S = {
    /** The GPU runs at full speed, and the picture turns. */
    live: true,
    /** A frozen frame plays on, at the chosen speed. */
    playing: false,
    level: /** @type {Level} */ ("laptop"),
    tab: /** @type {"start" | "lessons" | "refs"} */ ("start"),
    tall: false,
    menu: false,
    /** Cycles per second while a frozen frame plays. */
    speed: SPEEDS[SPEEDS.length - 1],
    /** A speed of the step's own, for pictures that take very long; 0 if it has none. */
    fast: 0,
    /** @type {FrameResult | null} the last picture while running */
    shown: null,
    /** @type {Frozen | null} */
    view: null,
    cycle: 0,
    pixel: MIDDLE,
    /** A thread chosen in the trail or on the timeline; null when it is the pixel's. @type {{launch: number, thread: number} | null} */
    pick: null,
    freezing: false,
    /** Until the learner selects something or moves the time, the status line says what the page did by itself (U4). @type {false | "froze" | "moved" | "other"} */
    note: false,
    /** The time is where freezing left it, at the end: the learner hasn't chosen it. */
    fresh: false,
    /** The program's parts are folded away under their comments (U64): all or none, but for `other`, named "kernel.part". */
    folds: { all: false, other: /** @type {Set<string>} */ (new Set()) },
    /** The line marked in the code panel (U16), and in which kernel. @type {{kernel: string, row: number} | null} */
    mark: null,
    /** The close-up under the timeline is open (U11). */
    more: false,
    /** What the core view shows on a narrow stage. @type {"numbers" | "code" | "registers"} */
    pane: "numbers",
    /** The whole machine when the cycle begins and ends, for the core view. @type {{cycle: number, before: ReturnType<typeof machineState>, after: ReturnType<typeof machineState>, buffers: ArrayBuffer[]} | null} */
    machine: null,
    /** The network after the last frame: how many steps it has had, and what it can do. @type {{step: number, error: number, right: number, all: number} | null} */
    learned: null,
    /** The neuron that the learner has set (U35): its weights for x and y, and its bias. @type {number[] | null} */
    hand: null,
    /** Those the learner has set well (U35): later steps are about that neuron. @type {number[] | null} */
    taught: null,
    /** The GPU that the learner builds (U36). @type {import("../run/gpu.js").Parts} */
    parts: START_PARTS,
    /** It runs for the first time: until it is done, nothing says how long it takes. */
    trying: false,
    /** The word whose meaning is open in the card (U34). */
    word: "",
    /** What went wrong with the simulator itself, until it goes on. */
    trouble: "",
    /** The second GPU of a comparison, on the right. @type {import("./compare.js").Side | null} */
    other: null,
  };
  const REGISTERS = Object.fromEntries(Object.entries(programs).map(([k, p]) => [k, registersOf(p.words)]));
  /** Measured, for the checks of docs/mvp-plan.md: pictures shown while running, and how long freezing took. */
  const timings = { pictures: /** @type {number[]} */ ([]), freeze: /** @type {number[]} */ ([]) };
  Object.assign(globalThis, { glassGpu: { state: S, timings } });

  /** The network's error after 0, 1, 2 … steps, as far as it was seen. @type {Float64Array} */
  let curve = new Float64Array(0);
  /** A frame is on the screen. @param {FrameResult} r */
  function shown(r) {
    S.shown = r;
    S.trouble = "";
    S.learned = null;
    if (choice.runs !== "mlp" || !r.watched) return;
    const p = /** @type {import("../workloads/mlp.js").MlpParams} */ (/** @type {any} */ (params)), before = stepsBefore(r.frame, p);
    S.learned = { step: before + (p.train ? 1 : 0), ...learned(r.watched.after) };
    if (curve.length !== p.steps + 1) curve = new Float64Array(p.steps + 1).fill(NaN);
    if (Number.isNaN(curve[before])) curve[before] = learned(r.watched.before).error;
    curve[S.learned.step] = S.learned.error;
  }

  // The simulator itself can fail, for want of memory for example. Then what was under way ends here:
  // the controls are free, the status line says what happened, and Full speed tries again.
  client.failed((e) => {
    S.trouble = e.message; S.freezing = false; S.playing = false; S.trying = false;
    if (!S.view) S.live = false;
    draw();
  });

  // ---- running and freezing
  let turning = false;
  async function turn() {
    if (turning) return;
    turning = true;
    let first = true, failed = false;
    try {
      while (S.live && !setting) {
        // a guess about what the GPU will do comes before it goes on
        if (!first && player.step?.live && player.locked) { await sleep(PACE); continue; }
        first = false;
        const began = performance.now();
        const r = await client.run();
        if (!r || !S.live || setting) break;
        shown(r);
        timings.pictures.push(performance.now());
        if (timings.pictures.length > 40) timings.pictures.shift();
        draw();
        // there is no next picture: the page shows this one, in the cycle in which it went wrong (U71)
        if (r.failure) { failed = true; break; }
        const rest = PACE - (performance.now() - began);
        if (rest > 0) await sleep(rest);
      }
    } finally { turning = false; }
    if (failed && S.live) freeze();
  }

  /** The learner turns the neuron's knobs (U35): the GPU goes on with the newest setting. @type {Promise<void> | null} */
  let setting = null;
  /** @type {number[] | null} */ let wanted = null;
  /** @param {number[]} hand */
  function set(hand) {
    S.hand = wanted = hand;
    if (setting || opening || player.step?.tools !== "neuron") return;
    setting = (async () => {
      try {
        while (wanted) {
          const p = { ...player.step?.params, hand: wanted };
          wanted = null;
          client.stop();
          const now = await reopen(choice, p), r = await client.run();
          config = now.config; params = now.params;
          opened = { key: keyOf(choice, p), free: false, base: 0 };
          S.live = true; S.playing = false; S.view = null; S.pick = null; S.machine = null; S.note = false;
          if (S.level === "chip" || S.level === "core") S.level = "picture";
          if (r) shown(r);
          draw();
        }
      } finally { setting = null; }
      turn();
    })();
  }

  /** Freezes the picture on the screen, or a frame that is named. @param {() => void} [then] @param {number} [frame] */
  async function freeze(then, frame = S.shown?.frame) {
    if (frame === undefined || S.freezing) return;
    if (setting) { await setting; frame = S.shown?.frame ?? 0; }
    S.live = false; S.playing = false; S.freezing = true;
    // what the core shows is of the picture before, even in the same cycle
    S.machine = null;
    client.stop();
    draw();
    const began = performance.now();
    const result = await client.freeze(frame);
    S.freezing = false;
    if (!result) return;
    shown(result);
    S.view = frozenFrame(config, result, workload, params);
    timings.freeze.push(performance.now() - began);
    S.cycle = S.view.end - 1; S.fresh = true;
    const { failure } = S.view;
    if (failure && failure.thread >= 0) S.pick = { launch: S.view.launches.length - 1, thread: failure.thread };
    if (S.level === "chip" || S.level === "core") toWork();
    then?.();
    draw();
  }

  /**
   * In the last cycle the picture is done and the chip is empty. So who goes in there right after
   * freezing comes to where the selected thread is at work; a moment the learner chose stays (U4).
   */
  function toWork() {
    const v = S.view, th = selected();
    if (!v || !th || v.failure || S.other || !S.fresh || S.cycle !== v.end - 1) return false;
    S.cycle = v.workOf(th);
    // one that was over before the recording begins isn't there: another one of its core is
    const now = v.isEarly(th) ? v.threadIn(th.core, S.cycle) : null;
    if (now) choose(now.launch, now.thread, false);
    return true;
  }

  function fullSpeed() {
    S.live = true; S.playing = false; S.view = null; S.pick = null; S.note = false; S.machine = null; S.other = null;
    if (S.level === "chip" || S.level === "core") S.level = "laptop";
    draw();
    turn();
  }

  // ---- what is selected
  /** The selected thread: the pixel's, or the triangle's or corner's chosen in the trail. @returns {Thread | null} */
  const selected = () => (S.view ? (S.pick ? S.view.thread(S.pick.launch, S.pick.thread) : S.view.image?.thread(S.pixel) ?? null) : null);

  /** How many points a step of training learns from: what a comparison can differ in. @returns {number | undefined} */
  const pointsNow = () => /** @type {any} */ (params).points;
  /** The GPU at the left of a comparison: the one that is open. @param {Frozen} v @returns {import("./compare.js").Side} */
  const left = (v) => ({ view: v, config, points: pointsNow(), hand: /** @type {any} */ (params).hand });
  /** Has a core of this GPU room for one thread only? */
  const alone = () => config.lanes * config.warps === 1;
  /** May nothing on the page say how long the picture takes? */
  const secret = () => player.secret || S.trying;

  /** Where the time ends: with the slower of two GPUs, in a comparison. */
  const end = () => Math.max(S.view?.end ?? 0, S.other?.view.end ?? 0);
  /** Where it begins: with the recording, which hasn't the beginning of a very long frame (U70). A comparison shows both from the start. */
  const start = () => (S.other ? 0 : S.view?.first ?? 0);
  /** @param {number} c */
  const seek = (c) => { if (S.view && !player.locked) { S.cycle = Math.max(start(), Math.min(end() - 1, Math.round(c))); S.fresh = false; S.note = false; } draw(); };

  /**
   * A pixel is chosen. On the picture, if it isn't written yet, the time moves on to when it is.
   * @param {number} i @param {boolean} [jump]
   */
  function selectPixel(i, jump = true) {
    if (player.locked || S.other) return;
    S.pixel = Math.max(0, Math.min(PIXELS - 1, i));
    S.pick = null; S.note = false;
    if (S.live) { freeze(); return; }
    const at = S.view?.image?.appears[S.pixel] ?? -1;
    if (jump && at > S.cycle) { S.playing = false; S.cycle = at; }
    draw();
  }

  /** From the selected pixel to one beside it. @param {number} dx @param {number} dy */
  function walk(dx, dy) {
    const x = S.pixel % W + dx, y = Math.floor(S.pixel / W) + dy;
    if (x >= 0 && x < W && y >= 0 && y < H) selectPixel(y * W + x);
  }

  /** A thread is chosen: in the trail, or on the chip. @param {number} launch @param {number} thread @param {boolean} [jump] */
  function choose(launch, thread, jump = true) {
    if (player.locked) return;
    const place = S.view?.recordOf(launch, thread);
    if (place && place.held === S.view?.image) return selectPixel(place.record, jump);
    // what will become a pixel is that pixel's too
    if (place?.held.region.kind === "map") S.pixel = place.record;
    S.pick = { launch, thread }; S.note = false;
    draw();
  }

  // ---- the machine, for the core view: two copies, as the cycle begins and as it ends
  let fetching = false;
  async function fetchMachine() {
    if (fetching || S.level !== "core" || !S.view || S.machine?.cycle === S.cycle) return;
    fetching = true;
    const { cycle, view } = S, spare = S.machine && S.machine.cycle !== cycle ? S.machine.buffers : [];
    try {
      const a = await client.seek(cycle, spare[0]), b = a && await client.seek(cycle + 1, spare[1]);
      if (a && b && view && S.view === view) S.machine = { cycle, before: machineState(config, a.copy), after: machineState(config, b.copy), buffers: [a.copy, b.copy] };
      if (a && b && S.trouble) { S.trouble = ""; draw(); }
    } finally { fetching = false; }
    if (S.level === "core" && S.view && S.machine?.cycle !== S.cycle) fetchMachine();
    else drawView();
  }

  /** Opens the core at the selected thread's last instruction before its result is written (U8). */
  function watch() {
    const v = S.view, th = selected();
    if (!v || !th || player.locked || v.isEarly(th)) return;
    S.playing = false;
    S.cycle = v.workOf(th);
    go("core");
  }

  /** The core of the selected thread, or the first. */
  const selectedCore = () => selected()?.core ?? 0;

  /**
   * A core is chosen on the chip: the thread of the running launch that it works on now, or
   * the one it worked on nearest to now.
   * @param {number} core
   */
  function pickCore(core) {
    const v = S.view;
    if (!v) return;
    const th = v.nearestOn(core, S.cycle);
    if (th) choose(th.launch, th.thread, false);
  }

  /** What the picture shows: the last frame while running, or the frozen one as it stands. @returns {Picture} */
  function picture() {
    const v = S.view, out = S.shown?.output;
    if (v) return { width: W, height: H, at: (i) => v.pixel(i, S.cycle) };
    return { width: W, height: H, at: (i) => (out ? out[i] : null) };
  }
  /** What is over the pixels: what the frozen frame has written so far, or else what is always there. */
  const shapes = () => S.view?.shapes(S.cycle) ?? { points: given, triangles: [] };

  // ---- drawing
  /** @type {Hit[]} */ let hits = [];

  function drawView() {
    hits = [];
    codeRoom = null;
    drawRooms();
  }

  /** Where the code panel goes, from the last drawing of the canvas. @type {import("./core.js").Room} */ let codeRoom = null;
  /** The warp place whose instructions "Previous" and "Next" go through. */ let stepPlace = -1;

  /** Draws the stage, then puts the code panel where the drawing left room for it. */
  function drawRooms() {
    paintStage();
    const c = canvas("view"), e = $("code"), r = codeRoom, beside = codeBeside();
    if (e.hidden !== !(r || beside)) e.hidden = !(r || beside);
    e.classList.toggle("inside", !beside);
    Object.assign(e.style, r && !beside ? { left: `${c.offsetLeft + r.x}px`, top: `${c.offsetTop + r.y}px`, width: `${r.w}px`, height: `${r.h}px` } : { left: "", top: "", width: "", height: "" });
    drawHover();
  }

  /** A phone, upright or on its side: the numbers, the code and the registers of a core take turns. */
  const lowStage = () => phone() || side.matches;
  /** On a wide stage the code is the core view's panel; on a narrow one it takes turns with the numbers. */
  const codeBeside = () => S.level === "core" && !!S.view && !S.other && $("stage").clientWidth >= 760;

  /** Where the pointer is on the stage. @type {{x: number, y: number} | null} */ let pointer = null;
  /** Which of the laptop's places it is on. @type {"screen" | "chip" | null} */ let over = null;
  /** Outlines what a click would select. While something plays, what is under the pointer changes too fast for it. */
  function drawHover() {
    const c = canvas("view"), box = $("hover"), hit = pointer && !S.playing && !player.locked && !stage?.held ? hitAt(pointer.x, pointer.y) : undefined;
    // the laptop's places have an edge already, which turns white (U47)
    if ((hit?.part ?? null) !== over) { over = hit?.part ?? null; if (S.level === "laptop") paintStage(); }
    box.hidden = !hit || !!hit.part;
    c.style.cursor = hit ? "pointer" : byHand() ? (stage?.held ? "grabbing" : "grab") : "";
    if (!hit || !pointer || hit.part) return;
    const r = hit.spot?.(pointer.x - hit.x, pointer.y - hit.y) ?? hit;
    box.classList.toggle("sharp", r.w < 40 && S.level === "picture");
    Object.assign(box.style, { left: `${c.offsetLeft + r.x - 1}px`, top: `${c.offsetTop + r.y - 1}px`, width: `${r.w + 2}px`, height: `${r.h + 2}px` });
  }

  // ---- the code panel (U16)
  const code = codePanel($("code"), {
    mark: (row) => { S.mark = row < 0 || !markKernel ? null : { kernel: markKernel, row }; drawView(); },
    go: (dir) => goMarked(dir),
    fold: (part, folded) => { foldPart(markKernel, part + 1, folded); hideMark(); drawView(); },
    foldAll: (folded) => { foldAll(folded); keepOutside({ code: folded ? "plain" : undefined }); drawView(); },
  }, { open: icon("keyboard_arrow_down"), folded: icon("chevron_right") });
  /** The comments of a kernel's parts, if it has them. @param {string} kernel */
  const partsOf = (kernel) => { const p = programs[kernel]?.plain; return p && !p.errors.length ? p : null; };
  const folded = (/** @type {string} */ kernel, /** @type {number} */ part) => S.folds.all !== S.folds.other.has(`${kernel}.${part}`);
  /** @param {string} kernel @param {number} part  from 1 @param {boolean} folded */
  function foldPart(kernel, part, folded) { S.folds.other[folded === S.folds.all ? "delete" : "add"](`${kernel}.${part}`); }
  /** @param {boolean} all */
  function foldAll(all) { S.folds.all = all; S.folds.other.clear(); hideMark(); }
  /** A line that is folded away can't stay marked. */
  function hideMark() { const p = S.mark && partsOf(S.mark.kernel); if (S.mark && p && folded(S.mark.kernel, p.of[S.mark.row])) S.mark = null; }
  /**
   * The cycle that the learner has stepped to, until the program is drawn in it: a step unfolds the
   * part that the selected warp is in, as a debugger does. Playing unfolds nothing, since the list
   * would jump, and a part that is folded by hand stays so until the next step (U64).
   */
  let steppedTo = -1;
  /** What the code panel shows now. */
  let markKernel = "", markWhen = { earlier: -1, later: -1, now: false }, markPlace = -1, markLane = 0;

  /**
   * The cycles before and after this one in which a warp place runs an instruction that matches.
   * @param {Frozen} v @param {number} launch @param {number} place @param {number} cycle @param {(pc: number) => boolean} match
   */
  function runs(v, launch, place, cycle, match) {
    const { issues } = v.trace.recording, info = v.launches[launch];
    let earlier = -1, later = -1;
    for (let i = v.trace.issuesIn(cycle + 1, info.end)[0]; i < issues.cycle.length && issues.cycle[i] < info.end; i++) if (issues.warp[i] === place && match(issues.pc[i])) { later = issues.cycle[i]; break; }
    for (let i = v.trace.issuesIn(info.start, cycle)[1] - 1; i >= 0 && issues.cycle[i] >= info.start; i--) if (issues.warp[i] === place && match(issues.pc[i])) { earlier = issues.cycle[i]; break; }
    return { earlier, later };
  }

  /** @param {Frozen} v @param {number} launch @param {string} kernel @param {import("./core.js").WarpNow[]} warps @param {number} sel @param {number} lane */
  function updateCode(v, launch, kernel, warps, sel, lane) {
    const p = programs[kernel], parts = partsOf(kernel);
    // the machine's answer for a cycle comes a little after the step
    if ((S.machine?.cycle ?? S.cycle) === steppedTo) {
      const { who, pc } = warps[sel];
      if (parts && who && pc >= 0) foldPart(kernel, parts.of[pc], false);
      steppedTo = -1;
    }
    const mark = S.mark && S.mark.kernel === kernel ? S.mark.row : -1, x = warps[sel];
    markKernel = kernel; markPlace = x.place; markLane = Math.max(0, lane);
    markWhen = mark < 0 ? { earlier: -1, later: -1, now: false } : { ...runs(v, launch, x.place, S.machine?.cycle ?? S.cycle, (pc) => pc === mark), now: !!x.issued && x.pc === mark };
    code.update({
      key: `${kernel} ${locale()} ${config.warps}`, alone: alone(), title: t("core.program", { name: kernel }), rows: p.code,
      parts: Array.from({ length: parts?.count ?? 0 }, (_, i) => ({ text: t(`plain.${kernel}.${i + 1}`), from: parts?.of.indexOf(i + 1) ?? 0, to: parts?.of.lastIndexOf(i + 1) ?? 0, folded: folded(kernel, i + 1) })),
      warps: warps.map((w) => ({ row: w.who ? w.pc : -1, state: w.state })), selected: sel, mark, when: markWhen,
    });
  }

  /** Goes to the cycle before or after this one in which the selected warp runs the marked line, and keeps that warp selected. @param {-1 | 1} dir */
  function goMarked(dir) {
    goWith(markPlace, dir > 0 ? markWhen.later : markWhen.earlier);
  }

  /** Goes to the selected warp's instruction before or after this cycle (U18). @param {-1 | 1} dir */
  function goInstruction(dir) {
    const v = S.view;
    if (!v || stepPlace < 0) return;
    const { earlier, later } = runs(v, v.trace.launchAt(S.cycle), stepPlace, S.cycle, () => true);
    steppedTo = dir > 0 ? later : earlier;
    goWith(stepPlace, steppedTo);
  }

  /** Goes to a cycle and keeps a warp place selected, whichever threads are in it then. @param {number} place @param {number} to */
  function goWith(place, to) {
    const v = S.view;
    if (!v || to < 0 || player.locked) return;
    S.playing = false; S.fresh = false; S.note = false;
    S.cycle = to;
    const th = selected(), who = v.trace.warpIn(place, to), launch = v.trace.launchAt(to);
    if (who && !(th && th.launch === launch && th.thread >= who.thread && th.thread < who.thread + who.threads)) choose(launch, who.thread + Math.min(markLane, who.threads - 1), false);
    else draw();
  }

  /**
   * On the way between the laptop and the level that is on now (U2). The level has changed
   * already, so nothing waits for it; any press or key ends it.
   * @type {{level: Level, start: number, out: boolean, pose: import("../scene/pose.js").Pose, last: HTMLCanvasElement} | null}
   */
  let trip = null;
  /** The core view in words, as it was drawn last. @type {() => string} */ let coreSays = () => "";
  /** From where the laptop is seen, or would be: where the picture and the chip on it have their place on the stage. @type {import("../scene/pose.js").Pose | null} */ let seen = null;
  /**
   * The laptop in three.js (U47), once it is there: the page doesn't wait for it, and does with a
   * simpler drawing where there is no WebGL.
   * @type {import("../scene/stage.js").Stage | null}
   */
  let stage = null;
  let loading = true;
  import("../scene/stage.js").then(({ createStage }) => { stage = createStage({ changed: () => { if (S.level === "laptop") drawView(); }, still: STILL.matches }); Object.assign(/** @type {any} */ (globalThis).glassGpu, { stage }); }).catch(() => { /* the simpler drawing */ }).finally(() => { loading = false; draw(); });
  /** By hand, on the laptop only: turn it, move it, and see it larger. */
  const byHand = () => (S.level === "laptop" && !S.other && stage?.works ? stage : null);
  /** The chip's cores as they are now; at full speed they work faster than one can see, and are lit. */
  const coresNow = () => Array.from({ length: config.cores }, (_, k) => (S.view ? S.view.coreState(Math.min(S.cycle, S.view.end - 1), k) : S.shown ? STATE.issued : STATE.empty));
  /** Sets out, if there is something to see on the way. @param {Level} from */
  function setOut(from) {
    trip = null;
    // whoever comes back finds the laptop as it was at first
    if (from !== S.level && S.level === "laptop") stage?.reset(true);
    const c = canvas("view"), last = document.createElement("canvas");
    if (from === S.level || (from !== "laptop" && S.level !== "laptop") || !seen || loading || S.other || STILL.matches || !c.width || !c.height) return;
    last.width = c.width; last.height = c.height;
    last.getContext("2d")?.drawImage(c, 0, 0);
    trip = { level: S.level, start: performance.now(), out: S.level === "laptop", pose: seen, last };
    requestAnimationFrame(onTheWay);
  }
  function onTheWay(/** @type {number} */ time) {
    if (!trip) return;
    stage?.pace(time);
    drawView();
    requestAnimationFrame(onTheWay);
  }
  /** Arrives at once. */
  function arrive() { if (trip) { trip = null; drawView(); } }
  /** @param {CanvasRenderingContext2D} g @param {number} w @param {number} h @param {number} at  0 to 1 */
  function paintTrip(g, w, h, at) {
    if (!trip || !seen) return;
    hits = []; codeRoom = null;
    const k = devicePixelRatio || 1, scene = document.createElement("canvas");
    scene.width = Math.round(w * k); scene.height = Math.round(h * k);
    const to = /** @type {CanvasRenderingContext2D} */ (scene.getContext("2d"));
    to.scale(k, k); to.textBaseline = "middle"; to.fillStyle = THEME.well; to.fillRect(0, 0, w, h);
    paintLaptop(to, w, h, between(trip.pose, seen, at), { stage, picture: picture(), cores: coresNow(), shapes: shapes() });
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    // at the picture's or the chip's end, the laptop and the flat view turn into each other
    if (trip.out) { g.drawImage(scene, 0, 0); g.globalAlpha = Math.max(0, 1 - at / 0.25); g.drawImage(trip.last, 0, 0); }
    else { g.globalAlpha = Math.min(1, (1 - at) / 0.25); g.drawImage(scene, 0, 0); }
    g.restore();
  }

  const fade = createFade();
  function paintStage() {
    const s = surface(canvas("view"));
    if (!s) return;
    const at = trip ? (performance.now() - trip.start) / TRIP : 1;
    if (at >= 1 || trip?.level !== S.level || S.other) trip = null;
    seen = null;
    fade.begin(S.playing, performance.now());
    paintLevel(s);
    paintTrip(s.g, s.w, s.h, at);
  }
  /** @param {{g: CanvasRenderingContext2D, w: number, h: number}} s */
  function paintLevel({ g, w, h }) {
    if (S.other && S.view && (S.level === "picture" || S.level === "chip")) {
      paintCompare(g, w, h, [left(S.view), S.other], {
        fade, level: S.level, cycle: S.cycle, span: S.playing ? Math.max(1, Math.round(S.speed / 60)) : 1, stageName,
        instruction: (kernel, pc) => { const words = programs[kernel]?.words; return words && pc >= 0 && pc < words.length ? disassemble(words[pc]) ?? "" : ""; },
      });
      return;
    }
    if (S.level === "laptop") {
      // a moment without the laptop is calmer than another one that is then replaced
      if (loading) { hits = []; return; }
      const home = restPose(w, h);
      seen = stage?.works ? stage.look(home, w, h) : home;
      if (trip) return;
      const { screen, chip } = paintLaptop(g, w, h, seen, { stage, picture: picture(), cores: coresNow(), shapes: shapes(), over });
      hits = [...(screen ? [hitOf("screen", screen, () => go("picture"))] : []), ...(chip ? [hitOf("chip", chip, () => go("chip"))] : [])];
      return;
    }
    if (S.level !== "picture") seen = chipPose(w, h);
    if (S.level === "core") {
      const v = S.view, m = S.machine;
      if (!v || !m) { wait(g, w, h); fetchMachine(); return; }
      if (m.cycle !== S.cycle) fetchMachine();
      const cycle = m.cycle, launch = v.trace.launchAt(cycle), kernel = v.launches[launch].kernel, p = programs[kernel], th = selected(), core = selectedCore();
      const warps = Array.from({ length: config.warps }, (_, k) => warpAt({ view: v, config, words: p.words, before: m.before, after: m.after, place: core * config.warps + k, cycle }));
      // the selected thread's warp, if it is in this core now; else the one that runs, or the first with threads
      let sel = th ? warps.findIndex((x) => x.who && x.launch === th.launch && th.thread >= x.who.thread && th.thread < x.who.thread + x.who.threads) : -1;
      const lane = sel >= 0 && th && warps[sel].who ? th.thread - (warps[sel].who?.thread ?? 0) : -1;
      if (sel < 0) sel = Math.max(0, warps.findIndex((x) => x.issued), warps.findIndex((x) => x.who));
      const pad = phone() ? 6 : 16, padY = phone() ? 4 : 10, beside = codeBeside();
      g.save(); g.translate(pad, padY);
      const drawn = paintCore(g, w - 2 * pad, h - 2 * padY, {
        fade, config, core, warps, selected: sel, lane, kernel, code: p.code.map((text, pc) => ({ text, pc })), registers: REGISTERS[kernel], pane: S.pane, beside, small: lowStage(),
        pickLane: (place, l) => { const x = warps[place % config.warps]; if (x.who && l < x.who.threads) choose(x.launch, x.who.thread + l, false); },
      });
      hits = moved(drawn.hits, pad, padY);
      const at = (/** @type {import("./core.js").Room} */ r) => r && { ...r, x: r.x + pad, y: r.y + padY };
      codeRoom = at(drawn.code);
      stepPlace = warps[sel].place;
      const shown = warps[sel], shownIn = sel;
      coreSays = () => spokenWarp(cycle, shown, shownIn, lane, shown.pc >= 0 ? p.code[shown.pc] : undefined);
      // its instructions before and after this cycle (U18)
      const { earlier, later } = runs(v, launch, stepPlace, cycle, () => true);
      $("stepsWarp").textContent = alone() ? "" : t("core.warp", { n: sel + 1 });
      $("prev").toggleAttribute("disabled", earlier < 0 || player.locked);
      $("next").toggleAttribute("disabled", later < 0 || player.locked);
      if (drawn.code || beside) updateCode(v, launch, kernel, warps, sel, lane);
      g.restore();
      return;
    }
    if (S.level === "chip") {
      const v = S.view;
      if (!v) { wait(g, w, h); return; }
      const pad = phone() ? 8 : 16, launch = v.trace.launchAt(S.cycle), kernel = v.launches[launch].kernel, words = programs[kernel]?.words;
      const span = S.playing ? Math.max(1, S.speed / 60) : 1;
      g.save(); g.translate(pad, pad);
      hits = moved(paintChip(g, w - 2 * pad, h - 2 * pad, v.chipAt(S.cycle, Math.round(span)), {
        fade, config, stage: stageName(kernel), selected: selected(), core: selectedCore(), done: S.cycle >= v.end,
        instruction: (pc) => (words && pc >= 0 && pc < words.length ? disassemble(words[pc]) ?? "" : ""),
        pickCore: (k) => (k === selectedCore() ? go("core") : pickCore(k)), pickLane: (place, lane) => { const who = v.chipAt(S.cycle).places[place].who; if (who && lane < who.threads) choose(launch, who.thread + lane, false); },
      }), pad, pad);
      g.restore();
      return;
    }
    // the picture, with the numbers of its rows and columns, in the middle of its well; each
    // of its pixels is as many whole pixels of the screen
    const ruler = rulerRoom(phone()), margin = phone() ? 6 : 14;
    const size = widthIn(w - ruler.left - 2 * margin, h - ruler.top - 2 * margin, params), tall = (size * H) / W;
    const x = Math.round((w - size + ruler.left) / 2), y = Math.round((h - tall + ruler.top) / 2);
    seen = screenPose({ x, y, w: size, h: tall }, params);
    /** @type {Parameters<typeof paintPicture>[5]} */ const sel = {};
    const v = S.view;
    if (v) {
      sel.pixel = S.pixel;
      // a chosen step of the trail: its triangle, and the chosen corner
      const steps = v.trail(v.image?.region.name ?? "", S.pixel).steps, picked = S.pick && v.recordOf(S.pick.launch, S.pick.thread);
      const tri = steps.findIndex((s) => s.held.region.kind === "triangles"), corners = steps[tri + 1];
      if (picked && tri >= 0 && corners) {
        sel.triangle = corners.records.map((k) => v.pointAt(corners.held.region.name, k) ?? [0, 0]);
        if (picked.held === corners.held) sel.corner = corners.records.indexOf(picked.record);
      }
    }
    paintPicture(g, x, y, size, picture(), sel, shapes());
    paintRulers(g, x, y, size, params, v ? S.pixel : -1, phone());
    /** The pixel under a place on the picture. @param {number} px @param {number} py */
    const pixelAt = (px, py) => [Math.min(W - 1, Math.floor((px / size) * W)), Math.min(H - 1, Math.floor((py / tall) * H))];
    hits.push({
      x, y, w: size, h: tall, act: (px, py) => { const [col, row] = pixelAt(px, py); selectPixel(row * W + col); },
      spot: (px, py) => { const [col, row] = pixelAt(px, py), p = size / W; return { x: x + col * p, y: y + row * p, w: p, h: p }; },
    });
  }

  /** Places drawn on a part of the canvas, as places on all of it. @param {Hit[]} all @param {number} dx @param {number} dy @returns {Hit[]} */
  const moved = (all, dx, dy) => all.map(({ spot, ...hit }) => ({ ...hit, x: hit.x + dx, y: hit.y + dy, ...(spot && { spot: (/** @type {number} */ x, /** @type {number} */ y) => { const r = spot(x, y); return { ...r, x: r.x + dx, y: r.y + dy }; } }) }));

  /** What stopped the GPU, or one of two that are compared, once the time has come to it (U71). */
  function failedNow() {
    const v = [S.view, S.other?.view].find((x) => x?.failure && S.cycle >= x.end - 1), f = v?.failure;
    if (!f) return "";
    const kernel = f.kernel, code = programs[kernel]?.code[f.pc]?.replace(/\s*;.*/, "").replace(/\s+/g, " ") ?? "";
    return t(/** @type {Record<string, string>} */ ({ "illegal-instruction": "failure.instruction", "address-out-of-range": "failure.address", "pc-out-of-program": "failure.end", "cycle-limit": "failure.cycles" })[f.code], { kernel, code, line: f.pc, thread: f.thread, address: f.address, cycles: f.cycle });
  }

  /** What an empty stage says while a picture is recorded. @param {CanvasRenderingContext2D} g @param {number} w @param {number} h */
  const wait = (g, w, h) => { text(g, t("status.freezing"), w / 2, h / 2, { color: THEME.text2, align: "center", max: w - 24 }); };

  /** A comparison's timelines begin after their names, and have a scale of their own. @type {{x0: number, w: number, full: number} | null} */ let span = null;
  function drawTimeline() {
    const s = surface(canvas("timeline"));
    if (!s) return;
    stageLabels = [];
    span = null;
    const name = t(!S.view && learns() ? "learn.name" : "timeline.name");
    if (canvas("timeline").getAttribute("aria-label") !== name) canvas("timeline").setAttribute("aria-label", name);
    if (S.view && S.other) span = paintTwoTimelines(s.g, s.w - (clockAbove() ? 44 : 0), s.h, [left(S.view), S.other], S.cycle, { secret: secret(), marks: player.step?.marks, guess: player.visit.guess, goals: player.step?.tools === "gpu" ? GOALS : undefined });
    else if (S.view) stageLabels = paintFrozenTimeline(s.g, s.w, s.h, S.view, config.cores, S.cycle, selected(), S.view.launches.map((l) => stageName(l.kernel)), clockAbove() ? $("clock").offsetWidth + 10 : 0, player.step?.use === "timeline" && !player.done && !player.away);
    else if (S.learned && learns()) paintCurve(s.g, s.w, s.h, curve, S.learned, clockAbove() ? $("clock").offsetWidth + 10 : 0);
    else if (S.shown) paintRunningTimeline(s.g, s.w, s.h, S.shown, S.shown.launches.map((l) => stageName(l.kernel)));
  }

  /** @type {{from: number, x0: number, cell: number} | null} */ let closeupAt = null;
  function drawCloseup() {
    const c = canvas("closeup"), on = S.more && !!S.view && !S.other;
    c.hidden = !on;
    document.body.classList.toggle("more", on);
    document.documentElement.style.setProperty("--closeup-h", `${16 + (config.warps + 1) * (phone() ? 10 : 12)}px`);
    closeupAt = null;
    if (!on || !S.view) return;
    const s = surface(c);
    if (!s) return;
    const th = selected(), core = selectedCore(), here = th && S.view.isIn(th, S.cycle);
    // the selected thread's warp, while it is in its place
    closeupAt = paintCloseup(s.g, s.w, s.h, S.view, config, core, S.cycle, here ? th.warp : -1);
  }

  /** The picture as it is now, in its own window at every level (U24), and a line that says what it shows. */
  function drawThumb() {
    const v = S.view, inside = S.level === "chip" || S.level === "core";
    const says = !v ? (S.live ? t("mini.live") : "") : S.other ? t("mini.left") : inside ? t("mini.core", { n: selectedCore() + 1 }) : t("picture.done", { done: v.done(S.cycle), all: PIXELS });
    if ($("miniText").textContent !== says) { $("miniText").textContent = says; $("thumb").setAttribute("aria-label", t("mini.label", { what: says })); }
    const s = surface(canvas("thumb"));
    if (!s) return;
    const size = widthIn(s.w - 6, s.h - 6, params);
    /** @type {Parameters<typeof paintPicture>[5]} */ const sel = {};
    // where the selected pixel is, at every level; inside the chip, also which pixels the selected core makes
    if (v && !S.other && (!S.pick || v.recordOf(S.pick.launch, S.pick.thread)?.held.region.kind === "map")) sel.pixel = S.pixel;
    if (v && !S.other && inside) {
      const cores = v.coresOf(), core = selectedCore();
      sel.dim = (i) => cores[i] !== core;
    }
    paintPicture(s.g, (s.w - size) / 2, (s.h - (size * H) / W) / 2, size, picture(), sel);
  }

  /** A thread's shape in the trail is that of what it made: a pixel in its color, a triangle, a corner's dot. @param {string} kind @param {Thread} th */
  function glyph(kind, th) {
    if (kind === "image") {
      const c = S.shown?.output[S.pixel] ?? 0;
      return `<i class="glyph" style="background:#${(c & 0xffffff).toString(16).padStart(6, "0")};box-shadow:inset 0 0 0 1px rgba(255,255,255,.28)"></i>`;
    }
    // an answer that isn't a color yet: a dot in the color of the kind it is for
    if (kind === "map") return `<i class="glyph dot" style="background:${KIND[answer() > 0 ? 1 : 0]}"></i>`;
    const shape = kind === "triangles" ? '<path d="M7 2 12.6 12H1.4Z"/>' : '<circle cx="7" cy="7" r="3.6"/>';
    return `<svg class="glyph" viewBox="0 0 14 14" data-of="${th.thread}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true">${shape}</svg>`;
  }

  /** The network's answer for the selected pixel: above 0 for the second kind of points. */
  const answer = () => floatOf(S.view?.held.get("answers")?.word(S.pixel, 0) ?? 0);

  let trailHtml = "";
  /**
   * The picture's panel: the way back from the selected pixel, newest first (U8). For the
   * cube: the pixel, its triangle, that triangle's corners. It is there while the picture
   * turns too, and says what to do.
   */
  function drawTrail() {
    const box = $("trail");
    box.hidden = S.level !== "picture" || !!S.other;
    if (box.hidden) return;
    // the network has its place under the way back, whether it runs or not (U30)
    const net = choice.runs === "mlp" ? `<li class="net"><b></b><canvas role="img" aria-label="${t("net.label")}"></canvas><p>${t(S.view ? "net.legend" : "net.legendLive")}</p></li>` : "";
    const head = `<header><h3>${t("trail.title")}</h3></header>`, foot = (/** @type {boolean} */ on, tip = t("trail.watchTip")) => `<footer><button class="watch" ${on ? "" : "disabled"} title="${tip}">${icon("visibility")}<span class="txt">${t("trail.watch")}</span></button></footer>`;
    const set = (/** @type {string} */ html) => {
      if (html === trailHtml) { drawNetwork(); return; }
      // the row that had the focus keeps it
      const had = /** @type {HTMLElement | null} */ (document.activeElement), row = had && box.contains(had) ? had : null;
      const key = row ? (row.dataset.launch ? `[data-launch="${row.dataset.launch}"][data-thread="${row.dataset.thread}"]` : ".watch") : "", scroll = box.querySelector("ol")?.scrollTop ?? 0;
      box.innerHTML = trailHtml = html;
      const list = box.querySelector("ol");
      if (list) list.scrollTop = scroll;
      if (key) /** @type {HTMLElement | null} */ (box.querySelector(key) ?? box.querySelector(".row"))?.focus({ preventScroll: true });
      drawNetwork();
    };
    if (!S.view?.image) { set(`${head}<ol class="${net ? "withnet" : ""}"><li><p>${t(S.freezing ? "status.freezing" : "trail.live")}</p></li>${net}</ol>${foot(false)}`); return; }
    const { steps, none } = S.view.trail(S.view.image.region.name, S.pixel);
    // the GPU stopped before
    if (!steps[0].threads.length) { set(`${head}<ol class="${net ? "withnet" : ""}"><li><p>${t("trail.unwritten")}</p></li>${net}</ol>${foot(false)}`); return; }
    const sel = selected(), small = phone() || box.clientWidth <= 200;
    // a narrow and low panel has one line for each thread (css/style.css): the pixel's place is in the status line
    const tight = box.clientWidth < 272 && box.clientHeight < (net ? 480 : 292);
    /** @param {Thread} th @param {string} kind @param {string} title @param {{short?: string, one?: boolean}} [o] */
    const step = (th, kind, title, { short = title, one = false } = {}) => {
      const who = t("trail.thread", { n: th.thread }), where = t("trail.where", { core: th.core + 1, cycle: th.made });
      const shown = small || (tight && kind !== "triangles" && !one) ? short : title, at = one ? t("trail.cycle", { n: th.made }) : where, chosen = !!sel && sel.launch === th.launch && sel.thread === th.thread;
      // its name begins with what one sees, so that it can be called by voice
      const name = listed([`${shown.replace(/<\/i><i>/g, " ").replace(/<.*?>/g, "")} ${who} ${at}`, ...(shown === title ? [] : [title]), ...(at === where ? [] : [where])]);
      return `<button data-launch="${th.launch}" data-thread="${th.thread}" class="row ${one ? "one" : ""} ${chosen ? "sel" : ""}" aria-label="${name}"${chosen ? ' aria-current="true"' : ""}>${glyph(kind, th)}<b>${shown}</b> <span>${who}</span> <span class="at">${at}</span></button>`;
    };
    const items = steps.map(({ held, records, threads }) => {
      const { name, kind } = held.region;
      // a record of an image is named by its place in it; a phone has that in the status line
      if (kind === "image") {
        const { width } = held.region, r = records[0];
        return `<li>${step(threads[0], kind, t(`region.${name}.at`, { x: r % width, y: Math.floor(r / width) }), { short: t(`region.${name}.trail`) })}</li>`;
      }
      if (kind === "map") return `<li class="more">${step(threads[0], kind, t(`region.${name}.trail`, { value: dec(answer(), 2) }), { short: `<i>${dec(answer(), 2)}</i><i>${t(`region.${name}.trailShort`)}</i>` })}</li>`;
      if (threads.length === 1) return `<li class="more">${step(threads[0], kind, t(`region.${name}.trail`))}</li>`;
      const each = threads.map((th, i) => step(th, kind, t(`region.${name}.trail`, { n: i + 1 }), { short: String(i + 1), one: true }));
      return small ? `<li class="three"><em>${t(`region.${name}.group`)}</em>${each.join("")}</li>` : each.map((x, i) => `<li class="${i ? "" : "more"}">${x}</li>`).join("");
    });
    if (none) items.push(`<li><p>${t(`region.${none}.none`)}</p></li>`);
    set(`${head}<ol class="${net ? "withnet" : ""}">${items.join("")}${net}</ol>${sel && S.view.isEarly(sel) ? foot(false, t("timeline.early", { cycle: S.view.first })) : foot(true)}`);
  }

  /** The network in the picture's panel, as it is in this cycle: its weights change while it learns. */
  function drawNetwork() {
    const c = /** @type {HTMLCanvasElement | null} */ ($("trail").querySelector(".net canvas")), now = S.learned;
    if (!c || !now) return;
    const words = S.view ? S.view.watchedAt(S.cycle) : S.shown?.watched?.after, title = /** @type {HTMLElement} */ (c.previousElementSibling);
    // a step is over when its last weight has changed
    const changed = S.view?.held.get("weights")?.appears, over = !changed || changed.every((at) => at <= S.cycle);
    title.textContent = /** @type {any} */ (params).hand ? t("net.titleHand") : tn("net.title", over ? now.step : now.step - 1);
    const s = words && surface(c);
    if (s) paintNetwork(s.g, s.w, s.h, words, S.view ? S.pixel : -1, { width: W, height: H });
  }

  /** A button whose label changes keeps the room of its longest label, so its neighbors stay put. @param {string} id @param {[keyof typeof ICONS, string][]} labels @param {number} k */
  function label(id, labels, k) {
    const b = $(id);
    b.setAttribute("aria-label", labels[k][1]);
    const html = labels.map(([i, s], n) => `<span style="visibility:${n === k ? "visible" : "hidden"}" aria-hidden="${n !== k}">${icon(i)}<span class="txt">${s}</span></span>`).join("");
    if (b.dataset.html !== html) { b.innerHTML = html; b.dataset.html = html; }
  }

  /** What the player's controls say when they can be used. @type {Record<string, string>} */
  const TIPS = { play: "player.playTip", back: "player.back", step: "player.step", speed: "player.speed", more: "player.moreTip" };

  /** The clock stands above the timeline, not beside the buttons: as in css/style.css. */
  const clockAbove = () => $("timeline").clientWidth <= 560;

  const camera = $("camera");
  camera.addEventListener("click", (e) => {
    const b = /** @type {HTMLElement} */ (e.target).closest("button"), it = byHand();
    if (!b || !it) return;
    if (b.dataset.do === "home") it.reset(); else it.zoom(b.dataset.do === "in" ? 1.25 : 1 / 1.25);
  });

  /** The bar above the view: its name, what it shows now, and what can be done with it. */
  function drawBar() {
    const v = S.view, at = S.level, core = selectedCore();
    $("viewbar").classList.toggle("incore", at === "core" && !!v);
    $("viewTitle").textContent = at === "core" && v ? t("chip.core", { n: core + 1 }) : t(`rail.${at}`);
    $("viewText").hidden = at === "core" && !!v;
    $("viewText").textContent = S.freezing ? "" : S.other ? t("stage.compare") : at === "laptop" ? t(byHand() || loading ? "view.laptop" : "view.laptop.still") : at === "chip" ? t("view.chip") : at === "picture" ? (v ? t("picture.done", { done: v.done(S.cycle), all: PIXELS }) : t("picture.running")) : "";
    camera.hidden = !byHand() && !(loading && at === "laptop");
    const open = $("openCore");
    open.hidden = at !== "chip" || !v || !!S.other;
    const says = t("chip.open", { n: core + 1 }), span = /** @type {HTMLElement} */ (open.firstElementChild);
    if (span.textContent !== says) span.textContent = says;
    open.toggleAttribute("disabled", !!player.step?.knows && !player.step.knows.includes("core"));
    open.title = open.hasAttribute("disabled") ? t("lesson.levelLater") : "";
  }

  let viewTip = "";
  function drawControls() {
    drawBar();
    const frozen = !!S.view && !S.freezing, step = player.step, use = step && !player.done && !player.locked && !player.away ? step.use : undefined;
    document.body.classList.toggle("live", S.live);
    // a drag turns the laptop; elsewhere the view is only pressed
    stage?.drag(byHand() ? canvas("view") : null);
    // the panel at the stage's right: the trail of the picture, or the code of a core
    document.body.classList.toggle("hasside", (S.level === "picture" && !S.other) || codeBeside());
    // a narrow core view shows its numbers, its code or (on a phone) its registers in turn
    $("steps").hidden = S.level !== "core" || !S.view;
    $("panes").hidden = S.level !== "core" || !S.view || codeBeside();
    if (!lowStage() && S.pane === "registers") S.pane = "numbers";
    for (const b of $("panes").querySelectorAll("button")) {
      b.setAttribute("aria-pressed", String(b.dataset.v === S.pane));
      /** @type {HTMLElement} */ (b).hidden = b.dataset.v === "registers" && !lowStage();
    }
    document.body.classList.toggle("tall", S.tall);
    // the stage's name says what its keys do here (U17)
    const tip = t(S.other ? "stage.compare" : `stage.${S.level}`);
    if (tip !== viewTip) { viewTip = tip; canvas("view").setAttribute("aria-label", tip); }
    for (const b of $("levels").querySelectorAll("button")) {
      const v = /** @type {Level} */ (b.dataset.v), later = !!step?.knows && !step.knows.includes(v), not = !!S.other && v !== "picture" && v !== "chip";
      b.classList.toggle("on", v === S.level);
      if (v === S.level) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current");
      b.classList.toggle("asked", use === v);
      b.disabled = later || not;
      b.title = later ? t("lesson.levelLater") : not ? t("compare.notHere") : "";
    }
    const tab = /** @type {HTMLElement} */ ($("tabs").querySelector("[data-v=lessons]")), name = /** @type {HTMLElement} */ (tab.querySelector("span"));
    tab.classList.toggle("busy", !!step && S.tab !== "lessons");
    // in a lesson its tab says which, also when the lesson's name has scrolled away (U69)
    name.textContent = name.dataset.text = player.lesson ? t("lesson.number", { n: player.lesson.number }) : t("tab.lessons");
    for (const id of ["freeze", "play", "next", "timeline"]) $(id).classList.toggle("asked", use === id);
    // amber is for the next thing to press (U19): in a lesson, the step or its card says what that is
    $("freeze").classList.toggle("go", !step && !frozen);
    $("play").classList.toggle("go", !step && frozen);
    // what runs, and on which GPU, belongs to the lesson (U12)
    $("setup").toggleAttribute("disabled", !!step);
    $("setup").title = step ? t("lesson.gpuFixed") : t("setup.title");
    $("sheet").setAttribute("aria-labelledby", `tab-${S.tab}`);
    // most of References is to be read, so the keys that scroll need the sheet itself
    if (S.tab === "refs") $("sheet").tabIndex = 0; else $("sheet").removeAttribute("tabindex");
    for (const b of $("tabs").querySelectorAll("button")) { const on = b.dataset.v === S.tab; b.classList.toggle("on", on); b.setAttribute("aria-selected", String(on)); /** @type {HTMLElement} */ (b).tabIndex = on ? 0 : -1; }
    label("freeze", [["ac_unit", t("player.freeze")], ["fast_forward", t("player.full")]], S.live ? 0 : 1);
    label("play", [["play_arrow-fill", t("player.play")], ["pause-fill", t("player.pause")]], S.playing ? 1 : 0);
    $("freeze").toggleAttribute("disabled", S.freezing || !(S.shown || S.trouble) || !!S.other || player.locked);
    $("freeze").title = S.other ? t("compare.notHere") : player.locked ? t("lesson.guessFirst") : S.live ? "" : t("player.fullTip");
    $("more").setAttribute("aria-expanded", String(S.more && frozen && !S.other));
    for (const id of ["play", "back", "step", "speed", "more"]) {
      const not = id === "more" && !!S.other, key = $(id).getAttribute("aria-keyshortcuts");
      $(id).toggleAttribute("disabled", !frozen || player.locked || not);
      $(id).title = !frozen ? t("player.freezeFirst") : player.locked ? t("lesson.guessFirst") : not ? t("compare.notHere") : `${t(id === "play" && S.playing ? "player.pause" : TIPS[id])}${key ? ` (${key})` : ""}`;
    }
    pace.set(String(S.speed));
    // how long the slower GPU takes is what the learner guesses
    const above = clockAbove(), few = canvas("timeline").clientWidth < 760;
    // a number keeps the room of the largest one it can be, so that the buttons beside it stay put
    const wide = (/** @type {number} */ n, /** @type {number} */ most) => { const s = num(n), like = num(Math.max(n, most)); return like.slice(0, like.length - s.length).replace(/\d/g, "\u2007").replace(/[^\u2007]/g, "\u2008") + s; };
    $("clock").textContent = S.view && secret() ? (above ? num(S.cycle) : t("clock.secret", { cycle: wide(S.cycle, 10000) })) : S.view
      ? (above ? num(S.cycle) : t(few ? "clock.frozenShort" : "clock.frozen", { cycle: wide(S.cycle, end() - 1), end: end() - 1 }))
      : S.shown ? (above ? num(S.shown.cycles) : t(few ? "clock.liveShort" : "clock.live", { cycles: wide(S.shown.cycles, 10000) })) : "";
    const th = selected();
    const failed = S.freezing ? "" : failedNow();
    let says = "";
    if (S.freezing) says = t("status.freezing");
    else if (S.trouble) says = t("status.trouble", { message: S.trouble });
    else if (player.ready && player.locked) says = t("status.guess");
    else if (failed) says = failed;
    else if (S.other) says = t(S.other.points ? "status.compareSame" : "status.compare");
    // Play isn't full speed made slow: it goes through the frozen picture again (U60). In a lesson, the step says what is seen
    else if (S.playing && S.view && !step) says = t(`status.playing${phone() ? "Short" : ""}`);
    else if (S.note && S.view) says = t(`status.${S.note}${phone() ? "Short" : ""}`, { thread: th?.thread ?? 0, core: selectedCore() + 1 });
    else if (S.view?.first && !S.other && !S.playing && S.cycle === S.view.first) says = t("status.early", { cycle: S.view.first });
    else if (!S.view || !th) says = t("status.running");
    else {
      const place = S.view.recordOf(th.launch, th.thread), region = place?.held.region;
      const r = place?.record ?? th.thread, width = region?.kind === "image" || region?.kind === "map" ? region.width : 1;
      const name = region ? t(`region.${region.name}.name`, { n: r + 1, x: r % width, y: Math.floor(r / width) }) : t("trail.thread", { n: th.thread });
      const where = { name, thread: th.thread, core: th.core + 1, warp: th.warp + 1, lane: th.lane + 1, cycle: th.made };
      says = t(`status.thread${alone() ? "Alone" : ""}${phone() ? "Short" : th.made <= S.cycle ? "" : "Later"}`, where);
    }
    // written only when it changes, or a screen reader would say it again and again
    if ($("status").textContent !== says) $("status").textContent = says;
    $("status").setAttribute("aria-live", S.live ? "off" : "polite");
    $("status").classList.toggle("failed", !S.freezing && !!S.trouble || !!failed && says === failed);
    // the time, as a slider says it
    for (const id of ["timeline", "closeup"]) {
      const v = S.view, now = v ? S.cycle : 0, e = $(id);
      const says = v ? listed([stageName(v.launches[v.trace.launchAt(S.cycle)].kernel), secret() ? t("clock.secret", { cycle: num(now) }) : t("clock.frozen", { cycle: num(now), end: num(end() - 1) })]) : t("timeline.freezeFirst");
      for (const [k, s] of [["valuemin", start()], ["valuemax", secret() || !v ? now : end() - 1], ["valuenow", now], ["valuetext", says], ["disabled", !v]]) e.setAttribute(`aria-${k}`, String(s));
    }
    speak();
  }

  /** What the chip or the core shows, for screen readers: once it stands still, so that nothing is said that is over already. */
  function speak() {
    clearTimeout(speaking);
    const e = $("viewSays");
    if (S.playing || trip) return;
    if (!S.view || S.other || (S.level !== "chip" && S.level !== "core")) { e.textContent = ""; return; }
    speaking = setTimeout(() => {
      const v = S.view, core = selectedCore();
      if (!v || S.playing || S.other) return;
      const says = S.level === "chip" ? spokenCore(S.cycle, core, [...v.trace.statesAt(S.cycle).slice(core * config.warps, (core + 1) * config.warps)]) : S.level === "core" ? coreSays() : "";
      if (e.textContent !== says) e.textContent = says;
    }, 250);
  }
  /** @type {ReturnType<typeof setTimeout> | undefined} */ let speaking;

  function draw() {
    const had = document.activeElement;
    // the step is done: the time stops, so that the stage shows what the card says
    if (player.update()) S.playing = false;
    entry();
    if (S.trying && S.other && S.cycle >= S.other.view.end - 1) { S.trying = false; player.tried(S.other.view.end); }
    drawControls();
    drawThumb();
    drawTrail();
    drawCloseup();
    drawView();
    drawTimeline();
    if (S.tab === "lessons" && player.step) drawCard();
    // focus never moves by itself; but when the part that has it goes away, the stage takes it (U17)
    if (had instanceof HTMLElement && had.closest("#stage, .player") && !had.getClientRects().length) canvas("view").focus({ preventScroll: true });
  }

  // ---- the dock
  const TICK = icon("check"), CARD = { replay: icon("replay"), close: icon("close"), back: icon("chevron_left"), on: icon("chevron_right") };
  /** What a word means, with the numbers of the GPU that runs. @param {string} w */
  const meaning = (w) => t(`word.${w}.text`, { lanes: config.lanes, width: W, height: H });
  function drawDock() {
    const sheet = $("sheet");
    if (S.tab === "start") {
      // the page says the same whatever runs; what a program does is its own to say (U56)
      const runs = `program.${choice.runs ?? "cube"}`;
      sheet.innerHTML = `<div class="halves"><div><h2>${t("start.title")}</h2><p>${t("start.text", { pixels: PIXELS })}</p>${wayIn(LESSONS, player)}</div><div><h3>${t("start.try")}</h3><ol class="steps"><li>${tn("start.step1", config.cores)}</li><li>${t("start.step2")}</li><li>${t("start.step3")}</li><li>${t("start.step4")}</li></ol><h3>${t("start.now")}</h3><p><b>${t(`${runs}.name`)}</b><br>${t(`${runs}.text`)}</p><p><button data-do="choose" aria-haspopup="dialog" ${player.step ? `disabled title="${t("lesson.gpuFixed")}"` : ""}>${t("start.choose")}</button></p><p class="small">${t("start.preview")}</p></div></div>`;
    } else if (S.tab === "lessons") {
      cardHtml = "";
      if (player.step) { drawCard(); return; }
      sheet.innerHTML = listOf(LESSONS, player, TICK);
    } else {
      sheet.innerHTML = refsOf({ config, meaning, width: W, height: H, network: { points: POINTS, weights: WEIGHTS, steps: RUNS.mlp.workload.defaults.steps }, out: icon("open_in_new"), open: icon("chevron_right") });
      arrows(/** @type {HTMLElement} */ (sheet.querySelector(".jump")), "button");
      for (const c of sheet.querySelectorAll("canvas")) paintSample(/** @type {HTMLCanvasElement} */ (c), /** @type {HTMLElement} */ (c).dataset.s ?? "");
    }
    sheet.scrollTop = 0;
  }

  // ---- the lessons (U12): js/teach has the steps, and what counts as done
  /** @type {import("../teach/player.js").Log} */ let log = readLog(null);
  try { log = readLog(localStorage.getItem(STORE + "lessons")); } catch { /* none kept */ }
  /** What the lessons see of the page, and can do on it. @type {import("../teach/lessons.js").Scene} */
  const scene = {
    get level() { return S.level; }, get live() { return S.live; }, get cycle() { return S.cycle; }, get pixel() { return S.pixel; }, get pick() { return S.pick; },
    get view() { return S.view; }, get config() { return config; }, get other() { return S.other; }, get learned() { return S.learned; }, get hand() { return S.hand; },
    code: (kernel, pc) => { const words = programs[kernel]?.words; return words && pc >= 0 && pc < words.length ? disassemble(words[pc]) ?? "" : ""; },
    // on the way it is on, but further along: the same network, after so many steps
    run: async (trained) => {
      if (opening || S.freezing) return;
      await openOn(choice, { trained }, { key: `${keyOf(choice)} from ${trained}`, free: true, base: trained });
      S.freezing = false;
      fullSpeed();
    },
    thread: selected, core: selectedCore, go, freeze: () => { freeze(); }, pickCore,
    seek: (c) => { S.playing = false; seek(c); },
    play: () => { if (!S.playing) play(); },
    turn: set, build: (parts) => { S.parts = parts; build(); },
    selectPixel: (i) => selectPixel(i), choose: (launch, thread, jump) => choose(launch, thread, jump),
  };
  const player = createPlayer(LESSONS, scene, log, () => { try { localStorage.setItem(STORE + "lessons", JSON.stringify(log)); } catch { /* not kept */ } });

  /** The card as it is drawn, so that it changes only when it says something else. */
  let cardHtml = "";
  function drawCard() {
    if (!player.ready) return;
    const sheet = $("sheet"), html = cardOf(LESSONS, player, TICK, CARD, { word: S.word, meaning, goals: GOALS, running: waits() });
    if (html !== cardHtml) {
      const first = !cardHtml, only = cardHtml.replace(/<p class="meaning">.*?<\/p>/, "").replace(/aria-expanded="\w+"/g, "") === html.replace(/<p class="meaning">.*?<\/p>/, "").replace(/aria-expanded="\w+"/g, "");
      const had = /** @type {HTMLElement | null} */ (document.activeElement), act = had && sheet.contains(had) ? `[data-do="${had.dataset.do ?? ""}"]${had.dataset.n && had.dataset.do === "step" ? `[data-n="${had.dataset.n}"]` : ""}${had.dataset.word ? `[data-word="${had.dataset.word}"]` : ""}` : null;
      write(sheet, cardHtml = html);
      if (!first) sheet.querySelector(only ? ".meaning" : ".turn")?.scrollIntoView({ block: "nearest" });
      if (!first) settle(sheet.scrollTop > 4);
      // the button that had the focus may be gone: then the next thing to press takes it
      if (act !== null && !had?.isConnected) /** @type {HTMLElement | null} */ (sheet.querySelector(`${act}:enabled`) ?? sheet.querySelector('[data-do="next"].go:enabled') ?? sheet.querySelector(".turn button:not(.word)") ?? sheet.querySelector("h2"))?.focus({ preventScroll: true });
    }
    drawTools();
  }

  /**
   * Where a dock is too low for the whole card, the lesson's own row is above, out of sight: whole,
   * never half of it (U38). The tab says which lesson it is.
   * @param {boolean} past  whether to scroll past it
   */
  function settle(past) {
    const sheet = $("sheet"), own = /** @type {HTMLElement | null} */ (sheet.querySelector(".lesson"));
    sheet.style.removeProperty("--room");
    if (!own) return;
    const row = own.offsetHeight + parseFloat(getComputedStyle(sheet).paddingTop);
    const rest = sheet.scrollHeight - sheet.clientHeight;
    // it goes only where it has to: not where all fits, but on a phone, where the card may grow at any moment
    if (!past || (rest <= 0 && sheet.clientHeight >= LOW)) { if (sheet.scrollTop < row) sheet.scrollTop = 0; return; }
    if (sheet.scrollTop >= row) return;
    // a short card has nothing to scroll: it gets just the room that it needs, and what is free above the steps' row
    const more = Math.ceil(row - rest), free = parseFloat(getComputedStyle(/** @type {Element} */ (sheet.querySelector(".bar"))).marginTop);
    if (more > 0) sheet.style.setProperty("--room", `${more + free}px`);
    sheet.scrollTop = row;
  }

  /**
   * Writes the card. What the learner is turning stays the very same element, or a slider would
   * be lost in the middle of a drag.
   * @param {HTMLElement} sheet @param {string} html
   */
  function write(sheet, html) {
    const tools = /** @type {HTMLElement | null} */ (sheet.querySelector(".tools")), made = document.createElement("template");
    made.innerHTML = html;
    if (!tools || /** @type {HTMLElement | null} */ (made.content.querySelector(".tools"))?.dataset.for !== tools.dataset.for) { sheet.replaceChildren(made.content); return; }
    /** @param {Element} old @param {Element | DocumentFragment} now */
    const each = (old, now) => {
      const next = [...now.children];
      [...old.children].forEach((x, i) => { if (x === tools) return; if (x.contains(tools)) each(x, next[i]); else if (!x.isEqualNode(next[i])) x.replaceWith(next[i]); });
    };
    each(sheet, made.content);
  }

  /** The numbers of what the learner turns. */
  function drawTools() {
    const box = /** @type {HTMLElement | null} */ ($("sheet").querySelector(".tools"));
    if (!box) return;
    const out = (/** @type {string} */ name, /** @type {string} */ s) => { const e = box.querySelector(`[data-out="${name}"]`); if (e && e.textContent !== s) e.textContent = s; };
    if (box.dataset.for === "neuron") {
      const hand = S.hand ?? /** @type {any} */ (params).hand, now = S.learned;
      box.querySelectorAll("input").forEach((e, i) => { if (Number(e.value) !== hand[i]) e.value = String(hand[i]); e.style.setProperty("--at", String((hand[i] - Number(e.min)) / (Number(e.max) - Number(e.min)))); out(`knob${i}`, dec(hand[i], 1)); });
      out("score", now ? t("neuron.of", { n: now.right, all: now.all }) : "");
      return;
    }
    if (box.dataset.for === "walk") {
      const said = S.view?.held.get("answers"), x = S.pixel % W, y = Math.floor(S.pixel / W);
      out("where", t("region.pixels.at", { y, x }));
      out("what", said ? t("region.answers.trail", { value: dec(floatOf(said.word(S.pixel, 0)), 2) }) : t("trail.thread", { n: S.view?.image?.thread(S.pixel)?.thread ?? S.pixel }));
      return;
    }
    const costs = costsOf(S.parts), spent = costOf(S.parts), run = /** @type {HTMLButtonElement} */ (box.querySelector("[data-do=build]")), { best } = player.entry;
    for (const { part, values } of PARTS) {
      out(part, num(S.parts[part])); out(`cost.${part}`, num(costs[part]));
      for (const b of /** @type {NodeListOf<HTMLButtonElement>} */ (box.querySelectorAll(`button[data-part=${part}]`))) b.setAttribute("aria-disabled", String(S.parts[part] === (b.dataset.do === "less" ? values[0] : values[values.length - 1])));
    }
    out("spending", t(spent > BUDGET ? "build.over" : "build.spent"));
    out("spent", t("build.of", { n: spent, all: BUDGET }));
    box.classList.toggle("over", spent > BUDGET);
    run.disabled = spent > BUDGET;
    run.title = spent > BUDGET ? t("build.tooMuch") : "";
    box.querySelectorAll("[data-goal]").forEach((e, i) => { const got = best !== undefined && best < GOALS[i]; e.classList.toggle("got", got); e.setAttribute("aria-label", t(got ? "build.reached" : "build.open", { n: GOALS[i] })); const s = /** @type {HTMLElement} */ (e.lastElementChild); if (s.textContent !== num(GOALS[i])) s.textContent = num(GOALS[i]); });
    out("best", best === undefined ? "" : t("build.best", { n: best }));
  }

  /** The learner's own GPU draws the picture, beside the one that is open (U36). */
  async function build() {
    if (opening || S.freezing || !S.view || costOf(S.parts) > BUDGET) return;
    opening = true;
    try {
      S.playing = false;
      const side = await otherGpu(builtOf(S.parts), {}, S.other);
      if (!side || player.step?.tools !== "gpu") return;
      S.other = { ...side, yours: true };
      S.trying = true;
      S.cycle = 0; S.fresh = false; S.pick = null;
      if (S.level !== "picture") S.level = "chip";
      // a slow one shouldn't keep anybody waiting for minutes
      speed([3000, 10000, 30000, 100000].find((v) => end() / v <= 9) ?? 300000);
    } finally { opening = false; }
    play();
  }

  /** How fast it plays: one of the usual speeds, or one of the step's own. @param {number} v */
  function speed(v) {
    S.fast = SPEEDS.includes(v) ? 0 : v;
    S.speed = v;
    speeds();
  }

  const STANDARD = /** @type {import("../run/gpu.js").Choice} */ ({ preset: "standard", changes: {} });
  /** Is this GPU the one that runs? @param {import("../run/gpu.js").Choice} c */
  const runsOn = (c) => searchOf("", c) === searchOf("", choice);
  let opening = false;

  /** Opens a step, and brings the stage to where it begins. @param {number} lesson @param {number} n */
  async function openStep(lesson, n) {
    if (opening || S.freezing) return;
    opening = true;
    try {
      // a neuron that was set well is the one that later steps speak of, also when its step begins anew
      if (player.step?.tools === "neuron" && player.done) S.taught = S.hand;
      wanted = null;
      await setting;
      const { runs } = LESSONS[lesson], step = LESSONS[lesson].steps[n], p = { ...step.params, ...(step.mine && S.taught && { hand: S.taught }) }, key = keyOf({ ...STANDARD, runs }, p);
      /** @type {import("../run/gpu.js").Choice} */ const gpu = { ...(runs && { runs }), ...(step.gpu ?? STANDARD) };
      if (!player.step) outside = { speed: S.speed, pane: S.pane, more: S.more, folds: { all: S.folds.all, other: new Set(S.folds.other) }, pixel: S.pixel };
      const open = async () => { await openOn(gpu, p); S.freezing = false; };
      player.open(lesson, n);
      S.tab = "lessons"; S.tall = false; S.playing = false; S.note = false; S.pick = null; S.trying = false; S.word = "";
      if (step.tools === "neuron") S.hand = /** @type {any} */ (p).hand;
      if (step.folded !== undefined) { if (step.folded !== S.folds.all) S.mark = null; foldAll(step.folded); }
      if (step.live) {
        if (!runsOn(gpu) || opened.key !== key || (step.anew && S.shown?.frame)) await open();
        S.level = step.level;
        // where a link opened the page with this step, nothing runs yet
        if (S.live) turn(); else fullSpeed();
      } else {
        // a step that goes on may do so with any picture of what it is about
        const kept = step.keep && S.view && !S.other && runsOn(gpu) && (opened.key === key || (opened.free && key === keyOf(gpu)));
        if (!kept && !(S.view && runsOn(gpu) && opened.key === key && S.shown?.frame === 0)) {
          if (!(runsOn(gpu) && opened.key === key)) await open();
          await freeze(undefined, 0);
        }
        const old = S.other;
        S.other = null;
        if (step.other) S.other = await otherGpu({ ...gpu, ...step.other }, step.otherParams ?? p, old);
        if (!S.view) return;
        S.level = step.level; S.pane = step.pane ?? "numbers"; S.pick = null;
        if (step.pixel !== undefined || !step.keep) S.pixel = step.pixel ?? MIDDLE;
        if (step.pick) S.pick = step.pick(scene);
        S.cycle = step.at?.(scene) ?? end() - 1; S.fresh = !step.at; S.note = false;
      }
      if (step.speed) speed(step.speed); else if (S.fast) speed(SPEEDS[SPEEDS.length - 1]);
      player.begin();
      cardHtml = "";
      draw();
      // in a very low dock, as on a phone, the lesson's own row is left above, except where the lesson begins
      $("sheet").scrollTop = 0;
      settle(n > 0 && $("sheet").clientHeight < LOW);
      $("sheet").querySelector("h2")?.focus({ preventScroll: true });
    } finally { opening = false; entry(); }
  }

  /** The second GPU of a comparison, recorded once for each step. @param {import("../run/gpu.js").Choice} c @param {object} p @param {import("./compare.js").Side | null} old @returns {Promise<import("./compare.js").Side | null>} */
  async function otherGpu(c, p, old) {
    const key = searchOf("", c) + keyOf(c, p);
    if (old && key === otherKey) return old;
    S.freezing = true;
    draw();
    const r = await record(c, p), all = { ...workload.defaults, ...RUNS[c.runs ?? "cube"].params, ...p };
    S.freezing = false;
    otherKey = key;
    return r && { config: r.config, view: frozenFrame(r.config, r.result, workload, all), points: all.points, hand: all.hand };
  }
  let otherKey = "";

  /** There is nothing to do but watch: it plays, or learns by itself (U42). Freezing the picture, or setting a neuron, is something to do while the GPU runs. */
  const waits = () => { const { step } = player; return S.playing ? step?.use === "play" || S.trying : !!step?.live && step.kind === "guess" && S.live; };

  /** "Do it for me" shows where it was done: what it uses lights up for a moment (U41). What is found or set is marked on the stage anyway. */
  function light() {
    const { step } = player, id = step?.use, e = id ? $(id) : null;
    if (!e) return;
    e.classList.add("lit");
    setTimeout(() => e.classList.remove("lit"), 1500);
  }

  /** How the reader had set up what a lesson's steps set for themselves, while a lesson is open (U67). @type {{speed: number, pane: typeof S.pane, more: boolean, folds: typeof S.folds, pixel: number} | null} */
  let outside = null;
  /** The lesson is over: its settings go, and the reader's own are back. */
  function putBack() {
    player.leave();
    S.trying = false; S.word = ""; wanted = null;
    if (!outside) return;
    speed(outside.speed);
    S.pane = outside.pane; S.more = outside.more; S.folds = outside.folds; S.pixel = outside.pixel;
    outside = null;
  }

  /**
   * Leaves the lesson, for what the reader had chosen to run (U67). If the step ran just that, the
   * stage stays as it is, but a comparison is over; or else the reader's own GPU begins again.
   * @param {typeof S.tab} tab
   */
  async function leave(tab) {
    const stays = runsOn(chosen) && opened.free, { pixel } = S;
    putBack();
    S.tab = tab; S.playing = false;
    if (S.other) { S.other = null; S.cycle = Math.max(start(), Math.min(S.cycle, (S.view?.end ?? 1) - 1)); }
    if (stays) { S.pixel = pixel; setupText(); drawDock(); draw(); return; }
    opening = true;
    try {
      while (S.freezing) await sleep(PACE);
      await openOn(chosen);
      S.freezing = false;
      if (S.level === "chip" || S.level === "core") S.level = "laptop";
      if (STILL.matches) await freeze(undefined, 0); else fullSpeed();
    } finally { opening = false; entry(); }
  }

  $("sheet").addEventListener("click", (e) => {
    const b = /** @type {HTMLElement} */ (e.target).closest("button[data-do]");
    if (!(b instanceof HTMLButtonElement) || b.disabled || opening) return;
    const { at } = player, n = Number(b.dataset.n);
    switch (b.dataset.do) {
      // a lesson begins at its first step, wherever it is opened from; going on is Get started's button
      case "lesson": openStep(n, 0); break;
      case "resume": { const to = player.resume(); if (to) openStep(to.lesson, to.step); break; }
      case "step": if (at && player.isOpen(at.lesson, n)) openStep(at.lesson, n); break;
      case "restart": if (at) { player.restart(at.lesson); S.hand = S.taught = null; S.parts = START_PARTS; openStep(at.lesson, 0); } break;
      case "list": leave("lessons"); break;
      case "back": if (at && at.step) openStep(at.lesson, at.step - 1); break;
      case "next": if (player.ask()) { draw(); break; } if (at) { if (at.step + 1 < LESSONS[at.lesson].steps.length) openStep(at.lesson, at.step + 1); else openStep(at.lesson + 1, 0); } break;
      case "nextLesson": if (at) openStep(at.lesson + 1, 0); break;
      case "again": if (at) { if (player.step?.tools === "gpu") S.parts = START_PARTS; openStep(at.lesson, at.step); } break;
      case "guess": player.guess(n); draw(); break;
      case "walk": walk(.../** @type {Record<string, [number, number]>} */ ({ left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] })[b.dataset.way ?? ""]); break;
      case "show": S.tall = false; light(); player.solve(); draw(); break;
      case "word": S.word = S.word === b.dataset.word ? "" : b.dataset.word ?? ""; drawCard(); break;
      case "less": case "more": {
        const { part, values } = /** @type {(typeof PARTS)[number]} */ (PARTS.find((x) => x.part === b.dataset.part)), i = /** @type {readonly number[]} */ (values).indexOf(S.parts[part]) + (b.dataset.do === "more" ? 1 : -1);
        if (values[i]) { S.parts = { ...S.parts, [part]: values[i] }; drawTools(); }
        break;
      }
      case "build": S.tall = false; build(); break;
      case "choose": setup(); break;
      case "jump": { const h = /** @type {HTMLElement} */ ($("sheet").querySelectorAll("section > h2")[n]); h.scrollIntoView({ block: "start" }); h.focus({ preventScroll: true }); break; }
    }
  });

  $("sheet").addEventListener("input", (e) => {
    const k = /** @type {HTMLInputElement} */ (e.target).dataset.knob;
    if (k === undefined || !S.hand) return;
    set(S.hand.map((v, i) => (i === Number(k) ? Number(/** @type {HTMLInputElement} */ (e.target).value) : v)));
    drawTools();
  });

  // ---- texts that are in the page itself
  function texts() {
    document.documentElement.lang = locale();
    for (const e of document.querySelectorAll("[data-l10n]")) e.textContent = t(/** @type {HTMLElement} */ (e).dataset.l10n ?? "");
    for (const e of document.querySelectorAll("[data-l10n-tip]")) { const s = t(/** @type {HTMLElement} */ (e).dataset.l10nTip ?? ""); e.setAttribute("title", s); if (!e.textContent?.trim()) e.setAttribute("aria-label", s); }
    for (const e of document.querySelectorAll("[data-l10n-label]")) e.setAttribute("aria-label", t(/** @type {HTMLElement} */ (e).dataset.l10nLabel ?? ""));
    viewTip = "";
    // a low rail shows only the levels' icons (css/style.css)
    for (const e of $("levels").querySelectorAll("button")) e.setAttribute("aria-label", e.textContent?.trim() ?? "");
    for (const e of document.querySelectorAll("[data-l10n-title]")) e.setAttribute("title", t(/** @type {HTMLElement} */ (e).dataset.l10nTitle ?? ""));
    for (const e of document.querySelectorAll("[data-icon]")) e.innerHTML = icon(/** @type {keyof typeof ICONS} */ (/** @type {HTMLElement} */ (e).dataset.icon));
    setupText();
    speeds();
    // a tab's bold label takes no more room than its plain one (css/style.css)
    for (const e of $("tabs").querySelectorAll("span")) e.dataset.text = e.textContent ?? "";
    $("legend").innerHTML = [[STATE.issued, "state.issued"], [STATE.result, "state.result"], [STATE.memory, "state.memory"], [STATE.ready, "state.ready"], [STATE.full, "state.full"], [STATE.empty, "state.empty"]].map(([s, k]) => `<span><canvas data-key="${s}" aria-hidden="true"></canvas>${t(String(k))}</span>`).join("");
    for (const c of $("legend").querySelectorAll("canvas")) paintKey(/** @type {HTMLCanvasElement} */ (c), Number(/** @type {HTMLElement} */ (c).dataset.key));
    $("language").setAttribute("aria-label", said(t("menu.language"), LOCALE_NAMES[locale()]));
    /** @type {HTMLElement} */ (document.querySelector("#language .now")).textContent = LOCALE_NAMES[locale()];
    languages.fill(LOCALES.map((l) => ({ value: l, label: LOCALE_NAMES[l], lang: l })), locale(), TICK);
    drawDock();
    draw();
  }

  /** What runs, and on which GPU, on the button that changes it; in a few words if it has no room for more. */
  const setupText = () => {
    const to = /** @type {HTMLElement} */ ($("setup").querySelector(".txt")), about = { program: t(`program.${choice.runs ?? "cube"}.short`), gpu: t(`gpu.${choice.preset}`) };
    // "a simple processor" is what the lessons call it; one's own choice is named as in the dialog (U67)
    const worker = !!player.step && isWorker(config);
    to.textContent = t(worker ? "setup.whatWorker" : `setup.what${Object.keys(choice.changes).length ? "Changed" : ""}`, about);
    if (!worker && to.scrollWidth > to.clientWidth) to.textContent = t("setup.whatShort", about);
  };

  /** The speeds, in few words when the player is narrow. */
  const narrowPlayer = () => $("timeline").clientWidth < 600;
  let short = narrowPlayer();
  function speeds() {
    pace.fill(t("player.speed"), [...SPEEDS, ...(S.fast ? [S.fast] : [])].map((v) => ({ value: String(v), label: t(short ? "player.speedShort" : "player.speedOption", { n: short ? brief(v) : v }) })), String(S.speed));
  }

  // ---- moving between levels, tabs and menus
  /** @param {Level} level @param {boolean} [back]  by the browser's Back or Forward, which has the entry already */
  function go(level, back = false) {
    const from = S.level;
    S.level = level;
    if (level !== from && !back) entry(true);
    setOut(from);
    // who goes to a view wants to see it, also if it is the same one (U54)
    S.tall = false;
    // going into the chip freezes the picture: inside, a cycle at a time is all there is to see (U4)
    if ((level === "chip" || level === "core") && S.live) { S.note = "froze"; freeze(); }
    // a step that isn't done yet looks at the time and the selection: there, both are the learner's alone
    else if (S.view && !S.other && !(player.step && !player.done && !player.away)) {
      if ((level === "chip" || level === "core") && toWork()) S.note = "moved";
      // a core opens on a thread that is in it now
      const th = selected(), now = level === "core" && from !== "core" && th && !S.view.isIn(th, S.cycle) ? S.view.threadIn(th.core, S.cycle) : null;
      if (now) { choose(now.launch, now.thread, false); S.note = "other"; }
    }
    draw();
  }

  $("levels").addEventListener("click", (e) => {
    const b = /** @type {HTMLElement} */ (e.target).closest("button");
    if (b && !b.hasAttribute("disabled")) go(/** @type {Level} */ (b.dataset.v));
  });
  $("tabs").addEventListener("click", (e) => {
    const b = /** @type {HTMLElement} */ (e.target).closest("button");
    if (b) { S.tab = /** @type {typeof S.tab} */ (b.dataset.v); drawDock(); drawControls(); }
  });
  /**
   * The arrows, Home and End move the focus through a row or a column of buttons (K3).
   * @param {HTMLElement} box @param {string} which @param {(b: HTMLElement) => void} [then]
   */
  const arrows = (box, which, then) => box.addEventListener("keydown", (e) => {
    const all = /** @type {HTMLElement[]} */ ([...box.querySelectorAll(which)]).filter((b) => b.offsetParent), i = all.indexOf(/** @type {HTMLElement} */ (document.activeElement));
    const to = /** @type {Record<string, number>} */ ({ ArrowLeft: i - 1, ArrowUp: i - 1, ArrowRight: i + 1, ArrowDown: i + 1, Home: 0, End: all.length - 1 })[e.key];
    if (i < 0 || to === undefined) return;
    e.preventDefault();
    const b = all[(to + all.length) % all.length];
    b.focus();
    then?.(b);
  });
  arrows($("levels"), "button:enabled");
  arrows($("trail"), "button:enabled");
  // the tabs are one stop, and going to a tab opens it
  arrows($("tabs"), "button", (b) => b.click());
  $("openCore").onclick = () => go("core");
  $("setup").onclick = setup;
  $("panes").addEventListener("click", (e) => {
    const b = /** @type {HTMLElement} */ (e.target).closest("button");
    if (b) { S.pane = /** @type {typeof S.pane} */ (b.dataset.v); draw(); }
  });
  $("freeze").onclick = () => {
    if (S.live) { freeze(); return; }
    // from inside the chip this goes back to the laptop, and it is the reader who goes
    if (S.level === "chip" || S.level === "core") { S.level = "laptop"; entry(true); }
    fullSpeed();
  };
  $("prev").onclick = () => goInstruction(-1);
  $("next").onclick = () => goInstruction(1);
  $("more").onclick = () => { S.more = !S.more; keepOutside({ closeup: S.more ? "open" : undefined }); draw(); };
  {
    const c = canvas("closeup");
    c.onpointerdown = (e) => {
      if (!closeupAt || !S.view) return;
      const x = e.clientX - c.getBoundingClientRect().left;
      if (x < closeupAt.x0) return;
      S.playing = false;
      seek(closeupAt.from + Math.floor((x - closeupAt.x0) / closeupAt.cell));
    };
    c.addEventListener("keydown", (e) => {
      const d = /** @type {Record<string, number>} */ ({ ArrowLeft: -1, ArrowRight: 1, PageDown: 10, PageUp: -10 })[e.key];
      if (!S.view) return;
      if (e.key === "Home" || e.key === "End") { e.preventDefault(); S.playing = false; seek(e.key === "Home" ? 0 : Infinity); return; }
      if (d === undefined) return;
      e.preventDefault(); S.playing = false; seek(S.cycle + d);
    });
  }
  const stepCycle = (/** @type {-1 | 1} */ dir) => { S.playing = false; seek(S.cycle + dir); if (S.level === "core") { steppedTo = S.cycle; drawView(); } };
  $("back").onclick = () => stepCycle(-1);
  $("step").onclick = () => stepCycle(1);
  const pace = createSelect($("speed"), $("speeds"), { tick: TICK, arrow: icon("keyboard_arrow_down") }, (v) => { S.speed = Number(v); if (SPEEDS.includes(S.speed)) keepOutside({ speed: S.speed === SPEEDS[SPEEDS.length - 1] ? undefined : S.speed }); });
  $("trail").addEventListener("click", (e) => {
    if (/** @type {HTMLElement} */ (e.target).closest(".watch")) { watch(); return; }
    const b = /** @type {HTMLElement} */ (e.target).closest("button[data-launch]");
    if (b instanceof HTMLElement) choose(Number(b.dataset.launch), Number(b.dataset.thread));
  });

  // playing a frozen frame: so many cycles a second, until its end
  let before = 0, carry = 0, next = 0;
  /** @param {number} now */
  function tick(now) {
    if (!S.playing || !S.view) return;
    carry += ((now - before) / 1000) * S.speed;
    before = now;
    const d = Math.floor(carry);
    carry -= d;
    if (d) seek(S.cycle + d);
    // between two cycles, the lanes go on fading
    else if (S.level === "chip" || S.level === "core") drawView();
    if (S.cycle >= end() - 1) { S.playing = false; draw(); return; }
    if (!S.playing) return;
    next = requestAnimationFrame(tick);
  }
  $("play").onclick = play;
  // the player's keys work while the focus is anywhere in the machine's frame, and nowhere else (U44):
  // the dock, and an editor to come, keep every key
  /** @type {HTMLElement} */ (document.querySelector(".machine")).addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !S.view || /** @type {HTMLElement} */ (e.target).closest("[role=listbox], input, textarea")) return;
    // on a keyboard with other letters, the key in the same place
    const key = e.key.toLowerCase(), k = key === "k" || (key > "\x7f" && e.code === "KeyK"), d = /** @type {Record<string, -1 | 1>} */ ({ ",": -1, ".": 1 })[key];
    if (!k && !d) return;
    e.preventDefault();
    if (k) { if (!e.repeat) play(); } else stepCycle(d);
  });
  function play() {
    if (!S.view || player.locked) return;
    S.playing = !S.playing;
    if (S.playing) {
      if (S.cycle >= end() - 1) S.cycle = start();
      before = performance.now(); carry = 0;
      // paused and played again within one frame: only one goes on
      cancelAnimationFrame(next);
      next = requestAnimationFrame(tick);
    }
    draw();
  }

  // the stage: what is drawn there can be selected, and shows it under the pointer
  const hitAt = (/** @type {number} */ x, /** @type {number} */ y) => hits.findLast((h) => (h.shape ? inside(h.shape, x, y) : x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h));
  /** Whether the press under way has only ended the trip. */ let arrived = false;
  /** Where the press under way began, and whether it has become a drag. */ let pressed = { x: 0, y: 0, moved: false };
  addEventListener("pointerdown", (e) => { arrived = !!trip && e.target === canvas("view"); if (e.isPrimary) pressed = { x: e.clientX, y: e.clientY, moved: false }; else pressed.moved = true; arrive(); }, true);
  addEventListener("pointermove", (e) => { if (e.buttons && Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) > 5) pressed.moved = true; }, true);
  addEventListener("keydown", arrive, true);
  canvas("view").addEventListener("click", (e) => {
    // the end of a drag is no press
    if (arrived || (pressed.moved && byHand())) return;
    const b = canvas("view").getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, hit = hitAt(x, y);
    hit?.act(x - hit.x, y - hit.y);
  });
  canvas("view").addEventListener("pointermove", (e) => {
    const b = canvas("view").getBoundingClientRect();
    pointer = e.pointerType === "touch" ? null : { x: e.clientX - b.left, y: e.clientY - b.top };
    drawHover();
  });
  canvas("view").addEventListener("pointerleave", () => { pointer = null; drawHover(); });
  canvas("view").addEventListener("keydown", (e) => {
    if (S.other) return;
    if (S.level === "laptop") {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go("picture"); return; }
      const it = byHand(), d = /** @type {Record<string, [number, number]>} */ ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] })[e.key];
      if (!it || e.ctrlKey || e.metaKey || e.altKey) return;
      // as if one took hold of it: it follows the arrow
      if (d) { if (e.shiftKey) it.move(d[0] * 40, d[1] * 40); else it.turn(-d[0] * 0.2, d[1] * 0.14); }
      else if (e.key === "+" || e.key === "=") it.zoom(1.25);
      else if (e.key === "-" || e.key === "_") it.zoom(1 / 1.25);
      else if (e.key === "Home") it.reset();
      else return;
      e.preventDefault();
      return;
    }
    if (S.level === "core") {
      if (!S.view || !S.machine) return;
      const th = selected();
      const d = /** @type {Record<string, [number, number]>} */ ({ ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] })[e.key];
      if (!d || !th) return;
      e.preventDefault();
      const v = S.view, place = th.core * config.warps + ((th.warp + d[0] + config.warps) % config.warps), who = v.trace.warpIn(place, S.cycle);
      if (!who) return;
      const lane = Math.max(0, Math.min(who.threads - 1, (th.thread - (v.trace.warpIn(th.core * config.warps + th.warp, S.cycle)?.thread ?? th.thread)) + d[1]));
      choose(th.launch, who.thread + lane, false);
      return;
    }
    if (S.level === "chip") {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go("core"); return; }
      if ((e.key === "Home" || e.key === "End") && S.view) { e.preventDefault(); pickCore(e.key === "Home" ? 0 : config.cores - 1); return; }
      const d = /** @type {Record<string, number>} */ ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 })[e.key];
      if (d === undefined || !S.view) return;
      e.preventDefault();
      pickCore((selectedCore() + d + config.cores) % config.cores);
      return;
    }
    const move = /** @type {Record<string, [number, number]>} */ ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] })[e.key];
    if (!move) return;
    e.preventDefault();
    walk(...move);
  });

  // the timeline: drag along it to move in time
  {
    const c = canvas("timeline");
    const at = (/** @type {PointerEvent} */ e) => {
      if (!S.view) return;
      const x = e.clientX - c.getBoundingClientRect().left, { x0, w, full } = span ?? { x0: 0, w: c.clientWidth, full: S.view.end - S.view.first };
      S.playing = false;
      seek(start() + (Math.max(0, x - x0) / (w - x0)) * full);
    };
    /** Goes to the start of a launch: the stages are short, and nothing slows down by itself (U13). @param {number} l */
    const toStage = (l) => { if (!S.view?.launches[l]) return; S.playing = false; seek(S.view.launches[l].start); };
    c.onpointerdown = (e) => {
      if (!S.view) return;
      const b = c.getBoundingClientRect(), x = e.clientX - b.left, label = e.clientY - b.top < 18 && stageLabels.find((l) => x >= l.x && x < l.x + l.w);
      if (label) { toStage(label.launch); return; }
      c.setPointerCapture(e.pointerId); at(e);
    };
    c.onpointermove = (e) => { if (e.buttons) at(e); };
    c.addEventListener("keydown", (e) => {
      if (!S.view) return;
      const d = /** @type {Record<string, number>} */ ({ ArrowLeft: -1, ArrowRight: 1, PageDown: 100, PageUp: -100 })[e.key];
      if (d !== undefined) { e.preventDefault(); S.playing = false; seek(S.cycle + d); }
      else if (e.key === "Home" || e.key === "End") { e.preventDefault(); S.playing = false; seek(e.key === "Home" ? 0 : Infinity); }
      else if (/^[1-9]$/.test(e.key)) { e.preventDefault(); toStage(Number(e.key) - 1); }
    });
  }

  // Share, the language and About: side by side, or in a menu when the window is narrow (U50)
  const menu = $("menu");
  const openMenu = (/** @type {boolean} */ on) => { S.menu = on; if (!on) languages.close(); menu.classList.toggle("open", on); $("menuButton").setAttribute("aria-expanded", String(on)); if (on) $("shareButton").focus(); };
  $("menuButton").onclick = (e) => { e.stopPropagation(); openMenu(!S.menu); };
  document.addEventListener("click", (e) => { if (S.menu && !menu.contains(/** @type {Node} */ (e.target))) openMenu(false); });
  menu.addEventListener("keydown", (e) => { if (S.menu && e.key === "Escape") { openMenu(false); $("menuButton").focus(); } });
  // Tab leaves the menu, and closes it
  menu.addEventListener("focusout", (e) => { if (S.menu && e.relatedTarget && !menu.contains(/** @type {Node} */ (e.relatedTarget)) && e.relatedTarget !== $("menuButton")) openMenu(false); });
  /** From the menu, the focus is on its button when the dialog closes. @param {() => void} dialog */
  const fromMenu = (dialog) => () => { if (S.menu) { openMenu(false); $("menuButton").focus(); } dialog(); };
  $("shareButton").onclick = fromMenu(() => share());
  $("aboutButton").onclick = fromMenu(() => about());
  /** The language chosen last: its texts may come after those of another one. */
  let speaks = "";
  const languages = createDropdown($("language"), $("languages"), (value) => {
    if (S.menu) { openMenu(false); $("menuButton").focus(); }
    if (!isLocale(value)) return;
    speaks = value;
    loadLocale(value).then(() => {
      if (speaks !== value) return;
      setLocale(value);
      try { localStorage.setItem(STORE + "language", value); } catch { /* not kept */ }
      texts();
    }, () => { /* no network: the page stays as it is */ });
  });

  /** A dialog's head: its title, and the way out. @param {string} id @param {string} title */
  const dialogHead = (id, title) => `<div class="dhead"><h2 id="${id}">${title}</h2><button class="quiet" type="button" data-close title="${t("dialog.close")}" aria-label="${t("dialog.close")}">${icon("close")}</button></div>`;
  // the cross, and a click beside a dialog, close it without doing anything
  for (const id of ["about", "shareDialog", "gpuDialog", "linkDialog"]) {
    const d = /** @type {HTMLDialogElement} */ ($(id));
    let outside = false;
    d.addEventListener("pointerdown", (e) => { const b = d.getBoundingClientRect(); outside = e.target === d && (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom); });
    d.addEventListener("click", (e) => { if ((outside && e.target === d) || /** @type {HTMLElement} */ (e.target).closest("[data-close]")) d.close(""); outside = false; });
  }

  // ---- what runs, and on which GPU (U14)
  function setup() {
    const d = /** @type {HTMLDialogElement} */ ($("gpuDialog"));
    const radio = (/** @type {string} */ name, /** @type {string} */ value, /** @type {string} */ title, /** @type {string} */ small, /** @type {boolean} */ on) =>
      `<label class="choice"><input type="radio" name="${name}" value="${value}" ${on ? "checked" : ""} ${on && name === "gpu" ? "autofocus" : ""}><span>${title}</span><span class="small">${small}</span></label>`;
    const gpus = /** @type {(keyof typeof PRESETS)[]} */ (Object.keys(PRESETS)).map((k) => { const c = PRESETS[k]; return radio("gpu", k, t(`gpu.${k}`), tn("setup.gpuText", c.warps, { cores: c.cores, lanes: c.lanes, channels: c.channels }), k === choice.preset); }).join("");
    const settings = SETTINGS.map((s) => `<div class="setting"><span>${t(`setting.${s.knob}`)}</span><button class="select" type="button" id="set-${s.knob}" aria-haspopup="listbox" aria-expanded="false" aria-controls="set-${s.knob}-list"></button><ul class="droplist" id="set-${s.knob}-list" role="listbox" popover="manual" aria-label="${t(`setting.${s.knob}`)}"></ul></div>`).join("");
    d.innerHTML = `<form method="dialog">${dialogHead("gpuTitle", t("setup.title"))}<fieldset><legend>${t("setup.runs")}</legend><div class="two">${radio("runs", "cube", t("program.cube.name"), t("program.cube.card", { width: W, height: H }), !choice.runs)}${radio("runs", "mlp", t("program.mlp.name"), t("program.mlp.card", { points: POINTS, weights: WEIGHTS }), !!choice.runs)}</div></fieldset><fieldset><legend>${t("setup.gpu")}</legend>${gpus}</fieldset><fieldset><legend>${t("setup.settings")}</legend><div class="beside"><p class="small">${t("setup.settingsText")}</p><button type="button" id="resetGpu"></button></div><div class="settings">${settings}</div></fieldset><div class="buttons"><button value="cancel" formnovalidate>${t("setup.cancel")}</button><button class="go" value="done">${t("setup.done")}</button></div></form>`;
    const form = /** @type {HTMLFormElement} */ (d.querySelector("form"));
    const lists = SETTINGS.map((s) => ({ s, list: createSelect($(`set-${s.knob}`), $(`set-${s.knob}-list`), { tick: TICK, arrow: icon("keyboard_arrow_down") }, () => differs()) }));
    const presetNow = () => /** @type {keyof typeof PRESETS} */ (/** @type {HTMLInputElement} */ (form.querySelector("[name=gpu]:checked")).value);
    /** Back to the chosen GPU as it is (U68): there is something to do only where a setting differs. */
    const reset = /** @type {HTMLButtonElement} */ ($("resetGpu")), differs = () => { reset.disabled = lists.every(({ s, list }) => Number(list.value) === PRESETS[presetNow()][s.knob]); };
    /** The settings' lists, each with the chosen preset's own value marked. @param {boolean} keep  the values chosen so far */
    const fill = (keep) => {
      const preset = presetNow();
      for (const { s, list } of lists) {
        const own = PRESETS[preset][s.knob];
        const was = keep ? Number(list.value || (choice.changes[s.knob] ?? PRESETS[choice.preset][s.knob])) : own;
        const values = [...new Set([...s.values, own])].sort((a, b) => a - b);
        list.fill(t(`setting.${s.knob}`), values.map((v) => ({ value: String(v), label: v === own ? t("setup.asChosen", { n: v, gpu: t(`gpu.${preset}`) }) : num(v) })), String(was));
      }
      reset.textContent = t("setup.reset", { gpu: t(`gpu.${preset}`) });
      differs();
    };
    fill(true);
    // the button is off then, so the focus goes on to Run
    reset.onclick = () => { fill(false); /** @type {HTMLElement} */ (form.querySelector(".go")).focus({ preventScroll: true }); };
    form.addEventListener("change", (e) => { if (/** @type {HTMLInputElement} */ (e.target).name === "gpu") fill(false); });
    d.onclose = () => {
      if (d.returnValue !== "done") return;
      const preset = presetNow();
      /** @type {import("../run/gpu.js").Choice} */ const next = { ...(/** @type {HTMLInputElement} */ (form.querySelector("[name=runs]:checked")).value === "mlp" && { runs: "mlp" }), preset, changes: {} };
      for (const { s, list } of lists) {
        const v = Number(list.value);
        if (v !== PRESETS[preset][s.knob]) next.changes[s.knob] = v;
      }
      if (runsOn(next)) return;
      S.tall = false; // to be seen
      // the dock is drawn anew: the button that opened the dialog from there is another one now (K6)
      change(next).then(() => { if (document.activeElement === document.body) /** @type {HTMLElement} */ ($("sheet").querySelector("[data-do=choose]") ?? $("setup")).focus({ preventScroll: true }); });
    };
    d.returnValue = "";
    d.showModal();
  }

  /** What the page shows by itself, but beginning with a later picture: what differs, and what it is then opened as. @param {number} n */
  function from(n) {
    const { workload: own, params: its } = RUNS[chosen.runs ?? "cube"], /** @type {import("./frozen.js").Described} */ w = own;
    return { p: n && w.from ? w.from(n, { ...w.defaults, ...its }) : {}, as: { key: `${keyOf(chosen)}${n ? ` from ${n}` : ""}`, free: true, base: n } };
  }

  /**
   * Opens the same picture on another GPU, or something else to run. If it is the same
   * picture and it was frozen, it is frozen again at the same cycle, or the new end if that
   * comes first, so the two can be compared by eye.
   * @param {import("../run/gpu.js").Choice} next
   */
  async function change(next) {
    if (S.freezing || opening) return;
    const same = next.runs === choice.runs, frozen = !S.live, frame = S.shown?.frame ?? 0, { cycle, fresh } = S;
    const on = opened.free ? from(opened.base + frame) : { p: workload.from ? workload.from(frame, params) : {}, as: { ...opened, key: `${opened.key} from ${frame}` } };
    await openOn(next, same ? on.p : {}, same ? on.as : undefined);
    if (!same && (S.level === "chip" || S.level === "core")) S.level = "laptop";
    const r = await client.run();
    S.freezing = false;
    if (r) shown(r);
    if (frozen && same) await freeze(() => { if (S.view) { S.cycle = Math.max(S.view.first, Math.min(cycle, S.view.end - 1)); S.fresh = fresh; } });
    else if (STILL.matches) await freeze();
    else { S.live = true; turn(); }
  }

  /** Stops everything, and opens something to run on a GPU. Its first frame comes next: until then, `freezing` keeps the controls still. @param {import("../run/gpu.js").Choice} next @param {object} [p]  what differs from how it runs on the page @param {typeof opened} [as] */
  async function openOn(next, p = {}, as) {
    wanted = null;
    await setting;
    S.live = false; S.playing = false; S.view = null; S.machine = null; S.pick = null; S.other = null; S.mark = null; S.freezing = true; S.note = false;
    client.stop();
    $("status").textContent = t("status.changing");
    const now = await reopen(next, p);
    // the picture and the network of what ran before are over
    S.learned = null;
    if (next.runs !== choice.runs) S.shown = null;
    config = now.config; params = now.params; choice = next;
    workload = RUNS[choice.runs ?? "cube"].workload;
    opened = as ?? { key: keyOf(next, p), free: !Object.keys(p).length, base: 0 };
    given = givenPoints(workload, params);
    // the address names the reader's own choice, never a lesson's (U67)
    if (!player.step) {
      chosen = next;
      query = searchOf(location.search, next);
      history.replaceState(history.state, "", query);
    }
    texts();
  }

  // ---- links (U43, U50)
  /** Where the page is, as a link says it: a lesson, a moment, a view, or no more than what runs. @returns {import("./link.js").Place | null} */
  function place() {
    if (player.lesson) return { lesson: player.lesson.id };
    // a picture that a lesson made has no number: the view alone
    if (!S.view || !opened.free) return S.level === "laptop" ? null : { view: S.level };
    const th = selected(), writes = S.view.image?.thread(0)?.launch;
    return { view: S.level, picture: opened.base + (S.shown?.frame ?? 0), cycle: S.cycle, ...(th && { ...(th.launch !== writes && { stage: th.launch + 1 }), thread: th.thread }) };
  }

  const root = document.documentElement.style;
  /** How the page is set up, where the reader has changed it. In a lesson, its steps do the rest. @returns {import("./link.js").Setup} */
  function pageSetup() {
    const w = parseInt(root.getPropertyValue("--dock-w")), h = parseInt(root.getPropertyValue("--dock-h"));
    const dock = { ...(w && { dockwidth: w }), ...(S.tall && below() ? { dockheight: /** @type {const} */ ("full") } : h && { dockheight: h }) };
    if (player.lesson) return dock;
    return {
      ...(S.tab !== "start" && { tab: S.tab }), ...(S.speed !== SPEEDS[SPEEDS.length - 1] && !S.fast && { speed: S.speed }), ...(S.more && { closeup: /** @type {const} */ ("open") }),
      ...(S.pane !== "numbers" && { pane: S.pane }), ...(S.folds.all && !S.folds.other.size && { code: /** @type {const} */ ("plain") }), ...(S.level === "core" && S.view && S.mark?.kernel === markKernel && { line: S.mark.row + 1 }), ...dock,
    };
  }
  /** Sets the page up as a link says; the rest stays as it is. The marked line waits for its program. @param {import("./link.js").Setup} to @param {boolean} lesson  its steps choose all but the dock */
  function setUp(to, lesson) {
    if (to.dockwidth) root.setProperty("--dock-w", Math.max(280, to.dockwidth) + "px"); // the style sheet keeps room for the machine
    if (typeof to.dockheight === "number") root.setProperty("--dock-h", Math.max(120, Math.min(innerHeight - 380, to.dockheight)) + "px");
    S.tall = to.dockheight === "full" && below();
    if (lesson) return;
    if (to.tab) S.tab = to.tab;
    if (to.speed && SPEEDS.includes(to.speed)) S.speed = to.speed;
    if (to.closeup) S.more = true;
    if (to.pane) S.pane = to.pane;
    // a marked line can be seen, so what it is in isn't folded
    if (to.code || to.line) foldAll(!!to.code);
    speeds();
  }

  /**
   * How this reader likes the page (U51): it is kept in the browser, in the words of a link, for the
   * next time. Only their own choices are kept, not what a link or a lesson's step sets up.
   */
  let own = /** @type {import("./link.js").Setup} */ ({});
  try { own = setupOf(localStorage.getItem(STORE + "page") ?? ""); } catch { /* none kept */ }
  /** @param {import("./link.js").Setup} now  what was chosen; undefined is as at first */
  function keep(now) {
    own = { ...own, ...now };
    const text = hashOf(null, own);
    try { if (text) localStorage.setItem(STORE + "page", text); else localStorage.removeItem(STORE + "page"); } catch { /* not kept */ }
  }
  /** In a lesson the controls belong to its steps. @param {import("./link.js").Setup} now */
  function keepOutside(now) { if (!player.lesson) keep(now); }

  /**
   * The instruction that a link's line is, or -1. In links of v0.1.0 a line of `code=plain` is one of
   * the kernel's comments: it becomes the first line of that part, which is unfolded.
   * @param {string} kernel @param {number} line  from 1 @param {boolean} old
   */
  function lineIn(kernel, line, old) {
    const parts = partsOf(kernel);
    if (!old || !parts) return line <= (programs[kernel]?.code.length ?? 0) ? line - 1 : -1;
    // the first comment of the pixels' program has become two since then
    const part = kernel === "raster" && line > 1 ? line + 1 : line;
    if (part > parts.count) return -1;
    S.folds.other.add(`${kernel}.${part}`);
    return parts.of.indexOf(part);
  }

  /** Goes where a link says. False if it names no place that there is. @param {string} hash */
  function follow(hash) {
    const to = placeOf(hash), lesson = to && "lesson" in to ? LESSONS.findIndex((l) => l.id === to.lesson) : -1;
    const page = setupOf(hash), known = !!to && !("lesson" in to && lesson < 0);
    if (known || Object.keys(page).length) setUp(page, lesson >= 0);
    if (!to || !known) { if (hashOf(null, page)) { named = hash; followed = hashOf(place()); drawDock(); draw(); } return false; }
    (async () => {
      while (opening || S.freezing) await sleep(PACE);
      if ("lesson" in to) await openStep(lesson, player.whereIn(lesson));
      else {
        opening = true;
        try {
          // the link's own setup goes before the reader's
          if (player.step) { putBack(); setUp(page, false); }
          S.tab = page.tab ?? "start";
          drawDock();
          const inside = to.view === "chip" || to.view === "core", still = inside || STILL.matches || Object.keys(to).length > 1, { p, as } = from(to.picture ?? 0);
          await openOn(chosen, p, as);
          S.freezing = false;
          S.level = to.view;
          if (still) await freeze(() => {
            const v = S.view, launch = to.stage === undefined ? v?.image?.thread(0)?.launch : to.stage - 1;
            if (v && to.thread !== undefined && launch !== undefined && to.thread < (v.launches[launch]?.threads ?? 0)) choose(launch, to.thread, false);
            if (to.cycle !== undefined) seek(to.cycle);
            // the line is one of the program that the view opens on
            const th = selected(), kernel = v && th ? v.launches[th.launch].kernel : "", row = page.line ? lineIn(kernel, page.line, !!page.code) : -1;
            if (row >= 0) S.mark = { kernel, row };
          }, 0);
          else fullSpeed();
        } finally { opening = false; }
      }
      // the address keeps the place until the learner goes on from it
      named = hash; followed = hashOf(place());
      waiting = false;
      entry();
    })();
    return true;
  }

  // ---- Back and Forward (U52): each view that the reader goes to is an entry in the browser's history
  /** The place that a link named, in its own words, and in those of `place`; the second is null once the learner has gone on. */
  let named = "", followed = /** @type {string | null} */ (null);
  /** What runs, as the address says it. An older entry may still say what ran before. */
  let query = location.search;
  /** Does the address ask for something to run that there isn't? It keeps that until the reader goes on: a newer version may know it. */
  let unknown = !knownRun(query);
  /** The entry that the browser is at, counted from the first, and the last one there is. */
  let at = Number(history.state?.n ?? 0), last = at;
  /** The browser is at an entry that the page hasn't got to yet: until then it isn't written to. */
  let waiting = true;
  let presses = 0;

  /** The address of where the page is: a link's own as long as it is true, or else the view. In a lesson the steps choose the view. */
  function address() {
    if (followed !== null && hashOf(place()) !== followed) followed = null;
    if (unknown && followed === null) { unknown = false; query = searchOf(query, chosen); }
    return (query || location.pathname) + (followed !== null ? named : player.lesson || S.level === "laptop" ? "" : hashOf({ view: S.level }));
  }
  /** Keeps the browser's entry true to the page; or adds one, for a view that the reader went to. */
  function entry(add = false) {
    if (add) { last = ++at; waiting = false; presses++; history.pushState({ view: S.level, n: at }, "", address()); return; }
    if (waiting || opening || S.freezing) return;
    const to = address();
    if (history.state?.view !== S.level || (location.search || location.pathname) + location.hash !== to) history.replaceState({ view: S.level, n: at }, "", to);
  }
  addEventListener("popstate", async (e) => {
    const view = /** @type {Level | undefined} */ (e.state?.view), mine = ++presses;
    waiting = true;
    // no entry of the page's own: a link was put into the address, and hashchange follows it
    if (!view) { last = ++at; return; }
    const step = Math.sign(e.state.n - at);
    at = e.state.n;
    while (opening || S.freezing) await sleep(PACE);
    if (mine !== presses) return;
    waiting = false;
    // the view may be under a dialog
    for (const d of /** @type {NodeListOf<HTMLDialogElement>} */ (document.querySelectorAll("dialog[open]"))) d.close();
    const b = /** @type {HTMLButtonElement | null} */ ($("levels").querySelector(`[data-v=${view}]`));
    if (view !== S.level && b && !b.disabled) { go(view, true); return; }
    // nothing would change, or a lesson hasn't come to that view yet: on to the next one
    entry();
    if (step < 0 ? at > 0 : step > 0 && at < last) history.go(step);
  });
  addEventListener("hashchange", () => {
    if (history.state?.view) return; // Back or Forward
    followed = null;
    if (!follow(location.hash)) { waiting = false; entry(); }
  });

  /** Share, as in the 8800 simulator: what the link should open, the link, and a button that copies it. */
  function share() {
    const d = /** @type {HTMLDialogElement} */ ($("shareDialog")), site = location.origin + location.pathname, to = place(), runs = searchOf("", choice), hash = hashOf(to, pageSetup());
    /** @type {{title: string, text: string, link: string}[]} */ const all = [];
    // a lesson brings its own GPU
    if (player.lesson) all.push({ title: t("share.lesson", { title: t(`lesson.${player.lesson.number}`) }), text: t("share.lesson.text"), link: site + hash });
    else {
      if (hash) all.push(to && "cycle" in to ? { title: t("share.moment"), text: t("share.moment.text", { cycle: S.cycle }), link: site + runs + hash } : { title: t("share.page"), text: t("share.page.text"), link: site + runs + hash });
      all.push({ title: t("share.runs"), text: t("share.runs.text", { what: $("setup").textContent?.trim() ?? "" }), link: site + runs });
    }
    const choices = all.map((o, i) => `<label class="choice"><input type="radio" name="share" value="${i}" ${i ? "" : "checked"}><span>${o.title}</span><span class="small">${o.text}</span></label>`).join("");
    // with one link to give there is nothing to choose
    const what = all.length > 1 ? `<fieldset><legend>${t("share.question")}</legend>${choices}</fieldset>` : `<p>${player.lesson ? `<b>${all[0].title}</b><br>` : ""}${all[0].text}</p>`;
    d.innerHTML = `<form method="dialog">${dialogHead("shareTitle", t("share.title"))}${what}<input id="shareLink" readonly aria-label="${t("share.link")}" /><div class="buttons"><span class="unseen" role="status"></span><button class="go" type="button" autofocus>${t("share.copy")}</button></div></form>`;
    const field = /** @type {HTMLInputElement} */ ($("shareLink")), copy = /** @type {HTMLButtonElement} */ (d.querySelector(".go")), said = /** @type {HTMLElement} */ (d.querySelector("[role=status]"));
    const chosen = () => { field.value = all[Number(/** @type {HTMLInputElement | null} */ (d.querySelector("[name=share]:checked"))?.value ?? 0)].link; copy.textContent = t("share.copy"); said.textContent = ""; };
    chosen();
    for (const r of d.querySelectorAll("[name=share]")) r.addEventListener("change", chosen);
    field.onfocus = () => field.select();
    copy.onclick = async () => {
      let done = "share.copied";
      // where the browser doesn't let the page copy, the link is marked, to be copied by hand
      try { await navigator.clipboard.writeText(field.value); } catch { field.focus(); field.select(); done = "share.byHand"; }
      copy.textContent = said.textContent = t(done);
    };
    d.showModal();
  }

  /** A link asks for something to run that this version doesn't have. What it names isn't shown: anyone can write a link. */
  function strange() {
    const d = /** @type {HTMLDialogElement} */ ($("linkDialog"));
    d.innerHTML = `<form method="dialog">${dialogHead("linkTitle", t("strange.title"))}<p>${t("strange.text")}</p><p>${t("strange.newer")}</p><div class="buttons"><button class="go" autofocus>${t("strange.done")}</button></div></form>`;
    d.showModal();
  }

  function about() {
    const d = /** @type {HTMLDialogElement} */ ($("about"));
    d.innerHTML = `<form method="dialog">${dialogHead("aboutTitle", t("about.title"))}<img class="logo" src="${document.querySelector(".name .full")?.getAttribute("src")}" alt="" draggable="false" /><p class="small">${t("about.version", { version })}</p><p>${t("about.text")}</p><p>${t("about.offline")}</p><p>${t("about.preview")}</p><p><a href="https://github.com/wixette/glass-gpu" target="_blank" rel="noopener">${t("about.source")} ${icon("open_in_new")}</a></p><p class="small">${t("about.licenses")}</p><div class="buttons"><button autofocus>${t("dialog.close")}</button></div></form>`;
    d.showModal();
  }

  // the dock's one edge: drag it to share out the room. A press without dragging gives the dock
  // much more room, or puts it back: under the stage it opens fully, beside it it gets wide enough
  // for two columns (U27). Only a press on its small bar, or near it, does so (U54)
  {
    const e = $("edge");
    /** @type {{x: number, y: number, w: number, h: number, moved: boolean} | null} */ let from = null;
    const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v));
    const WIDE = 620, dockWidth = () => /** @type {HTMLElement} */ (document.querySelector(".dock")).offsetWidth;
    /** Keeps the dock's new size; one very near the size it has by itself is that one again, in every window. */
    const settle = () => {
      const low = below(), name = low ? "--dock-h" : "--dock-w", set = root.getPropertyValue(name), d = /** @type {HTMLElement} */ (document.querySelector(".dock"));
      const size = () => (low ? d.offsetHeight : d.offsetWidth), now = size();
      root.removeProperty(name);
      if (set && Math.abs(size() - now) >= 10) root.setProperty(name, set);
      const kept = parseInt(root.getPropertyValue(name)) || undefined;
      keep(low ? { dockheight: kept } : { dockwidth: kept });
    };
    const toggle = () => {
      if (below()) { S.tall = !S.tall; draw(); return; }
      const now = dockWidth();
      root.removeProperty("--dock-w");
      if (now <= dockWidth()) root.setProperty("--dock-w", WIDE + "px"); // the style sheet keeps room for the machine
      settle();
    };
    e.onpointerdown = (p) => { e.setPointerCapture(p.pointerId); const d = /** @type {HTMLElement} */ (document.querySelector(".dock")); from = { x: p.clientX, y: p.clientY, w: d.offsetWidth, h: d.offsetHeight, moved: false }; };
    e.onpointermove = (p) => {
      if (!from) return;
      const dx = from.x - p.clientX, dy = from.y - p.clientY;
      if (!from.moved && Math.hypot(dx, dy) < 5) return;
      from.moved = true;
      if (S.tall) { S.tall = false; draw(); }
      if (below()) root.setProperty("--dock-h", clamp(from.h + dy, 120, innerHeight - 380) + "px");
      else root.setProperty("--dock-w", clamp(from.w + dx, 280, innerWidth - 640) + "px");
    };
    /** Is the press near enough to the bar in the edge's middle? */
    const onBar = (/** @type {{x: number, y: number}} */ p) => { const r = e.getBoundingClientRect(); return Math.abs(below() ? p.x - r.left - r.width / 2 : p.y - r.top - r.height / 2) <= 48; };
    e.onpointerup = () => { if (from) { if (from.moved) settle(); else if (onBar(from)) toggle(); } from = null; };
    // the way back that can be seen, while the dock covers the stage
    $("lower").onclick = () => { S.tall = false; draw(); /** @type {HTMLElement | null} */ ($("levels").querySelector(".on"))?.focus(); };
    e.onpointercancel = () => { if (from?.moved) settle(); from = null; };
    e.onkeydown = (k) => {
      if (k.key === "Enter" || k.key === " ") { k.preventDefault(); toggle(); return; }
      const step = { ArrowLeft: 16, ArrowRight: -16, ArrowUp: 16, ArrowDown: -16 }[k.key];
      if (step === undefined) return;
      k.preventDefault();
      const d = /** @type {HTMLElement} */ (document.querySelector(".dock"));
      if (below()) root.setProperty("--dock-h", clamp(d.offsetHeight + step, 120, innerHeight - 380) + "px");
      else root.setProperty("--dock-w", clamp(d.offsetWidth + step, 280, innerWidth - 640) + "px");
      settle();
    };
  }

  new ResizeObserver(() => { if (short !== narrowPlayer()) { short = narrowPlayer(); speeds(); } setupText(); draw(); }).observe($("stage"));

  // ---- start: the GPU runs, unless the reader's system asks for less motion
  setUp(own, false);
  texts();
  // a lesson brings what it runs; a moment of something else would be a wrong one here
  const asked = placeOf(location.hash);
  if (unknown && !(asked && "lesson" in asked)) { named = location.hash; followed = hashOf(place()); waiting = false; strange(); }
  else waiting = follow(location.hash);
  if (waiting) { /* a link says where to begin */ }
  else if (STILL.matches) {
    client.run().then((r) => { if (r) { shown(r); freeze(); } });
  } else turn();
}
