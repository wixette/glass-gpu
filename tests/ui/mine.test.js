// Programs of the reader's own (U80): what the browser keeps of them, and that nothing there is trusted.
import assert from "node:assert/strict";
import { test } from "node:test";
import { NAME_LENGTH, cleanName, createPrograms, nextName, packPicture, readMine, unpackPicture, writeMine } from "../../js/ui/mine.js";

/** As the browser's store, for two tabs. */
function storage(room = Infinity) {
  /** @type {Map<string, string>} */ const all = new Map();
  return /** @type {any} */ ({ get length() { return all.size; }, key: (/** @type {number} */ i) => [...all.keys()][i] ?? null, getItem: (/** @type {string} */ k) => all.get(k) ?? null, removeItem: (/** @type {string} */ k) => { all.delete(k); }, setItem(/** @type {string} */ k, /** @type {string} */ v) { if (v.length > room) throw new Error("no room"); all.set(k, v); } });
}
/** @param {string} id @param {Partial<import("../../js/ui/mine.js").Mine>} [o] @returns {import("../../js/ui/mine.js").Mine} */
const made = (id, o) => ({ id, name: `Ripples ${id}`, named: false, runs: "ripples", kernels: { picture: { text: "EXIT\n", ran: "EXIT" } }, picture: null, at: 1, ...o });

test("a name is one line of signs that can be seen, and not too long", () => {
  assert.equal(cleanName("  My\n\tsunset  "), "My sunset");
  assert.equal(cleanName("a\u202eb\u200bc\u0000d\u2028e"), "a b c d e");
  assert.equal(cleanName("🌞".repeat(50)), "🌞".repeat(NAME_LENGTH));
  assert.equal(cleanName("<b>x</b>"), "<b>x</b>", "the page writes it as text");
  for (const s of ["", " \n", null, undefined, 5, {}]) assert.equal(cleanName(s), "");
  assert.equal(nextName("Ripples", []), "Ripples 2");
  assert.equal(nextName("Ripples", ["Ripples 2", "Ripples 4", "Ball 3"]), "Ripples 3");
});

test("a picture is kept to the pixel", () => {
  const all = Int32Array.from({ length: 1440 }, (_, i) => (i * 7919) & 0xffffff);
  assert.deepEqual(unpackPicture(packPicture(all), 1440), all);
  for (const s of [null, 5, "", "AAAA", "!".repeat(1920 * 3), packPicture(all).slice(4), `${"=".repeat(5760)}`]) assert.equal(unpackPicture(s, 1440), null);
});

test("what is kept is read again, and what can't be read is left out", () => {
  const m = made("a", { name: "Sunset", named: true, runs: "mlp", kernels: { mlp_color: { text: "x" } }, picture: new Int32Array(1440).fill(0x123456) });
  assert.deepEqual(readMine("a", writeMine(m)), m);
  for (const s of [null, "", "{", "null", "[]", "5", '{"name":"x"}', '{"name":"x","from":"toString"}', '{"name":" ","from":"cube"}', '{"name":5,"from":"cube"}']) assert.equal(readMine("a", s), null, String(s));
  // a kernel that the program doesn't have, or that is no text, is left out
  assert.deepEqual(readMine("b", '{"name":"x","from":"cube","kernels":{"raster":{"text":5},"moon":{"text":"EXIT"},"vertex":{"text":"EXIT","ran":7}},"picture":"AA","at":"late"}'), { id: "b", name: "x", named: false, runs: "cube", kernels: { vertex: { text: "EXIT" } }, picture: null, at: 0 });
});

test("two tabs don't lose each other's programs", () => {
  const s = storage(), one = createPrograms(() => s), two = createPrograms(() => s), names = (/** @type {typeof one} */ p, /** @type {string} */ open = "") => p.all(open).map((m) => m.id);
  s.setItem("glass-gpu.language", "de");
  one.keep(made("a", { at: 1 })); two.keep(made("b", { at: 2 }));
  assert.deepEqual([names(one), names(two)], [["b", "a"], ["b", "a"]], "the one changed last comes first");
  two.keep({ .../** @type {any} */ (two.get("a")), name: "Other", at: 3 });
  assert.equal(one.get("a")?.name, "Ripples a", "what is open stays as it is");
  assert.equal(one.all("a").find((m) => m.id === "a")?.name, "Ripples a");
  assert.equal(one.all().find((m) => m.id === "a")?.name, "Other");
  two.forget("a");
  assert.deepEqual([names(one, "a"), names(one)], [["a", "b"], ["b"]]);
  // a picture doesn't bring back what another tab has deleted, nor what it has changed
  const b = /** @type {any} */ (one.get("b"));
  two.keep(made("b", { name: "Newer", at: 9 })); one.keepPicture(b);
  assert.equal(JSON.parse(s.getItem("glass-gpu.program.b")).name, "Newer");
  two.forget("b"); one.keepPicture(b);
  assert.equal(s.getItem("glass-gpu.program.b"), null);
});

test("without a store, or without room in it, a program is there as long as the page is", () => {
  for (const s of [() => storage(10), () => { throw new Error("not allowed"); }]) {
    const p = createPrograms(s);
    assert.equal(p.keep(made("a")), false);
    assert.equal(p.get("a")?.name, "Ripples a");
    assert.equal(p.all().length, 1);
    p.forget("a");
    assert.equal(p.get("a"), null);
  }
  assert.match(createPrograms(storage).newId(), /^[a-z0-9]{8}$/);
});
