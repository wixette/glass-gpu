// The lessons on the page (U12): opening a step, comparing two GPUs, and leaving again. js/teach has
// the steps, and what counts as done.
import { disassemble } from "../../gpu/asm.js";
import { BUDGET, RUNS, builtOf, costOf, searchOf } from "../../run/gpu.js";
import { LESSONS, START_PARTS } from "../../teach/lessons.js";
import { createPlayer, readLog } from "../../teach/player.js";
import { frozenFrame } from "../frozen.js";
import { PARTS } from "../lessons.js";
import { $, STILL, sleep } from "./dom.js";
import { LOW, PACE, SPEEDS, STORE, keyOf } from "./state.js";

/** @typedef {import("./state.js").Page} Page */

/**
 * @param {Page} page
 * @returns {Pick<Page, "player" | "waits" | "runsOn" | "openStep" | "putBack">}
 */
export function lessonPart(page) {
  const { S, programs, MIDDLE, record } = page;

  /** @type {import("../../teach/player.js").Log} */ let log = readLog(null);
  try { log = readLog(localStorage.getItem(STORE + "lessons")); } catch { /* none kept */ }
  /** What the lessons see of the page, and can do on it. @type {import("../../teach/lessons.js").Scene} */
  const scene = {
    get level() { return S.level; }, get live() { return S.live; }, get cycle() { return S.cycle; }, get pixel() { return S.pixel; }, get pick() { return S.pick; },
    get view() { return S.view; }, get config() { return page.config; }, get other() { return S.other; }, get learned() { return S.learned; }, get hand() { return S.hand; },
    get program() { return page.inLesson(); },
    get output() { return S.freezing || page.opening || S.shown?.failure ? null : S.shown?.output ?? null; },
    write: (make) => { page.rewrite(make, { run: true, show: true }); },
    code: (kernel, pc) => { const words = programs[kernel]?.words; return words && pc >= 0 && pc < words.length ? disassemble(words[pc]) ?? "" : ""; },
    // on the way it is on, but further along: the same network, after so many steps
    run: async (trained) => {
      if (page.opening || S.freezing) return;
      await page.openOn(page.choice, { trained }, { key: `${keyOf(page.choice)} from ${trained}`, free: true, base: trained });
      S.freezing = false;
      page.fullSpeed();
    },
    thread: page.selected, core: page.selectedCore, go: page.go, freeze: () => { page.freeze(); }, pickCore: page.pickCore,
    seek: (c) => { S.playing = false; page.seek(c); },
    play: () => { if (!S.playing) page.play(); },
    turn: page.set, build: (parts) => { S.parts = parts; build(); },
    selectPixel: (i) => page.selectPixel(i), choose: (launch, thread, jump) => page.choose(launch, thread, jump),
  };
  const player = createPlayer(LESSONS, scene, log, () => { try { localStorage.setItem(STORE + "lessons", JSON.stringify(log)); } catch { /* not kept */ } });

  /** The learner's own GPU draws the picture, beside the one that is open (U36). */
  async function build() {
    if (page.opening || S.freezing || !S.view || costOf(S.parts) > BUDGET) return;
    page.opening = true;
    try {
      S.playing = false;
      const side = await otherGpu(builtOf(S.parts), {}, S.other);
      if (!side || player.step?.tools !== "gpu") return;
      S.other = { ...side, yours: true };
      S.trying = true;
      S.cycle = 0; S.fresh = false; S.pick = null;
      if (S.level !== "picture") S.level = "chip";
      // a slow one shouldn't keep anybody waiting for minutes
      speed([3000, 10000, 30000, 100000].find((v) => page.end() / v <= 9) ?? 300000);
    } finally { page.opening = false; }
    page.play();
  }

  /** How fast it plays: one of the usual speeds, or one of the step's own. @param {number} v */
  function speed(v) {
    S.fast = SPEEDS.includes(v) ? 0 : v;
    S.speed = v;
    page.speeds();
  }

  const STANDARD = /** @type {import("../../run/gpu.js").Choice} */ ({ preset: "standard", changes: {} });
  /** Is this GPU the one that runs? @param {import("../../run/gpu.js").Choice} c */
  const runsOn = (c) => searchOf("", c) === searchOf("", page.choice) && ofLesson(c) === ofLesson(page.choice);
  /** A program that a step of a lesson has for itself: no address names it. @param {import("../../run/gpu.js").Choice} c */
  const ofLesson = (c) => (page.mine.get(c.mine)?.lesson ? c.mine : undefined);

  /** Opens a step, and brings the stage to where it begins. @param {number} lesson @param {number} n */
  async function openStep(lesson, n) {
    if (page.opening || S.freezing) return;
    page.opening = true;
    try {
      // a neuron that was set well is the one that later steps speak of, also when its step begins anew
      if (player.step?.tools === "neuron" && player.done) S.taught = S.hand;
      page.wanted = null;
      await page.setting;
      const { runs } = LESSONS[lesson], step = LESSONS[lesson].steps[n], p = { ...step.params, ...(step.mine && S.taught && { hand: S.taught }) }, key = keyOf({ ...STANDARD, runs }, p);
      /** @type {import("../../run/gpu.js").Choice} */ const gpu = { ...(runs && { runs }), ...(step.tools === "program" && { mine: page.teach(runs ?? "cube") }), ...(step.gpu ?? STANDARD) };
      if (!player.step) outside = { speed: S.speed, pane: S.pane, more: S.more, folds: { all: S.folds.all, other: new Set(S.folds.other) }, pixel: S.pixel };
      // what is there already will do
      const here = () => runsOn(gpu);
      const open = async () => { await page.openOn(gpu, p); S.freezing = false; };
      player.open(lesson, n);
      S.tab = "lessons"; S.tall = false; S.playing = false; S.note = false; S.pick = null; S.trying = false; S.word = "";
      if (step.tools === "neuron") S.hand = /** @type {any} */ (p).hand;
      if (step.folded !== undefined) { if (step.folded !== S.folds.all) S.mark = null; page.foldAll(step.folded); }
      if (step.live) {
        if (!here() || page.opened.key !== key || (step.anew && S.shown?.frame)) await open();
        S.level = step.level;
        // where a link opened the page with this step, nothing runs yet
        if (S.live) page.turn(); else page.fullSpeed();
      } else {
        // a step that goes on may do so with any picture of what it is about
        const kept = step.keep && S.view && !S.other && here() && (page.opened.key === key || (page.opened.free && key === keyOf(gpu)));
        if (!kept && !(S.view && here() && page.opened.key === key && S.shown?.frame === 0)) {
          if (!(here() && page.opened.key === key)) await open();
          await page.freeze(undefined, 0);
        }
        const old = S.other;
        S.other = null;
        if (step.other) S.other = await otherGpu({ ...gpu, ...step.other }, step.otherParams ?? p, old);
        if (!S.view) return;
        S.level = step.level; S.pane = step.pane ?? "numbers"; S.pick = null;
        if (step.pixel !== undefined || !step.keep) S.pixel = step.pixel ?? MIDDLE;
        if (step.pick) S.pick = step.pick(scene);
        S.cycle = step.at?.(scene) ?? page.end() - 1; S.fresh = !step.at; S.note = false;
      }
      if (step.speed) speed(step.speed); else if (S.fast) speed(SPEEDS[SPEEDS.length - 1]);
      // a step may begin with a text that the GPU doesn't run yet
      if (step.text) { await page.rewrite(step.text, { show: step.shows }); }
      player.begin();
      page.cardHtml = "";
      page.draw();
      // in a very low dock, as on a phone, the lesson's own row is left above, except where the lesson begins
      $("sheet").scrollTop = 0;
      page.settle(n > 0 && $("sheet").clientHeight < LOW);
      $("sheet").querySelector("h2")?.focus({ preventScroll: true });
    } finally { page.opening = false; page.entry(); }
  }

  /** The second GPU of a comparison, recorded once for each step. @param {import("../../run/gpu.js").Choice} c @param {object} p @param {import("../compare.js").Side | null} old @returns {Promise<import("../compare.js").Side | null>} */
  async function otherGpu(c, p, old) {
    const key = searchOf("", c) + keyOf(c, p);
    if (old && key === otherKey) return old;
    S.freezing = true;
    page.draw();
    const r = await record(c, p), all = { ...page.workload.defaults, ...RUNS[c.runs ?? "cube"].params, ...p };
    S.freezing = false;
    otherKey = key;
    return r && { config: r.config, view: frozenFrame(r.config, r.result, page.workload, all), points: all.points, hand: all.hand };
  }
  let otherKey = "";

  /** There is nothing to do but watch: it plays, or learns by itself (U42). Freezing the picture, or setting a neuron, is something to do while the GPU runs. */
  const waits = () => { const { step } = player; return step?.tools === "program" ? S.freezing : S.playing ? step?.use === "play" || S.trying : !!step?.live && step.kind === "guess" && S.live; };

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
    S.trying = false; S.word = ""; page.wanted = null;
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
    const stays = runsOn(page.chosen) && page.opened.free, { pixel } = S;
    putBack();
    S.tab = tab; S.playing = false;
    if (S.other) { S.other = null; S.cycle = Math.max(page.start(), Math.min(S.cycle, (S.view?.end ?? 1) - 1)); }
    if (stays) { S.pixel = pixel; page.setupText(); page.drawDock(); page.draw(); return; }
    page.opening = true;
    try {
      while (S.freezing) await sleep(PACE);
      await page.openOn(page.chosen);
      S.freezing = false;
      if (S.level !== "picture") S.level = "laptop";
      if (STILL.matches) await page.freeze(undefined, 0); else page.fullSpeed();
    } finally { page.opening = false; page.entry(); }
  }

  $("sheet").addEventListener("click", (e) => {
    const b = /** @type {HTMLElement} */ (e.target).closest("button[data-do]");
    if (!(b instanceof HTMLButtonElement) || b.disabled || page.opening) return;
    const { at } = player, n = Number(b.dataset.n);
    switch (b.dataset.do) {
      // a lesson begins at its first step, wherever it is opened from; going on is Get started's button
      case "lesson": openStep(n, 0); break;
      case "resume": { const to = player.resume(); if (to) openStep(to.lesson, to.step); break; }
      case "step": if (at && player.isOpen(at.lesson, n)) openStep(at.lesson, n); break;
      case "restart": if (at) { player.restart(at.lesson); S.hand = S.taught = null; S.parts = START_PARTS; openStep(at.lesson, 0); } break;
      case "list": leave("lessons"); break;
      case "keep": page.keepGuest(); break;
      case "back": if (at && at.step) openStep(at.lesson, at.step - 1); break;
      case "next": if (player.ask()) { page.draw(); break; } if (at) { if (at.step + 1 < LESSONS[at.lesson].steps.length) openStep(at.lesson, at.step + 1); else openStep(at.lesson + 1, 0); } break;
      case "nextLesson": if (at) openStep(at.lesson + 1, 0); break;
      case "again": if (at) { if (player.step?.tools === "gpu") S.parts = START_PARTS; openStep(at.lesson, at.step); } break;
      case "guess": player.guess(n); page.draw(); break;
      case "walk": page.walk(.../** @type {Record<string, [number, number]>} */ ({ left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] })[b.dataset.way ?? ""]); break;
      case "show": S.tall = false; light(); player.solve(); page.draw(); break;
      case "word": S.word = S.word === b.dataset.word ? "" : b.dataset.word ?? ""; page.drawCard(); break;
      case "less": case "more": {
        const { part, values } = /** @type {(typeof PARTS)[number]} */ (PARTS.find((x) => x.part === b.dataset.part)), i = /** @type {readonly number[]} */ (values).indexOf(S.parts[part]) + (b.dataset.do === "more" ? 1 : -1);
        if (values[i]) { S.parts = { ...S.parts, [part]: values[i] }; page.drawTools(); }
        break;
      }
      case "build": S.tall = false; build(); break;
      case "choose": page.pick(); break;
      case "jump": { const h = /** @type {HTMLElement} */ ($("sheet").querySelectorAll("section > h2")[n]); h.scrollIntoView({ block: "start" }); h.focus({ preventScroll: true }); break; }
    }
  });

  $("sheet").addEventListener("input", (e) => {
    const k = /** @type {HTMLInputElement} */ (e.target).dataset.knob;
    if (k === undefined || !S.hand) return;
    page.set(S.hand.map((v, i) => (i === Number(k) ? Number(/** @type {HTMLInputElement} */ (e.target).value) : v)));
    page.drawTools();
  });

  return { player, waits, runsOn, openStep, putBack };
}
