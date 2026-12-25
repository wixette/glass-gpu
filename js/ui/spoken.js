// What the chip and the core show, as sentences for screen readers: they are drawings, and a
// drawing says nothing. They use the views' own data and words, so the two can't disagree.
import { STATE } from "../gpu/machine.js";
import { about, listed, num, sentences, t } from "../l10n/l10n.js";
import { show } from "./core.js";

const NAMES = /** @type {Record<number, string>} */ ({ [STATE.issued]: "state.issued", [STATE.result]: "state.result", [STATE.memory]: "state.memory", [STATE.branch]: "state.result", [STATE.ready]: "state.ready", [STATE.full]: "state.full", [STATE.empty]: "state.empty" });

/** A core of the chip: what each of its warps does. @param {number} cycle @param {number} core @param {number[]} states  of its warps */
export const spokenCore = (cycle, core, states) => sentences([t("clock.secret", { cycle: num(cycle) }), t("chip.core", { n: core + 1 }), ...states.map((s, i) => about(t("core.warp", { n: i + 1 }), t(NAMES[s])))]);

/**
 * The selected warp of the core view: why it runs or waits, its instruction, and one lane's numbers.
 * @param {number} cycle @param {import("./core.js").WarpNow} warp @param {number} place  in its core @param {number} lane  −1: none is selected @param {string | undefined} instruction
 */
export function spokenWarp(cycle, warp, place, lane, instruction) {
  const l = lane >= 0 ? lane : 0, numbers = warp.lines.map(({ label, cells }) => {
    const c = cells[l];
    if (!c) return "";
    return "bits" in c ? about(label, c.wait && !warp.issued ? t(NAMES[c.wait]) : show(c.bits, c.float)) : (c.word && !label.endsWith(c.word)) || c.wait ? about(label, c.word || t(NAMES[c.wait ?? 0])) : label;
  }).filter(Boolean);
  const mine = !warp.lines.length || !warp.who ? "" : numbers.length ? about(t("spoken.lane", { n: l + 1 }), listed(numbers)) : t("spoken.out", { n: l + 1 });
  return sentences([t("clock.secret", { cycle: num(cycle) }), about(t("core.warp", { n: place + 1 }), t(...warp.why)), instruction?.replace(/\s+/g, " "), mine]);
}
