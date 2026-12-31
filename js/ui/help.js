// What each instruction does, in a line: for the Program view, where the cursor stands (U76), and for
// the list in References. The sums are the same in every language; the words are messages, isa.*.
import { INSTRUCTIONS } from "../gpu/isa.js";
import { t } from "../l10n/l10n.js";
import { SHORTHAND, writtenAs } from "./source.js";

/** For each, the sum, if there is one, and the message with the rest. @type {Record<string, [string, string]>} */
const HELP = {
  ADD: ["rd = ra + rb", "isa.whole"], SUB: ["rd = ra − rb", "isa.whole"], MUL: ["rd = ra × rb", "isa.whole"],
  DIV: ["rd = ra / rb", "isa.div"], REM: ["", "isa.rem"],
  AND: ["rd = ra & rb", "isa.bits"], OR: ["rd = ra | rb", "isa.bits"], SHL: ["rd = ra << rb", "isa.shl"], SHR: ["rd = ra >> rb", "isa.shr"],
  SLT: ["rd = ra < rb", "isa.wholeTest"], SEQ: ["rd = (ra == rb)", "isa.wholeTest"],
  FADD: ["rd = ra + rb", "isa.float"], FSUB: ["rd = ra − rb", "isa.float"], FMUL: ["rd = ra × rb", "isa.float"], FMAD: ["rd = ra × rb + rc", "isa.float"],
  FMIN: ["rd = min(ra, rb)", "isa.float"], FMAX: ["rd = max(ra, rb)", "isa.float"], FSLT: ["rd = ra < rb", "isa.floatTest"], FSLE: ["rd = ra ≤ rb", "isa.floatTest"],
  I2F: ["", "isa.i2f"], F2I: ["", "isa.f2i"],
  RCP: ["rd = 1 / ra", "isa.float"], RSQRT: ["rd = 1 / √ra", "isa.float"], SIN: ["rd = sin(ra)", "isa.angle"], COS: ["rd = cos(ra)", "isa.angle"],
  SEL: ["", "isa.sel"], GET: ["", "isa.get"], EXIT: ["", "isa.exit"],
  ADDI: ["rd = ra + n", "isa.whole"], LUI: ["rd = n × 65536", "isa.lui"], ORI: ["rd = ra | n", "isa.ori"],
  LD: ["rd = [ra + n]", "isa.ld"], ST: ["[ra + n] = rd", "isa.st"], LDC: ["", "isa.ldc"],
  BRA: ["", "isa.bra"], BZ: ["", "isa.bz"], BNZ: ["", "isa.bnz"],
  MOV: ["rd = ra", "isa.mov"], LI: ["rd = n", "isa.li"], NOP: ["", "isa.nop"], ".args": ["", "isa.args"], ".equ": ["", "isa.equ"],
};

/** The instructions of the machine, and what else one can write. */
export const NAMES = [...INSTRUCTIONS.map((i) => i.name), ...Object.keys(SHORTHAND)];

/** What a name at the beginning of a line means; null if nothing is called so. @param {string} name @returns {{syntax: string, sum: string, says: string} | null} */
export function helpOf(name) {
  if (name === "label") return { syntax: "label:", sum: "", says: t("isa.label") };
  const syntax = writtenAs(name);
  if (!syntax) return null;
  const [sum, says] = HELP[name];
  return { syntax, sum, says: t(says) };
}
