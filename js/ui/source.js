// A program as text (U76): what the Program view shows and the learner changes, and what comes of it
// when it is assembled. The comments over a kernel's parts (plain.js) are written into the text, in
// the reader's language, as lines that begin with `;;`. From there on they belong to the learner, and
// they are read back the same way: each `;;` comment begins a part.
import { assemble } from "../gpu/asm.js";
import { INSTRUCTIONS } from "../gpu/isa.js";

/** @typedef {import("../gpu/asm.js").Message} Message */

/**
 * A program, ready to run and to be shown.
 * @typedef {object} Shown
 * @property {Int32Array} words
 * @property {string[]} args
 * @property {string[]} code       each instruction's line of source
 * @property {Record<string, number>} labels  the names of places to jump to, each with the instruction that it stands before
 * @property {{of: Int8Array | Int16Array, count: number, errors: string[], texts?: string[]}} plain  the part that each
 *   instruction belongs to, from 1, or 0 if it stands before the first; and the parts' comments, where the program brings its own
 */
/** The same with what is wrong in it: if there are errors, it can't run. @typedef {Shown & {lines: Int32Array, errors: Message[], warnings: Message[]}} Checked */

/** How many columns a comment takes: a program can be read beside the dock without scrolling. */
const COLUMNS = 62;
/** Signs that are written without spaces between them, and are twice as wide as a letter. */
const WIDE = /[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]/, KOREAN = /[\uac00-\ud7af]/;
/** What can't begin a line, and what can't end one. */
const CLOSING = /[、。，．：；？！）」』】》…]/, OPENING = /[（「『【《]/;

/** A comment, in lines that fit. @param {string} text @param {number} [columns] @returns {string[]} */
export function wrap(text, columns = COLUMNS) {
  // a line can end at a space between two words, or between two signs that have none between them.
  // Not at a space beside a wide sign: joined again, it would be lost
  const signs = [...text], /** @type {string[]} */ out = [];
  let line = "", width = 0, end = -1, skip = 0;
  signs.forEach((c, i) => {
    const before = signs[i - 1] ?? "", after = signs[i + 1] ?? "";
    if (c === " " && line && !WIDE.test(before) && !WIDE.test(after)) { end = line.length; skip = 1; }
    else if (line && c !== " " && before !== " " && (WIDE.test(c) || WIDE.test(before)) && !CLOSING.test(c) && !OPENING.test(before)) { end = line.length; skip = 0; }
    line += c;
    width += WIDE.test(c) || KOREAN.test(c) ? 2 : 1;
    if (width > columns && end > 0 && c !== " ") {
      out.push(line.slice(0, end));
      line = line.slice(end + skip);
      width = [...line].reduce((n, x) => n + (WIDE.test(x) || KOREAN.test(x) ? 2 : 1), 0);
      end = -1;
    }
  });
  return [...out, line];
}

/** The lines of a comment as one text again. @param {string[]} lines */
export const join = (lines) => lines.reduce((all, s) => (!all || !s ? all + s : all + (WIDE.test(all.slice(-1)) || WIDE.test(s[0]) ? "" : " ") + s), "");

/**
 * A kernel's source as the learner gets it: its marks, `;@ n`, become the comments that they stand for.
 * @param {string} source @param {(n: number) => string} say  the comment over part n
 */
export const textOf = (source, say) => source.trimEnd().split(/\r?\n/).flatMap((line) => {
  const n = /^\s*;@\s*(\d+)\s*$/.exec(line)?.[1];
  return n ? wrap(say(Number(n))).map((s) => `;; ${s}`) : [line];
}).join("\n") + "\n";

/** The parts of a program that brings its own comments. @param {string[]} rows @param {Int32Array} lines */
function partsIn(rows, lines) {
  const of = new Int16Array(lines.length), /** @type {string[]} */ texts = [];
  /** The comment that has begun, until an instruction comes. @type {string[]} */ let now = [];
  let line = 0;
  lines.forEach((l, pc) => {
    for (; line < l; line++) { const s = /^\s*;;\s?(.*?)\s*$/.exec(rows[line])?.[1]; if (s !== undefined) now.push(s); }
    if (now.length) { texts.push(join(now)); now = []; }
    of[pc] = texts.length;
  });
  return { of, count: texts.length, errors: [], texts };
}

/**
 * Assembles a program that the learner wrote in place of a kernel. Besides what the assembler finds,
 * its arguments must be the kernel's own: the CPU goes on giving it those (`missing-argument`,
 * `unknown-argument`). They may stand in another order.
 * @param {string} text @param {string} name @param {readonly string[]} args  the kernel's own
 * @returns {Checked}
 */
