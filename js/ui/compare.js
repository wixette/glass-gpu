// Two GPUs side by side (docs/ui-design.md, "Comparing two GPUs"): the same picture, at the
// same cycle, on the stage; and two timelines on one scale below. While a lesson's guess is
// open, the right GPU is drawn only as far as the learner has seen it.
import { listed, num, percent, t, tn } from "../l10n/l10n.js";
import { paintChip } from "./chip.js";
import { SETTINGS, isWorker } from "./gpu.js";
import { SELECTED, box, font, text } from "./paint.js";
import { THEME } from "./theme.js";
import { overview, paintNow, paintPicture, widthIn } from "./views.js";

/** @typedef {import("./frozen.js").Frozen} Frozen */
/**
 * One of the two. Of the network: `points` is how many a step of training learns from, and
 * `hand` is there if one neuron of it is set by hand. `yours`: the learner built it.
 * @typedef {{view: Frozen, config: import("../gpu/config.js").Config, points?: number, hand?: number[] | null, yours?: boolean}} Side
 */

/** What the two differ in, as each one's name. @param {Side[]} sides @returns {string[]} */
export function namesOf(sides) {
  if (sides[0].points !== sides[1].points) return sides.map((s) => tn("compare.points", s.points ?? 0));
  if (!sides[0].hand !== !sides[1].hand) return sides.map((s) => t(s.hand ? "compare.neuron" : "compare.network"));
  const knobs = SETTINGS.map((s) => s.knob).filter((k) => sides[0].config[k] !== sides[1].config[k]), knob = knobs[0] ?? "warps";
  if (sides[1].yours) return [t("compare.standard"), t("compare.yours")];
  if (knobs.length > 1) return sides.map((s) => t(isWorker(s.config) ? "compare.worker" : "compare.gpu"));
  return sides.map((s) => tn(`compare.${knob}`, s.config[knob]));
}

/**
 * The stage, in two halves.
 * @param {CanvasRenderingContext2D} g @param {number} w @param {number} h @param {Side[]} sides
 * @param {{level: "picture" | "chip", cycle: number, span: number, stageName: (kernel: string) => string, instruction: (kernel: string, pc: number) => string, fade?: import("./fade.js").Fade}} look
 */
export function paintCompare(g, w, h, sides, { level, cycle, span, stageName, instruction, fade }) {
  const small = w < 480, sp = small ? 8 : 20, hw = (w - 3 * sp) / 2, names = namesOf(sides);
  sides.forEach(({ view, config }, i) => {
    const x = sp + i * (hw + sp), over = cycle >= view.end - 1, now = Math.min(cycle, view.end - 1), all = view.width * view.height;
    const picture = { width: view.width, height: view.height, at: (/** @type {number} */ p) => view.pixel(p, now) };
    const count = all ? t("picture.done", { done: view.done(now), all }) : "";
    if (i) { g.fillStyle = THEME.line; g.fillRect(x - sp / 2 - 0.5, 8, 1, h - 16); }
    if (level === "picture") {
      // name, picture and count together stand in the middle
      const size = widthIn(hw, h - 68, view), tall = (size * view.height) / view.width, y = Math.floor((h - tall - 60) / 2);
      text(g, names[i], x + hw / 2, y + 14, { weight: 600, size: small ? 13 : 15, align: "center", max: hw });
      paintPicture(g, x + (hw - size) / 2, y + 30, size, picture, {}, view.shapes(now));
      text(g, count, x + hw / 2, y + 30 + tall + 17, { color: THEME.text2, align: "center", max: hw });
      return;
    }
    const pic = small || h < 300 || !all ? 0 : 96, top = pic ? (pic * view.height) / view.width + 24 : 26;
    if (pic) paintPicture(g, x, 10, pic, picture);
    text(g, names[i], x + (pic ? pic + 12 : 0), pic ? 29 : 13, { weight: 600, size: small ? 13 : 15, max: hw - (pic ? pic + 12 : 0) });
    if (pic) text(g, count, x + pic + 12, 52, { color: THEME.text2, max: hw - pic - 12 });
    const launch = view.trace.launchAt(now), { kernel } = view.launches[launch];
    g.save();
    g.translate(x, top);
    // the picture is known from the start, but what the chip did isn't always (U70)
    if (now < view.first) text(g, t("timeline.early", { cycle: view.first }), hw / 2, (h - top) / 2, { color: THEME.text2, align: "center", max: hw });
    else paintChip(g, hw, h - top - 10, view.chipAt(now, span), {
      config, stage: stageName(kernel), selected: null, core: -1, done: over, fill: true, fade, side: i,
      instruction: (pc) => instruction(kernel, pc), pickCore: () => {}, pickLane: () => {},
    });
    g.restore();
  });
}

