// The page's texts: every key it names is in the English file, and every English message
// is used. The long words of the layout tools keep placeholders and numbers as they are.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import en from "../../js/l10n/en.js";
import { LOCALES, LOCALE_NAMES, MESSAGES, brief, dec, loadLocale, num, pickLocale, setLocale, t, tn } from "../../js/l10n/l10n.js";
import { lengthen } from "../../tools/long-words.mjs";

const root = new URL("../../", import.meta.url);
const sources = [...readdirSync(new URL("js/ui/", root), { recursive: true }).filter((f) => String(f).endsWith(".js")).map((f) => `js/ui/${f}`), ...readdirSync(new URL("js/teach/", root)).map((f) => `js/teach/${f}`), "js/main.js", "js/l10n/l10n.js", "index.html"].map((f) => readFileSync(new URL(f, root), "utf8")).join("\n");
const prefixes = new Set(Object.keys(en).map((k) => k.split(".")[0]));
/** Keys the page builds from a name: `word.${w}` and the like. */
const BUILT = [/^word\.\w+(\.text)?$/, /^gpu\.\w+$/, /^program\.\w+\.\w+$/,  /^region\.\w+\.\w+$/, /^setting\.\w+$/, /^plain\.\w+\.\d+$/, /^keys\.\w+(\.text)?$/, /^step\.\w+\.\w+\.\w+$/, /^lesson\.\d$/, /^compare\.(cores|lanes|warps|channels|latency)\.\w+$/, /^network\.\w+(\.text)?$/, /^setup\.what\w*$/, /^simpler\.\w+(\.\w+)?$/, /^part\.\w+$/, /^example\.\w+$/];

test("every key the page names is in the English file", () => {
  const named = new Set([...sources.matchAll(/["'`]([a-z]+(?:\.[A-Za-z0-9]+)+)["'`]/g)].map((m) => m[1]).filter((k) => prefixes.has(k.split(".")[0]) && !/\.(js|css|html|svg|json|asm)$/.test(k)));
  // a message with plural forms is named without its form: "key" for "key.one" and "key.other"
  const missing = [...named].filter((k) => !(k in en) && !(`${k}.other` in en));
  for (const k of Object.keys(en)) if (/\.(zero|one|two|few|many|other)$/.test(k) && named.has(k.replace(/\.\w+$/, ""))) named.add(k);
  assert.deepEqual(missing, []);
  const unused = Object.keys(en).filter((k) => !named.has(k) && !BUILT.some((r) => r.test(k)) && !sources.includes(`"${k.split(".")[0]}"`));
  assert.deepEqual(unused, [], "messages nobody uses");
});

await Promise.all(LOCALES.map(loadLocale));
for (const l of LOCALES) test(`${LOCALE_NAMES[l]}: every message is there, with the same placeholders and marked words`, () => {
  const has = /** @type {Record<string, string>} */ (MESSAGES[l]), form = /\.(zero|one|two|few|many|other)$/, forms = new Intl.PluralRules(l).resolvedOptions().pluralCategories;
  // a message with plural forms has those that the language needs
  const plural = new Set(Object.keys(en).filter((k) => k.endsWith(".one")).map((k) => k.slice(0, -4)));
  const needs = Object.keys(en).filter((k) => !(form.test(k) && plural.has(k.replace(form, "")))), all = [...needs, ...[...plural].flatMap((k) => forms.map((f) => `${k}.${f}`))];
  assert.deepEqual(all.filter((k) => !has[k]), [], "missing");
  assert.deepEqual(Object.keys(has).filter((k) => !all.includes(k)), [], "in no other language");
  const holds = (/** @type {string} */ s) => [...new Set(s.match(/\{\w+\}/g))].sort(), marks = (/** @type {string} */ s) => [...s.matchAll(/\]\((\w+)\)/g)].map((m) => m[1]).sort();
  for (const k of all) {
    const like = en[k] ?? en[k.replace(form, ".other")];
    // the form for one may leave the number out
    if (!k.endsWith(".one")) assert.deepEqual(holds(has[k]), holds(like), k);
    assert.deepEqual(marks(has[k]), marks(like), k);
    // the colon and the like may have a space beside them
    if (!/^text\./.test(k)) assert.equal(has[k], has[k].trim(), k);
  }
});

test("buttons that a text names are called so on the page", () => {
  const names = ["player.play", "player.freeze", "player.full", "core.next", "trail.watch", "lesson.doIt", "region.triangles.trail", "tab.refs", "build.run"];
  for (const l of LOCALES) for (const [k, v] of Object.entries(en)) for (const n of names) if (v.includes(`“${en[n]}”`)) {
    const has = /** @type {Record<string, string>} */ (MESSAGES[l]);
    assert.ok(has[k].includes(has[n]), `${l}: ${k} doesn't name “${has[n]}”`);
  }
});

test("the layout tools' words are longer, and keep placeholders, numbers and names", () => {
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
});

test("one is one, more are more, and a minus is a minus", () => {
  setLocale("en");
  assert.match(tn("start.step1", 1), /what the GPU’s core did/);
  assert.match(tn("start.step1", 4), /each of the GPU’s 4 cores did/);
  const said = { error: "1.02", right: 3, all: 4 };
  assert.deepEqual([1, 200].map((n) => tn("learn.now", n, said)), ["Error 1.02 after 1 step, 3 of 4 points right", "Error 1.02 after 200 steps, 3 of 4 points right"]);
  for (const l of LOCALES) { setLocale(l); assert.deepEqual([num(-7), brief(-7), dec(-0.5, 1)].map((s) => s[0]), ["−", "−", "−"], l); }
  setLocale("en");
  for (const l of LOCALES) assert.deepEqual(Object.entries(/** @type {Record<string, string>} */ (MESSAGES[l])).filter(([, v]) => v.includes("'")), [], `${l}: a typewriter's apostrophe`);
});

test("the page starts in the language asked for, or chosen before, or the browser's", () => {
  assert.equal(pickLocale("de", "fr", ["ja"]), "de");
  assert.equal(pickLocale("xx", "fr", ["ja"]), "fr", "a language that isn't there asks for nothing");
  assert.equal(pickLocale(null, "xx", ["nl", "ja-JP", "en"]), "ja", "the first of the reader's languages that is there");
  const tags = { "en-GB": "en", "es-MX": "es", "fr-CA": "fr", "pt-PT": "pt-BR", pt: "pt-BR", "ko-KR": "ko", zh: "zh", "zh-CN": "zh", "zh-SG": "zh", "zh-Hans-HK": "zh", "zh-TW": "zh-TW", "zh-HK": "zh-TW", "zh-Hant": "zh-TW", "zh-Hant-MO": "zh-TW", "nl-NL": "en" };
  for (const [tag, l] of Object.entries(tags)) assert.equal(pickLocale(null, null, [tag]), l, tag);
  assert.equal(pickLocale(null, null, []), "en");
});