export function check(text, name, args) {
  const rows = text.split(/\r?\n/), p = assemble(text, name), errors = [...p.errors];
  const at = rows.findIndex((s) => /^\s*\.args\b/.test(s)) + 1 || 1;
  if (!errors.some((e) => e.code === "empty")) {
    for (const a of args) if (!p.args.includes(a)) errors.push({ code: "missing-argument", line: at, text: a });
    for (const a of p.args) if (!args.includes(a)) errors.push({ code: "unknown-argument", line: at, text: a });
  }
  // an argument that is gone is wrong once, not again at each place that reads it
  const gone = new Set(errors.filter((e) => e.code === "missing-argument").map((e) => e.text));
  const told = errors.filter((e) => !(e.code === "bad-argument" && gone.has(/\[\s*(\w+)\s*\]/.exec(e.text)?.[1] ?? ""))).sort((a, b) => a.line - b.line);
  return { words: p.words, args: p.args, labels: p.labels, lines: p.lines, code: Array.from(p.lines, (n) => rows[n - 1].trim()), plain: partsIn(rows, p.lines), errors: told, warnings: p.warnings };
}

/** @typedef {{line: number, column: number, length: number}} Place  a line from 1, a column from 0 */
/** Where in its line the piece of source is that a message is about: the whole instruction, if it isn't found. @param {string} line @param {string} text */
export function spotOf(line, text) {
  const code = line.replace(/;.*/, "").trimEnd(), start = code.length - code.trimStart().length;
  const edge = (/** @type {string | undefined} */ c) => !c || !/[\w%.]/.test(c);
  for (let at = text ? code.indexOf(text) : -1; at >= 0; at = code.indexOf(text, at + 1)) if (edge(code[at - 1]) && edge(code[at + text.length])) return { column: at, length: text.length };
  return { column: start, length: Math.max(1, code.length - start) };
}

/** How an instruction is written: "LD rd, [ra+n]". @param {{name: string, operands: readonly string[]}} i */
export const syntaxOf = ({ name, operands }) => `${name} ${operands.map((o) => ({ rs: "rd", name: "%index", signed: "n", unsigned: "n", address: "[ra+n]", bank: "c[name]" })[o] ?? o).join(", ")}`.trim();

/** What one can write that isn't an instruction of the machine. */
export const SHORTHAND = /** @type {const} */ ({ MOV: "MOV rd, ra", LI: "LI rd, n", NOP: "NOP", ".args": ".args a, b", ".equ": ".equ name, n" });
const SYNTAX = /** @type {Record<string, string>} */ ({ ...Object.fromEntries(INSTRUCTIONS.map((i) => [i.name, syntaxOf(i)])), ...SHORTHAND });
/** @param {string} name  of an instruction, or of what else can begin a line; undefined if there is no such thing */
export const writtenAs = (name) => (Object.hasOwn(SYNTAX, name) ? SYNTAX[name] : undefined);

/** What a line of source begins with, after its label: an instruction's name, or the label's own if there is nothing else. @param {string} line */
export function nameIn(line) {
  const [, label, op] = /** @type {RegExpExecArray} */ (/^\s*([^\s:;]+\s*:)?\s*([^\s;]*)/.exec(line));
  return op || (label ? "label" : "");
}

/** The columns where the kernels' instructions, operands and remarks begin: Tab goes from one to the next. */
const STOPS = [8, 14, 34];
/** The next place that Tab goes to, or, back, the last one. @param {number} column @param {boolean} [back] */
export const stopFrom = (column, back = false) => (back ? [0, ...STOPS].findLast((s) => s < column) ?? 0 : STOPS.find((s) => s > column) ?? column + 2 - (column % 2));

/** A program from the clipboard, wherever it comes from: its line ends, tabs and other blanks as here. @param {string} text */
export const tidy = (text) => text.replace(/^\ufeff/, "").replace(/\r\n?/g, "\n").replace(/[\u00a0\u2007\u202f]/g, " ").split("\n").map((s) => {
  let out = "";
  for (const c of s) out += c === "\t" ? " ".repeat(8 - (out.length % 8)) : c;
  return out.trimEnd();
}).join("\n").trimEnd() + "\n";

/** The longest text that is taken: a program of 4,096 instructions has room in it. */
export const LONGEST = 200_000;

/**
 * What the learner has made of a kernel: the text as it stands, and the text as it ran last. Without
 * `ran`, the original is what runs.
 * @typedef {{text: string, ran?: string}} Own
 */
/** What the browser kept, as far as it can be read. @param {string | null} kept @param {readonly string[]} kernels @returns {Record<string, Own>} */
export function readOwn(kept, kernels) {
  /** @type {Record<string, Own>} */ const out = {};
  let all;
  try { all = JSON.parse(kept ?? "{}"); } catch { return out; }
  if (!all || typeof all !== "object") return out;
  for (const k of kernels) {
    const o = Object.hasOwn(all, k) ? all[k] : null, fits = (/** @type {unknown} */ s) => typeof s === "string" && s.length <= LONGEST;
    if (o && fits(o.text)) out[k] = { text: o.text, ...(fits(o.ran) && { ran: o.ran }) };
  }
  return out;
}
