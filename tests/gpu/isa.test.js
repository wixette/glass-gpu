// The instructions: their codes, their words, and what each one computes.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { bitsOf, floatOf, hex } from "../../js/gpu/bits.js";
import { INSTRUCTIONS, SPECIAL, decode, encode, BY_NAME } from "../../js/gpu/isa.js";
import { semantics } from "../../js/gpu/semantics.js";
import { cosine, sine } from "../../js/gpu/sfu.js";

const doc = readFileSync(new URL("../../docs/isa.md", import.meta.url), "utf8");

test("docs/isa.md lists exactly these instructions, with these codes and operands", () => {
  /** @type {Record<string, string>} */ const written = {};
  for (const m of doc.matchAll(/^\| `([A-Z][A-Z0-9]*)( [^`]*)?` \| (\d+(?:\.\d+)?) \|/gm)) written[m[1]] = `${m[3]}${m[2] ?? ""}`;
  /** @type {Record<string, string>} */
  const shown = { rs: "rd", name: "%name", signed: "imm", unsigned: "imm", address: "[ra+imm]", bank: "c[imm]" };
  const ours = Object.fromEntries(INSTRUCTIONS.map((i) => [i.name, `${i.fn < 0 ? i.op : `${i.op}.${i.fn}`} ${i.operands.map((o) => shown[o] ?? o).join(", ")}`.trim()]));
  assert.deepEqual(written, ours);
  assert.equal(INSTRUCTIONS.length, 37);
});

test("docs/isa.md lists the names GET knows", () => {
  const names = [...doc.matchAll(/^\| (\d) \| `%(\w+)` \|/gm)].map((m) => m[2]);
  assert.deepEqual(names, SPECIAL);
});

test("the two example words of docs/isa.md", () => {
  const fmad = BY_NAME.get("FMAD"), addi = BY_NAME.get("ADDI");
  assert.ok(fmad && addi);
  assert.equal(hex(encode(fmad, { rd: 12, ra: 10, rb: 3, rc: 12 })), "0x098a1b03");
  assert.equal(hex(encode(addi, { rd: 6, ra: 6, imm: -1 })), "0x80c6ffff");
});

test("what is no instruction is found out: empty memory, reserved codes, bits in unused fields", () => {
  const r = (/** @type {number} */ group, /** @type {number} */ fn, rest = 0) => ((group << 26) | rest | fn) | 0;
  assert.equal(decode(0), null);
  for (const word of [r(1, 7), r(1, 10), r(2, 8), r(4, 1), r(4, 5), r(6, 1), r(7, 0), 43 << 26, 51 << 26]) assert.equal(decode(word), null, hex(word));
  assert.equal(decode(r(6, 0, 1 << 21)), null, "EXIT with rd");
  assert.equal(decode(r(1, 0, 1 << 6)), null, "ADD with rc");
  assert.equal(decode(r(5, 1, 8 << 16)), null, "GET with a ninth name");
  assert.equal(decode((33 << 26) | (1 << 16)), null, "LUI with ra");
  assert.equal(decode(r(6, 0))?.instruction.name, "EXIT");
});

// Written by hand, floats as bits.
const NAMED = { NAN: 0x7fc00000, INF: 0x7f800000, ONE: 0x3f800000, NEG0: 0x80000000, MIN: 0x80000000 };
const RESULTS = `
ADD 0x7fffffff 1 = MIN | SUB 0 1 = 0xffffffff | MUL 0x10001 0x10001 = 0x20001 | MUL 0xffffffff 5 = 0xfffffffb
DIV 0xfffffff9 2 = 0xfffffffd | REM 0xfffffff9 2 = 0xffffffff | DIV 7 0xfffffffe = 0xfffffffd | REM 7 0xfffffffe = 1
DIV 7 0 = 0xffffffff | REM 7 0 = 7 | DIV MIN 0xffffffff = MIN | REM MIN 0xffffffff = 0
AND 12 10 = 8 | OR 12 10 = 14 | SHL 1 33 = 2 | SHR MIN 31 = 1 | SHR MIN 32 = MIN
SLT 0xffffffff 0 = 1 | SLT 3 3 = 0 | SEQ 3 3 = 1 | SEQ 3 4 = 0
FADD ONE 0x33800000 = ONE | FADD ONE 0x34000000 = 0x3f800001 | FADD INF 0xff800000 = NAN
FSUB ONE ONE = 0 | FMUL 0x40400000 0x3f000000 = 0x3fc00000 | FMUL 1 ONE = 1 | FMUL INF 0 = NAN
FMAD 0x3f800001 0x3f800001 0xbf800002 = 0 | FMAD 0x40000000 0x40400000 ONE = 0x40e00000
FMIN NAN ONE = ONE | FMIN ONE NAN = ONE | FMIN NEG0 0 = NEG0 | FMIN 0 NEG0 = NEG0
FMAX NEG0 0 = 0 | FMAX 0xffffffff 0x7f800001 = NAN | FMAX 0xbf800000 0 = 0
FSLT NEG0 0 = 0 | FSLT NAN ONE = 0 | FSLT ONE INF = 1 | FSLE ONE ONE = 1 | FSLE NAN NAN = 0 | FSLE 0 NEG0 = 1
I2F 0x1000001 = 0x4b800000 | I2F 0xffffffff = 0xbf800000
F2I 0xbff33333 = 0xffffffff | F2I NAN = 0 | F2I 0x4f800000 = 0x7fffffff | F2I 0x4f000000 = 0x7fffffff | F2I 0xcf800000 = MIN | F2I INF = 0x7fffffff
RCP 0x40400000 = 0x3eaaaaab | RCP NEG0 = 0xff800000 | RCP 0 = INF | RCP NAN = NAN
RSQRT 0x40800000 = 0x3f000000 | RSQRT 0 = INF | RSQRT 0xbf800000 = NAN
SIN 0 = 0 | SIN ONE = 0x3f576aa5 | COS 0 = ONE | COS ONE = 0x3f0a5140 | SIN 0x460ca000 = NAN | COS INF = NAN
SEL 2 5 6 = 5 | SEL 0 5 6 = 6 | SEL NEG0 5 6 = 5 | ADDI 1 #-2 = 0xffffffff | ORI 0xffff0000 #0x8000 = 0xffff8000 | LUI #0x8000 = MIN`;

test("every computing instruction gives the results written by hand", () => {
  const I = new Int32Array(64), compute = semantics(I, new Float32Array(I.buffer)), seen = new Set();
  const number = (/** @type {string} */ t) => (NAMED[/** @type {keyof typeof NAMED} */ (t)] ?? Number(t)) | 0;
  for (const row of RESULTS.split(/[|\n]/).map((t) => t.trim()).filter(Boolean)) {
    const [left, want] = row.split(" = "), [name, ...inputs] = left.split(" ");
    const imm = inputs.find((t) => t[0] === "#"), registers = inputs.filter((t) => t[0] !== "#").map(number);
    // in the second lane's registers: the sources in 1, 2, 3, and the result over the first source
    I.fill(-99); I.set(registers, 33);
    compute[name](32, 1, 1, 2, 3, imm ? Number(imm.slice(1)) : 0);
    assert.equal(hex(I[33]), hex(number(want)), row);
    assert.ok(I.every((v, i) => v === -99 || i >= 33 && i < 36), `${row}: wrote another register`);
    seen.add(name);
  }
  const elsewhere = INSTRUCTIONS.filter((i) => !seen.has(i.name)).map((i) => i.name);
  assert.deepEqual(elsewhere, ["GET", "EXIT", "LD", "ST", "LDC", "BRA", "BZ", "BNZ"]);
  assert.deepEqual(Object.keys(compute).sort(), [...seen].sort());
});

test("SIN and COS are as close as docs/isa.md says", () => {
  let worst = 0, far = 0;
  for (let i = -100000; i <= 100000; i++) {
    const x = Math.fround(i * 1e-4), y = Math.fround(i * 0.08192);
    worst = Math.max(worst, Math.abs(sine(x) - Math.sin(x)), Math.abs(cosine(x) - Math.cos(x)));
    far = Math.max(far, Math.abs(sine(y) - Math.sin(y)), Math.abs(cosine(y) - Math.cos(y)));
  }
  assert.ok(worst < 1e-7, `${worst}`);
  assert.ok(far < 1e-7, `${far}`);
});

test("floats and their bits", () => {
  assert.equal(bitsOf(1), 0x3f800000);
  assert.equal(bitsOf(0.1), 0x3dcccccd);
  assert.equal(bitsOf(NaN), 0x7fc00000);
  assert.equal(floatOf(0x40490fdb), Math.fround(Math.PI));
});
