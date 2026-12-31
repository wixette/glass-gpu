// The code panel of the core view (U16, U64): the running kernel as one list, as in a code
// editor. Its instructions stand in parts, and over each part is a comment that says what the
// part is for (U15). It is HTML beside the canvas, so it has focus, keys and text of its own.
//
// From the left, a line has what an editor's margin has: the marks (where an editor has its
// breakpoints, here the warps), the number, and the arrow that folds a part away. A folded part
// is its comment, with "⋯" after it.
//
// Two things are shown on the lines, and they never look alike:
// - where the warps are: a gray band on the selected warp's line, and each warp's mark by its line;
//   both follow time. In a folded part they are on its comment;
// - the line the learner marked: a white outline, as every selection (U6). It stays while time
//   moves. "Earlier" and "Later" go to the cycles in which the selected warp runs it.
//
// Keys, with focus in the list (U17), as in a tree: Up and Down go from line to line, Page Up and
// Page Down by ten, Home and End to the first and the last; this marks an instruction. Left goes to
// the part's comment, and folds it; Right unfolds it, and goes in. Enter or Space on a comment folds
// or unfolds; on an instruction it goes later, Shift+Enter earlier; Escape takes the mark away.

import { t } from "../l10n/l10n.js";
import { colored, esc } from "./ink.js";
import { paintState } from "./paint.js";

/**
 * @typedef {object} CodeModel
 * @property {string} key        what the lines are; when it changes, they are made again
 * @property {string} title
 * @property {boolean} [alone]   the core has room for one thread only, so there is no need to say which warp
 * @property {string[]} rows     the instructions
 * @property {Record<string, number>} labels  the names of places to jump to, each with the instruction that it stands before
 * @property {{text: string, from: number, to: number, folded: boolean}[]} parts  their comments, each with its first and last instruction; none if the kernel has no comments
 * @property {{row: number, state: number}[]} warps  each warp of the core: the row it is at (-1 if none) and its state
 * @property {number} selected   the selected warp, inside the core
 * @property {number} mark       the marked row, -1 if none; its part is never folded
 * @property {{earlier: number, later: number, now: boolean}} when  for the marked row: the cycles the
 *   selected warp runs it before and after this one (-1 if none), and whether it runs it in this cycle
 */

/**
 * @typedef {object} CodeActs
 * @property {(row: number) => void} mark      -1 takes the mark away
 * @property {(dir: -1 | 1) => void} go        to the cycle before or after this one in which the selected warp runs the marked row
 * @property {(part: number, folded: boolean) => void} fold
 * @property {(folded: boolean) => void} foldAll
 */

/** The width of a warp's mark. Eight of them stand closer, to leave room for the code. @param {number} warps */
const markOf = (warps) => (warps > 4 ? 9 : 12);

/**
 * @param {HTMLElement} root  the panel: a header with the title and the button that folds all, the list, and the line under it
 * @param {CodeActs} acts
 * @param {{open: string, folded: string, foldAll: string, unfoldAll: string}} arrows  the icons beside a comment, and on the button for all of them
 */
