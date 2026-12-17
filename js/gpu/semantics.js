// What each computing instruction does to one lane: one short function each.
// Loads, stores, branches, GET, LDC and EXIT need more than the lane's registers;
// they are in machine.js.
import { NAN_BITS } from "./bits.js";
import { sine, cosine } from "./sfu.js";

/**
 * `r` is where the lane's 32 registers start; the others are register numbers, and
 * `imm` is the instruction's 16-bit number.
 * @typedef {(r: number, d: number, a: number, b: number, c: number, imm: number) => void} Compute
 */

/**
 * The instructions, working on these registers. Both arrays look at the same bits.
 * @param {Int32Array} I the registers as integers
 * @param {Float32Array} F the registers as floats
 * @returns {Record<string, Compute>}
 */
export function semantics(I, F) {
  const f = Math.fround;
  /** Stores a float; every NaN gets the same bits. @param {number} at @param {number} v */
  const put = (at, v) => { if (v === v) F[at] = v; else I[at] = NAN_BITS; };
  return {
    ADD: (r, d, a, b) => { I[r + d] = I[r + a] + I[r + b]; },
    SUB: (r, d, a, b) => { I[r + d] = I[r + a] - I[r + b]; },
    MUL: (r, d, a, b) => { I[r + d] = Math.imul(I[r + a], I[r + b]); },
    DIV: (r, d, a, b) => { I[r + d] = I[r + b] === 0 ? -1 : I[r + a] / I[r + b]; },
    REM: (r, d, a, b) => { I[r + d] = I[r + b] === 0 ? I[r + a] : I[r + a] % I[r + b]; },
    AND: (r, d, a, b) => { I[r + d] = I[r + a] & I[r + b]; },
    OR: (r, d, a, b) => { I[r + d] = I[r + a] | I[r + b]; },
    SHL: (r, d, a, b) => { I[r + d] = I[r + a] << I[r + b]; },
    SHR: (r, d, a, b) => { I[r + d] = I[r + a] >>> I[r + b]; },
    SLT: (r, d, a, b) => { I[r + d] = I[r + a] < I[r + b] ? 1 : 0; },
    SEQ: (r, d, a, b) => { I[r + d] = I[r + a] === I[r + b] ? 1 : 0; },

    FADD: (r, d, a, b) => put(r + d, F[r + a] + F[r + b]),
    FSUB: (r, d, a, b) => put(r + d, F[r + a] - F[r + b]),
    FMUL: (r, d, a, b) => put(r + d, F[r + a] * F[r + b]),
    FMAD: (r, d, a, b, c) => put(r + d, f(F[r + a] * F[r + b]) + F[r + c]),
    FMIN: (r, d, a, b) => { const x = F[r + a], y = F[r + b]; put(r + d, x !== x ? y : y !== y ? x : Math.min(x, y)); },
    FMAX: (r, d, a, b) => { const x = F[r + a], y = F[r + b]; put(r + d, x !== x ? y : y !== y ? x : Math.max(x, y)); },
    FSLT: (r, d, a, b) => { I[r + d] = F[r + a] < F[r + b] ? 1 : 0; },
    FSLE: (r, d, a, b) => { I[r + d] = F[r + a] <= F[r + b] ? 1 : 0; },

    I2F: (r, d, a) => { F[r + d] = I[r + a]; },
    F2I: (r, d, a) => { const x = F[r + a]; I[r + d] = x >= 2147483647 ? 2147483647 : x <= -2147483648 ? -2147483648 : x; },

    RCP: (r, d, a) => put(r + d, 1 / F[r + a]),
    RSQRT: (r, d, a) => put(r + d, 1 / Math.sqrt(F[r + a])),
    SIN: (r, d, a) => put(r + d, sine(F[r + a])),
    COS: (r, d, a) => put(r + d, cosine(F[r + a])),

    SEL: (r, d, a, b, c) => { I[r + d] = I[r + a] !== 0 ? I[r + b] : I[r + c]; },
    ADDI: (r, d, a, _b, _c, imm) => { I[r + d] = I[r + a] + imm; },
    LUI: (r, d, _a, _b, _c, imm) => { I[r + d] = imm << 16; },
    ORI: (r, d, a, _b, _c, imm) => { I[r + d] = I[r + a] | imm; },
  };
}