/** Answers of more times the left GPU's cycles than this are past the end of the scale. */
const FAR = 16;
/** A mark's name: 3×, or 1/8 for one that is shorter. @param {number} m */
const times = (m) => (m < 1 ? `1/${num(Math.round(1 / m))}` : `${num(m)}×`);

/**
 * Both timelines, on one scale: as long as the longest answer, so that the scale doesn't
 * say how it ends. `goals`: cycles for the right one to stay below (U36).
 * @param {CanvasRenderingContext2D} g @param {number} w @param {number} h @param {Side[]} sides @param {number} cycle
 * @param {{secret: boolean, marks?: number[], guess?: number, goals?: number[]}} look  `marks`: where each answer would end, in times the left GPU's cycles
 * @returns {{x0: number, w: number, full: number}}  where cycle 0 is, the width, and how many cycles there are from one to the other
 */
export function paintTwoTimelines(g, w, h, sides, cycle, { secret, marks, guess, goals }) {
  const small = w < 480, x0 = small ? Math.min(128, w * 0.36) : 210, first = sides[0].view.end, rowH = h / 2, names = namesOf(sides);
  // an answer that is far off all others would leave no room for what happens: it is at the end
  const near = (marks ?? []).filter((m) => m <= FAR);
  const full = Math.max(Math.max(1, ...near, ...(goals ?? []).map((c) => c / first)) * first * 1.075, ...(secret ? [] : sides.map((s) => s.view.end)));
  const X = (/** @type {number} */ c) => x0 + (c / full) * (w - x0);
  sides.forEach(({ view, config }, i) => {
    const y = i * rowH, hidden = secret && i > 0, two = h >= 50, lw = x0 - 10;
    text(g, names[i], 0, y + (two ? rowH / 2 - 6 : rowH / 2), { size: small ? 11 : 13, weight: 600, max: lw });
    if (two) text(g, hidden ? t("compare.unknown") : small ? t("compare.cycles", { n: view.end }) : view.first ? t("compare.cycles", { n: view.end }) : listed([t("compare.cycles", { n: view.end }), t("timeline.busyShort", { share: percent(view.busy) })]), 0, y + rowH / 2 + 6, { size: 12, color: THEME.text2, max: lw });
    g.save();
    if (hidden) { g.beginPath(); g.rect(x0, y, Math.max(0, X(Math.min(cycle + 1, view.end)) - x0), rowH); g.clip(); }
    const from = view.first ? X(view.first) : x0, bar = Math.max(1, Math.floor(X(view.end) - from)), high = Math.floor(rowH - 4);
    if (view.first) box(g, x0, y + 1, from - x0, high, 0, THEME.well);
    g.drawImage(overview(view, config.cores, bar, high), from, y + 1, bar, high);
    g.restore();
  });
  (marks ?? []).forEach((m, k) => {
    const far = m > FAR, x = far ? w - 1 : X(first * m), mine = k === guess, size = `${times(m)}${far ? " ›" : ""}`, name = mine && !small ? `${size} ${t("compare.yourGuess")}` : size;
    g.fillStyle = mine ? SELECTED : THEME.text3;
    g.fillRect(x - (mine ? 1 : 0.5), rowH, mine ? 2 : 1, rowH);
    g.font = font(12, 600);
    const tw = g.measureText(name).width + 8, lx = x + tw + 3 > w ? x - tw - 3 : x + 3;
    box(g, lx, rowH * 1.5 - 8, tw, 16, 3, THEME.panel);
    text(g, name, lx + 4, rowH * 1.5, { size: 12, weight: 600, color: mine ? "#fff" : THEME.text2 });
  });
  // the goals' numbers stand beside their lines, where there is room for them
  const aims = [...(goals ?? [])].sort((a, b) => a - b);
  let free = x0;
  aims.forEach((c, i) => {
    const x = X(c), room = (i + 1 < aims.length ? X(aims[i + 1]) : w) - x;
    g.fillStyle = THEME.text;
    g.fillRect(x - 0.5, rowH, 1, rowH);
    g.font = font(12, 600);
    const tw = g.measureText(num(c)).width + 8, lx = tw + 3 <= room ? x + 3 : x - tw - 3;
    if (lx < free) { free = x; return; }
    free = Math.max(x, lx + tw);
    box(g, lx, rowH * 1.5 - 8, tw, 16, 3, THEME.panel);
    text(g, num(c), lx + 4, rowH * 1.5, { size: 12, weight: 600, color: THEME.text });
  });
  paintNow(g, Math.min(w - 1, X(cycle + 0.5)), 0, h, w);
  return { x0, w, full };
}
