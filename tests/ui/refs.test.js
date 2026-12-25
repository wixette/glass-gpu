// The References tab (js/ui/refs.js, U63): its numbers are the simulator's, its program is the
// one of the documents, and it reads the messages about keys apart in every language.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { bitsOf, floatOf } from "../../js/gpu/bits.js";
import { PRESETS, configure } from "../../js/gpu/config.js";
import { STATUS, createMachine, prepare } from "../../js/gpu/machine.js";
import { LOCALES, MESSAGES, loadLocale, setLocale } from "../../js/l10n/l10n.js";
import { ADDED, ADDING, keysIn, refsOf } from "../../js/ui/refs.js";
import { program } from "../kernels.js";

const readme = readFileSync(new URL("../../README.md", import.meta.url), "utf8");
const page = (/** @type {{cores: number, lanes: number, warps: number, channels: number, latency: number}} */ config) => refsOf({ config, meaning: (w) => `about ${w}`, width: 48, height: 30, network: { points: 1, weights: 2, steps: 3 }, out: "", open: "" });

test("the program adds two lists, in the cycles that the tab says", () => {
  const N = ADDED.numbers, A = Array.from({ length: N }, (_, i) => i / 2), B = Array.from({ length: N }, (_, i) => 100 - i);
  const add = program(`.args a, b, sum\n${ADDING.map(([code]) => code).join("\n")}\n`), shown = readme.match(/```asm\n([\s\S]*?)```/)?.[1] ?? "";
  assert.deepEqual([...add.words], [...program(shown).words], "the README's kernel is the same");
  const gpus = { "compare.worker": configure("standard", { cores: 1, lanes: 1, warps: 1 }), "gpu.tiny": PRESETS.tiny, "gpu.standard": PRESETS.standard, "gpu.big": PRESETS.big };
  assert.deepEqual(ADDED.cycles.map(([who]) => who), Object.keys(gpus));
  for (const [who, cycles] of ADDED.cycles) {
    const m = createMachine(gpus[/** @type {keyof typeof gpus} */ (who)]);
    m.write(0, [...A, ...B].map(bitsOf));
    m.launch({ program: prepare(add.words), bank: [0, N, 2 * N], threads: N });
    assert.equal(m.run(), STATUS.done);
    assert.deepEqual([...m.state.memory.slice(2 * N, 3 * N)].map(floatOf), A.map((a, i) => a + B[i]));
    assert.equal(m.cycle, cycles, who);
  }
});

test("the drawing has the cores, warps and channels of the GPU that runs", () => {
  for (const c of Object.values(PRESETS)) {
    const html = page(c), cores = html.match(/<div class="cores">([\s\S]*?)<div class="lines"/)?.[1] ?? "", channels = html.match(/<div class="channels"[^>]*>(.*?)<\/div>/)?.[1] ?? "";
    assert.equal(cores.split('class="part"').length - 1, c.cores);
    assert.equal(cores.split("<i").length - 1, c.cores * c.warps);
    assert.equal(cores.split('class="on"').length - 1, c.cores);
    assert.equal(channels.split("<i").length - 1, c.channels);
  }
});

test("the README's references are all there", () => {
  const html = page(PRESETS.standard), list = readme.slice(readme.indexOf("## References")).split(/\n## /)[0];
  const links = [...list.matchAll(/\]\((https:[^)]+)\)/g)].map((m) => m[1]);
  assert.ok(links.length >= 7);
  for (const l of links) assert.ok(html.includes(`href="${l}"`), l);
});

await Promise.all(LOCALES.map(loadLocale));
for (const l of LOCALES) test(`${l}: what each key does stands apart, and no text is missing`, () => {
  const en = MESSAGES.en, has = /** @type {Record<string, string>} */ (MESSAGES[l]);
  for (const k of Object.keys(en).filter((x) => /^keys\.\w+\.text$/.test(x))) {
    const all = keysIn(has[k]);
    assert.equal(all.length, keysIn(en[k]).length, `${k}: ${JSON.stringify(all)}`);
    for (const { keys, does } of all) assert.ok(keys.length && does && !/[:：]/.test(does), `${k}: ${JSON.stringify(all)}`);
  }
  setLocale(l);
  const html = page(PRESETS.standard);
  setLocale("en");
  assert.ok(!/undefined|NaN|\{\w+\}|\b(refs|part|add|real|simpler|more|keys|word|setting)\.\w+</.test(html), html.match(/undefined|NaN|\{\w+\}/)?.[0]);
});
