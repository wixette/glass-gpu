// The page: its state, and what each control does (docs/ui-design.md, Part 3). The views
// draw; this decides what they show.
//
// While the GPU runs, the page asks the Worker for one frame at a time and shows each
// result. Freezing runs the frame on the screen again, recording everything; from then on
// the views read the recording, at the cycle the player is at.
import { disassemble } from "../gpu/asm.js";
import { STATE, machineState } from "../gpu/machine.js";
import { LOCALES, LOCALE_NAMES, isLocale, locale, num, setLocale, t, tn } from "../l10n/l10n.js";
import { ICONS } from "../../vendor/material-symbols/icons.js";
import { paintChip } from "./chip.js";
import { codePanel } from "./code.js";
import { paintCompare, paintTwoTimelines } from "./compare.js";
import { paintCore, registersOf, warpAt } from "./core.js";
import { SETTINGS, searchOf } from "./gpu.js";
import { PRESETS } from "../gpu/config.js";
import { LESSONS } from "../teach/lessons.js";
import { createPlayer, readLog } from "../teach/player.js";
import { frozenFrame } from "./frozen.js";
import { cardOf, listOf, wayIn } from "./lessons.js";
import { surface } from "./paint.js";
import { paintCloseup, paintFrozenTimeline, paintKey, paintLaptop, paintPicture, paintRulers, paintRunningTimeline, paintSample, rulerRoom } from "./views.js";

/** @typedef {import("../run/client.js").Client} Client */
/** @typedef {import("../run/session.js").FrameResult} FrameResult */
/** @typedef {import("./frozen.js").Frozen} Frozen */
/** @typedef {import("./frozen.js").Thread} Thread */
/** @typedef {import("./views.js").Hit} Hit */
/** @typedef {import("./views.js").Picture} Picture */

/** @typedef {"laptop" | "picture" | "chip" | "core"} Level */

/** Time between two pictures while the GPU runs, at least: about 20 a second. */
const PACE = 50;
/** Cycles per second while playing a frozen frame. */
const SPEEDS = [30, 300, 3000];
const STORE = "glass-gpu.";

/** @param {string} id */
const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
const canvas = (/** @type {string} */ id) => /** @type {HTMLCanvasElement} */ ($(id));
const phone = () => innerWidth < 600;
const below = () => innerWidth < 900 || innerHeight >= innerWidth;
const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));

