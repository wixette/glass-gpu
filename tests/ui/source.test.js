// A program as text (U76): the comments written into it and read back, what is wrong in it, and
// what the browser keeps of it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { LOCALES, LOCALE_NAMES, loadLocale, setLocale, t } from "../../js/l10n/l10n.js";
import { INSTRUCTIONS } from "../../js/gpu/isa.js";
import { sentencesOf } from "../../js/ui/plain.js";
import { LONGEST, check, join, nameIn, readOwn, spotOf, stopFrom, textOf, tidy, wrap, writtenAs } from "../../js/ui/source.js";
import { KERNELS, SOURCES } from "../kernels.js";

await Promise.all(LOCALES.map(loadLocale));
for (const l of LOCALES) test(`${LOCALE_NAMES[l]}: a kernel's text is the same program, with the same parts and comments`, () => {
  setLocale(l);
  for (const [name, source] of Object.entries(SOURCES)) {
    const say = (/** @type {number} */ n) => t(`plain.${name}.${n}`), text = textOf(source, say), p = check(text, name, KERNELS[name].args);
    assert.deepEqual([p.errors, p.warnings], [[], []], name);
    assert.deepEqual(p.words, KERNELS[name].words, name);
    const { of, count } = sentencesOf(source, KERNELS[name].lines);
    assert.deepEqual([...p.plain.of], [...of], name);
    assert.deepEqual(p.plain.texts, Array.from({ length: count }, (_, i) => say(i + 1)), name);
    for (const s of text.split("\n")) if (s.startsWith(";;")) assert.ok(s.length <= 70, s);
  }
  setLocale("en");
});

test("a comment is cut where a line may end, and is whole again when its lines are joined", () => {
  assert.deepEqual(wrap("one two three", 8), ["one two", "three"]);
  assert.deepEqual(wrap("", 8), [""]);
  assert.deepEqual(wrap("averylongword and", 8), ["averylongword", "and"]);
  // no line begins with a full stop, and a space beside a wide sign stays inside a line
  for (const s of ["我的像素是哪个？用编号除以图片的宽度。", "이 삼각형을 그릴지 정합니다. 아니면 건너뜁니다.", "求出 1/z 的值，然后写下 0。"]) for (let n = 6; n < 40; n++) {
    const lines = wrap(s, n);
    assert.equal(join(lines), s);
    assert.ok(lines.every((x) => !/^[，。？]/.test(x)), lines.join("|"));
  }
});

test("parts begin with an instruction: comments without one are joined, or left out at the end", () => {
  const p = check("ADD r1, r0, r0\n;; one\n\n;; and two\nx:\nADD r1, r1, r1\nADD r1, r1, r1 ; not a part\n;; three\nEXIT\n;; nothing\n", "x", []);
  assert.deepEqual([[...p.plain.of], p.plain.texts], [[0, 1, 1, 2], ["one and two", "three"]]);
  assert.deepEqual(p.code, ["ADD r1, r0, r0", "ADD r1, r1, r1", "ADD r1, r1, r1 ; not a part", "EXIT"]);
});

test("the arguments must be those that the CPU gives", () => {
  const wrong = (/** @type {string} */ s) => check(s, "x", ["image", "width"]).errors.map((e) => [e.code, e.line, e.text]);
  assert.deepEqual(wrong(".args width, image\nEXIT"), [], "in any order");
  assert.deepEqual(wrong("; mine\n.args image, size\nLDC r1, c[width]\nEXIT"), [["missing-argument", 2, "width"], ["unknown-argument", 2, "size"]]);
  assert.deepEqual(wrong("EXIT"), [["missing-argument", 1, "image"], ["missing-argument", 1, "width"]]);
  assert.deepEqual(wrong("  \n"), [["empty", 1, ""]]);
});

test("a message finds its piece of the line, not a part of another word", () => {
  assert.deepEqual(spotOf("  ADDDI r1, r11, r1x ; r1x", "r1x"), { column: 17, length: 3 });
  assert.deepEqual(spotOf("  MOV r11, r1", "r1"), { column: 11, length: 2 });
  assert.deepEqual(spotOf("  MOV r1 ; r9", "r9"), { column: 2, length: 6 });
  assert.deepEqual(spotOf("", ""), { column: 0, length: 1 });
});

test("every instruction says how it is written, and is found in its line", () => {
  for (const i of INSTRUCTIONS) assert.ok(writtenAs(i.name)?.startsWith(i.name), i.name);
  assert.deepEqual(["LD", "ST", "GET", "LDC", "BZ", "EXIT", "MOV"].map(writtenAs), ["LD rd, [ra+n]", "ST rd, [ra+n]", "GET rd, %index", "LDC rd, c[name]", "BZ ra, label", "EXIT", "MOV rd, ra"]);
  assert.equal(writtenAs("constructor"), undefined);
  assert.deepEqual(["  LD r1, [r2]", "next: LD r1", "next:", "; LD", "", ".args a"].map(nameIn), ["LD", "LD", "label", "", "", ".args"]);
});

test("Tab goes along the columns of the kernels, and back", () => {
  assert.deepEqual([0, 7, 8, 14, 34, 35].map((n) => stopFrom(n)), [8, 8, 14, 34, 36, 36]);
  assert.deepEqual([40, 34, 14, 8, 0].map((n) => stopFrom(n, true)), [34, 14, 8, 0, 0]);
});

test("a text from another editor gets the page's line ends and blanks", () => {
  assert.equal(tidy("\ufeffx:\tLD\u00a0r1  \r\n\tEXIT\r\n\r\n"), "x:      LD r1\n        EXIT\n");
});

test("what the browser kept is read as far as it makes sense", () => {
  const kept = { raster: { text: "a", ran: "b" }, vertex: { text: 3 }, triangle: { text: "c", ran: 5 }, other: { text: "d" } };
  assert.deepEqual(readOwn(JSON.stringify(kept), ["raster", "vertex", "triangle"]), { raster: { text: "a", ran: "b" }, triangle: { text: "c" } });
  for (const s of [null, "", "{", "null", "[]", '"x"', JSON.stringify({ raster: { text: "x".repeat(LONGEST + 1) } })]) assert.deepEqual(readOwn(s, ["raster"]), {});
});
