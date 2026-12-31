// The timeline and its close-up: drawn, dragged along, and moved by keys.
import { t } from "../../l10n/l10n.js";
import { GOALS } from "../../teach/lessons.js";
import { paintTwoTimelines } from "../compare.js";
import { paintCurve } from "../network.js";
import { surface } from "../paint.js";
import { paintCloseup, paintFrozenTimeline, paintRunningTimeline } from "../views.js";
import { $, canvas, phone } from "./dom.js";

/** @typedef {import("./state.js").Page} Page */

/**
 * @param {Page} page
 * @returns {Pick<Page, "drawCloseup" | "drawTimeline">}
 */
export function timePart(page) {
  const { S } = page;

  /** Is the network learning, a step in each frame? */
  const learns = () => page.choice.runs === "mlp" && /** @type {any} */ (page.params).train;

  /** @type {import("../views.js").Label[]} */ let stageLabels = [];

  /** A comparison's timelines begin after their names, and have a scale of their own. @type {{x0: number, w: number, full: number} | null} */ let span = null;
  function drawTimeline() {
    const s = surface(canvas("timeline"));
    if (!s) return;
    stageLabels = [];
    span = null;
    const name = t(!S.view && learns() ? "learn.name" : "timeline.name");
    if (canvas("timeline").getAttribute("aria-label") !== name) canvas("timeline").setAttribute("aria-label", name);
    if (S.view && S.other) span = paintTwoTimelines(s.g, s.w - (page.clockAbove() ? 44 : 0), s.h, [page.left(S.view), S.other], S.cycle, { secret: page.secret(), marks: page.player.step?.marks, guess: page.player.visit.guess, goals: page.player.step?.tools === "gpu" ? GOALS : undefined });
    else if (S.view) stageLabels = paintFrozenTimeline(s.g, s.w, s.h, S.view, page.config.cores, S.cycle, page.selected(), S.view.launches.map((l) => page.stageName(l.kernel)), page.clockAbove() ? $("clock").offsetWidth + 10 : 0, page.player.step?.use === "timeline" && !page.player.done && !page.player.away);
    else if (S.learned && learns()) paintCurve(s.g, s.w, s.h, page.curve, S.learned, page.clockAbove() ? $("clock").offsetWidth + 10 : 0);
    else if (S.shown) paintRunningTimeline(s.g, s.w, s.h, S.shown, S.shown.launches.map((l) => page.stageName(l.kernel)));
  }

  /** @type {{from: number, x0: number, cell: number} | null} */ let closeupAt = null;
  function drawCloseup() {
    const c = canvas("closeup"), on = S.more && !!S.view && !S.other;
    c.hidden = !on;
    document.body.classList.toggle("more", on);
    document.documentElement.style.setProperty("--closeup-h", `${16 + (page.config.warps + 1) * (phone() ? 10 : 12)}px`);
    closeupAt = null;
    if (!on || !S.view) return;
    const s = surface(c);
    if (!s) return;
    const th = page.selected(), core = page.selectedCore(), here = th && S.view.isIn(th, S.cycle);
    // the selected thread's warp, while it is in its place
    closeupAt = paintCloseup(s.g, s.w, s.h, S.view, page.config, core, S.cycle, here ? th.warp : -1);
  }

  {
    const c = canvas("closeup");
    c.onpointerdown = (e) => {
      if (!closeupAt || !S.view) return;
      const x = e.clientX - c.getBoundingClientRect().left;
      if (x < closeupAt.x0) return;
      S.playing = false;
      page.seek(closeupAt.from + Math.floor((x - closeupAt.x0) / closeupAt.cell));
    };
    c.addEventListener("keydown", (e) => {
      const d = /** @type {Record<string, number>} */ ({ ArrowLeft: -1, ArrowRight: 1, PageDown: 10, PageUp: -10 })[e.key];
      if (!S.view) return;
      if (e.key === "Home" || e.key === "End") { e.preventDefault(); S.playing = false; page.seek(e.key === "Home" ? 0 : Infinity); return; }
      if (d === undefined) return;
      e.preventDefault(); S.playing = false; page.seek(S.cycle + d);
    });
  }

  // the timeline: drag along it to move in time
  {
    const c = canvas("timeline");
    const at = (/** @type {PointerEvent} */ e) => {
      if (!S.view) return;
      const x = e.clientX - c.getBoundingClientRect().left, { x0, w, full } = span ?? { x0: 0, w: c.clientWidth, full: S.view.end - S.view.first };
      S.playing = false;
      page.seek(page.start() + (Math.max(0, x - x0) / (w - x0)) * full);
    };
    /** Goes to the start of a launch: the stages are short, and nothing slows down by itself (U13). @param {number} l */
    const toStage = (l) => { if (!S.view?.launches[l]) return; S.playing = false; page.seek(S.view.launches[l].start); };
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
      if (d !== undefined) { e.preventDefault(); S.playing = false; page.seek(S.cycle + d); }
      else if (e.key === "Home" || e.key === "End") { e.preventDefault(); S.playing = false; page.seek(e.key === "Home" ? 0 : Infinity); }
      else if (/^[1-9]$/.test(e.key)) { e.preventDefault(); toStage(Number(e.key) - 1); }
    });
  }

  return { drawCloseup, drawTimeline };
}
