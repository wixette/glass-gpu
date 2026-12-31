// The assembler and the disassembler (docs/isa.md, section 6).
//
// The assembler never throws: a learner's program is wrong most of the time while it
// is being typed. It returns everything it found, each with a line and a code. The
// sentences for the codes belong to the page, in every language.
import { bitsOf } from "./bits.js";
import { BANK_WORDS, BY_NAME, PROGRAM_LIMIT, REGISTERS, SPECIAL, decode, encode, reads, writes } from "./isa.js";

/**
 * Something to tell the author. `line` counts from 1; `text` is the piece of source
 * it is about.
 *
 * Errors: `bad-line`, `unknown-instruction`, `operand-count`, `bad-register`,
 * `bad-number`, `needs-integer`, `out-of-range`, `bad-address`, `bad-argument`,
 * `unknown-special`, `unknown-label`, `duplicate-name`, `too-many-arguments`,
 * `too-long`, `empty`.
 * Warnings: `writes-r0`, `unset-register`.
 * @typedef {{code: string, line: number, text: string}} Message
 */

/**
 * @typedef {object} Program
 * @property {string} name
 * @property {Int32Array} words     the instructions
 * @property {Int32Array} lines     the source line each one came from, from 1
 * @property {string[]} args        names of the first words of the constant bank
 * @property {Record<string, number>} labels
 * @property {Message[]} errors     if there are any, `words` can't be used
 * @property {Message[]} warnings
 */

const NAME = /^[A-Za-z_]\w*$/;
const INTEGER = /^[+-]?(0x[0-9a-f]+|\d+)$/i;
const FLOAT = /^[+-]?(\d+\.\d*|\.\d+|\d+(?=e))(e[+-]?\d+)?$/i;

/** A wrong piece of source, on its way to the list of errors. */
class Wrong extends Error {
  /** @param {string} code @param {string} text */
  constructor(code, text) { super(code); this.code = code; this.text = text; }
}
/** @param {string} code @param {string} text @returns {never} */
const wrong = (code, text) => { throw new Wrong(code, text); };

/** @typedef {{bits: number, float: boolean}} Value */
/** @typedef {{line: number, text: string, name: string, operands: string[], written: boolean}} Row one real instruction, not yet encoded */

