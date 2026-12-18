// The instruction set: one table, read by the assembler, the disassembler, the machine
// and the tests. docs/isa.md explains it; a test keeps the two the same.

/**
 * What an instruction's operands are, in the order they are written:
 * - `rd` a register it writes, `rs` a register it reads in rd's place (`ST`);
 * - `ra`, `rb`, `rc` registers it reads;
 * - `name` one of SPECIAL, kept in the ra field (`GET`);
 * - `signed`, `unsigned` a 16-bit number; `address` is `[ra+signed]`; `bank` is `c[unsigned]`;
 * - `label` the number of an instruction.
 * @typedef {"rd"|"rs"|"ra"|"rb"|"rc"|"name"|"signed"|"unsigned"|"address"|"bank"|"label"} Operand
 */

/**
 * Where an instruction is carried out. It decides how long it takes.
 * @typedef {"alu"|"special"|"load"|"store"|"branch"|"exit"} Unit
 */

/**
 * @typedef {object} Instruction
 * @property {number} id      its row in the table
 * @property {string} name
 * @property {number} op      the first 6 bits: the group (R format), or the instruction itself (I format)
 * @property {number} fn      the last 6 bits in the R format; -1 in the I format
 * @property {Unit} unit
 * @property {Operand[]} operands
 */

/** @type {[string, number, number, Unit, string][]} */
const ROWS = [
  // Integers
  ["ADD", 1, 0, "alu", "rd ra rb"],
  ["SUB", 1, 1, "alu", "rd ra rb"],
  ["MUL", 1, 2, "alu", "rd ra rb"],
  ["DIV", 1, 3, "special", "rd ra rb"],
  ["REM", 1, 4, "special", "rd ra rb"],
  ["AND", 1, 5, "alu", "rd ra rb"],
  ["OR", 1, 6, "alu", "rd ra rb"],
  ["SHL", 1, 8, "alu", "rd ra rb"],
  ["SHR", 1, 9, "alu", "rd ra rb"],
  ["SLT", 1, 11, "alu", "rd ra rb"],
  ["SEQ", 1, 12, "alu", "rd ra rb"],
  // Floats
  ["FADD", 2, 0, "alu", "rd ra rb"],
  ["FSUB", 2, 1, "alu", "rd ra rb"],
  ["FMUL", 2, 2, "alu", "rd ra rb"],
  ["FMAD", 2, 3, "alu", "rd ra rb rc"],
  ["FMIN", 2, 4, "alu", "rd ra rb"],
  ["FMAX", 2, 5, "alu", "rd ra rb"],
  ["FSLT", 2, 6, "alu", "rd ra rb"],
  ["FSLE", 2, 7, "alu", "rd ra rb"],
  // Conversions
  ["I2F", 3, 0, "alu", "rd ra"],
  ["F2I", 3, 1, "alu", "rd ra"],
  // Special functions
  ["RCP", 4, 0, "special", "rd ra"],
  ["RSQRT", 4, 2, "special", "rd ra"],
  ["SIN", 4, 3, "special", "rd ra"],
  ["COS", 4, 4, "special", "rd ra"],
  // Choosing and asking
  ["SEL", 5, 0, "alu", "rd ra rb rc"],
  ["GET", 5, 1, "alu", "rd name"],
  // Ending
  ["EXIT", 6, 0, "exit", ""],
  // With a 16-bit number
  ["ADDI", 32, -1, "alu", "rd ra signed"],
  ["LUI", 33, -1, "alu", "rd unsigned"],
  ["ORI", 34, -1, "alu", "rd ra unsigned"],
  ["LD", 40, -1, "load", "rd address"],
  ["ST", 41, -1, "store", "rs address"],
  ["LDC", 42, -1, "alu", "rd bank"],
  ["BRA", 48, -1, "branch", "label"],
  ["BZ", 49, -1, "branch", "ra label"],
  ["BNZ", 50, -1, "branch", "ra label"],
];

/** @type {Instruction[]} */
export const INSTRUCTIONS = ROWS.map(([name, op, fn, unit, operands], id) => ({
  id, name, op, fn, unit, operands: /** @type {Operand[]} */ (operands.split(" ").filter(Boolean)),
}));

/** @type {Map<string, Instruction>} */
export const BY_NAME = new Map(INSTRUCTIONS.map((i) => [i.name, i]));

/** What `GET` can ask for, by number. */
export const SPECIAL = ["index", "thread", "block", "blocksize", "lane", "warp", "core", "clock"];

export const REGISTERS = 32;
export const BANK_WORDS = 64;
export const MEMORY_WORDS = 65536;
export const PROGRAM_LIMIT = 4096;

/** @typedef {{rd: number, ra: number, rb: number, rc: number, imm: number}} Fields */

const key = (/** @type {number} */ op, /** @type {number} */ fn) => (op << 6) | (fn < 0 ? 0 : fn);
const BY_CODE = new Map(INSTRUCTIONS.map((i) => [key(i.op, i.fn), i]));
const isR = (/** @type {number} */ op) => op < 32;

/** The operands kept in each field; a field that holds none of them must be 0. */
const IN_RD = new Set(["rd", "rs"]), IN_RA = new Set(["ra", "name", "address"]);

/** One 32-bit instruction word. @param {Instruction} i @param {Partial<Fields>} fields */
export function encode(i, { rd = 0, ra = 0, rb = 0, rc = 0, imm = 0 }) {
  const first = (i.op << 26) | (rd << 21) | (ra << 16);
  return isR(i.op) ? first | (rb << 11) | (rc << 6) | i.fn : first | (imm & 0xffff);
}

/**
 * Takes a word apart. Null if it is no instruction: an unknown code, or a bit set in
 * an unused field.
 * @param {number} word
 * @returns {(Fields & {instruction: Instruction}) | null}
 */
export function decode(word) {
  const op = word >>> 26, r = isR(op);
  const instruction = BY_CODE.get(key(op, r ? word & 63 : 0));
  if (!instruction) return null;
  const has = (/** @type {Set<string>} */ kinds) => instruction.operands.some((o) => kinds.has(o));
  const rd = (word >>> 21) & 31, ra = (word >>> 16) & 31;
  const rb = r ? (word >>> 11) & 31 : 0, rc = r ? (word >>> 6) & 31 : 0;
  if (rd && !has(IN_RD)) return null;
  if (ra && !has(IN_RA)) return null;
  if (rb && !instruction.operands.includes("rb")) return null;
  if (rc && !instruction.operands.includes("rc")) return null;
  if (instruction.operands.includes("name") && ra >= SPECIAL.length) return null;
  const signed = instruction.operands.includes("signed") || instruction.operands.includes("address");
  return { instruction, rd, ra, rb, rc, imm: r ? 0 : signed ? (word << 16) >> 16 : word & 0xffff };
}

/** The registers an instruction reads. @param {Fields & {instruction: Instruction}} d */
export function reads({ instruction, rd, ra, rb, rc }) {
  const out = [];
  for (const o of instruction.operands) {
    if (o === "rs") out.push(rd);
    if (o === "ra" || o === "address") out.push(ra);
    if (o === "rb") out.push(rb);
    if (o === "rc") out.push(rc);
  }
  return out;
}

/** The register an instruction writes, or -1. @param {Fields & {instruction: Instruction}} d */
export const writes = ({ instruction, rd }) => (instruction.operands[0] === "rd" ? rd : -1);
