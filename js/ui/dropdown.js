// A button that opens a list under itself, to choose one of a few. The browser's own list is
// drawn by the system: where it opens differs from one computer, phone and window to the
// next, and no style reaches it. As in the 8800 simulator. The page draws the list, so
// the keys that a list has are handled here (docs/ui-design.md, "Keys").

/**
 * The list is a <ul role="listbox"> right after its button, in an element that is its own.
 * @param {HTMLElement} button @param {HTMLElement} list @param {(value: string) => void} choose  called when the list has closed
 */
export function createDropdown(button, list, choose) {
  const items = () => /** @type {HTMLElement[]} */ ([...list.children]);
  const isOpen = () => !list.hidden;
  const close = (focus = false) => { list.hidden = true; button.setAttribute("aria-expanded", "false"); if (focus) button.focus(); };
  const open = () => { list.hidden = false; button.setAttribute("aria-expanded", "true"); (items().find((e) => e.ariaSelected === "true") ?? items()[0])?.focus(); };
  const pick = (/** @type {EventTarget | null} */ e) => { const item = /** @type {HTMLElement | null} */ (/** @type {Element} */ (e).closest("[role=option]")); if (item) { close(true); choose(item.dataset.value ?? ""); } };
  button.addEventListener("click", () => (isOpen() ? close() : open()));
  button.addEventListener("keydown", (e) => { if (e.key === "ArrowDown" && !isOpen()) { e.preventDefault(); open(); } });
  list.addEventListener("click", (e) => pick(e.target));
  // a press anywhere else closes it, and so does going on with Tab
  document.addEventListener("pointerdown", (e) => { if (isOpen() && !button.contains(/** @type {Node} */ (e.target)) && !list.contains(/** @type {Node} */ (e.target))) close(); });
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
