// The documents about the GPU say what the simulator does: their diagrams, their tables of
// settings, and the kernels one can read there (docs/gpu-architecture.md, docs/isa.md).
// And what search engines and shared links show (index.html).
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { bitsOf, floatOf } from "../js/gpu/bits.js";
import { LIMITS, PRESETS, configure } from "../js/gpu/config.js";
import { STATUS, TOTAL, TOTALS, createMachine, prepare } from "../js/gpu/machine.js";
import { finish, openSession } from "../js/run/session.js";
import { RUNS } from "../js/run/gpu.js";
import { EXAMPLES, own } from "../js/workloads/own.js";
import en from "../js/l10n/en.js";
import { LESSONS } from "../js/teach/lessons.js";
import { cube } from "../js/workloads/cube.js";
import { FILES } from "../tools/diagrams.mjs";
import { KERNELS, program } from "./kernels.js";

/** @param {string} name */
const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
const gpu = read("docs/gpu-architecture.md"), isa = read("docs/isa.md"), readme = read("README.md");
/** The programs in a document that are whole. @param {string} doc */
const programs = (doc) => [...doc.matchAll(/```(?:asm)?\n([\s\S]*?)```/g)].map((m) => m[1]).filter((b) => b.includes("EXIT"));
const n = (/** @type {number} */ x) => x.toLocaleString("en-US");
const SIMPLE = configure("standard", { cores: 1, lanes: 1, warps: 1 }), ALL = [SIMPLE, PRESETS.tiny, PRESETS.standard, PRESETS.big];

test("the diagrams are made from today's numbers (pnpm diagrams writes them)", () => {
  for (const [name, text] of Object.entries(FILES)) assert.equal(read(`docs/images/${name}`), text, name);
  assert.ok(!Object.values(FILES).some((s) => /undefined|NaN/.test(s)));
});

test("the settings in docs/gpu-architecture.md are those of the presets", () => {
  const { tiny, standard, big } = PRESETS;
  for (const [name, k] of /** @type {[string, keyof typeof LIMITS][]} */ ([["Cores", "cores"], ["Lanes: threads in a warp", "lanes"], ["Warps in a core", "warps"], ["Memory channels", "channels"], ["Memory delay, in cycles", "latency"]]))
    assert.ok(gpu.includes(`| ${name} | ${tiny[k]} | ${standard[k]} | ${big[k]} | ${LIMITS[k][0]} to ${LIMITS[k][1]} |`), name);
  const holds = [tiny, standard, big].map((c) => n(c.cores * c.lanes * c.warps)).join(" | ");
  assert.ok(gpu.includes(`| ${holds} | up to ${n(LIMITS.cores[1] * LIMITS.lanes[1] * LIMITS.warps[1])} |`));
});

test("a picture of the cube takes about as long as docs/gpu-architecture.md says", () => {
  const said = gpu.match(/One picture of the cube, in cycles\* \| about ([\d,]+) \| about ([\d,]+) \| about ([\d,]+)/)?.slice(1).map((s) => Number(s.replace(",", "")));
  Object.values(PRESETS).forEach((config, i) => {
    const s = openSession({ config, workload: cube, programs: KERNELS });
    let sum = 0;
    for (let k = 0; k < 60; k++) sum += finish(s.run()).cycles;
    assert.ok(Math.abs(sum / 60 / (said?.[i] ?? 0) - 1) < 0.01, `${sum / 60}, not ${said?.[i]}`);
  });
});

test("every program in docs/isa.md assembles, and the two kernels work and take as long as it says", () => {
  const all = programs(isa);
  assert.equal(all.length, 4);
  for (const p of all) assert.deepEqual(program(p.replace(/^\d+ /gm, "")).warnings, []);
  const [, , add, multiply] = [...all.filter((p) => !p.includes(".args a, b")), ...all.filter((p) => p.includes(".args a, b"))];
  const N = 16, A = Array.from({ length: N * N }, (_, i) => (i % 7) - 3), B = Array.from({ length: N * N }, (_, i) => (i % 5) - 2.5);
  const product = A.map((_, t) => { let sum = 0; for (let k = 0; k < N; k++) sum += A[Math.floor(t / N) * N + k] * B[k * N + (t % N)]; return sum; });
  for (const [name, source, args, want] of /** @type {[string, string, number[], number[]][]} */ ([["Adding two lists", add, [0, 256, 512], A.map((a, i) => a + B[i])], ["Multiplying two matrices", multiply, [0, 256, 512, N], product]])) {
    const cycles = ALL.map((config) => {
      const m = createMachine(config);
      m.write(0, [...A, ...B].map(bitsOf));
      m.launch({ program: prepare(program(source).words), bank: args, threads: N * N });
      assert.equal(m.run(), STATUS.done);
      assert.deepEqual([...m.state.memory.slice(512, 768)].map(floatOf), want);
      return n(m.cycle);
    });
    assert.ok(isa.includes(`| ${name} | ${cycles.join(" | ")} |`), `${name}: ${cycles}`);
    if (source === add) assert.ok(readme.replace(/\s+/g, " ").includes(`that takes ${cycles[2]} cycles on the Standard GPU, and ${cycles[0]} with a single thread at a time`));
  }
  assert.deepEqual([...program(programs(readme)[0]).words], [...program(add).words], "the README's kernel is the same");
});

