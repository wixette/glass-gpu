// The editor of the Program view (U76): the browser's own text field, so that undo, copying, a
// phone's keyboard and screen readers work by themselves, with the same text drawn behind it in
// colors, with the instructions' numbers beside it and mistakes underlined.
//
// The field is as large as its text, and lies on it, line for line; what scrolls is the box around
// both. So the two can't come apart. A line has the number of its instruction, as in the core view,
// and none if it has no instruction.
//
// Keys (U17, K4): Enter or a click begins writing. Then every key is the text's, also Tab, which goes
// to the next column of the kernels; Escape leads back to the box, from where Tab goes on.
import { spotOf, stopFrom } from "./source.js";

/** @typedef {{line: number, text: string, bad: boolean}} Mark  something underlined: a mistake, or only a warning */
/**
 * What is drawn with the text.
 * @typedef {object} Marks
 * @property {Map<number, number>} numbers  for each line from 1 that has one, its instruction's number
 * @property {Mark[]} marks
 * @property {number} now     the line that the selected thread is at, or 0
 * @property {number} failed  the line in which the GPU stopped, or 0
 */

/** @param {string} s */
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** A line in colors: its code, its remark after `;`, or a comment over a part, `;;`. @param {string} line @param {Mark | undefined} mark */
export function inked(line, mark) {
  if (/^\s*;;/.test(line)) return `<b>${esc(line)}</b>`;
  const at = line.indexOf(";"), code = at < 0 ? line : line.slice(0, at), note = at < 0 ? "" : `<i>${esc(line.slice(at))}</i>`;
  if (!mark) return esc(code) + note;
  const { column, length } = spotOf(line, mark.text);
  // where nothing is written, there is still something to see
  const piece = code.slice(column, column + length) || " ";
  return `${esc(code.slice(0, column))}<u${mark.bad ? ' class="bad"' : ""}>${esc(piece)}</u>${esc(code.slice(column + length))}${note}`;
}

/**
 * @param {HTMLElement} box  scrolls, and has the focus until one writes
 * @param {{changed: () => void, moved: () => void, run: () => void}} acts
 */
