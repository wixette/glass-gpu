// The code panel of the core view (U16): the running kernel as a list of instructions, or in
// plain words (U15). It is HTML beside the canvas, so it has focus, keys and text of its own.
//
// Two things are shown on the lines, and they never look alike:
// - where the warps are: a gray band on the selected warp's line, and each warp's mark by its line;
//   both follow time;
// - the line the learner marked: a white outline, as every selection (U6). It stays while time
//   moves. "Earlier" and "Later" go to the cycles in which the selected warp runs it.
//
// Keys, with focus in the list (U17): Up and Down move the mark, Page Up and Page Down by ten,
// Home and End to the first and the last; Enter or Space goes later, Shift+Enter earlier;
// Escape takes the mark away.

import { t } from "../l10n/l10n.js";
import { paintState } from "./paint.js";

/**
 * @typedef {object} CodeModel
 * @property {string} key        what the rows are; when it changes, they are made again
 * @property {string} title
 * @property {boolean} [alone]   the core has room for one thread only, so there is no need to say which warp
 * @property {string[]} rows     the instructions, or the sentences
 * @property {boolean} plain     the rows are sentences
 * @property {boolean} canPlain  the kernel has sentences
 * @property {{row: number, state: number}[]} warps  each warp of the core: the row it is at (-1 if none) and its state
 * @property {number} selected   the selected warp, inside the core
 * @property {number} mark       the marked row, -1 if none
 * @property {{earlier: number, later: number, now: boolean}} when  for the marked row: the cycles the
 *   selected warp runs it before and after this one (-1 if none), and whether it runs it in this cycle
 */

/**
 * @typedef {object} CodeActs
 * @property {(row: number) => void} mark      -1 takes the mark away
 * @property {(dir: -1 | 1) => void} go        to the cycle before or after this one in which the selected warp runs the marked row
 * @property {(plain: boolean) => void} show   instructions or plain words
 */

const MARK = 12;

/** @param {string} s */
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * @param {HTMLElement} root  the panel: a header with the title and the switch, the list, and the line under it
 * @param {CodeActs} acts
 */
