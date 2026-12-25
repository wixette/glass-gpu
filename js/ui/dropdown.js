// A button that opens a list under itself, to choose one of a few. The browser's own list is
// drawn by the system: where it opens differs from one computer, phone and window to the
// next, and no style reaches it. As in the 8800 simulator. The page draws the list, so
// the keys that a list has are handled here (docs/ui-design.md, "Keys").
import { about } from "../l10n/l10n.js";

/** The space between a button and its list, and between the list and the window's edge. */
const APART = 6, EDGE = 8;

/**
 * The list is a <ul role="listbox"> right after its button, in an element that is its own. If it
 * is a popover, it lies above everything, a dialog too, and opens upward where there is more room.
 * @param {HTMLElement} button @param {HTMLElement} list @param {(value: string) => void} choose  called when the list has closed
 */
export function createDropdown(button, list, choose) {
  const items = () => /** @type {HTMLElement[]} */ ([...list.children]);
  const floats = list.popover === "manual";
  /** What is listened to on the whole page, only while the list is open. @type {AbortController | null} */
  let watch = null;
  const isOpen = () => !!watch;
  const close = (focus = false) => {
    if (!watch) return;
    watch.abort(); watch = null;
    if (!floats) list.hidden = true; else if (list.isConnected) list.hidePopover();
    button.setAttribute("aria-expanded", "false");
    if (focus) button.focus();
  };
  const place = () => {
    const b = button.getBoundingClientRect(), under = innerHeight - b.bottom - APART - EDGE, over = b.top - APART - EDGE;
    list.style.minWidth = `${b.width}px`; list.style.maxHeight = "";
    const { width, height } = list.getBoundingClientRect(), up = height > under && over > under, h = Math.min(height, up ? over : under);
    list.style.maxHeight = `${h}px`;
    list.style.top = `${up ? b.top - APART - h : b.bottom + APART}px`;
    // one that is wider than its button reaches over it toward the middle
    list.style.left = `${Math.max(EDGE, Math.min(b.left + b.right > innerWidth ? b.right - width : b.left, innerWidth - width - EDGE))}px`;
  };
  const open = () => {
    watch = new AbortController();
    const { signal } = watch, inside = (/** @type {Event} */ e) => list.contains(/** @type {Node} */ (e.target));
    // a press anywhere else closes it
    document.addEventListener("pointerdown", (e) => { if (!inside(e) && !button.contains(/** @type {Node} */ (e.target))) close(); }, { signal });
    if (floats) {
      list.showPopover();
      place();
      // it doesn't move with its button, so it closes when that moves
      window.addEventListener("resize", () => close(), { signal });
      document.addEventListener("scroll", (e) => { if (!inside(e)) close(); }, { signal, capture: true });
    } else list.hidden = false;
    button.setAttribute("aria-expanded", "true");
    (items().find((e) => e.ariaSelected === "true") ?? items()[0])?.focus();
  };
  const pick = (/** @type {EventTarget | null} */ e) => { const item = /** @type {HTMLElement | null} */ (/** @type {Element} */ (e).closest("[role=option]")); if (item) { close(true); choose(item.dataset.value ?? ""); } };
  button.addEventListener("click", () => (isOpen() ? close() : open()));
  button.addEventListener("keydown", (e) => { if ((e.key === "ArrowDown" || (floats && e.key === "ArrowUp")) && !isOpen()) { e.preventDefault(); open(); } });
  list.addEventListener("click", (e) => pick(e.target));
  // and so does going on with Tab
  list.addEventListener("focusout", (e) => { const to = /** @type {Node | null} */ (e.relatedTarget); if (to && !list.contains(to) && to !== button) close(); });
  list.addEventListener("keydown", (e) => {
    const all = items(), at = all.indexOf(/** @type {HTMLElement} */ (document.activeElement)), n = all.length;
    const to = /** @type {Record<string, number>} */ ({ ArrowDown: (at + 1) % n, ArrowUp: (at + n - 1) % n, Home: 0, End: n - 1 })[e.key];
    if (to !== undefined) all[to].focus();
    else if (e.key === "Enter" || e.key === " ") pick(document.activeElement);
    else if (e.key === "Escape") close(true);
    else return;
    // a key that the list takes is its alone: Escape leaves a menu around it open
    e.preventDefault(); e.stopPropagation();
  });
  return {
    /** @param {{value: string, label: string, lang?: string}[]} choices @param {string} now  the value of the chosen one @param {string} mark  drawn beside it */
    fill(choices, now, mark) {
      list.innerHTML = choices.map(({ value, label, lang }) => `<li role="option" tabindex="-1" data-value="${value}" aria-selected="${value === now}"${lang ? ` lang="${lang}"` : ""}><i>${value === now ? mark : ""}</i>${label}</li>`).join("");
    },
    close,
  };
}

/**
 * A button that shows which one is chosen, and has a list of all of them. It is as wide as the
 * longest needs, so that nothing beside it moves when another one is chosen.
 * @param {HTMLElement} button @param {HTMLElement} list  a popover @param {{tick: string, arrow: string}} icons @param {(value: string) => void} [choose]
 */
export function createSelect(button, list, icons, choose) {
  let name = "", value = "";
  /** @type {{value: string, label: string}[]} */ let choices = [];
  const show = () => {
    button.innerHTML = `<span class="all">${choices.map((c) => `<span${c.value === value ? ` class="on"` : ""}>${c.label}</span>`).join("")}</span>${icons.arrow}`;
    button.setAttribute("aria-label", about(name, choices.find((c) => c.value === value)?.label ?? ""));
    dropdown.fill(choices, value, icons.tick);
  };
  const set = (/** @type {string} */ v) => { if (v !== value) { value = v; show(); } };
  const dropdown = createDropdown(button, list, (v) => { set(v); choose?.(v); });
  return {
    /** @param {string} what  the setting's name @param {{value: string, label: string}[]} all @param {string} now */
    fill(what, all, now) { name = what; choices = all; value = now; show(); },
    set,
    get value() { return value; },
  };
}
