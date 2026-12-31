// The stage: the level that it shows, the way from one level to another, and what a press or a key
// does there. The drawings themselves are in js/ui/views.js, laptop.js, chip.js, core.js and compare.js.
import { disassemble } from "../../gpu/asm.js";
import { STATE } from "../../gpu/machine.js";
import { t } from "../../l10n/l10n.js";
import { between, chipPose, restPose, screenPose } from "../../scene/pose.js";
import { paintChip } from "../chip.js";
import { paintCompare } from "../compare.js";
import { paintCore, registersOf, warpAt } from "../core.js";
import { createFade } from "../fade.js";
import { hitOf, inside, paintLaptop } from "../laptop.js";
import { surface, text } from "../paint.js";
import { spokenCore, spokenWarp } from "../spoken.js";
import { THEME } from "../theme.js";
import { paintPicture, paintRulers, rulerRoom, widthIn } from "../views.js";
import { $, STILL, canvas, phone, side } from "./dom.js";

/** @typedef {import("./state.js").Page} Page */
/** @typedef {import("../views.js").Hit} Hit */
/** @typedef {import("../views.js").Picture} Picture */
/** @typedef {import("./state.js").Level} Level */

/** How long the way between the laptop and what is on or in it takes, in ms. */
const TRIP = 900;

/**
 * @param {Page} page
 * @returns {Pick<Page, "drawView" | "go" | "picture" | "byHand" | "codeBeside" | "lowStage" | "speak">}
 */