export function createEditor(box, acts) {
  const ink = /** @type {HTMLElement} */ (box.querySelector(".ink")), area = /** @type {HTMLTextAreaElement} */ (box.querySelector("textarea"));
  /** What each line of the ink says now. @type {string[]} */ let drawn = [];
  /** @type {Marks} */ let marks = { numbers: new Map(), marks: [], now: 0, failed: 0 };
  let last = 0;

  /** The line that the cursor is on, from 1. */
  const lineNow = () => area.value.slice(0, area.selectionEnd).split("\n").length;
  /** Where a line begins in the text. @param {number} line */
  const startOf = (line) => { let at = 0; for (let i = 1; i < line; i++) { const next = area.value.indexOf("\n", at); if (next < 0) break; at = next + 1; } return at; };

  function draw() {
    const rows = area.value.split("\n"), by = new Map(marks.marks.filter((m) => !m.bad).concat(marks.marks.filter((m) => m.bad).reverse()).map((m) => [m.line, m]));
    const wide = `${Math.max(3, String(marks.numbers.size).length)}ch`;
    if (box.style.getPropertyValue("--digits") !== wide) box.style.setProperty("--digits", wide);
    rows.forEach((row, i) => {
      const n = i + 1, mark = by.get(n), kind = mark?.bad || marks.failed === n ? "bad" : marks.now === n ? "now" : "";
      const html = `<span class="n">${marks.numbers.get(n) ?? ""}</span><span class="s">${inked(row, mark)}\n</span>`, key = kind + html;
      if (drawn[i] === key) return;
      drawn[i] = key;
      const e = ink.children[i] ?? ink.appendChild(document.createElement("div"));
      e.className = kind; e.innerHTML = html;
    });
    drawn.length = rows.length;
    while (ink.children.length > rows.length) ink.lastElementChild?.remove();
  }

  /** Where the cursor is in the ink: the place of the sign before which it stands. */
  function caret() {
    const line = lineNow(), at = area.selectionEnd - startOf(line), s = /** @type {HTMLElement | undefined} */ (ink.children[line - 1]?.lastElementChild ?? undefined);
    if (!s) return null;
    const texts = document.createTreeWalker(s, NodeFilter.SHOW_TEXT), r = document.createRange();
    let left = at;
    for (let n = texts.nextNode(); n; n = texts.nextNode()) {
      const length = n.nodeValue?.length ?? 0;
      if (left <= length) { r.setStart(n, left); r.collapse(true); const b = r.getBoundingClientRect(), row = s.getBoundingClientRect(); return { x: b.left || row.left, top: row.top, bottom: row.bottom }; }
      left -= length;
    }
    return null;
  }
  /** Scrolls so that the cursor is in sight; in the middle, if it is far away. */
  function reveal() {
    const c = caret(), b = box.getBoundingClientRect(), margin = /** @type {HTMLElement | null} */ (ink.querySelector(".n"))?.offsetWidth ?? 48;
    if (!c) return;
    const high = c.bottom - c.top;
    if (c.top < b.top - 2 * high || c.bottom > b.top + box.clientHeight + 2 * high) box.scrollTop += (c.top + c.bottom) / 2 - b.top - box.clientHeight / 2;
    else if (c.top < b.top + high / 2) box.scrollTop -= b.top + high / 2 - c.top;
    else if (c.bottom > b.top + box.clientHeight - high / 2) box.scrollTop += c.bottom - b.top - box.clientHeight + high / 2;
    if (c.x < b.left + margin + 16) box.scrollLeft -= b.left + margin + 48 - c.x;
    else if (c.x > b.left + box.clientWidth - 16) box.scrollLeft += c.x - b.left - box.clientWidth + 48;
  }

  /** Writes in place of what is selected, as if it were typed, so that it can be undone. @param {string} text */
  function type(text) {
    // the only way there is that keeps the browser's undo
    if (!(text ? document.execCommand("insertText", false, text) : document.execCommand("delete"))) {
      area.setRangeText(text, area.selectionStart, area.selectionEnd, "end");
      area.dispatchEvent(new Event("input"));
    }
  }

  /** The selected lines move to the right or to the left. @param {boolean} back */
  function shift(back) {
    const from = area.value.lastIndexOf("\n", area.selectionStart - 1) + 1, to = area.selectionEnd - (area.value[area.selectionEnd - 1] === "\n" ? 1 : 0);
    const text = area.value.slice(from, to).split("\n").map((s) => (back ? s.replace(/^ {1,2}/, "") : s && `  ${s}`)).join("\n");
    area.setSelectionRange(from, to);
    type(text);
    area.setSelectionRange(from, from + text.length);
  }

  area.addEventListener("input", () => { acts.changed(); draw(); reveal(); });
  area.addEventListener("keydown", (e) => {
    if (e.isComposing) return;
    const { selectionStart: from, selectionEnd: to, value } = area, begin = value.lastIndexOf("\n", from - 1) + 1, column = from - begin;
    if (e.key === "Escape") { e.preventDefault(); box.focus({ preventScroll: true }); }
    else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); acts.run(); }
    else if (e.key === "Tab" && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      if (value.slice(from, to).includes("\n")) shift(e.shiftKey);
      else if (!e.shiftKey) type(" ".repeat(stopFrom(column) - column));
      else {
        // back to the column before, or as far as there are blanks
        const blanks = /** @type {RegExpExecArray} */ (/ *$/.exec(value.slice(begin, from)))[0].length, away = Math.min(blanks, column - stopFrom(column, true));
        if (away) { area.setSelectionRange(from - away, from); type(""); }
      }
    } else if (e.key === "Enter" && !e.shiftKey && !e.altKey) {
      // the next line begins under this one
      const blanks = /** @type {RegExpExecArray} */ (/^ */.exec(value.slice(begin, from)))[0];
      if (blanks) { e.preventDefault(); type(`\n${blanks}`); }
    }
    // the browser moves the cursor after this
    setTimeout(() => { if (document.activeElement === area && !["Shift", "Control", "Meta", "Alt"].includes(e.key)) reveal(); });
  });
  box.addEventListener("keydown", (e) => { if (e.target === box && e.key === "Enter" && !e.ctrlKey && !e.metaKey) { e.preventDefault(); area.focus({ preventScroll: true }); reveal(); } else if (e.target === box && e.key === "Enter") { e.preventDefault(); acts.run(); } });
  // a press beside or under the text is a press on its end
  box.addEventListener("click", (e) => { if (e.target === box) area.focus({ preventScroll: true }); });
  document.addEventListener("selectionchange", () => { if (document.activeElement !== area) return; const now = lineNow(); if (now !== last) { last = now; acts.moved(); } });

  return {
    get text() { return area.value; },
    /** The line of the cursor. */
    get line() { return lineNow(); },
    get writing() { return document.activeElement === area; },
    /** Another text: what was typed before can't be undone in it. @param {string} text */
    set(text) { area.value = text; area.setSelectionRange(0, 0); last = 1; box.scrollTop = box.scrollLeft = 0; },
    /** All of the text becomes another one, as if one had typed it: undo brings the old one back. @param {string} text @param {boolean} quiet  without the focus, which would open a phone's keyboard; then it can't be undone */
    replace(text, quiet) {
      if (quiet) { area.value = text; area.setSelectionRange(0, 0); acts.changed(); draw(); box.scrollTop = 0; return; }
      area.focus({ preventScroll: true });
      area.select();
      type(text);
      area.setSelectionRange(0, 0);
      reveal();
    },
    /** @param {Marks} now */
    mark(now) { marks = now; draw(); },
    /** Puts the cursor on a line, at a piece of it. @param {number} line @param {{column: number, length: number}} [spot] @param {boolean} [write]  and the focus */
    goTo(line, spot = { column: 0, length: 0 }, write = false) {
      const at = startOf(line) + spot.column;
      if (write) area.focus({ preventScroll: true });
      area.setSelectionRange(at, Math.min(area.value.length, at + spot.length));
      last = line;
      acts.moved();
      reveal();
    },
    leave() { if (document.activeElement === area) box.focus({ preventScroll: true }); },
    area,
  };
}