/** An icon of Material Symbols, as inline SVG. @param {keyof typeof ICONS} name */
export const icon = (name) => `<svg class="icon" viewBox="0 -960 960 960" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;

/**
 * @param {object} o
 * @param {Client} o.client  with the workload open
 * @param {import("../gpu/config.js").Config} o.config
 * @param {import("./frozen.js").Described} o.workload  the one that is open, for what its memory holds
 * @param {{width: number}} o.params
 * @param {Record<string, {words: Int32Array, code: string[], plain?: {of: Int8Array, count: number, errors: string[]}}>} o.programs
 *   the workload's kernels, assembled; each instruction's line of source; and which of the kernel's sentences in plain words it belongs to (U15)
 * @param {import("./gpu.js").Choice} o.choice  the GPU
 * @param {(choice: import("./gpu.js").Choice, params: object) => Promise<{config: import("../gpu/config.js").Config, params: any}>} o.reopen  opens the workload again on another GPU
 * @param {(choice: import("./gpu.js").Choice, params: object) => Promise<{config: import("../gpu/config.js").Config, result: FrameResult & {recording: import("../gpu/trace.js").Recording}} | null>} o.record  records its first frame on another GPU, for a comparison
 * @param {string} o.version
 */
export function startPage({ client, config, workload, params, programs, choice, reopen, record, version }) {
  const W = params.width, PIXELS = W * W;
  /** The parameters the page began with: lessons use their first frame. */
  const HOME = params;
  const REGIONS = workload.regions?.(params) ?? [];
  /** A launch's name, from the region its kernel writes. @param {string} kernel */
  const stageName = (kernel) => { const r = REGIONS.find((x) => x.by === kernel); return r ? t(`region.${r.name}.stage`) : t("launch.other"); };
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
    speed: 2,
    /** @type {FrameResult | null} the last picture while running */
    shown: null,
    /** @type {Frozen | null} */
    view: null,
    cycle: 0,
    pixel: (W / 2) * W + W / 2,
    /** A thread chosen in the trail or on the timeline; null when it is the pixel's. @type {{launch: number, thread: number} | null} */
    pick: null,
    freezing: false,
    /** Until the learner selects something, the status line says why the picture stopped (U4). */
    note: false,
    /** The code panel shows the kernel in plain words (U15). */
    plain: false,
    /** The line, or sentence, marked in the code panel (U16), and in which kernel. @type {{kernel: string, row: number} | null} */
    mark: null,
    /** The close-up under the timeline is open (U11). */
    more: false,
    /** What the core view shows on a narrow stage. @type {"numbers" | "code" | "registers"} */
    pane: "numbers",
    /** The whole machine when the cycle begins and ends, for the core view. @type {{cycle: number, before: ReturnType<typeof machineState>, after: ReturnType<typeof machineState>, buffers: ArrayBuffer[]} | null} */
    machine: null,
    /** The second GPU of a comparison, on the right. @type {import("./compare.js").Side | null} */
    other: null,
  };
  const REGISTERS = Object.fromEntries(Object.entries(programs).map(([k, p]) => [k, registersOf(p.words)]));
  /** Measured, for the checks of docs/mvp-plan.md: pictures shown while running, and how long freezing took. */
  const timings = { pictures: /** @type {number[]} */ ([]), freeze: /** @type {number[]} */ ([]) };
  Object.assign(globalThis, { glassGpu: { state: S, timings } });

  // ---- running and freezing
  let turning = false;
  async function turn() {
    if (turning) return;
    turning = true;
    try {
      while (S.live) {
        const began = performance.now();
        const r = await client.run();
        if (!r || !S.live) break;
        S.shown = r;
        timings.pictures.push(performance.now());
        if (timings.pictures.length > 40) timings.pictures.shift();
        draw();
        const rest = PACE - (performance.now() - began);
        if (rest > 0) await sleep(rest);
      }
    } finally { turning = false; }
  }

  /** Freezes the picture on the screen, or a frame that is named. @param {() => void} [then] @param {number} [frame] */
  async function freeze(then, frame = S.shown?.frame) {
    if (frame === undefined || S.freezing) return;
    S.live = false; S.playing = false; S.freezing = true;
    client.stop();
    draw();
    const began = performance.now();
    const result = await client.freeze(frame);
    S.freezing = false;
    if (!result) return;
    S.shown = result;
    S.view = frozenFrame(config, result, workload, params);
    timings.freeze.push(performance.now() - began);
    S.cycle = S.view.end - 1;
    then?.();
    draw();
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

  /** Where the time ends: with the slower of two GPUs, in a comparison. */
  const end = () => Math.max(S.view?.end ?? 0, S.other?.view.end ?? 0);
  /** @param {number} c */
  const seek = (c) => { if (S.view && !player.locked) S.cycle = Math.max(0, Math.min(end() - 1, Math.round(c))); draw(); };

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

  /** A thread is chosen: in the trail, or on the chip. @param {number} launch @param {number} thread @param {boolean} [jump] */
  function choose(launch, thread, jump = true) {
    if (player.locked) return;
    const place = S.view?.recordOf(launch, thread);
    if (place && place.held === S.view?.image) return selectPixel(place.record, jump);
    S.pick = { launch, thread }; S.note = false;
    draw();
  }

  // ---- the machine, for the core view: two copies, as the cycle begins and as it ends
  let fetching = false;
  async function fetchMachine() {
    if (fetching || S.level !== "core" || !S.view || S.machine?.cycle === S.cycle) return;
    fetching = true;
    const cycle = S.cycle, spare = S.machine && S.machine.cycle !== cycle ? S.machine.buffers : [];
    try {
      const a = await client.seek(cycle, spare[0]), b = a && await client.seek(cycle + 1, spare[1]);
      if (a && b && S.view) S.machine = { cycle, before: machineState(config, a.copy), after: machineState(config, b.copy), buffers: [a.copy, b.copy] };
    } finally { fetching = false; }
    if (S.level === "core" && S.view && S.machine?.cycle !== S.cycle) fetchMachine();
    else drawView();
  }

  /** Opens the core at the selected thread's last instruction before its result is written (U8). */
  function watch() {
    const v = S.view, th = selected();
    if (!v || !th) return;
    const at = v.lastStore(th);
    S.playing = false;
    if (at >= 0) S.cycle = at;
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
    if (v) return { width: W, at: (i) => v.pixel(i, S.cycle) };
    return { width: W, at: (i) => (out ? out[i] : null) };
  }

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
    const c = canvas("view"), e = $("code"), r = codeRoom;
    if (e.hidden !== !r) e.hidden = !r;
    if (r) Object.assign(e.style, { left: `${c.offsetLeft + r.x}px`, top: `${c.offsetTop + r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
  }

  // ---- the code panel (U16)
  const code = codePanel($("code"), {
    mark: (row) => { S.mark = row < 0 || !markKernel ? null : { kernel: markKernel, row }; drawView(); },
    go: (dir) => goMarked(dir),
    show: (plain) => {
      const p = programs[markKernel]?.plain;
      // the mark goes with the switch: from a line to its sentence, from a sentence to its first line
      if (S.mark && p && plain !== S.plain) S.mark = { kernel: S.mark.kernel, row: plain ? p.of[S.mark.row] - 1 : p.of.indexOf(S.mark.row + 1) };
      S.plain = plain;
      drawView();
    },
  });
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
    const p = programs[kernel], sentences = p.plain && !p.plain.errors.length ? p.plain : null, plain = S.plain && !!sentences;
    const rowOf = (/** @type {number} */ pc) => (pc < 0 ? -1 : plain && sentences ? sentences.of[pc] - 1 : pc);
    const mark = S.mark && S.mark.kernel === kernel ? S.mark.row : -1, x = warps[sel];
    markKernel = kernel; markPlace = x.place; markLane = Math.max(0, lane);
    markWhen = mark < 0 ? { earlier: -1, later: -1, now: false } : { ...runs(v, launch, x.place, S.machine?.cycle ?? S.cycle, (pc) => rowOf(pc) === mark), now: !!x.issued && rowOf(x.pc) === mark };
    code.update({
      key: `${kernel} ${plain} ${locale()} ${config.warps}`, title: t("core.program", { name: kernel }), plain, canPlain: !!sentences,
      rows: plain && sentences ? Array.from({ length: sentences.count }, (_, n) => t(`plain.${kernel}.${n + 1}`)) : p.code,
      warps: warps.map((w) => ({ row: w.who ? rowOf(w.pc) : -1, state: w.state })), selected: sel, mark, when: markWhen,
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
    goWith(stepPlace, dir > 0 ? later : earlier);
  }

  /** Goes to a cycle and keeps a warp place selected, whichever threads are in it then. @param {number} place @param {number} to */
  function goWith(place, to) {
    const v = S.view;
    if (!v || to < 0) return;
    S.playing = false;
    S.cycle = to;
    const th = selected(), who = v.trace.warpIn(place, to), launch = v.trace.launchAt(to);
    if (who && !(th && th.launch === launch && th.thread >= who.thread && th.thread < who.thread + who.threads)) choose(launch, who.thread + Math.min(markLane, who.threads - 1), false);
    else draw();
  }

  function paintStage() {
    const s = surface(canvas("view"));
    if (!s) return;
    const { g, w, h } = s;
    if (S.other && S.view && (S.level === "picture" || S.level === "chip")) {
      paintCompare(g, w, h, [{ view: S.view, config }, S.other], {
        level: S.level, cycle: S.cycle, span: S.playing ? Math.max(1, Math.round(SPEEDS[S.speed] / 60)) : 1, stageName,
        instruction: (kernel, pc) => { const words = programs[kernel]?.words; return words && pc >= 0 && pc < words.length ? disassemble(words[pc]) ?? "" : ""; },
      });
      return;
    }
    if (S.level === "laptop") {
      hits = paintLaptop(g, w, h, picture(), { openPicture: () => go("picture"), openChip: () => go("chip") }, S.view?.shapes(S.cycle));
      return;
    }
    if (S.level === "core") {
      const v = S.view, m = S.machine;
      if (!v || !m) { s.g.textAlign = "center"; paintText(g, t("status.freezing"), w / 2, h / 2, w - 20); fetchMachine(); return; }
      if (m.cycle !== S.cycle) fetchMachine();
      const cycle = m.cycle, launch = v.trace.launchAt(cycle), kernel = v.launches[launch].kernel, p = programs[kernel], th = selected(), core = selectedCore();
      const warps = Array.from({ length: config.warps }, (_, k) => warpAt({ view: v, config, words: p.words, before: m.before, after: m.after, place: core * config.warps + k, cycle }));
      // the selected thread's warp, if it is in this core now; else the one that runs, or the first with threads
      let sel = th ? warps.findIndex((x) => x.who && x.launch === th.launch && th.thread >= x.who.thread && th.thread < x.who.thread + x.who.threads) : -1;
      const lane = sel >= 0 && th && warps[sel].who ? th.thread - (warps[sel].who?.thread ?? 0) : -1;
      if (sel < 0) sel = Math.max(0, warps.findIndex((x) => x.issued), warps.findIndex((x) => x.who));
      const pad = phone() ? 4 : 10;
      g.save(); g.translate(pad, pad);
      const drawn = paintCore(g, w - 2 * pad, h - 2 * pad, {
        config, core, warps, selected: sel, lane, kernel, code: p.code.map((text, pc) => ({ text, pc })), registers: REGISTERS[kernel], pane: S.pane,
        pickLane: (place, l) => { const x = warps[place % config.warps]; if (x.who && l < x.who.threads) choose(x.launch, x.who.thread + l, false); },
      });
      hits = drawn.hits.map((hit) => ({ ...hit, x: hit.x + pad, y: hit.y + pad }));
      const at = (/** @type {import("./core.js").Room} */ r) => r && { ...r, x: r.x + pad, y: r.y + pad };
      codeRoom = at(drawn.code);
      stepPlace = warps[sel].place;
      // its instructions before and after this cycle (U18)
      const { earlier, later } = runs(v, launch, stepPlace, cycle, () => true);
      $("coreName").textContent = t("chip.core", { n: core + 1 });
      $("stepsWarp").textContent = t("core.warp", { n: sel + 1 });
      $("prev").toggleAttribute("disabled", earlier < 0);
      $("next").toggleAttribute("disabled", later < 0);
      if (drawn.code) updateCode(v, launch, kernel, warps, sel, lane);
      g.restore();
      return;
    }
    if (S.level === "chip") {
      const v = S.view;
      if (!v) { s.g.textAlign = "center"; paintText(g, t("status.freezing"), w / 2, h / 2, w - 20); return; }
      const pad = phone() ? 6 : 14, launch = v.trace.launchAt(S.cycle), kernel = v.launches[launch].kernel, words = programs[kernel]?.words;
      const span = S.playing ? Math.max(1, SPEEDS[S.speed] / 60) : 1;
      g.save(); g.translate(pad, pad);
      hits = paintChip(g, w - 2 * pad, h - 2 * pad, v.chipAt(S.cycle, Math.round(span)), {
        config, stage: stageName(kernel), selected: selected(), core: selectedCore(), done: S.cycle >= v.end,
        instruction: (pc) => (words && pc >= 0 && pc < words.length ? disassemble(words[pc]) ?? "" : ""),
        pickCore: (k) => (k === selectedCore() ? go("core") : pickCore(k)), pickLane: (place, lane) => { const who = v.chipAt(S.cycle).places[place].who; if (who && lane < who.threads) choose(launch, who.thread + lane, false); },
      }).map((hit) => ({ ...hit, x: hit.x + pad, y: hit.y + pad }));
      g.restore();
      return;
    }
    const ruler = rulerRoom(phone()), size = Math.min(w - ruler.left - 12, h - ruler.top - (phone() ? 28 : 40)), x = (w - size + ruler.left - 6) / 2, y = ruler.top + (phone() ? 1 : 4);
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
    paintPicture(g, x, y, size, picture(), sel, v?.shapes(S.cycle));
    paintRulers(g, x, y, size, W, v ? S.pixel : -1, phone());
    const caption = S.view ? t("picture.done", { done: S.view.done(S.cycle), all: PIXELS }) : t("picture.running");
    s.g.textAlign = "center";
    paintText(g, caption, w / 2, y + size + (phone() ? 14 : 18), w - 20);
    hits.push({ x, y, w: size, h: size, act: (px, py) => selectPixel(Math.min(W - 1, Math.floor((py / size) * W)) * W + Math.min(W - 1, Math.floor((px / size) * W))) });
  }

  /** @param {CanvasRenderingContext2D} g @param {string} s @param {number} x @param {number} y @param {number} max */
  function paintText(g, s, x, y, max) {
    g.font = '13px "Roboto Flex", system-ui, sans-serif';
    g.fillStyle = "#a8a8a8";
    g.textAlign = "center";
    let out = s;
    while (out.length > 1 && g.measureText(out).width > max) out = out.slice(0, -2) + "…";
    g.fillText(out, x, y);
  }

  /** A comparison's timelines begin after their names, and have a scale of their own. @type {{x0: number, full: number} | null} */ let span = null;
  function drawTimeline() {
    const s = surface(canvas("timeline"));
    if (!s) return;
    stageLabels = [];
    span = null;
    if (S.view && S.other) span = paintTwoTimelines(s.g, s.w, s.h, [{ view: S.view, config }, S.other], S.cycle, { secret: player.secret, marks: player.step?.marks, guess: player.entry.guess });
    else if (S.view) stageLabels = paintFrozenTimeline(s.g, s.w, s.h, S.view, config.cores, S.cycle, selected(), S.view.launches.map((l) => stageName(l.kernel)));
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
    const th = selected(), core = selectedCore(), who = th && S.view.trace.warpIn(th.core * config.warps + th.warp, S.cycle);
    // the selected thread's warp, while it is in its place
    const here = th && who && S.view.trace.launchAt(S.cycle) === th.launch && th.thread >= who.thread && th.thread < who.thread + who.threads;
    closeupAt = paintCloseup(s.g, s.w, s.h, S.view, config, core, S.cycle, here ? th.warp : -1);
  }

  function drawThumb() {
    const s = surface(canvas("thumb"));
    if (!s) return;
    const size = Math.min(s.w, s.h) - (phone() ? 2 : 8), v = S.view;
    /** @type {Parameters<typeof paintPicture>[5]} */ const sel = {};
    // inside the chip, the small picture says which pixels the selected core makes, and where the selected one is
    if (v && !S.other && (S.level === "chip" || S.level === "core")) {
      const cores = v.coresOf(), core = selectedCore();
      sel.dim = (i) => cores[i] !== core;
      if (!S.pick) sel.pixel = S.pixel;
    }
    paintPicture(s.g, (s.w - size) / 2, (s.h - size) / 2, size, picture(), sel);
  }

  /** The way back from the picture, newest first: for the cube, the pixel, its triangle, that triangle's corners (U8). */
  function drawTrail() {
    const box = $("trail");
    box.hidden = S.level !== "picture" || !!S.other;
    if (box.hidden) return;
    if (!S.view?.image) { box.innerHTML = `<p class="small">${t(S.freezing ? "status.freezing" : "trail.live")}</p>`; return; }
    const { steps, none } = S.view.trail(S.view.image.region.name, S.pixel), sel = selected();
    /** @param {Thread} th @param {string} title @param {string} [short] */
    const step = (th, title, short = title) => `<button data-launch="${th.launch}" data-thread="${th.thread}" class="${sel && sel.launch === th.launch && sel.thread === th.thread ? "sel" : ""}" aria-label="${title}: ${t("trail.thread", { n: th.thread })}, ${t("trail.where", { core: th.core + 1, cycle: th.made })}"><b>${phone() ? short : title}</b><span>${t("trail.thread", { n: th.thread })}</span><span>${t("trail.where", { core: th.core + 1, cycle: th.made })}</span></button>`;
    const items = steps.map(({ held, records, threads }) => {
      const name = held.region.name;
      // a record of an image is named by its place in it; a phone has that in the status line
      if (held.region.kind === "image") {
        const { width } = held.region, r = records[0], short = t(`region.${name}.trail`);
        return `<li>${step(threads[0], t(`region.${name}.at`, { x: r % width, y: Math.floor(r / width) }), short)}</li>`;
      }
      if (threads.length === 1) return `<li>${step(threads[0], t(`region.${name}.trail`))}</li>`;
      return `<li class="three">${phone() ? `<em>${t(`region.${name}.group`)}</em>` : ""}${threads.map((th, i) => step(th, t(`region.${name}.trail`, { n: i + 1 }), String(i + 1))).join("")}</li>`;
    });
    if (none) items.push(`<li><p>${t(`region.${none}.none`)}</p></li>`);
    box.innerHTML = `<h3>${t("trail.title")}</h3><ol>${items.join("")}</ol><button class="watch">${t("trail.watch")}</button>`;
  }

  /** A button whose label changes keeps the room of its longest label, so its neighbours stay put. @param {string} id @param {[keyof typeof ICONS, string][]} labels @param {number} k */
  function label(id, labels, k) {
    const b = $(id);
    b.setAttribute("aria-label", labels[k][1]);
    const html = labels.map(([i, s], n) => `<span style="visibility:${n === k ? "visible" : "hidden"}" aria-hidden="${n !== k}">${icon(i)}<span class="txt">${s}</span></span>`).join("");
    if (b.dataset.html !== html) { b.innerHTML = html; b.dataset.html = html; }
  }

  let viewTip = "";
  function drawControls() {
    const frozen = !!S.view && !S.freezing, step = player.step, use = step && !player.done && !player.locked && !player.away ? step.use : undefined;
    document.body.classList.toggle("atpicture", S.level === "picture" && !S.other);
    // a narrow core view shows its numbers, its code or (on a phone) its registers in turn
    const narrowCore = S.level === "core" && !!S.view && canvas("view").clientWidth < 760;
    $("corebar").hidden = S.level !== "core" || !S.view;
    $("panes").hidden = !narrowCore;
    if (!phone() && S.pane === "registers") S.pane = "numbers";
    for (const b of $("panes").querySelectorAll("button")) {
      b.setAttribute("aria-pressed", String(b.dataset.v === S.pane));
      /** @type {HTMLElement} */ (b).hidden = b.dataset.v === "registers" && !phone();
    }
    document.body.classList.toggle("tall", S.tall);
    // the stage's name says what its keys do here (U17)
    const tip = t(S.other ? "stage.compare" : `stage.${S.level}`);
    if (tip !== viewTip) { viewTip = tip; canvas("view").setAttribute("aria-label", tip); canvas("view").title = tip; }
    for (const b of $("levels").querySelectorAll("button")) {
      const v = /** @type {Level} */ (b.dataset.v), later = !!step?.knows && !step.knows.includes(v), not = !!S.other && v !== "picture" && v !== "chip";
      b.classList.toggle("on", v === S.level);
      b.classList.toggle("asked", use === v);
      b.disabled = later || not;
      b.title = later ? t("lesson.levelLater") : not ? t("compare.notHere") : "";
    }
    $("tabs").querySelector("[data-v=lessons]")?.classList.toggle("busy", !!step && S.tab !== "lessons");
    for (const id of ["freeze", "play", "next", "timeline"]) $(id).classList.toggle("asked", use === id);
    // amber is for the next thing to press (U19): in a lesson, the step or its card says what that is
    $("freeze").classList.toggle("go", !step);
    // what runs, and on which GPU, belongs to the lesson (U12)
    $("setup").toggleAttribute("disabled", !!step);
    $("setup").title = step ? t("lesson.gpuFixed") : t("setup.title");
    for (const b of $("tabs").querySelectorAll("button")) { const on = b.dataset.v === S.tab; b.classList.toggle("on", on); b.setAttribute("aria-selected", String(on)); }
    label("freeze", [["ac_unit", t("player.freeze")], ["fast_forward", t("player.full")]], S.live ? 0 : 1);
    label("play", [["play_arrow-fill", t("player.play")], ["pause-fill", t("player.pause")]], S.playing ? 1 : 0);
    $("freeze").toggleAttribute("disabled", S.freezing || !S.shown || !!S.other || player.locked);
    $("freeze").title = S.other ? t("compare.notHere") : player.locked ? t("lesson.guessFirst") : "";
    label("more", [["keyboard_arrow_up", t("player.more")], ["keyboard_arrow_down", t("player.less")]], S.more ? 1 : 0);
    $("more").setAttribute("aria-expanded", String(S.more && frozen));
    for (const id of ["play", "back", "step", "speed", "more"]) {
      const not = id === "more" && !!S.other;
      $(id).toggleAttribute("disabled", !frozen || player.locked || not);
      $(id).title = !frozen ? t("player.freezeFirst") : player.locked ? t("lesson.guessFirst") : not ? t("compare.notHere") : "";
    }
    /** @type {HTMLSelectElement} */ ($("speed")).value = String(S.speed);
    // how long the slower GPU takes is what the learner guesses
    $("clock").textContent = S.view && player.secret ? (phone() ? num(S.cycle) : t("clock.secret", { cycle: S.cycle })) : S.view
      ? (phone() ? num(S.cycle) : t(canvas("timeline").clientWidth < 760 ? "clock.frozenShort" : "clock.frozen", { cycle: S.cycle, end: end() - 1 }))
      : S.shown ? (phone() ? num(S.shown.cycles) : t(canvas("timeline").clientWidth < 760 ? "clock.liveShort" : "clock.live", { cycles: S.shown.cycles })) : "";
    const th = selected();
    if (S.freezing) $("status").textContent = t("status.freezing");
    else if (player.ready && player.locked) $("status").textContent = t("status.guess");
    else if (S.other) $("status").textContent = t("status.compare");
    else if (S.note && S.view) $("status").textContent = t(phone() ? "status.frozeToLookShort" : "status.frozeToLook");
    else if (!S.view || !th) $("status").textContent = t("status.running");
    else {
      const place = S.view.recordOf(th.launch, th.thread), region = place?.held.region;
      const r = place?.record ?? th.thread, width = region?.kind === "image" ? region.width : 1;
      const name = region ? t(`region.${region.name}.name`, { n: r + 1, x: r % width, y: Math.floor(r / width) }) : t("trail.thread", { n: th.thread });
      const where = { name, thread: th.thread, core: th.core + 1, warp: th.warp + 1, lane: th.lane + 1, cycle: th.made };
      $("status").textContent = t(phone() ? "status.threadShort" : th.made <= S.cycle ? "status.thread" : "status.threadLater", where);
    }
    $("status").setAttribute("aria-live", S.live ? "off" : "polite");
  }

  function draw() {
    const had = document.activeElement;
    // the step is done: the time stops, so that the stage shows what the card says
    if (player.update()) S.playing = false;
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
  const TICK = icon("check");
  const WORDS = ["thread", "warp", "lane", "core", "cycle", "kernel", "stage", "register", "channel"];
  const KEYS = ["laptop", "picture", "chip", "core", "code", "timeline", "closeup", "menu"];
  const SAMPLES = [["thread", "sample.thread"], ["warp", "sample.warp"], [String(STATE.issued), "sample.issued"], [String(STATE.result), "sample.result"], [String(STATE.memory), "sample.memory"], [String(STATE.ready), "sample.ready"], [String(STATE.full), "sample.full"], ["selected", "sample.selected"], ["now", "sample.now"], ["shapes", "sample.shapes"]];
  function drawDock() {
    const sheet = $("sheet");
    if (S.tab === "start") {
      sheet.innerHTML = `<h2>${t("start.title")}</h2><p>${t("start.text", { pixels: PIXELS })}</p>${wayIn(LESSONS, player)}<h3>${t("start.try")}</h3><ol class="steps"><li>${t("start.step1", { cores: config.cores })}</li><li>${t("start.step2")}</li><li>${t("start.step3")}</li><li>${t("start.step4")}</li></ol><p class="small">${t("start.preview")}</p>`;
    } else if (S.tab === "lessons") {
      cardHtml = "";
      if (player.step) { drawCard(); return; }
      sheet.innerHTML = listOf(LESSONS, player, TICK);
    } else {
      sheet.innerHTML = `<h2>${t("refs.words")}</h2><dl>${WORDS.map((w) => `<dt>${t(`word.${w}`)}</dt><dd>${t(`word.${w}.text`, { lanes: config.lanes })}</dd>`).join("")}</dl><h2 class="gap">${t("refs.simpler")}</h2><h3>${t("simpler.order")}</h3><p>${t("simpler.order.here")}</p><p>${t("simpler.order.real")}</p><h3>${t("simpler.raster")}</h3><p>${t("simpler.raster.here")}</p><p>${t("simpler.raster.real")}</p><h3>${t("simpler.memory")}</h3><p>${t("simpler.memory.here", { latency: config.latency })}</p><p>${t("simpler.memory.real")}</p><h2 class="gap">${t("refs.colors")}</h2><div class="samples">${SAMPLES.map(([s, k]) => `<canvas data-s="${s}" aria-hidden="true"></canvas><p>${t(k)}</p>`).join("")}</div><h2 class="gap">${t("refs.keys")}</h2><p class="small">${t("refs.keysText")}</p><dl>${KEYS.map((k) => `<dt>${t(`keys.${k}`)}</dt><dd>${t(`keys.${k}.text`)}</dd>`).join("")}</dl>`;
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
    get view() { return S.view; }, get config() { return config; }, get other() { return S.other; },
    thread: selected, core: selectedCore, go, freeze: () => { freeze(); }, pickCore,
    seek: (c) => { S.playing = false; seek(c); },
    play: () => { if (!S.playing) play(); },
    selectPixel: (i) => selectPixel(i), choose: (launch, thread) => choose(launch, thread),
  };
  const player = createPlayer(LESSONS, scene, log, () => { try { localStorage.setItem(STORE + "lessons", JSON.stringify(log)); } catch { /* not kept */ } });

  /** The card as it is drawn, so that it changes only when it says something else. */
  let cardHtml = "";
  function drawCard() {
    if (!player.ready) return;
    const sheet = $("sheet"), html = cardOf(LESSONS, player, TICK);
    if (html !== cardHtml) {
      const first = !cardHtml;
      const had = /** @type {HTMLElement | null} */ (document.activeElement), act = had && sheet.contains(had) ? had.dataset.do ?? "" : null;
      sheet.innerHTML = cardHtml = html;
      if (!first) sheet.querySelector(".turn")?.scrollIntoView({ block: "nearest" });
      // the button that had the focus may be gone: then the next thing to press takes it
      if (act !== null) /** @type {HTMLElement | null} */ (sheet.querySelector(`[data-do="${act}"]:enabled`) ?? (player.done ? sheet.querySelector('[data-do="next"]:enabled') : null) ?? sheet.querySelector(".turn button") ?? sheet.querySelector("h2"))?.focus({ preventScroll: true });
    }
  }

  const STANDARD = /** @type {import("./gpu.js").Choice} */ ({ preset: "standard", changes: {} });
  /** Is this GPU the one that runs? @param {import("./gpu.js").Choice} c */
  const runsOn = (c) => searchOf("", c) === searchOf("", choice);
  let opening = false;

  /** Opens a step, and brings the stage to where it begins. @param {number} lesson @param {number} n */
  async function openStep(lesson, n) {
    if (opening || S.freezing) return;
    opening = true;
    try {
      const step = LESSONS[lesson].steps[n], gpu = step.gpu ?? STANDARD;
      player.open(lesson, n);
      S.tab = "lessons"; S.tall = false; S.playing = false; S.note = false; S.pick = null;
      if (step.live) {
        if (!runsOn(gpu)) { await openOn(gpu, HOME); S.freezing = false; }
        S.level = step.level;
        if (!S.live) fullSpeed();
      } else {
        if (!(step.keep && S.view && !S.other && runsOn(gpu))) {
          const same = S.view && runsOn(gpu) && params === HOME && S.shown?.frame === 0;
          if (!same) {
            if (!(runsOn(gpu) && params === HOME)) { await openOn(gpu, HOME); S.freezing = false; }
            await freeze(undefined, 0);
          }
        }
        const old = S.other;
        S.other = null;
        if (step.other) S.other = await otherGpu(step.other, old);
        if (!S.view) return;
        S.level = step.level; S.pane = "numbers"; S.pick = null;
        if (step.pixel !== undefined || !step.keep) S.pixel = step.pixel ?? (W / 2) * W + W / 2;
        S.cycle = step.at?.(scene) ?? end() - 1;
      }
      if (step.speed) S.speed = SPEEDS.indexOf(step.speed);
      player.begin();
      cardHtml = "";
      draw();
      $("sheet").scrollTop = 0;
      $("sheet").querySelector("h2")?.focus({ preventScroll: true });
    } finally { opening = false; }
  }

  /** The second GPU of a comparison, recorded once for each step. @param {import("./gpu.js").Choice} c @param {import("./compare.js").Side | null} old @returns {Promise<import("./compare.js").Side | null>} */
  async function otherGpu(c, old) {
    if (old && searchOf("", c) === otherKey) return old;
    S.freezing = true;
    draw();
    const r = await record(c, HOME);
    S.freezing = false;
    otherKey = searchOf("", c);
    return r && { config: r.config, view: frozenFrame(r.config, r.result, workload, HOME) };
  }
  let otherKey = "";

  /** Leaves the lesson: the stage stays as it is, but a comparison is over. @param {typeof S.tab} tab */
  function leave(tab) {
    player.leave();
    S.tab = tab; S.playing = false;
    if (S.other) { S.other = null; S.cycle = Math.min(S.cycle, (S.view?.end ?? 1) - 1); }
    drawDock();
    draw();
  }

  $("sheet").addEventListener("click", (e) => {
    const b = /** @type {HTMLElement} */ (e.target).closest("button[data-do]");
    if (!(b instanceof HTMLButtonElement) || b.disabled || opening) return;
    const { at } = player, n = Number(b.dataset.n);
    switch (b.dataset.do) {
      // a lesson begins at its first step, wherever it is opened from; going on is Get started's button
      case "lesson": openStep(n, 0); break;
      case "resume": { const to = player.resume(); if (to) openStep(to.lesson, to.step); break; }
      case "leave": leave("start"); break;
      case "list": leave("lessons"); break;
      case "back": if (at && at.step) openStep(at.lesson, at.step - 1); break;
      case "next": if (at) openStep(at.lesson, at.step + 1); break;
      case "nextLesson": if (at) openStep(at.lesson + 1, 0); break;
      case "again": if (at) { player.forget(); openStep(at.lesson, at.step); } break;
      case "guess": player.guess(n); draw(); break;
      case "show": player.solve(); draw(); break;
    }
  });

  // ---- texts that are in the page itself
  function texts() {
    document.documentElement.lang = locale() === "long" ? "en" : locale();
    for (const e of document.querySelectorAll("[data-l10n]")) e.textContent = t(/** @type {HTMLElement} */ (e).dataset.l10n ?? "");
    for (const e of document.querySelectorAll("[data-l10n-tip]")) { const s = t(/** @type {HTMLElement} */ (e).dataset.l10nTip ?? ""); e.setAttribute("title", s); e.setAttribute("aria-label", s); }
    for (const e of document.querySelectorAll("[data-l10n-label]")) e.setAttribute("aria-label", t(/** @type {HTMLElement} */ (e).dataset.l10nLabel ?? ""));
    viewTip = "";
    for (const e of document.querySelectorAll("[data-l10n-title]")) e.setAttribute("title", t(/** @type {HTMLElement} */ (e).dataset.l10nTitle ?? ""));
    for (const e of document.querySelectorAll("[data-icon]")) e.innerHTML = icon(/** @type {keyof typeof ICONS} */ (/** @type {HTMLElement} */ (e).dataset.icon));
    $("setup").textContent = t(Object.keys(choice.changes).length ? "setup.whatChanged" : "setup.what", { gpu: t(`gpu.${choice.preset}`) });
    /** @type {HTMLSelectElement} */ ($("speed")).innerHTML = SPEEDS.map((v, i) => `<option value="${i}" ${i === S.speed ? "selected" : ""}>${t("player.speedOption", { n: v })}</option>`).join("");
    $("legend").innerHTML = [[STATE.issued, "state.issued"], [STATE.result, "state.result"], [STATE.memory, "state.memory"], [STATE.ready, "state.ready"], [STATE.full, "state.full"], [STATE.empty, "state.empty"]].map(([s, k]) => `<span><canvas data-key="${s}" aria-hidden="true"></canvas>${t(String(k))}</span>`).join("");
    for (const c of $("legend").querySelectorAll("canvas")) paintKey(/** @type {HTMLCanvasElement} */ (c), Number(/** @type {HTMLElement} */ (c).dataset.key));
    $("languages").innerHTML = LOCALES.map((l) => `<button role="menuitemradio" aria-checked="${l === locale()}" data-lang="${l}">${LOCALE_NAMES[l]}</button>`).join("");
    drawDock();
    draw();
  }

  // ---- moving between levels, tabs and menus
  /** @param {Level} level */
  function go(level) {
    S.level = level;
    if (phone()) S.tall = false;
    // going into the chip freezes the picture: inside, a cycle at a time is all there is to see (U4)
    if ((level === "chip" || level === "core") && S.live) { S.note = true; freeze(); }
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
  $("setup").onclick = setup;
  $("panes").addEventListener("click", (e) => {
    const b = /** @type {HTMLElement} */ (e.target).closest("button");
    if (b) { S.pane = /** @type {typeof S.pane} */ (b.dataset.v); draw(); }
  });
  $("freeze").onclick = () => (S.live ? freeze() : fullSpeed());
  $("prev").onclick = () => goInstruction(-1);
  $("next").onclick = () => goInstruction(1);
  $("more").onclick = () => { S.more = !S.more; draw(); };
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
  $("back").onclick = () => { S.playing = false; seek(S.cycle - 1); };
  $("step").onclick = () => { S.playing = false; seek(S.cycle + 1); };
  $("speed").onchange = () => { S.speed = Number(/** @type {HTMLSelectElement} */ ($("speed")).value); };
  $("trail").addEventListener("click", (e) => {
    if (/** @type {HTMLElement} */ (e.target).closest(".watch")) { watch(); return; }
    const b = /** @type {HTMLElement} */ (e.target).closest("button[data-launch]");
    if (b instanceof HTMLElement) choose(Number(b.dataset.launch), Number(b.dataset.thread));
  });

  // playing a frozen frame: so many cycles a second, until its end
  let before = 0, carry = 0;
  /** @param {number} now */
  function tick(now) {
    if (!S.playing || !S.view) return;
    carry += ((now - before) / 1000) * SPEEDS[S.speed];
    before = now;
    const d = Math.floor(carry);
    carry -= d;
    if (d) seek(S.cycle + d);
    if (S.cycle >= end() - 1) { S.playing = false; draw(); return; }
    if (!S.playing) return;
    requestAnimationFrame(tick);
  }
  $("play").onclick = play;
  function play() {
    if (!S.view || player.locked) return;
    S.playing = !S.playing;
    if (S.playing) {
      if (S.cycle >= end() - 1) S.cycle = 0;
      before = performance.now(); carry = 0;
      requestAnimationFrame(tick);
    }
    draw();
  }

  // the stage: what is drawn there can be selected
  canvas("view").addEventListener("click", (e) => {
    const b = canvas("view").getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    const hit = hits.findLast((h) => x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h);
    hit?.act(x - hit.x, y - hit.y);
  });
  canvas("view").addEventListener("keydown", (e) => {
    if (S.other) return;
    if (S.level === "laptop") { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go("picture"); } return; }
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
    const move = /** @type {Record<string, number>} */ ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -W, ArrowDown: W })[e.key];
    if (move === undefined) return;
    e.preventDefault();
    const x = S.pixel % W;
    if ((move === -1 && x === 0) || (move === 1 && x === W - 1)) return;
    selectPixel(S.pixel + move);
  });

  // the timeline: drag along it to move in time
  {
    const c = canvas("timeline");
    const at = (/** @type {PointerEvent} */ e) => {
      if (!S.view) return;
      const x = e.clientX - c.getBoundingClientRect().left, { x0, full } = span ?? { x0: 0, full: S.view.end };
      S.playing = false;
      seek((Math.max(0, x - x0) / (c.clientWidth - x0)) * full);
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

  // the menu: language and About
  const menu = $("menu");
  const openMenu = (/** @type {boolean} */ on) => { S.menu = on; menu.hidden = !on; $("menuButton").setAttribute("aria-expanded", String(on)); if (on) /** @type {HTMLElement | null} */ (menu.querySelector("button"))?.focus(); };
  $("menuButton").onclick = (e) => { e.stopPropagation(); openMenu(!S.menu); };
  document.addEventListener("click", (e) => { if (S.menu && !menu.contains(/** @type {Node} */ (e.target))) openMenu(false); });
  menu.addEventListener("keydown", (e) => {
    const items = [...menu.querySelectorAll("button")], i = items.indexOf(/** @type {HTMLButtonElement} */ (document.activeElement));
    if (e.key === "Escape") { openMenu(false); $("menuButton").focus(); }
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); items[(i + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length].focus(); }
  });
  menu.addEventListener("click", (e) => {
    const b = /** @type {HTMLElement} */ (e.target).closest("button");
    if (!b) return;
    openMenu(false);
    if (b.dataset.lang && isLocale(b.dataset.lang)) {
      setLocale(b.dataset.lang);
      try { localStorage.setItem(STORE + "language", b.dataset.lang); } catch { /* not kept */ }
      texts();
    } else if (b.id === "aboutButton") about();
  });

  // ---- what runs, and on which GPU (U14)
  function setup() {
    const d = /** @type {HTMLDialogElement} */ ($("gpuDialog"));
    const radio = (/** @type {string} */ name, /** @type {string} */ value, /** @type {string} */ title, /** @type {string} */ small, /** @type {boolean} */ on, /** @type {boolean} */ off) =>
      `<label class="choice"><input type="radio" name="${name}" value="${value}" ${on ? "checked" : ""} ${off ? "disabled" : ""}><span>${title}</span><span class="small">${small}</span></label>`;
    const gpus = /** @type {(keyof typeof PRESETS)[]} */ (Object.keys(PRESETS)).map((k) => { const c = PRESETS[k]; return radio("gpu", k, t(`gpu.${k}`), tn("setup.gpuText", c.warps, { cores: c.cores, lanes: c.lanes, channels: c.channels }), k === choice.preset, false); }).join("");
    const settings = SETTINGS.map((s) => `<label class="setting"><span>${t(`setting.${s.knob}`)}</span><select name="${s.knob}"></select></label>`).join("");
    d.innerHTML = `<form method="dialog"><h2 id="gpuTitle">${t("setup.title")}</h2><fieldset><legend>${t("setup.runs")}</legend>${radio("runs", "cube", t("setup.cube"), t("setup.cubeText", { pixels: PIXELS }), true, false)}${radio("runs", "mlp", t("setup.mlp"), t("setup.mlpText"), false, true)}</fieldset><fieldset><legend>${t("setup.gpu")}</legend>${gpus}</fieldset><fieldset><legend>${t("setup.settings")}</legend><p class="small">${t("setup.settingsText")}</p>${settings}</fieldset><div class="buttons"><button value="cancel" formnovalidate>${t("setup.cancel")}</button><button class="go" value="done">${t("setup.done")}</button></div></form>`;
    const form = /** @type {HTMLFormElement} */ (d.querySelector("form"));
    /** The settings' lists, each with the chosen preset's own value marked. @param {boolean} keep  the values chosen so far */
    const fill = (keep) => {
      const preset = /** @type {keyof typeof PRESETS} */ (/** @type {HTMLInputElement} */ (form.querySelector("[name=gpu]:checked")).value);
      for (const s of SETTINGS) {
        const sel = /** @type {HTMLSelectElement} */ (form.querySelector(`[name=${s.knob}]`)), own = PRESETS[preset][s.knob];
        const was = keep ? Number(sel.value || (choice.changes[s.knob] ?? PRESETS[choice.preset][s.knob])) : own;
        const values = [...new Set([...s.values, own])].sort((a, b) => a - b);
        sel.innerHTML = values.map((v) => `<option value="${v}" ${v === was ? "selected" : ""}>${v === own ? t("setup.asChosen", { n: v, gpu: t(`gpu.${preset}`) }) : num(v)}</option>`).join("");
      }
    };
    fill(true);
    form.addEventListener("change", (e) => { if (/** @type {HTMLInputElement} */ (e.target).name === "gpu") fill(false); });
    d.onclose = () => {
      if (d.returnValue !== "done") return;
      const preset = /** @type {keyof typeof PRESETS} */ (/** @type {HTMLInputElement} */ (form.querySelector("[name=gpu]:checked")).value);
      /** @type {import("./gpu.js").Choice} */ const next = { preset, changes: {} };
      for (const s of SETTINGS) {
        const v = Number(/** @type {HTMLSelectElement} */ (form.querySelector(`[name=${s.knob}]`)).value);
        if (v !== PRESETS[preset][s.knob]) next.changes[s.knob] = v;
      }
      if (searchOf("", next) !== searchOf("", choice)) changeGpu(next);
    };
    d.returnValue = "";
    d.showModal();
  }

  /**
   * Opens the same picture on another GPU. If it was frozen, it is frozen again at the same
   * cycle, or the new end if that comes first, so the two can be compared by eye.
   * @param {import("./gpu.js").Choice} next
   */
  async function changeGpu(next) {
    const frozen = !S.live, frame = S.shown?.frame ?? 0, cycle = S.cycle;
    await openOn(next, workload.from ? workload.from(frame, params) : params);
    const r = await client.run();
    S.freezing = false;
    if (r) S.shown = r;
    if (frozen) await freeze(() => { if (S.view) S.cycle = Math.min(cycle, S.view.end - 1); });
    else { S.live = true; turn(); }
  }

  /** Stops everything, and opens the workload on a GPU. Its first frame comes next: until then, `freezing` keeps the controls still. @param {import("./gpu.js").Choice} next @param {any} p */
  async function openOn(next, p) {
    S.live = false; S.playing = false; S.view = null; S.machine = null; S.pick = null; S.other = null; S.freezing = true; S.note = false;
    client.stop();
    $("status").textContent = t("status.changing");
    const opened = await reopen(next, p);
    config = opened.config; params = p === HOME ? HOME : opened.params; choice = next;
    history.replaceState(null, "", searchOf(location.search, next) || location.pathname);
    texts();
  }

  function about() {
    const d = /** @type {HTMLDialogElement} */ ($("about"));
    d.innerHTML = `<form method="dialog"><h2 id="aboutTitle">${t("about.title")}</h2><p class="small">${t("about.version", { version })}</p><p>${t("about.text")}</p><p>${t("about.preview")}</p><p><a href="https://github.com/wixette/glass-gpu" target="_blank" rel="noopener">${t("about.source")} ${icon("open_in_new")}</a></p><p class="small">${t("about.licenses")}</p><button class="go">${t("about.close")}</button></form>`;
    d.showModal();
  }

  // the dock's one edge: drag it to share out the room; under the stage, a tap opens it fully
  {
    const e = $("edge"), root = document.documentElement.style;
    /** @type {{x: number, y: number, w: number, h: number, moved: boolean} | null} */ let from = null;
    const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v));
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
    e.onpointerup = () => { if (from && !from.moved && below()) { S.tall = !S.tall; draw(); } from = null; };
    e.onkeydown = (k) => {
      const step = { ArrowLeft: 16, ArrowRight: -16, ArrowUp: 16, ArrowDown: -16 }[k.key];
      if (step === undefined) return;
      k.preventDefault();
      const d = /** @type {HTMLElement} */ (document.querySelector(".dock"));
      if (below()) root.setProperty("--dock-h", clamp(d.offsetHeight + step, 120, innerHeight - 380) + "px");
      else root.setProperty("--dock-w", clamp(d.offsetWidth + step, 280, innerWidth - 640) + "px");
    };
  }

  new ResizeObserver(() => draw()).observe($("stage"));

  // ---- start: the GPU runs, unless the reader's system asks for less motion
  try { const l = localStorage.getItem(STORE + "language"); if (l && isLocale(l)) setLocale(l); } catch { /* none kept */ }
  const q = new URLSearchParams(location.search).get("lang");
  if (q && isLocale(q)) setLocale(q);
  texts();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    client.run().then((r) => { if (r) { S.shown = r; freeze(); } });
  } else turn();
}
