// The chip view at many sizes, drawn on a canvas that only notes its texts: none lies over
// another, and none leaves the drawing. And nothing is painted over the selected lane's mark.
import assert from "node:assert/strict";
import { test } from "node:test";
import { finish, openSession } from "../../js/run/session.js";
import { paintChip } from "../../js/ui/chip.js";
import { frozenFrame } from "../../js/ui/frozen.js";
import { configOf } from "../../js/run/gpu.js";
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
    const config = configOf(/** @type {import("../../js/run/gpu.js").Choice} */ (choice)), s = openSession({ config, workload: cube, programs: KERNELS });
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

test("nothing in a core is painted over the selected lane's white mark, on every GPU and at every size", () => {
  for (const choice of [{ preset: "tiny", changes: {} }, { preset: "standard", changes: {} }, { preset: "big", changes: { warps: 8 } }]) {
    const config = configOf(/** @type {import("../../js/run/gpu.js").Choice} */ (choice)), s = openSession({ config, workload: cube, programs: KERNELS });
    const view = frozenFrame(s.config, finish(s.freeze(0)), cube, s.params), cycle = Math.round((view.first + view.end) / 2), chip = view.chipAt(cycle);
    const place = chip.places.findIndex((p) => p.who), { warps, lanes } = config, who = /** @type {{thread: number}} */ (chip.places[place].who);
    for (let w = 340; w <= 1300; w += 120) for (let h = 110; h <= 700; h += 60) for (const lane of [0, 1, lanes - 1]) {
      // every box that is filled or outlined, in the order of painting
      /** @type {{x: number, y: number, r: number, b: number, white: boolean}[]} */ const boxes = [];
      let at = [0, 0, 0, 0];
      /** @type {Record<string, any>} */ const own = {
        measureText: () => ({ width: 10 }),
        roundRect: (/** @type {number[]} */ ...r) => { at = r; },
        fill: () => boxes.push({ x: at[0], y: at[1], r: at[0] + at[2], b: at[1] + at[3], white: false }),
        stroke: () => boxes.push({ x: at[0], y: at[1], r: at[0] + at[2], b: at[1] + at[3], white: own.strokeStyle === "#fff" && at[2] === at[3] }),
        strokeRect: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ a, /** @type {number} */ b) => boxes.push({ x, y, r: x + a, b: y + b, white: own.strokeStyle === "#fff" }),
        beginPath: () => { at = [-9, -9, 0, 0]; },
      };
      const g = /** @type {CanvasRenderingContext2D} */ (/** @type {unknown} */ (new Proxy(own, { get: (o, k) => (k in o ? o[/** @type {string} */ (k)] : () => ({ addColorStop() {} })), set: (o, k, v) => { o[/** @type {string} */ (k)] = v; return true; } })));
      const core = Math.floor(place / warps), selected = /** @type {any} */ ({ launch: chip.launch, core, warp: place % warps, thread: who.thread + lane });
      paintChip(g, w, h, chip, { config, stage: "Pixels", selected, core, done: false, instruction: () => "", pickCore() {}, pickLane() {} });
      const i = boxes.findIndex((b) => b.white), mark = boxes[i], where = `${choice.preset} ${w} × ${h}, lane ${lane}`;
      if (i < 0) continue; // too small for single lanes
      for (const b of boxes.slice(i + 1)) assert.ok(b.r <= mark.x || b.x >= mark.r || b.b <= mark.y || b.y >= mark.b, `${where}: something is painted over the mark`);
    }
  }
});

test("the warps of a core stay inside it, on every GPU and at every size", () => {
  for (const choice of [{ preset: "tiny", changes: {} }, { preset: "standard", changes: { warps: 8 } }, { preset: "standard", changes: { cores: 8, lanes: 4, warps: 8 } }, { preset: "big", changes: {} }, { preset: "big", changes: { warps: 8 } }]) {
    const config = configOf(/** @type {import("../../js/run/gpu.js").Choice} */ (choice)), s = openSession({ config, workload: cube, programs: KERNELS });
    const view = frozenFrame(s.config, finish(s.freeze(0)), cube, s.params), chip = view.chipAt(Math.round((view.first + view.end) / 2));
    for (let w = 340; w <= 1300; w += 120) for (let h = 110; h <= 700; h += 20) for (const fill of [false, true]) {
      /** @type {number[][]} */ const boxes = [];
      /** @type {Record<string, any>} */ const own = { measureText: () => ({ width: 10 }), roundRect: (/** @type {number[]} */ ...r) => { boxes.push(r); } };
      const g = /** @type {CanvasRenderingContext2D} */ (/** @type {unknown} */ (new Proxy(own, { get: (o, k) => (k in o ? o[/** @type {string} */ (k)] : () => ({ addColorStop() {} })), set: (o, k, v) => { o[/** @type {string} */ (k)] = v; return true; } })));
      const inner = Math.min(w, 1240), cores = paintChip(g, w, h, chip, { config, stage: "Pixels", selected: null, core: 0, done: false, fill, instruction: () => "", pickCore() {}, pickLane() {} }).filter((x) => !x.spot).map((x) => [x.x - (w - inner >> 1), x.y, x.w, x.h]);
      // what is painted between one core and the next belongs to the first
      const starts = cores.map((c) => boxes.findIndex((b) => c.every((v, i) => Math.abs(v - b[i]) < 1)));
      assert.equal(starts.length, config.cores);
      assert.ok(!starts.includes(-1));
      for (let k = 0; k + 1 < starts.length; k++) for (const b of boxes.slice(starts[k] + 1, starts[k + 1])) {
        const c = cores[k];
        assert.ok(b[2] > 0 && b[3] > 0 && b[0] >= c[0] && b[1] >= c[1] && b[0] + b[2] <= c[0] + c[2] && b[1] + b[3] <= c[1] + c[3], `${JSON.stringify(choice)} ${w} × ${h}${fill ? ", filled" : ""}: a warp leaves core ${k + 1}: ${b.slice(0, 4).map(Math.round)} in ${c.map(Math.round)}`);
      }
    }
  }
});
