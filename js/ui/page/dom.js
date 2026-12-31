// Small helpers for the page's own elements, and what its size and the reader's system ask for.
import { ICONS } from "../../../vendor/material-symbols/icons.js";

/** @param {string} id */
export const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
export const canvas = (/** @type {string} */ id) => /** @type {HTMLCanvasElement} */ ($(id));
/** The page's own style: the dock's size is in it. */
export const root = document.documentElement.style;

// the same conditions as in css/style.css
export const side = matchMedia("(max-height: 520px) and (orientation: landscape)");
/** A phone, upright: words are short, and the parts of a core take turns. */
export const phone = () => innerWidth < 600 && !side.matches;
/** The dock is under the machine, not beside it. */
export const below = () => (innerWidth < 900 || innerHeight >= innerWidth) && !side.matches;
/** The reader's system asks for less motion. */
export const STILL = matchMedia("(prefers-reduced-motion: reduce)");

export const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));

/** @typedef {keyof typeof ICONS} Icon */
/** An icon of Material Symbols, as inline SVG. @param {Icon} name */
export const icon = (name) => `<svg class="icon" viewBox="0 -960 960 960" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;
export const TICK = icon("check");

/**
 * The arrows, Home and End move the focus through a row or a column of buttons (K3).
 * @param {HTMLElement} box @param {string} which @param {(b: HTMLElement) => void} [then]
 */
export const arrows = (box, which, then) => box.addEventListener("keydown", (e) => {
  const all = /** @type {HTMLElement[]} */ ([...box.querySelectorAll(which)]).filter((b) => b.offsetParent), i = all.indexOf(/** @type {HTMLElement} */ (document.activeElement));
  const to = /** @type {Record<string, number>} */ ({ ArrowLeft: i - 1, ArrowUp: i - 1, ArrowRight: i + 1, ArrowDown: i + 1, Home: 0, End: all.length - 1 })[e.key];
  if (i < 0 || to === undefined) return;
  e.preventDefault();
  const b = all[(to + all.length) % all.length];
  b.focus();
  then?.(b);
});
