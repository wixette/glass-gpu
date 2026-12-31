// The dock's one edge, which shares out the room between the machine and the dock.
import { $, below, root } from "./dom.js";

/** @typedef {import("./state.js").Page} Page */

/**
 * @param {Page} page
 */
export function edgePart(page) {
  const { S } = page;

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
      page.keep(low ? { dockheight: kept } : { dockwidth: kept });
    };
    const toggle = () => {
      if (below()) { S.tall = !S.tall; page.draw(); return; }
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
      if (S.tall) { S.tall = false; page.draw(); }
      if (below()) root.setProperty("--dock-h", clamp(from.h + dy, 120, innerHeight - 380) + "px");
      else root.setProperty("--dock-w", clamp(from.w + dx, 280, innerWidth - 640) + "px");
    };
    /** Is the press near enough to the bar in the edge's middle? */
    const onBar = (/** @type {{x: number, y: number}} */ p) => { const r = e.getBoundingClientRect(); return Math.abs(below() ? p.x - r.left - r.width / 2 : p.y - r.top - r.height / 2) <= 48; };
    e.onpointerup = () => { if (from) { if (from.moved) settle(); else if (onBar(from)) toggle(); } from = null; };
    // the way back that can be seen, while the dock covers the stage
    $("lower").onclick = () => { S.tall = false; page.draw(); /** @type {HTMLElement | null} */ ($("levels").querySelector(".on"))?.focus(); };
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
}
