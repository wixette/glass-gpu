// The colors inside a line of a program (U77): which piece is what, and that nothing of the line is lost.
import assert from "node:assert/strict";
import { test } from "node:test";
import { colored, piecesOf } from "../../js/ui/ink.js";
import { SOURCES } from "../kernels.js";

/** The pieces that have a color, as "kind text". @param {string} line */
const kinds = (line) => piecesOf(line).filter((p) => p.kind).map((p) => `${p.kind} ${p.text}`);

test("each piece of a line has its kind", () => {
  assert.deepEqual(kinds("        LD    r3, [r11+2]"), ["op LD", "reg r3", "reg r11", "num +2"]);
  assert.deepEqual(kinds("again:  FADD  r1, r2, -1.5e3"), ["name again:", "op FADD", "reg r1", "reg r2", "num -1.5e3"]);
  assert.deepEqual(kinds("BNZ r6, next_triangle"), ["op BNZ", "reg r6", "name next_triangle"]);
  assert.deepEqual(kinds("LDC r2, c[width]"), ["op LDC", "reg r2", "name c[width]"]);
  assert.deepEqual(kinds("GET r0, %index"), ["op GET", "reg r0", "name %index"]);
  assert.deepEqual(kinds(".args a, b"), ["op .args", "name a", "name b"]);
  assert.deepEqual(kinds("LI r7, 0x00ff00"), ["op LI", "reg r7", "num 0x00ff00"]);
});

test("what doesn't exist has no color of its own kind", () => {
  assert.deepEqual(kinds("MOVE r1, r32"), ["reg r1", "name r32"]);
  assert.deepEqual(kinds("constructor r1"), ["reg r1"]);
  assert.deepEqual(kinds(""), []);
});

test("the colored line reads as the line, in every kernel and in parts of a line", () => {
  const plain = (/** @type {string} */ html) => html.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
  for (const source of [...Object.values(SOURCES), 'LI r1, <b>&"x"</b>\n1.2.3 .. %% [[ c[ :']) for (const line of source.split("\n")) {
    const code = line.replace(/;.*/, "");
    assert.equal(plain(colored(code)), code);
    for (const at of [0, 3, 9, code.length]) assert.equal(plain(colored(code, 0, at)) + plain(colored(code, at)), code);
  }
  assert.doesNotMatch(colored("LI r1, <img src=x>"), /<img/);
});

test("every instruction in the kernels is known as one", () => {
  for (const [name, source] of Object.entries(SOURCES)) for (const line of source.split("\n").map((l) => l.replace(/;.*/, "").trim())) {
    if (line && !line.endsWith(":")) assert.equal(piecesOf(line).filter((p) => p.kind === "op").length, 1, `${name}: ${line}`);
  }
});
