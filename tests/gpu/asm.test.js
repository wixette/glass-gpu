// The assembler and the disassembler.
import assert from "node:assert/strict";
import { test } from "node:test";
import { assemble, disassemble, listing } from "../../js/gpu/asm.js";
import { KERNELS, program } from "../kernels.js";

/** What a program turns into. @param {string} source */
const real = (source) => Array.from(program(source).words, disassemble);

test("every kernel survives disassembly and assembly, and gives no warning", () => {
  assert.deepEqual(Object.keys(KERNELS), ["ball", "cylinder", "mlp_color", "mlp_gradient", "mlp_infer", "mlp_update", "raster", "ripples", "triangle", "vertex"]);
  for (const [name, kernel] of Object.entries(KERNELS)) {
    assert.deepEqual(program(listing(kernel.words)).words, kernel.words, name);
    assert.deepEqual(kernel.warnings, [], name);
  }
});

test("pseudo-instructions become the real ones of docs/isa.md", () => {
  assert.deepEqual(real("NOP"), ["ADDI r0, r0, 0"]);
  assert.deepEqual(real("LI r2, 1\nMOV r1, r2"), ["ADDI r2, r0, 1", "ADDI r1, r2, 0"]);
  assert.deepEqual(real("LI r1, 5"), ["ADDI r1, r0, 5"]);
  assert.deepEqual(real("LI r1, -32768"), ["ADDI r1, r0, -32768"]);
  assert.deepEqual(real("LI r1, 32768"), ["LUI r1, 0", "ORI r1, r1, 32768"]);
  assert.deepEqual(real("LI r1, 0xffffffff"), ["ADDI r1, r0, -1"]);
  assert.deepEqual(real("LI r1, 0.5"), [`LUI r1, ${0x3f00}`]);
  assert.deepEqual(real("LI r1, 0.8"), [`LUI r1, ${0x3f4c}`, `ORI r1, r1, ${0xcccd}`]);
  assert.deepEqual(real("LI r1, 1"), ["ADDI r1, r0, 1"]);
  assert.deepEqual(real("LI r1, 1.0"), [`LUI r1, ${0x3f80}`]);
  assert.deepEqual(real("LI r1, 1e0"), [`LUI r1, ${0x3f80}`]);
  assert.deepEqual(real("LI r1, 0x1e0"), ["ADDI r1, r0, 480"]);
});

test("names: arguments, constants and labels", () => {
  assert.deepEqual(real(".args a, b\n.equ step, 8\n.equ half, 0.5\nLDC r1, c[b]\nLDC r2, c[7]\nLDC r2, c[step]\nLD r3, [r1 - step]\nLD r3, [r1]\nLI r4, half"), [
    "LDC r1, c[1]", "LDC r2, c[7]", "LDC r2, c[8]", "LD r3, [r1-8]", "LD r3, [r1+0]", `LUI r4, ${0x3f00}`]);
  const p = program("start: LI r1, 70000\nloop: BNZ r1, end\nBRA start\nend: EXIT");
  assert.deepEqual(p.labels, { start: 0, loop: 2, end: 4 });
  assert.deepEqual(Array.from(p.words, disassemble).slice(2, 4), ["BNZ r1, 4", "BRA 0"]);
  assert.deepEqual([...p.lines], [1, 1, 2, 3, 4]);
});

test("errors say what, where, and all at once", () => {
  /** @type {[string, string, string][]} */
  const cases = [
    ["FOO r1, r2", "unknown-instruction", "FOO"],
    ["add r1, r2, r3", "unknown-instruction", "add"],
    ["ADD r1, r2", "operand-count", "ADD r1, r2"],
    ["LI r1", "operand-count", "LI r1"],
    ["ADD r1, r2, r32", "bad-register", "r32"],
    ["ADD r1, r2, 5", "bad-register", "5"],
    ["ADD r1, r2, r03", "bad-register", "r03"],
    ["ADDI r1, r0, banana", "bad-number", "banana"],
    ["ADDI r1, r0, 1.5", "needs-integer", "1.5"],
    ["ADDI r1, r0, 40000", "out-of-range", "40000"],
    ["ORI r1, r0, -1", "out-of-range", "-1"],
    ["LI r1, 4294967296", "out-of-range", "4294967296"],
    ["LD r1, r2", "bad-address", "r2"],
    ["LD r1, [r2+40000]", "out-of-range", "40000"],
    ["LDC r1, c[64]", "out-of-range", "64"],
    ["LDC r1, c[width]", "bad-argument", "c[width]"],
    ["GET r1, %width", "unknown-special", "%width"],
    ["BRA nowhere", "unknown-label", "nowhere"],
    ["a: EXIT\na: EXIT", "duplicate-name", "a"],
    [".args a, a", "duplicate-name", "a"],
    ["1x: EXIT", "bad-line", "1x"],
    [`.args ${Array.from({ length: 65 }, (_, i) => `a${i}`).join(", ")}`, "too-many-arguments", "a64"],
    ["; nothing here", "empty", ""],
  ];
  for (const [source, code, text] of cases) {
    const [e] = assemble(source).errors;
    assert.deepEqual([e?.code, e?.text], [code, text], source);
  }
  assert.deepEqual(assemble("LI r1, 1\nFOO\n\nADD r1\nBRA x\nEXIT").errors.map((e) => [e.line, e.code]), [[2, "unknown-instruction"], [4, "operand-count"], [5, "unknown-label"]]);
  assert.equal(assemble("NOP\n".repeat(4097)).errors[0].code, "too-long");
  assert.deepEqual(assemble("NOP\n".repeat(4096)).errors, []);
});

test("a listing assembles to the same words, also where a branch goes to the very end", () => {
  const { words, errors } = assemble("GET r1, %index\nBZ r1, end\nEXIT\nend:");
  assert.deepEqual(errors, []);
  const again = assemble(listing(words));
  assert.deepEqual(again.errors, []);
  assert.deepEqual(again.words, words);
});

test("warnings: writing to r0, and registers that may be read too early", () => {
  /** @param {string} source */
  const warnings = (source) => program(source).warnings.map((w) => `${w.line} ${w.code} ${w.text}`);
  assert.deepEqual(warnings("NOP\nEXIT"), []);
  assert.deepEqual(warnings("LI r0, 1\nEXIT"), ["1 writes-r0 LI r0, 1"]);
  // a large number takes two instructions, and is one line all the same
  assert.deepEqual(warnings("LI r0, 100000\nEXIT"), ["1 writes-r0 LI r0, 100000"]);
  assert.deepEqual(warnings("ADD r1, r2, r0\nEXIT"), ["1 unset-register r2"]);
  assert.deepEqual(warnings("ST r5, [r0+1]\nEXIT"), ["1 unset-register r5"]);
  // written on one side of the branch only
  assert.deepEqual(warnings("GET r1, %index\nBZ r1, skip\nLI r2, 1\nskip: MOV r3, r2\nEXIT"), ["4 unset-register r2"]);
  // written on both
  assert.deepEqual(warnings("GET r1, %index\nBZ r1, other\nLI r2, 1\nBRA join\nother: LI r2, 2\njoin: MOV r3, r2\nEXIT"), []);
  // a loop that adds to a register nobody set
  assert.deepEqual(warnings("LI r1, 4\nloop: ADD r2, r2, r1\nADDI r1, r1, -1\nBNZ r1, loop\nEXIT"), ["2 unset-register r2"]);
  // code that is never reached
  assert.deepEqual(warnings("EXIT\nMOV r1, r2\nEXIT"), []);
});
