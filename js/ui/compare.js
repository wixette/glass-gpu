// Two GPUs side by side (docs/ui-design.md, "Comparing two GPUs"): the same picture, at the
// same cycle, on the stage; and two timelines on one scale below. While a lesson's guess is
// open, the right GPU is drawn only as far as the learner has seen it.
import { num, percent, t, tn } from "../l10n/l10n.js";
import { paintChip } from "./chip.js";
import { SETTINGS } from "./gpu.js";
import { ORANGE, SELECTED, box, text } from "./paint.js";
import { overview, paintPicture } from "./views.js";

/** @typedef {import("./frozen.js").Frozen} Frozen */
/** One of the two. @typedef {{view: Frozen, config: import("../gpu/config.js").Config}} Side */

/** What the two differ in, as each one's name. @param {Side[]} sides @returns {string[]} */
export function namesOf(sides) {
  const knob = SETTINGS.find((s) => sides[0].config[s.knob] !== sides[1].config[s.knob])?.knob ?? "warps";
  return sides.map((s) => tn(`compare.${knob}`, s.config[knob]));
}

/**
 * The stage, in two halves.
 * @param {CanvasRenderingContext2D} g @param {number} w @param {number} h @param {Side[]} sides
 * @param {{level: "picture" | "chip", cycle: number, span: number, stageName: (kernel: string) => string, instruction: (kernel: string, pc: number) => string}} look
 */
export function paintCompare(g, w, h, sides, { level, cycle, span, stageName, instruction }) {
  const small = w < 480, sp = small ? 8 : 20, hw = (w - 3 * sp) / 2, names = namesOf(sides);
  sides.forEach(({ view, config }, i) => {
    const x = sp + i * (hw + sp), over = cycle >= view.end - 1, now = Math.min(cycle, view.end - 1), all = view.width ** 2;
    const picture = { width: view.width, at: (/** @type {number} */ p) => view.pixel(p, now) };
    const count = t("picture.done", { done: view.done(now), all });
    if (i) { g.fillStyle = "#3f3f3f"; g.fillRect(x - sp / 2 - 0.5, 8, 1, h - 16); }
    if (level === "picture") {
      const size = Math.min(hw, h - 64);
      text(g, names[i], x + hw / 2, 16, { weight: 600, size: small ? 13 : 15, align: "center", max: hw });
      paintPicture(g, x + (hw - size) / 2, 32, size, picture, {}, view.shapes(now));
      text(g, count, x + hw / 2, 32 + size + 16, { color: "#a8a8a8", align: "center", max: hw });
      return;
    }
    const pic = small || h < 300 ? 0 : 64, top = pic ? pic + 22 : 26;
    if (pic) paintPicture(g, x, 10, pic, picture);
    text(g, names[i], x + (pic ? pic + 12 : 0), pic ? 28 : 13, { weight: 600, size: small ? 13 : 15, max: hw - (pic ? pic + 12 : 0) });
    if (pic) text(g, count, x + pic + 12, 52, { color: "#a8a8a8", max: hw - pic - 12 });
    const launch = view.trace.launchAt(now), { kernel } = view.launches[launch];
    g.save();
    g.translate(x, top);
    paintChip(g, hw, h - top - 10, view.chipAt(now, span), {
      config, stage: stageName(kernel), selected: null, core: -1, done: over, fill: true,
      instruction: (pc) => instruction(kernel, pc), pickCore: () => {}, pickLane: () => {},
    });
    g.restore();
  });
}

/** A mark's name: 3×, or 1/8 for one that is shorter. @param {number} m */
const times = (m) => (m < 1 ? `1/${num(Math.round(1 / m))}` : `${num(m)}×`);

/**
 * Both timelines, on one scale: as long as the longest answer, so that the scale doesn't
 * say how it ends.
 * @param {CanvasRenderingContext2D} g @param {number} w @param {number} h @param {Side[]} sides @param {number} cycle
 * @param {{secret: boolean, marks?: number[], guess?: number}} look  `marks`: where each answer would end, in times the left GPU's cycles
 * @returns {{x0: number, full: number}}  where cycle 0 is, and how many cycles the rest of the width has
 */
export function paintTwoTimelines(g, w, h, sides, cycle, { secret, marks, guess }) {
  const small = w < 480, x0 = small ? Math.min(128, w * 0.36) : 210, first = sides[0].view.end, rowH = h / 2, names = namesOf(sides);
  const full = Math.max(Math.max(1, ...(marks ?? [])) * first * 1.075, ...(secret ? [] : sides.map((s) => s.view.end)));
  const X = (/** @type {number} */ c) => x0 + (c / full) * (w - x0);
  sides.forEach(({ view, config }, i) => {
    const y = i * rowH, hidden = secret && i > 0, two = h >= 50, lw = x0 - 10;
    text(g, names[i], 0, y + (two ? rowH / 2 - 6 : rowH / 2), { size: small ? 11 : 13, weight: 600, color: "#d8d8d8", max: lw });
    if (two) text(g, hidden ? t("compare.unknown") : small ? t("compare.cycles", { n: view.end }) : `${t("compare.cycles", { n: view.end })}, ${t("timeline.busyShort", { share: percent(view.busy) })}`, 0, y + rowH / 2 + 6, { size: 11, color: "#a8a8a8", max: lw });
    g.save();
    if (hidden) { g.beginPath(); g.rect(x0, y, Math.max(0, X(Math.min(cycle + 1, view.end)) - x0), rowH); g.clip(); }
    const bar = Math.max(1, Math.floor(X(view.end) - x0));
    g.drawImage(overview(view, config.cores, bar, Math.floor(rowH - 4)), x0, y + 1, bar, Math.floor(rowH - 4));
    g.restore();
  });
  (marks ?? []).forEach((m, k) => {
    const x = X(first * m), mine = k === guess, name = mine && !small ? `${times(m)} ${t("compare.yourGuess")}` : times(m);
    g.fillStyle = mine ? SELECTED : "#9a9a9a";
    g.fillRect(x - (mine ? 1 : 0.5), rowH, mine ? 2 : 1, rowH);
    g.font = '600 12px "Roboto Flex", system-ui, sans-serif';
    const tw = g.measureText(name).width + 8, lx = x + tw + 3 > w ? x - tw - 3 : x + 3;
    box(g, lx, rowH * 1.5 - 8, tw, 16, 3, "#2b2b2b");
    text(g, name, lx + 4, rowH * 1.5, { size: 12, weight: 600, color: mine ? "#fff" : "#b8b8b8" });
  });
  const x = X(cycle + 0.5);
  g.fillStyle = ORANGE;
  g.fillRect(x - 1, 0, 2, h);
  g.beginPath(); g.moveTo(x - 5, 0); g.lineTo(x + 5, 0); g.lineTo(x, 7); g.fill();
  return { x0, full };
}