export function codePanel(root, acts) {
  const $ = (/** @type {string} */ s) => /** @type {HTMLElement} */ (root.querySelector(s));
  const list = $("ol"), title = $("h3"), nums = $(".nums"), when = $(".when"), whenText = $(".when span");
  const earlier = /** @type {HTMLButtonElement} */ ($(".earlier")), later = /** @type {HTMLButtonElement} */ ($(".later"));
  /** @type {CodeModel | null} */ let model = null;
  let key = "", lastRow = -2, warpCount = -1;
  /** @type {Set<number>} */ let marked = new Set();

  const row = (/** @type {number} */ r) => /** @type {HTMLElement | null} */ (list.children[r] ?? null);

  /** Scrolls the list, not the page, so that the row is in view. @param {number} r */
  function keep(r) {
    const li = row(r);
    if (!li) return;
    const top = li.offsetTop - list.offsetTop, pad = 6;
    if (top < list.scrollTop + pad) list.scrollTop = Math.max(0, top - pad);
    else if (top + li.offsetHeight > list.scrollTop + list.clientHeight - pad) list.scrollTop = top + li.offsetHeight - list.clientHeight + pad;
  }

  list.addEventListener("click", (e) => {
    const li = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest("li"));
    if (li) acts.mark(Number(li.dataset.row));
  });
  list.addEventListener("keydown", (e) => {
    if (!model) return;
    const n = model.rows.length, from = model.mark >= 0 ? model.mark : Math.max(0, model.warps[model.selected]?.row ?? 0);
    const to = /** @type {Record<string, number>} */ ({ ArrowUp: from - 1, ArrowDown: from + 1, PageUp: from - 10, PageDown: from + 10, Home: 0, End: n - 1 })[e.key];
    if (to !== undefined) {
      e.preventDefault();
      // the first key only marks where the warp is
      const r = model.mark < 0 && (e.key === "ArrowUp" || e.key === "ArrowDown") ? from : Math.max(0, Math.min(n - 1, to));
      acts.mark(r);
      keep(r);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (model.mark >= 0) acts.go(e.shiftKey ? -1 : 1);
    } else if (e.key === "Escape" && model.mark >= 0) {
      e.preventDefault();
      acts.mark(-1);
    }
  });
  for (const b of root.querySelectorAll(".switch button")) b.addEventListener("click", () => acts.show(/** @type {HTMLElement} */ (b).dataset.v === "plain"));
  earlier.addEventListener("click", () => acts.go(-1));
  later.addEventListener("click", () => acts.go(1));

  /** @param {CodeModel} m */
  function update(m) {
    model = m;
    if (m.key !== key) {
      key = m.key;
      marked = new Set();
      lastRow = -2;
      list.innerHTML = m.rows.map((s, r) => {
        const head = `<span class="w" style="width:${m.warps.length * MARK}px"></span>`;
        if (m.plain) return `<li role="option" id="code-${r}" data-row="${r}">${head}<span class="s">${r + 1}. ${esc(s)}</span></li>`;
        const [ins, note] = s.split(/\s*;\s*/, 2);
        return `<li role="option" id="code-${r}" data-row="${r}">${head}<span class="n">${r}</span><span class="s">${esc(ins)}${note ? `<em>; ${esc(note)}</em>` : ""}</span></li>`;
      }).join("");
      list.classList.toggle("plain", m.plain);
    }
    title.textContent = m.title;
    for (const b of root.querySelectorAll(".switch button")) b.setAttribute("aria-pressed", String((/** @type {HTMLElement} */ (b).dataset.v === "plain") === m.plain));
    /** @type {HTMLElement} */ ($(".switch")).hidden = !m.canPlain;
    if (warpCount !== m.warps.length) {
      warpCount = m.warps.length;
      nums.style.width = `${warpCount * MARK}px`;
    }
    nums.innerHTML = m.warps.map((_, i) => `<span class="${i === m.selected ? "on" : ""}">${i + 1}</span>`).join("");

    // where the warps are
    for (const r of marked) { const li = row(r); if (li) { li.classList.remove("now"); /** @type {HTMLElement} */ (li.firstElementChild).replaceChildren(); } }
    marked = new Set();
    /** @type {Map<number, {i: number, state: number}[]>} */ const at = new Map();
    m.warps.forEach((w, i) => { if (w.row >= 0 && w.state) at.set(w.row, [...(at.get(w.row) ?? []), { i, state: w.state }]); });
    for (const [r, here] of at) {
      const li = row(r);
      if (!li) continue;
      marked.add(r);
      const c = document.createElement("canvas"), k = devicePixelRatio || 1;
      c.width = m.warps.length * MARK * k; c.height = MARK * k;
      c.style.width = `${m.warps.length * MARK}px`; c.style.height = `${MARK}px`;
      c.setAttribute("aria-hidden", "true");
      const g = /** @type {CanvasRenderingContext2D} */ (c.getContext("2d"));
      g.scale(k, k);
      for (const { i, state } of here) paintState(g, state, i * MARK + 1, 1, MARK - 2, MARK - 2);
      /** @type {HTMLElement} */ (li.firstElementChild).append(c);
    }
    const mine = m.warps[m.selected]?.row ?? -1;
    if (mine >= 0) row(mine)?.classList.add("now");
    if (mine >= 0) marked.add(mine);
    if (mine !== lastRow && mine >= 0) keep(mine);
    lastRow = mine;

    // the line the learner marked
    for (const li of list.querySelectorAll("[aria-selected=true]")) li.setAttribute("aria-selected", "false");
    const sel = m.mark >= 0 ? row(m.mark) : null;
    sel?.setAttribute("aria-selected", "true");
    if (sel) list.setAttribute("aria-activedescendant", sel.id); else list.removeAttribute("aria-activedescendant");

    // when the selected warp runs it
    const warp = m.selected + 1, what = m.mark < 0 ? "" : t(m.plain ? "code.sentence" : "code.line", { n: m.plain ? m.mark + 1 : m.mark });
    earlier.hidden = later.hidden = m.mark < 0;
    if (m.mark < 0) whenText.textContent = m.alone ? t(m.plain ? "code.pickSentenceAlone" : "code.pickLineAlone") : t(m.plain ? "code.pickSentence" : "code.pickLine", { warp });
    else if (m.when.now) whenText.textContent = t("code.runsNow", { what, warp });
    else if (m.when.earlier < 0 && m.when.later < 0) whenText.textContent = t("code.never", { what, warp });
    else whenText.textContent = t("code.runs", { what, warp });
    earlier.disabled = m.when.earlier < 0;
    later.disabled = m.when.later < 0;
    const tip = (/** @type {HTMLButtonElement} */ b, /** @type {number} */ cycle, /** @type {string} */ yes, /** @type {string} */ no) => {
      const s = cycle >= 0 ? t(yes, { warp, cycle }) : t(no, { warp });
      b.title = s; b.setAttribute("aria-label", s);
    };
    tip(earlier, m.when.earlier, "code.earlierTip", "code.noEarlier");
    tip(later, m.when.later, "code.laterTip", "code.noLater");
    when.classList.toggle("on", m.mark >= 0);
  }

  return { update, list };
}