export function viewPart(page) {
  const { programs, S, W, H } = page;

  /** Which registers a program uses. @type {WeakMap<Int32Array, ReturnType<typeof registersOf>>} */ const REGISTERS = new WeakMap();
  const registers = (/** @type {Int32Array} */ words) => { let r = REGISTERS.get(words); if (!r) REGISTERS.set(words, r = registersOf(words)); return r; };

  /** What the picture shows: the last frame while running, or the frozen one as it stands. @returns {Picture} */
  function picture() {
    const v = S.view, out = S.shown?.output;
    if (v) return { width: W, height: H, at: (i) => v.pixel(i, S.cycle) };
    return { width: W, height: H, at: (i) => (out ? out[i] : null) };
  }
  /** What is over the pixels: what the frozen frame has written so far, or else what is always there. */
  const shapes = () => S.view?.shapes(S.cycle) ?? { points: page.given, triangles: [] };

  // ---- drawing
  /** @type {Hit[]} */ let hits = [];

  function drawView() {
    hits = [];
    codeRoom = null;
    drawRooms();
  }

  /** Where the code panel goes, from the last drawing of the canvas. @type {import("../core.js").Room} */ let codeRoom = null;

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
    const c = canvas("view"), box = $("hover"), hit = pointer && !S.playing && !page.player.locked && !page.stage?.held ? hitAt(pointer.x, pointer.y) : undefined;
    // the laptop's places have an edge already, which turns white (U47)
    if ((hit?.part ?? null) !== over) { over = hit?.part ?? null; if (S.level === "laptop") paintStage(); }
    box.hidden = !hit || !!hit.part;
    c.style.cursor = hit ? "pointer" : byHand() ? (page.stage?.held ? "grabbing" : "grab") : "";
    if (!hit || !pointer || hit.part) return;
    const r = hit.spot?.(pointer.x - hit.x, pointer.y - hit.y) ?? hit;
    box.classList.toggle("sharp", r.w < 40 && S.level === "picture");
    Object.assign(box.style, { left: `${c.offsetLeft + r.x - 1}px`, top: `${c.offsetTop + r.y - 1}px`, width: `${r.w + 2}px`, height: `${r.h + 2}px` });
  }

  /**
   * On the way between the laptop and the level that is on now (U2). The level has changed
   * already, so nothing waits for it; any press or key ends it.
   * @type {{level: Level, start: number, out: boolean, pose: import("../../scene/pose.js").Pose, last: HTMLCanvasElement} | null}
   */
  let trip = null;
  /** The core view in words, as it was drawn last. @type {() => string} */ let coreSays = () => "";
  /** From where the laptop is seen, or would be: where the picture and the chip on it have their place on the stage. @type {import("../../scene/pose.js").Pose | null} */ let seen = null;
  import("../../scene/stage.js").then(({ createStage }) => { page.stage = createStage({ changed: () => { if (S.level === "laptop") drawView(); }, still: STILL.matches }); Object.assign(/** @type {any} */ (globalThis).glassGpu, { stage: page.stage }); }).catch(() => { /* the simpler drawing */ }).finally(() => { page.loading = false; page.draw(); });
  /** By hand, on the laptop only: turn it, move it, and see it larger. */
  const byHand = () => (S.level === "laptop" && !S.other && page.stage?.works ? page.stage : null);
  /** The chip's cores as they are now; at full speed they work faster than one can see, and are lit. */
  const coresNow = () => Array.from({ length: page.config.cores }, (_, k) => (S.view ? S.view.coreState(Math.min(S.cycle, S.view.end - 1), k) : S.shown ? STATE.issued : STATE.empty));
  /** Sets out, if there is something to see on the way. @param {Level} from */
  function setOut(from) {
    trip = null;
    // whoever comes back finds the laptop as it was at first
    if (from !== S.level && S.level === "laptop") page.stage?.reset(true);
    const c = canvas("view"), last = document.createElement("canvas");
    if (from === S.level || from === "program" || S.level === "program" || (from !== "laptop" && S.level !== "laptop") || !seen || page.loading || S.other || STILL.matches || !c.width || !c.height) return;
    last.width = c.width; last.height = c.height;
    last.getContext("2d")?.drawImage(c, 0, 0);
    trip = { level: S.level, start: performance.now(), out: S.level === "laptop", pose: seen, last };
    requestAnimationFrame(onTheWay);
  }
  function onTheWay(/** @type {number} */ time) {
    if (!trip) return;
    page.stage?.pace(time);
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
    paintLaptop(to, w, h, between(trip.pose, seen, at), { stage: page.stage, picture: picture(), cores: coresNow(), shapes: shapes() });
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    // at the picture's or the chip's end, the laptop and the flat view turn into each other
    if (trip.out) { g.drawImage(scene, 0, 0); g.globalAlpha = Math.max(0, 1 - at / 0.25); g.drawImage(trip.last, 0, 0); }
    else { g.globalAlpha = Math.min(1, (1 - at) / 0.25); g.drawImage(scene, 0, 0); }
    g.restore();
  }

  const fade = createFade();
  function paintStage() {
    // the program is no drawing (js/ui/editor.js)
    if (S.level === "program") { trip = null; seen = null; return; }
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
      paintCompare(g, w, h, [page.left(S.view), S.other], {
        fade, level: S.level, cycle: S.cycle, span: S.playing ? Math.max(1, Math.round(S.speed / 60)) : 1, stageName: page.stageName,
        instruction: (kernel, pc) => { const words = programs[kernel]?.words; return words && pc >= 0 && pc < words.length ? disassemble(words[pc]) ?? "" : ""; },
      });
      return;
    }
    if (S.level === "laptop") {
      // a moment without the laptop is calmer than another one that is then replaced
      if (page.loading) { hits = []; return; }
      const home = restPose(w, h);
      seen = page.stage?.works ? page.stage.look(home, w, h) : home;
      if (trip) return;
      const { screen, chip } = paintLaptop(g, w, h, seen, { stage: page.stage, picture: picture(), cores: coresNow(), shapes: shapes(), over });
      hits = [...(screen ? [hitOf("screen", screen, () => go("picture"))] : []), ...(chip ? [hitOf("chip", chip, () => go("chip"))] : [])];
      return;
    }
    if (S.level !== "picture") seen = chipPose(w, h);
    if (S.level === "core") {
      const v = S.view, m = S.machine;
      if (!v || !m) { wait(g, w, h); page.fetchMachine(); return; }
      if (m.cycle !== S.cycle) page.fetchMachine();
      const cycle = m.cycle, launch = v.trace.launchAt(cycle), kernel = v.launches[launch].kernel, p = programs[kernel], th = page.selected(), core = page.selectedCore();
      const warps = Array.from({ length: page.config.warps }, (_, k) => warpAt({ view: v, config: page.config, words: p.words, before: m.before, after: m.after, place: core * page.config.warps + k, cycle }));
      // the selected thread's warp, if it is in this core now; else the one that runs, or the first with threads
      let sel = th ? warps.findIndex((x) => x.who && x.launch === th.launch && th.thread >= x.who.thread && th.thread < x.who.thread + x.who.threads) : -1;
      const lane = sel >= 0 && th && warps[sel].who ? th.thread - (warps[sel].who?.thread ?? 0) : -1;
      if (sel < 0) sel = Math.max(0, warps.findIndex((x) => x.issued), warps.findIndex((x) => x.who));
      const pad = phone() ? 6 : 16, padY = phone() ? 4 : 10, beside = codeBeside();
      g.save(); g.translate(pad, padY);
      const drawn = paintCore(g, w - 2 * pad, h - 2 * padY, {
        fade, config: page.config, core, warps, selected: sel, lane, kernel, code: p.code.map((text, pc) => ({ text, pc })), registers: registers(p.words), pane: S.pane, beside, small: lowStage(),
        pickLane: (place, l) => { const x = warps[place % page.config.warps]; if (x.who && l < x.who.threads) page.choose(x.launch, x.who.thread + l, false); },
      });
      hits = moved(drawn.hits, pad, padY);
      const at = (/** @type {import("../core.js").Room} */ r) => r && { ...r, x: r.x + pad, y: r.y + padY };
      codeRoom = at(drawn.code);
      page.stepPlace = warps[sel].place;
      const shown = warps[sel], shownIn = sel;
      coreSays = () => spokenWarp(cycle, shown, shownIn, lane, shown.pc >= 0 ? p.code[shown.pc] : undefined);
      // its instructions before and after this cycle (U18)
      const { earlier, later } = page.runs(v, launch, page.stepPlace, cycle, () => true);
      $("stepsWarp").textContent = page.alone() ? "" : t("core.warp", { n: sel + 1 });
      $("prev").toggleAttribute("disabled", earlier < 0 || page.player.locked);
      $("next").toggleAttribute("disabled", later < 0 || page.player.locked);
      if (drawn.code || beside) page.updateCode(v, launch, kernel, warps, sel, lane);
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
        fade, config: page.config, stage: page.stageName(kernel), selected: page.selected(), core: page.selectedCore(), done: S.cycle >= v.end,
        instruction: (pc) => (words && pc >= 0 && pc < words.length ? disassemble(words[pc]) ?? "" : ""),
        pickCore: (k) => (k === page.selectedCore() ? go("core") : page.pickCore(k)), pickLane: (place, lane) => { const who = v.chipAt(S.cycle).places[place].who; if (who && lane < who.threads) page.choose(launch, who.thread + lane, false); },
      }), pad, pad);
      g.restore();
      return;
    }
    // the picture, with the numbers of its rows and columns, in the middle of its well; each
    // of its pixels is as many whole pixels of the screen
    const ruler = rulerRoom(phone()), margin = phone() ? 6 : 14;
    const size = widthIn(w - ruler.left - 2 * margin, h - ruler.top - 2 * margin, page.params), tall = (size * H) / W;
    const x = Math.round((w - size + ruler.left) / 2), y = Math.round((h - tall + ruler.top) / 2);
    seen = screenPose({ x, y, w: size, h: tall }, page.params);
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
    paintRulers(g, x, y, size, page.params, v ? S.pixel : -1, phone());
    /** The pixel under a place on the picture. @param {number} px @param {number} py */
    const pixelAt = (px, py) => [Math.min(W - 1, Math.floor((px / size) * W)), Math.min(H - 1, Math.floor((py / tall) * H))];
    hits.push({
      x, y, w: size, h: tall, act: (px, py) => { const [col, row] = pixelAt(px, py); page.selectPixel(row * W + col); },
      spot: (px, py) => { const [col, row] = pixelAt(px, py), p = size / W; return { x: x + col * p, y: y + row * p, w: p, h: p }; },
    });
  }

  /** Places drawn on a part of the canvas, as places on all of it. @param {Hit[]} all @param {number} dx @param {number} dy @returns {Hit[]} */
  const moved = (all, dx, dy) => all.map(({ spot, ...hit }) => ({ ...hit, x: hit.x + dx, y: hit.y + dy, ...(spot && { spot: (/** @type {number} */ x, /** @type {number} */ y) => { const r = spot(x, y); return { ...r, x: r.x + dx, y: r.y + dy }; } }) }));

  /** What an empty stage says while a picture is recorded. @param {CanvasRenderingContext2D} g @param {number} w @param {number} h */
  const wait = (g, w, h) => { text(g, t("status.freezing"), w / 2, h / 2, { color: THEME.text2, align: "center", max: w - 24 }); };

  /** What the chip or the core shows, for screen readers: once it stands still, so that nothing is said that is over already. */
  function speak() {
    clearTimeout(speaking);
    const e = $("viewSays");
    if (S.playing || trip) return;
    // the text itself is read by the screen reader; this says what is wrong in it
    if (S.level === "program") { speaking = setTimeout(() => { const says = page.editorSays(); if (S.level === "program" && e.textContent !== says) e.textContent = says; }, 1000); return; }
    if (!S.view || S.other || (S.level !== "chip" && S.level !== "core")) { e.textContent = ""; return; }
    speaking = setTimeout(() => {
      const v = S.view, core = page.selectedCore();
      if (!v || S.playing || S.other) return;
      const says = S.level === "chip" ? spokenCore(S.cycle, core, [...v.trace.statesAt(S.cycle).slice(core * page.config.warps, (core + 1) * page.config.warps)]) : S.level === "core" ? coreSays() : "";
      if (e.textContent !== says) e.textContent = says;
    }, 250);
  }
  /** @type {ReturnType<typeof setTimeout> | undefined} */ let speaking;

  // ---- moving between levels, tabs and menus
  /** @param {Level} level @param {boolean} [back]  by the browser's Back or Forward, which has the entry already */
  function go(level, back = false) {
    const from = S.level;
    S.level = level;
    if (level === "program" && from !== level) page.enterProgram(from);
    if (level !== from && !back) page.entry(true);
    setOut(from);
    // who goes to a view wants to see it, also if it is the same one (U54)
    S.tall = false;
    // going into the chip freezes the picture: inside, a cycle at a time is all there is to see (U4)
    if ((level === "chip" || level === "core") && S.live) { S.note = "froze"; page.freeze(); }
    // a step that isn't done yet looks at the time and the selection: there, both are the learner's alone
    else if (S.view && !S.other && !(page.player.step && !page.player.done && !page.player.away)) {
      if ((level === "chip" || level === "core") && page.toWork()) S.note = "moved";
      // a core opens on a thread that is in it now
      const th = page.selected(), now = level === "core" && from !== "core" && th && !S.view.isIn(th, S.cycle) ? S.view.threadIn(th.core, S.cycle) : null;
      if (now) { page.choose(now.launch, now.thread, false); S.note = "other"; }
    }
    page.draw();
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
      const th = page.selected();
      const d = /** @type {Record<string, [number, number]>} */ ({ ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] })[e.key];
      if (!d || !th) return;
      e.preventDefault();
      const v = S.view, place = th.core * page.config.warps + ((th.warp + d[0] + page.config.warps) % page.config.warps), who = v.trace.warpIn(place, S.cycle);
      if (!who) return;
      const lane = Math.max(0, Math.min(who.threads - 1, (th.thread - (v.trace.warpIn(th.core * page.config.warps + th.warp, S.cycle)?.thread ?? th.thread)) + d[1]));
      page.choose(th.launch, who.thread + lane, false);
      return;
    }
    if (S.level === "chip") {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go("core"); return; }
      if ((e.key === "Home" || e.key === "End") && S.view) { e.preventDefault(); page.pickCore(e.key === "Home" ? 0 : page.config.cores - 1); return; }
      const d = /** @type {Record<string, number>} */ ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 })[e.key];
      if (d === undefined || !S.view) return;
      e.preventDefault();
      page.pickCore((page.selectedCore() + d + page.config.cores) % page.config.cores);
      return;
    }
    const move = /** @type {Record<string, [number, number]>} */ ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] })[e.key];
    if (!move) return;
    e.preventDefault();
    page.walk(...move);
  });

  return { drawView, go, picture, byHand, codeBeside, lowStage, speak };
}
