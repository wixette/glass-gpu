// The chip view at many sizes, drawn on a canvas that only notes its texts: none lies over
// another, and none leaves the drawing.
import assert from "node:assert/strict";
import { test } from "node:test";
import { finish, openSession } from "../../js/run/session.js";
import { paintChip } from "../../js/ui/chip.js";
import { frozenFrame } from "../../js/ui/frozen.js";
import { configOf } from "../../js/ui/gpu.js";
import { cube } from "../../js/workloads/cube.js";
import { KERNELS } from "../kernels.js";

/** @typedef {{says: string, x: number, y: number, r: number, b: number}} Text */

/** A canvas that draws nothing, and notes where each text is. Letters are taken as wide as the font's wider ones. */
function noting() {
  /** @type {Text[]} */ const texts = [];
  let dx = 0, dy = 0;
  /** @type {[number, number][]} */ const kept = [];
  /** @type {Record<string, any>} */ const own = {
    font: "", textAlign: "left", textBaseline: "middle",
    save: () => kept.push([dx, dy]),
    restore: () => { [dx, dy] = kept.pop() ?? [0, 0]; },
    translate: (/** @type {number} */ x, /** @type {number} */ y) => { dx += x; dy += y; },
    measureText: (/** @type {string} */ s) => ({ width: s.length * size() * 0.56 }),
    fillText(/** @type {string} */ says, /** @type {number} */ x, /** @type {number} */ y) {
      const w = says.length * size() * 0.56, h = size() * 0.8, left = own.textAlign === "right" ? x - w : own.textAlign === "center" ? x - w / 2 : x;
      texts.push({ says, x: left + dx, y: y - h / 2 + dy, r: left + w + dx, b: y + h / 2 + dy });
    },
  };
  const size = () => Number(/([\d.]+)px/.exec(own.font)?.[1] ?? 12);
  const g = new Proxy(own, { get: (o, k) => (k in o ? o[/** @type {string} */ (k)] : () => ({ addColorStop() {} })), set: (o, k, v) => { o[/** @type {string} */ (k)] = v; return true; } });
  return { g: /** @type {CanvasRenderingContext2D} */ (/** @type {unknown} */ (g)), texts };
}

test("the chip's texts never lie over each other, on every GPU and at every size", () => {
  for (const choice of [{ preset: "tiny", changes: {} }, { preset: "standard", changes: {} }, { preset: "standard", changes: { warps: 1 } }, { preset: "standard", changes: { warps: 8 } }, { preset: "big", changes: {} }]) {
    const config = configOf(/** @type {import("../../js/ui/gpu.js").Choice} */ (choice)), s = openSession({ config, workload: cube, programs: KERNELS });
    const view = frozenFrame(s.config, finish(s.freeze(0)), cube, s.params), cycle = Math.round((view.first + view.end) / 2), chip = view.chipAt(cycle);
    for (let w = 340; w <= 1300; w += 60) for (let h = 110; h <= 700; h += 10) {
      const { g, texts } = noting();
      paintChip(g, w, h, chip, { config, stage: "Pixels", selected: null, core: 1, done: false, instruction: () => "FMAD r12, r11, r4, r12", pickCore() {}, pickLane() {} });
      const where = `${JSON.stringify(choice)} ${w} × ${h}`;
      texts.forEach((a, i) => {
        assert.ok(a.y >= -1 && a.b <= h + 1, `${where}: "${a.says}" leaves the drawing`);
        for (const b of texts.slice(i + 1)) assert.ok(a.r <= b.x || b.r <= a.x || a.b <= b.y || b.b <= a.y, `${where}: "${a.says}" lies over "${b.says}"`);
      });
    }
  }
});