export function codePanel(root, acts, arrows) {
  const $ = (/** @type {string} */ s) => /** @type {HTMLElement} */ (root.querySelector(s));
  const list = $("ol"), title = $("h3"), nums = $(".nums"), when = $(".when"), whenText = $(".when span"), all = $(".all");
  const earlier = /** @type {HTMLButtonElement} */ ($(".earlier")), later = /** @type {HTMLButtonElement} */ ($(".later"));
  /** @type {CodeModel | null} */ let model = null;
  let key = "", lastLine = -1, warpCount = -1;
  /** The part whose comment the keys are on, -1 if they are on an instruction or on nothing. */ let cursor = -1;
  /** The lines as they stand, folded or not, and which of them each instruction and each comment is. */
  let lines = /** @type {HTMLElement[]} */ ([]), rowAt = /** @type {number[]} */ ([]), partAt = /** @type {number[]} */ ([]);
  /** @type {Set<number>} */ let marked = new Set();

  const partOf = (/** @type {CodeModel} */ m, /** @type {number} */ row) => m.parts.findIndex((p) => row >= p.from && row <= p.to);
  /** The line on which an instruction is seen: its own, or its part's comment. @param {CodeModel} m @param {number} row */
  const lineOf = (m, row) => { const p = partOf(m, row); return p >= 0 && m.parts[p].folded ? partAt[p] : rowAt[row] ?? -1; };

  /** Scrolls the list, not the page, so that a line is in view, and with a part's first line its comment. @param {number} at */
  function keep(at) {
    const li = lines[at];
    if (!li) return;
    const first = lines[at - 1]?.dataset.part !== undefined && li.dataset.row !== undefined ? lines[at - 1] : li, pad = 6;
    const top = first.offsetTop - list.offsetTop, bottom = li.offsetTop - list.offsetTop + li.offsetHeight;
    if (top < list.scrollTop + pad) list.scrollTop = Math.max(0, top - pad);
    else if (bottom > list.scrollTop + list.clientHeight - pad) list.scrollTop = bottom - list.clientHeight + pad;
  }
  // while the panel is hidden, nothing can be scrolled: the selected warp's line comes into view when it is shown
  let height = 0;
  new ResizeObserver(() => { if (!height && list.clientHeight && lastLine >= 0) keep(lastLine); height = list.clientHeight; }).observe(list);

  /** @param {number} part @param {boolean} folded */
  function fold(part, folded) { cursor = part; acts.fold(part, folded); }

  list.addEventListener("click", (e) => {
    const li = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest("li"));
    // the end of a drag that selects text is no press
    if (!li || !model || !(getSelection()?.isCollapsed ?? true)) return;
    if (li.dataset.part !== undefined) fold(Number(li.dataset.part), !model.parts[Number(li.dataset.part)].folded);
    else { cursor = -1; acts.mark(Number(li.dataset.row)); }
  });
  /** Puts the keys on a line: an instruction is marked, a comment isn't. @param {number} at */
  function goTo(at) {
    const { part, row } = lines[at].dataset;
    cursor = part === undefined ? -1 : Number(part);
    acts.mark(row === undefined ? -1 : Number(row));
    keep(at);
  }
  list.addEventListener("keydown", (e) => {
    if (!model) return;
    const m = model, seen = lines.flatMap((li, i) => (li.hidden ? [] : [i]));
    const on = cursor >= 0 ? partAt[cursor] : m.mark >= 0 ? rowAt[m.mark] : -1, from = seen.indexOf(on >= 0 ? on : Math.max(0, lineOf(m, m.warps[m.selected]?.row ?? 0)));
    const to = /** @type {Record<string, number>} */ ({ ArrowUp: from - 1, ArrowDown: from + 1, PageUp: from - 10, PageDown: from + 10, Home: 0, End: seen.length - 1 })[e.key];
    if (to !== undefined) {
      e.preventDefault();
      // the first key only marks where the warp is
      goTo(seen[on < 0 && (e.key === "ArrowUp" || e.key === "ArrowDown") ? from : Math.max(0, Math.min(seen.length - 1, to))]);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      const part = cursor >= 0 ? cursor : partOf(m, on >= 0 ? m.mark : m.warps[m.selected]?.row ?? 0), open = e.key === "ArrowRight";
      if (part < 0) return;
      if (cursor < 0) { if (!open) goTo(partAt[part]); } else if (m.parts[part].folded === open) fold(part, !open); else if (open) goTo(partAt[part] + 1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (cursor >= 0) fold(cursor, !m.parts[cursor].folded);
      else if (m.mark >= 0) acts.go(e.shiftKey ? -1 : 1);
    } else if (e.key === "Escape" && on >= 0) {
      e.preventDefault();
      cursor = -1;
      acts.mark(-1);
    }
  });
  all.addEventListener("click", () => { cursor = -1; if (model) acts.foldAll(!model.parts.every((p) => p.folded)); });
  earlier.addEventListener("click", () => acts.go(-1));
  later.addEventListener("click", () => acts.go(1));

  /** Writes the lines. @param {CodeModel} m */
  function write(m) {
    const margin = `<span class="w" style="width:${m.warps.length * markOf(m.warps.length)}px"></span>`;
    list.classList.toggle("tight", m.warps.length > 4);
    // a label stands over its instruction, and has no number, since it is none
    /** @type {Map<number, string[]>} */ const labels = new Map();
    for (const [name, r] of Object.entries(m.labels)) labels.set(r, [...(labels.get(r) ?? []), name]);
    const html = m.rows.map((s, r) => {
      const [line, note] = s.split(/\s*;\s*/, 2), ins = line.replace(/^\s*[A-Za-z_]\w*\s*:\s*/, ""), over = (labels.get(r) ?? []).map((name) => `<b class="label name">${esc(name)}:</b>`).reverse().join(""), n = m.parts.findIndex((p) => p.from === r), p = m.parts[n];
      // "⋯" stays on the line of the last word, or of the last signs where words have no space between them
      const start = p ? p.text.replace(/(?:[^\s\u2e80-\u9fff\uff00-\uffef]+|\S{2})$/, "") : "";
      const comment = p ? `<li role="treeitem" aria-level="1" id="code-part-${n}" class="note" data-part="${n}">${margin}<span class="n"></span><span class="f">${arrows.open}${arrows.folded}</span><span class="s">${esc(start)}<span class="last">${esc(p.text.slice(start.length))}<b title="${esc(p.from === p.to ? t("code.line", { n: p.from }) : t("code.lines", { from: p.from, to: p.to }))}">⋯</b></span></span></li>` : "";
      return `${comment}<li role="treeitem" aria-level="${m.parts.length ? 2 : 1}" id="code-${r}" data-row="${r}">${margin}<span class="n">${r}</span><span class="f"></span><span class="s"><code>${colored(ins)}</code>${note ? `<em>${esc(note)}</em>` : ""}${over}</span></li>`;
    });
    list.innerHTML = html.join("");
    lines = /** @type {HTMLElement[]} */ ([...list.children]);
    rowAt = []; partAt = [];
    lines.forEach((li, i) => { if (li.dataset.part !== undefined) partAt.push(i); else rowAt.push(i); });
    marked = new Set();
    lastLine = -1; cursor = -1;
  }

  /** @param {CodeModel} m */
  function update(m) {
    model = m;
    if (m.key !== key) { key = m.key; write(m); }
    m.parts.forEach((p, n) => {
      const li = lines[partAt[n]];
      if (li.getAttribute("aria-expanded") === String(!p.folded)) return;
      li.setAttribute("aria-expanded", String(!p.folded));
      for (let r = p.from; r <= p.to; r++) lines[rowAt[r]].hidden = p.folded;
      lastLine = -1;
    });
    title.textContent = m.title;
    all.hidden = !m.parts.length;
    const allFolded = m.parts.every((p) => p.folded), does = t(allFolded ? "code.unfold" : "code.fold");
    if (all.title !== does) { all.innerHTML = allFolded ? arrows.unfoldAll : arrows.foldAll; all.title = does; all.setAttribute("aria-label", does); }
    if (warpCount !== m.warps.length) {
      warpCount = m.warps.length;
      nums.style.width = `${warpCount * markOf(warpCount)}px`;
    }
    nums.innerHTML = m.warps.map((_, i) => `<span class="${i === m.selected ? "on" : ""}">${i + 1}</span>`).join("");

    // where the warps are
    for (const i of marked) { lines[i].classList.remove("now"); /** @type {HTMLElement} */ (lines[i].firstElementChild).replaceChildren(); }
    marked = new Set();
    const mark = markOf(m.warps.length);
    /** @type {Map<number, {i: number, state: number}[]>} */ const at = new Map();
    m.warps.forEach((w, i) => { const l = w.row >= 0 && w.state ? lineOf(m, w.row) : -1; if (l >= 0) at.set(l, [...(at.get(l) ?? []), { i, state: w.state }]); });
    for (const [l, here] of at) {
      marked.add(l);
      const c = document.createElement("canvas"), k = devicePixelRatio || 1;
      c.width = m.warps.length * mark * k; c.height = mark * k;
      c.style.width = `${m.warps.length * mark}px`; c.style.height = `${mark}px`;
      c.setAttribute("aria-hidden", "true");
      const g = /** @type {CanvasRenderingContext2D} */ (c.getContext("2d"));
      g.scale(k, k);
      for (const { i, state } of here) paintState(g, state, i * mark + 1, 1, mark - 2, mark - 2);
      /** @type {HTMLElement} */ (lines[l].firstElementChild).append(c);
    }
    const row = m.warps[m.selected]?.row ?? -1, mine = row >= 0 ? lineOf(m, row) : -1;
    if (mine >= 0) { lines[mine].classList.add("now"); marked.add(mine); }
    if (mine !== lastLine && mine >= 0) keep(mine);
    lastLine = mine;

    // the line the learner marked, or the comment that the keys are on
    for (const li of list.querySelectorAll("[aria-selected=true], .cursor")) { li.removeAttribute("aria-selected"); li.classList.remove("cursor"); }
    const sel = m.mark >= 0 ? lines[rowAt[m.mark]] : null, on = sel ?? lines[partAt[cursor]] ?? null;
    sel?.setAttribute("aria-selected", "true");
    if (on !== sel) on?.classList.add("cursor");
    if (on) list.setAttribute("aria-activedescendant", on.id); else list.removeAttribute("aria-activedescendant");

    // when the selected warp runs it
    const warp = m.selected + 1, what = m.mark < 0 ? "" : t("code.line", { n: m.mark });
    earlier.hidden = later.hidden = m.mark < 0;
    if (m.mark < 0) whenText.textContent = m.alone ? t("code.pickLineAlone") : t("code.pickLine", { warp });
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