test("the kernels' sizes in docs/isa.md", () => {
  for (const [name, { words }] of Object.entries(KERNELS)) assert.match(isa, new RegExp(`\\[${name}\\]\\([^)]*\\) \\|[^|]*\\| [\\d,]+ \\| ${words.length} \\|`), name);
});

test("how many instructions a thread runs, and how much longer other GPUs take, is as the documents say", () => {
  const said = (/** @type {string} */ name) => isa.match(new RegExp(`\\[${name}\\]\\([^)]*\\) \\|[^|]*\\| ([\\d,]+) \\| \\d+ \\| ([\\d,]+) \\|`))?.slice(1).map((x) => Number(x.replace(",", ""))) ?? [];
  /** Runs some pictures. @param {import("../js/gpu/config.js").Config} config @param {"cube" | "mlp"} runs @param {number} [pictures]  a whole turn, if it isn't said */
  const measure = (config, runs, pictures) => {
    const { workload, params } = RUNS[runs], s = openSession({ config, workload: /** @type {any} */ (workload), params, programs: KERNELS }), count = pictures ?? /** @type {any} */ (s.params).perTurn;
    /** @type {Map<string, {ran: number, threads: number}>} */ const kernels = new Map();
    let cycles = 0;
    for (let i = 0; i < count; i++) {
      const f = finish(s.run());
      cycles += f.cycles;
      for (const l of f.launches) {
        const k = kernels.get(l.kernel) ?? { ran: 0, threads: 0 };
        for (let c = 0; c < config.cores; c++) k.ran += l.totals[c * TOTALS + TOTAL.lanes];
        k.threads += l.threads;
        kernels.set(l.kernel, k);
      }
    }
    return { cycles: cycles / count, kernels, count };
  };
  // the examples for a picture of one's own, each in the kernel's place
  for (const e of EXAMPLES) {
    const r = finish(openSession({ config: PRESETS.standard, workload: /** @type {any} */ (own), programs: { picture: KERNELS[e] } }).run()).launches[0], [many, each] = said(e);
    let ran = 0;
    for (let c = 0; c < PRESETS.standard.cores; c++) ran += r.totals[c * TOTALS + TOTAL.lanes];
    assert.deepEqual([many, Math.round(ran / r.threads)], [1440, each], e);
  }
  const cubes = measure(PRESETS.standard, "cube"), net = measure(PRESETS.standard, "mlp", 1);
  for (const { kernels, count } of [cubes, net]) for (const [name, { ran, threads }] of kernels) {
    const [many, each] = said(name);
    assert.equal(threads / count, many, `${name}: threads`);
    assert.ok(Math.abs(ran / threads - each) <= Math.max(0.6, each * 0.005), `${name}: ${ran / threads}, not ${each}`);
  }
  // the README's words: "about"
  assert.ok(readme.includes("in about 15,000 cycles") && Math.abs(cubes.cycles - 15000) < 500, `${cubes.cycles}`);
  const against = (/** @type {Partial<import("../js/gpu/config.js").Config>} */ c) => measure(configure("standard", c), "cube", 12).cycles / measure(PRESETS.standard, "cube", 12).cycles;
  const [cores, warps, channels] = [{ cores: 8 }, { warps: 1 }, { channels: 32 }].map(against);
  assert.ok(cores > 0.45 && cores < 0.6, `8 cores: ${cores}`);
  assert.ok(warps > 2.7 && warps < 3.3, `1 warp: ${warps}`);
  assert.ok(Math.abs(channels - 1) < 0.05, `32 channels: ${channels}`);
  // the first picture, on the simple processor and on Standard
  const [simple, standard] = [SIMPLE, PRESETS.standard].map((c) => n(measure(c, "cube", 1).cycles));
  assert.ok(gpu.includes(`it takes ${simple} cycles for a picture that Standard draws in ${standard}.`), `${simple}, ${standard}`);
});

test("search engines may list the page, and it says the same about itself everywhere", () => {
  const html = read("index.html"), of = (/** @type {RegExp} */ r) => { const m = html.match(r); assert.ok(m, String(r)); return m[1]; };
  const title = of(/<title>(.+)<\/title>/), says = of(/<meta name="description" content="([^"]+)"/), site = of(/<link rel="canonical" href="([^"]+)"/);
  assert.doesNotMatch(html, /noindex/);
  assert.equal(of(/property="og:title" content="([^"]+)"/), title);
  assert.equal(of(/property="og:description" content="([^"]+)"/), says);
  assert.equal(of(/property="og:url" content="([^"]+)"/), site);
  assert.equal(JSON.parse(read("manifest.webmanifest")).description, says);
  // more is cut off in a list of results
  assert.ok(title.length <= 60 && says.length <= 160, `${title.length} and ${says.length} characters`);
  const picture = of(/property="og:image" content="([^"]+)"/);
  assert.ok(picture.startsWith(site) && existsSync(new URL(`../${picture.slice(site.length)}`, import.meta.url)), picture);
});

test("the lessons in the README have the names and the minutes of the page", () => {
  const said = [...readme.matchAll(/^\| (\d)\. (.+?) \| .+ \| (\d+) \|$/gm)].map(([, i, title, minutes]) => [Number(i), title, Number(minutes)]);
  assert.deepEqual(said, LESSONS.map((l, i) => [i, /** @type {Record<string, string>} */ (en)[`lesson.${i}`], l.minutes]));
});
