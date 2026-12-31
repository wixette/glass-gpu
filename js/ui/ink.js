// The colors inside a line of a program (U77): the same in the core view's list and in the Program
// view. The instruction is what one looks for first, so it is bold; numbers and names have a color
// each. No color is used that says something elsewhere on the page.
import { REGISTERS } from "../gpu/isa.js";
import { writtenAs } from "./source.js";

/** @typedef {"op" | "reg" | "num" | "name" | ""} Kind  the instruction, a register, a number, a name that somebody gave, or what stands between them */

/** @param {string} s */
export const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** A label with its colon, a word of the assembler's own, a number of the GPU's or of the CPU's, a number, or a word. */
const PIECE = /[A-Za-z_]\w*\s*:|\.\w+|%\w+|\bc\[[^\]]*\]|[-+]?(?:0x[0-9a-f]+|\d+\.?\d*(?:e[-+]?\d+)?|\.\d+)\b|[A-Za-z_]\w*/gi;

/** The pieces of a line of source, without its remark; joined, they are the line. @param {string} code @returns {{kind: Kind, text: string}[]} */
export function piecesOf(code) {
  /** @type {{kind: Kind, text: string}[]} */ const out = [];
  let at = 0, begun = false;
  for (const m of code.matchAll(PIECE)) {
    const text = m[0], label = text.endsWith(":"), first = !begun && !label;
    /** @type {Kind} */ let kind = "name";
    if (first) kind = writtenAs(text) ? "op" : "";
    else if (/^[-+.\d]/.test(text)) kind = "num";
    else if (/^r\d+$/i.test(text) && Number(text.slice(1)) < REGISTERS) kind = "reg";
    if (first) begun = true;
    if (m.index > at) out.push({ kind: "", text: code.slice(at, m.index) });
    out.push({ kind, text });
    at = m.index + text.length;
  }
  if (at < code.length) out.push({ kind: "", text: code.slice(at) });
  return out;
}

/** A line of source in colors, or the part of it between two columns. @param {string} code @param {number} [from] @param {number} [to] */
export function colored(code, from = 0, to = code.length) {
  let at = 0, html = "";
  for (const { kind, text } of piecesOf(code)) {
    const s = esc(text.slice(Math.max(0, from - at), Math.max(0, to - at)));
    at += text.length;
    if (s) html += kind ? `<span class="${kind}">${s}</span>` : s;
  }
  return html;
}
