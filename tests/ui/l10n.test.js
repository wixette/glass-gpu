// The page's texts: every key it names is in the English file, and every English message
// is used. The made-up language keeps placeholders and numbers as they are.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import en from "../../js/l10n/en.js";
import { lengthen, setLocale, t, tn } from "../../js/l10n/l10n.js";

const root = new URL("../../", import.meta.url);
const sources = [...readdirSync(new URL("js/ui/", root)).map((f) => `js/ui/${f}`), ...readdirSync(new URL("js/teach/", root)).map((f) => `js/teach/${f}`), "js/main.js", "index.html"].map((f) => readFileSync(new URL(f, root), "utf8")).join("\n");
const prefixes = new Set(Object.keys(en).map((k) => k.split(".")[0]));
/** Keys the page builds from a name: `word.${w}` and the like. */
const BUILT = [/^word\.\w+(\.text)?$/, /^gpu\.\w+$/, /^region\.\w+\.\w+$/, /^setting\.\w+$/, /^plain\.\w+\.\d+$/, /^keys\.\w+(\.text)?$/, /^step\.\w+\.\w+\.\w+$/, /^lesson\.\d$/, /^compare\.(cores|lanes|warps|channels|latency)\.\w+$/, /^network\.\w+(\.text)?$/, /^setup\.what\w*$/];

test("every key the page names is in the English file", () => {
  const named = new Set([...sources.matchAll(/["'`]([a-z]+(?:\.[A-Za-z0-9]+)+)["'`]/g)].map((m) => m[1]).filter((k) => prefixes.has(k.split(".")[0]) && !/\.(js|css|html|svg|json|asm)$/.test(k)));
  // a message with plural forms is named without its form: "key" for "key.one" and "key.other"
  const missing = [...named].filter((k) => !(k in en) && !(`${k}.other` in en));
  for (const k of Object.keys(en)) if (/\.(zero|one|two|few|many|other)$/.test(k) && named.has(k.replace(/\.\w+$/, ""))) named.add(k);
  assert.deepEqual(missing, []);
  const unused = Object.keys(en).filter((k) => !named.has(k) && !BUILT.some((r) => r.test(k)) && !sources.includes(`"${k.split(".")[0]}"`));
  assert.deepEqual(unused, [], "messages nobody uses");
});

test("the made-up language is longer, and keeps placeholders, numbers and names", () => {
  assert.equal(lengthen("Cycle {cycle} of 1,024 on the GPU"), "Cyçléåö {cycle} öfå 1,024 öñå théåö GPU");
  for (const [k, v] of Object.entries(en)) {
    const long = lengthen(v);
    assert.deepEqual(long.match(/\{\w+\}/g), v.match(/\{\w+\}/g), k);
    assert.ok(long.length >= v.length, k);
  }
});

test("placeholders are filled, and numbers written as the language writes them", () => {
  setLocale("en");
  assert.equal(t("clock.frozen", { cycle: 11668, end: 11880 }), "Cycle 11,668 / 11,880");
  assert.equal(t("no.such.key"), "no.such.key");
  assert.equal(tn("clock.frozen", 3, { cycle: 1, end: 2 }), "Cycle 1 / 2");
  setLocale("long");
  assert.equal(t("clock.frozen", { cycle: 11668, end: 11880 }), "Cyçléåö 11,668 / 11,880");
  setLocale("en");
});