/** @param {string} source @param {string} [name] @returns {Program} */
export function assemble(source, name = "") {
  /** @type {Message[]} */ const errors = [];
  /** @type {Message[]} */ const warnings = [];
  /** @type {Map<string, Value>} */ const constants = new Map();
  /** @type {Map<string, number>} */ const labels = new Map();
  /** @type {string[]} */ const args = [];
  /** @type {Row[]} */ const rows = [];
  let line = 0;
  /** Runs one step, and keeps what it finds wrong. @param {() => void} step */
  const attempt = (step) => {
    try { step(); } catch (e) {
      if (!(e instanceof Wrong)) throw e;
      errors.push({ code: e.code, line, text: e.text });
    }
  };

  /** @param {string} text @returns {Value} */
  const value = (text) => {
    const known = constants.get(text);
    if (known) return known;
    if (INTEGER.test(text)) {
      const digits = text.replace(/^[+-]/, ""), n = text[0] === "-" ? -Number(digits) : Number(digits);
      if (n < -(2 ** 31) || n >= 2 ** 32) wrong("out-of-range", text);
      return { bits: n, float: false };
    }
    if (FLOAT.test(text)) return { bits: bitsOf(Number(text)), float: true };
    return wrong("bad-number", text);
  };
  /** @param {string} text @param {number} low @param {number} high */
  const integer = (text, low, high) => {
    const v = value(text);
    if (v.float) wrong("needs-integer", text);
    if (v.bits < low || v.bits > high) wrong("out-of-range", text);
    return v.bits;
  };
  /** @param {string} text */
  const register = (text) => {
    const m = /^r(\d{1,2})$/.exec(text);
    return m && Number(m[1]) < REGISTERS && String(Number(m[1])) === m[1] ? Number(m[1]) : wrong("bad-register", text);
  };
  /** @param {string} text */
  const fresh = (text) => {
    if (!NAME.test(text)) wrong("bad-line", text);
    if (constants.has(text) || args.includes(text)) wrong("duplicate-name", text);
    return text;
  };

  // First pass: names, labels, and pseudo-instructions written out.
  for (const raw of source.split(/\r?\n/)) {
    line++;
    attempt(() => {
      let text = raw.replace(/;.*/, "").trim();
      const label = /^([^\s:]+)\s*:\s*/.exec(text);
      if (label) {
        text = text.slice(label[0].length);
        if (!NAME.test(label[1])) wrong("bad-line", label[1]);
        if (labels.has(label[1])) wrong("duplicate-name", label[1]);
        labels.set(label[1], rows.length);
      }
      if (!text) return;
      const [, op, rest] = /** @type {RegExpExecArray} */ (/^(\S+)\s*(.*)$/.exec(text));
      const operands = rest ? rest.split(",").map((s) => s.trim()) : [];
      if (op === ".args") {
        for (const a of operands) {
          args.push(fresh(a));
          if (args.length > BANK_WORDS) wrong("too-many-arguments", a);
        }
        return;
      }
      if (op === ".equ") {
        if (operands.length !== 2) wrong("operand-count", text);
        constants.set(fresh(operands[0]), value(operands[1]));
        return;
      }
      /** @param {string} real @param {string[]} list @param {boolean} [written]  whether to warn if it writes r0: once for a line */
      const add = (real, list, written = true) => rows.push({ line, text, name: real, operands: list, written });
      /** @param {number} n */
      const count = (n) => { if (operands.length !== n) wrong("operand-count", text); };
      if (op === "NOP") {
        count(0);
        add("ADDI", ["r0", "r0", "0"], false);
      } else if (op === "MOV") {
        count(2);
        add("ADDI", [operands[0], operands[1], "0"]);
      } else if (op === "LI") {
        count(2);
        const [to, what] = operands, bits = value(what).bits | 0;
        if (bits >= -32768 && bits <= 32767) add("ADDI", [to, "r0", String(bits)]);
        else {
          add("LUI", [to, String(bits >>> 16)]);
          if (bits & 0xffff) add("ORI", [to, to, String(bits & 0xffff)], false);
        }
      } else {
        // An unknown instruction keeps its place, so that the labels after it stay right.
        add(op, operands);
        const known = BY_NAME.get(op) ?? wrong("unknown-instruction", op);
        count(known.operands.length);
      }
    });
  }

  // Second pass: the words.
  const words = new Int32Array(rows.length);
  rows.forEach((row, pc) => {
    const instruction = BY_NAME.get(row.name);
    if (!instruction || instruction.operands.length !== row.operands.length) return; // reported already
    line = row.line;
    attempt(() => {
      const fields = { rd: 0, ra: 0, rb: 0, rc: 0, imm: 0 };
      instruction.operands.forEach((kind, i) => {
        const text = row.operands[i];
        switch (kind) {
          case "rd": case "rs": fields.rd = register(text); break;
          case "ra": case "rb": case "rc": fields[kind] = register(text); break;
          case "signed": fields.imm = integer(text, -32768, 32767); break;
          case "unsigned": fields.imm = integer(text, 0, 65535); break;
          case "name": {
            fields.ra = SPECIAL.indexOf(text.slice(1));
            if (text[0] !== "%" || fields.ra < 0) wrong("unknown-special", text);
            break;
          }
          case "address": {
            const m = /^\[\s*(\w+)\s*(?:([+-])\s*(\w+)\s*)?\]$/.exec(text) ?? wrong("bad-address", text);
            fields.ra = register(m[1]);
            if (m[3]) {
              const n = integer(m[3], 0, 32768);
              fields.imm = m[2] === "-" ? -n : n;
              if (fields.imm > 32767) wrong("out-of-range", text);
            }
            break;
          }
          case "bank": {
            const m = /^c\[\s*(\w+)\s*\]$/.exec(text) ?? wrong("bad-argument", text);
            if (args.includes(m[1])) fields.imm = args.indexOf(m[1]);
            else if (NAME.test(m[1]) && !constants.has(m[1])) wrong("bad-argument", text);
            else fields.imm = integer(m[1], 0, BANK_WORDS - 1);
            break;
          }
          case "label": fields.imm = labels.get(text) ?? wrong("unknown-label", text); break;
        }
      });
      words[pc] = encode(instruction, fields);
      if (row.written && instruction.operands[0] === "rd" && fields.rd === 0) warnings.push({ code: "writes-r0", line, text: row.text });
    });
  });
  if (rows.length > PROGRAM_LIMIT) errors.push({ code: "too-long", line: rows[PROGRAM_LIMIT].line, text: rows[PROGRAM_LIMIT].text });
  if (!rows.length && !errors.length) errors.push({ code: "empty", line: 1, text: "" });

  if (!errors.length) {
    for (const { pc, register: r } of unsetReads(words)) warnings.push({ code: "unset-register", line: rows[pc].line, text: `r${r}` });
  }
  errors.sort((a, b) => a.line - b.line);
  warnings.sort((a, b) => a.line - b.line);
  return { name, words, lines: Int32Array.from(rows, (r) => r.line), args, labels: Object.fromEntries(labels), errors, warnings };
}

