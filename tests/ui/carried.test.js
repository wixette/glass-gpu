// A program in a link (U79): it comes back as it was, and nothing else is taken for one.
import assert from "node:assert/strict";
import { test } from "node:test";
import { deflateRawSync } from "node:zlib";
import { RUNS, fileOf } from "../../js/run/gpu.js";
import { LONGEST_ZIP, packProgram, unpackProgram } from "../../js/ui/carried.js";
import { withZip, zipOf } from "../../js/ui/link.js";
import { LONGEST, tidy } from "../../js/ui/source.js";
import { SOURCES } from "../kernels.js";

const packed = (/** @type {unknown} */ x) => deflateRawSync(typeof x === "string" || Buffer.isBuffer(x) ? x : JSON.stringify(x)).toString("base64url");

test("every built-in program goes into a link and comes back, sign for sign", async () => {
  for (const r of /** @type {import("../../js/run/gpu.js").Runs[]} */ (Object.keys(RUNS))) {
    const names = RUNS[r].workload.kernels, kernels = Object.fromEntries(names.map((k) => [k, tidy(SOURCES[fileOf(r, k)])])), zip = await packProgram({ name: "Søft 波 🌞", kernels });
    assert.ok(zip);
    assert.match(zip, /^[\w-]+$/, "an address can have all of its signs");
    assert.ok(zip.length < 5000, `${r}: ${zip.length}`);
    assert.deepEqual(await unpackProgram(zip, names), { name: "Søft 波 🌞", kernels });
  }
});

test("a link's program stands among its other fields, and can be taken out or changed", () => {
  const hash = "#view=core&picture=3&cycle=900&thread=7&zip=ab-_";
  assert.equal(zipOf(hash), "ab-_");
  assert.equal(zipOf("#view=core"), "");
  assert.equal(withZip(hash), "#view=core&picture=3&cycle=900&thread=7");
  assert.equal(withZip(hash, "x"), "#view=core&picture=3&cycle=900&thread=7&zip=x");
  assert.equal(withZip("", "x"), "#zip=x");
  assert.equal(withZip("#zip=x"), "");
  assert.equal(withZip("#lesson=wait/4", "x"), "#lesson=wait/4&zip=x");
});

test("what isn't a whole program of this version isn't taken at all", async () => {
  const names = ["picture"], good = { name: "x", kernels: { picture: { asm: "EXIT" } } }, zip = packed(good);
  assert.deepEqual(await unpackProgram(zip, names), { name: "x", kernels: { picture: "EXIT\n" } });
  assert.deepEqual(await unpackProgram(packed({ kernels: good.kernels }), names), { name: "", kernels: { picture: "EXIT\n" } }, "without a name it is still one");
  for (const [what, s] of Object.entries({
    empty: "", cut: zip.slice(0, -6), signs: "<script>", space: `${zip} `, text: packed("EXIT"), list: packed("[1]"), nothing: packed("null"), "no kernels": packed({ name: "x", kernels: {} }), "text for kernels": packed({ kernels: "EXIT" }),
    "another kernel": packed({ kernels: { ...good.kernels, moon: { asm: "EXIT" } } }), "another language": packed({ kernels: { picture: { c: "x" } } }), number: packed({ kernels: { picture: { asm: 5 } } }), bare: packed({ kernels: { picture: "EXIT" } }),
    "the object's own": packed('{"kernels":{"__proto__":{"asm":"EXIT"}}}'), "bad letters": packed(Buffer.from([0x22, 0xff, 0x22])), "a long kernel": packed({ kernels: { picture: { asm: ";".repeat(LONGEST + 1) } } }),
  })) assert.equal(await unpackProgram(s, names), null, what);
});

test("a few signs that stand for very many are given up early", async () => {
  const bomb = packed(Buffer.alloc(70_000_000, 32));
  assert.ok(bomb.length < LONGEST_ZIP);
  const began = performance.now();
  assert.equal(await unpackProgram(bomb, ["picture"]), null);
  assert.ok(performance.now() - began < 500);
  assert.equal(await unpackProgram("A".repeat(LONGEST_ZIP + 1), ["picture"]), null);
});

test("a program too long for a link isn't packed", async () => {
  // text that hardly gets shorter
  let x = 1, text = "";
  while (text.length < 190_000) { x = (Math.imul(x, 1664525) + 1013904223) | 0; text += `;${(x >>> 0).toString(36)}`; }
  assert.equal(await packProgram({ name: "x", kernels: { picture: text } }), null);
});

test("signs that can't be seen, or that turn a line around, become spaces", async () => {
  const got = await unpackProgram(packed({ name: "a\u202eb", kernels: { picture: { asm: "EXIT ; a\u202eb\u2066c\u200bd\u0000e\r\n\tEXIT" } } }), ["picture"]);
  assert.deepEqual(got, { name: "a b", kernels: { picture: "EXIT ; a b c d e\n        EXIT\n" } });
});