/**
 * Registers that may be read before anything is written to them (C22). It follows every
 * way through the program, so it can warn about a way that is never taken.
 * @param {Int32Array} words
 */
export function unsetReads(words) {
  const program = Array.from(words, decode);
  /** For each instruction, the registers that are written on every way to it, one bit each. -1 is all of them. */
  const set = new Int32Array(words.length).fill(-1), seen = new Uint8Array(words.length);
  const work = [0];
  set[0] = 1; // r0 always has a value
  while (work.length) {
    const pc = /** @type {number} */ (work.pop()), d = program[pc];
    seen[pc] = 1;
    if (!d) continue;
    const w = writes(d), after = w < 0 ? set[pc] : set[pc] | (1 << w);
    const { name, unit } = d.instruction;
    const ways = unit === "exit" ? [] : name === "BRA" ? [d.imm] : unit === "branch" ? [pc + 1, d.imm] : [pc + 1];
    for (const to of ways) {
      if (to >= words.length) continue;
      const both = set[to] & after;
      if (seen[to] && both === set[to]) continue;
      set[to] = both;
      work.push(to);
    }
  }
  /** @type {{pc: number, register: number}[]} */ const out = [];
  program.forEach((d, pc) => {
    if (!d || !seen[pc]) return;
    for (const r of new Set(reads(d))) if (!((set[pc] >>> r) & 1)) out.push({ pc, register: r });
  });
  return out;
}

/** One instruction as text. A branch shows the number of its target. @param {number} word */
export function disassemble(word) {
  const d = decode(word);
  if (!d) return null;
  const operands = d.instruction.operands.map((kind) => {
    switch (kind) {
      case "rd": case "rs": return `r${d.rd}`;
      case "ra": case "rb": case "rc": return `r${d[kind]}`;
      case "name": return `%${SPECIAL[d.ra]}`;
      case "address": return `[r${d.ra}${d.imm < 0 ? "-" : "+"}${Math.abs(d.imm)}]`;
      case "bank": return `c[${d.imm}]`;
      default: return String(d.imm);
    }
  });
  return `${d.instruction.name} ${operands.join(", ")}`.trim();
}

/** A whole program as source that assembles to the same words. @param {Int32Array} words */
export function listing(words) {
  const program = Array.from(words, decode);
  const targets = new Set(program.flatMap((d) => (d?.instruction.unit === "branch" ? [d.imm] : [])));
  const lines = program.map((d, pc) => {
    let text = disassemble(words[pc]) ?? "?";
    if (d?.instruction.unit === "branch") text = text.replace(/\d+$/, (n) => `L${n}`);
    return (targets.has(pc) ? `L${pc}: ` : "") + text;
  });
  // a branch may go to the very end, where nothing is
  if (targets.has(words.length)) lines.push(`L${words.length}:`);
  return lines.join("\n");
}
