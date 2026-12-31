// What the dock shows under References (U63): the GPU as a drawing, the words, a program, a
// real GPU, colors and shapes, questions, keys, and where to read more. It only writes HTML;
// the page paints the samples, and does what its buttons name in data-do.
import { INSTRUCTIONS, MEMORY_WORDS } from "../gpu/isa.js";
import { STATE } from "../gpu/machine.js";
import { num, t } from "../l10n/l10n.js";
import { NAMES, helpOf } from "./help.js";

/** The words in groups, each with the message that names it. */
const WORDS = /** @type {const} */ ([
  ["refs.work", ["pixel", "thread", "warp", "kernel", "stage"]],
  ["refs.machine", ["core", "lane", "register", "channel", "cycle"]],
  ["refs.network", ["network", "neuron", "weight", "error", "step", "batch"]],
]);
const NETWORK = ["what", "learns", "read", "colors", "page", "real"];
const KEYS = ["player", "rail", "laptop", "picture", "trail", "chip", "core", "code", "program", "timeline", "closeup", "edge", "tabs"];
const SAMPLES = [["thread", "sample.thread"], ["warp", "sample.warp"], [String(STATE.issued), "sample.issued"], [String(STATE.result), "sample.result"], [String(STATE.memory), "sample.memory"], [String(STATE.ready), "sample.ready"], [String(STATE.full), "sample.full"], ["selected", "sample.selected"], ["now", "sample.now"], ["shapes", "sample.shapes"], ["sorts", "sample.sorts"], ["wrong", "sample.wrong"]];
const SITE = "https://github.com/wixette/glass-gpu/blob/main/docs/";
/** The same as in the README. */
const LINKS = [
  ["GPU Glossary", "https://modal.com/gpu-glossary", "more.glossary"],
  ["GPU Puzzles", "https://github.com/srush/GPU-Puzzles", "more.puzzles"],
  ["LLM Visualization", "https://bbycroft.net/llm", "more.llm"],
  ["tiny-gpu", "https://github.com/adam-maj/tiny-gpu", "more.tiny"],
  ["Accel-Sim", "https://accel-sim.github.io", "more.accel"],
  ["NVIDIA PTX", "https://docs.nvidia.com/cuda/parallel-thread-execution/index.html", "more.ptx"],
  ["AMD RDNA3", "https://docs.amd.com/v/u/en-US/rdna3-shader-instruction-set-architecture-feb-2023_0", "more.rdna"],
];
/** A chip of NVIDIA's (U61), with the version that this module was asked for with. */
const PHOTO = new URL(`../../images/tu104.jpg${new URL(import.meta.url).search}`, import.meta.url).href;
/** The cores of that chip, NVIDIA's TU104: six clusters of eight. The RTX 2080 uses 46 of them. */
const REAL_CORES = 48;

/** Adding two lists: the first kernel to read in docs/isa.md. Each line, and what it is for. @type {[string, string?, Record<string, string>?][]} */
export const ADDING = [
  ["GET r1, %index", "add.which"],
  ["LDC r2, c[a]"], ["ADD r2, r2, r1"], ["LD r2, [r2+0]", "add.load", { list: "a" }],
  ["LDC r3, c[b]"], ["ADD r3, r3, r1"], ["LD r3, [r3+0]", "add.load", { list: "b" }],
  ["FADD r2, r2, r3", "add.sum"],
  ["LDC r4, c[sum]"], ["ADD r4, r4, r1"], ["ST r2, [r4+0]", "add.store"],
  ["EXIT"],
];
/** How many numbers a list has, and the cycles it takes, as docs/isa.md says (tests/docs.test.js runs it). */
export const ADDED = { numbers: 256, cycles: /** @type {[string, number][]} */ ([["compare.worker", 19968], ["gpu.tiny", 2497], ["gpu.standard", 183], ["gpu.big", 91]]) };

/** What a message about keys says, apart: "K: play or pause. Comma: a cycle back" are two. @param {string} s @returns {{keys: string[], does: string}[]} */
export const keysIn = (s) => s.split(/\.\s+(?![:\s])|。/).filter(Boolean).map((one) => {
  const [, keys, does] = /** @type {string[]} */ (one.match(/^(.*?)\s*[:：]\s*(.*)$/) ?? ["", "", one]);
  return { keys: keys.split(/\s*[,、]\s*/).filter(Boolean), does };
});

/** The GPU, drawn with its own numbers: at most four cores in a row. @param {{cores: number, lanes: number, warps: number, channels: number}} c */
function drawing({ cores, lanes, warps, channels }) {
  const row = Math.min(cores, 4), last = cores % row || row, many = (/** @type {number} */ n, /** @type {(i: number) => string} */ f) => Array.from({ length: n }, (_, i) => f(i)).join("");
  const lines = (/** @type {number} */ n) => `<div class="lines" style="--n:${n};width:${(100 * n) / row}%"></div>`;
  return `<div class="gpu" style="--row:${row};--lanes:${lanes}${lanes > 8 ? ";--between:1px" : ""}" aria-hidden="true"><div class="part"><b>${t("part.dispatcher")}</b><span>${t("part.dispatcherText")}</span></div>${lines(row)}<div class="cores">${many(cores, (i) => `<div class="part"><b>${t("chip.core", { n: i + 1 })}</b>${many(warps, (w) => `<i${w === i % warps ? ` class="on"` : ""}></i>`)}</div>`)}</div>${lines(last)}<div class="channels" style="--n:${channels}">${many(channels, () => "<i></i>")}</div><span class="under">${t("chip.channels", { n: channels })}</span><div class="part memory"><b>${t("part.memory")}</b><span>${t("part.memoryText", { n: MEMORY_WORDS })}</span></div></div>`;
}

/**
 * @param {object} now
 * @param {{cores: number, lanes: number, warps: number, channels: number, latency: number}} now.config  the GPU that runs
 * @param {(word: string) => string} now.meaning  what a word means, with the numbers of this GPU
 * @param {number} now.width @param {number} now.height
 * @param {Record<string, number>} now.network  the numbers that the texts about it need
 * @param {string} now.out  the icon of a link that leaves the page
 * @param {string} now.open  the icon of a question
 */
export function refsOf({ config, meaning, width, height, network, out, open }) {
  const link = (/** @type {string} */ href, /** @type {string} */ text, more = "") => `<a href="${href}" target="_blank" rel="noopener"${more}>${text}</a>`;
  const more = (/** @type {string} */ title, /** @type {string[]} */ ...texts) => `<details><summary>${open}<span>${title}</span></summary>${texts.map((s) => `<p>${s}</p>`).join("")}</details>`;
  const rows = (/** @type {[string, string][]} */ all) => `<dl class="rows">${all.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl>`;
  const parts = /** @type {const} */ (["cores", "lanes", "warps", "channels", "latency"]);

  /** @type {[string, string][]} */
  const sections = [
    ["refs.gpu", `<p>${t("refs.gpuText")}</p><div class="halves"><div>${drawing(config)}</div><div><table class="parts"><tbody>${parts.map((k) => `<tr><th scope="row">${t(`setting.${k}`)}</th><td class="n">${num(config[k])}</td><td>${t(`part.${k}`)}</td></tr>`).join("")}</tbody></table><p class="out">${link(`${SITE}gpu-architecture.md`, `${t("refs.detail")} ${out}`)} ${link(`${SITE}isa.md`, `${t("refs.isa", { n: INSTRUCTIONS.length })} ${out}`)}</p></div></div>`],
    ["refs.words", WORDS.map(([name, words]) => `<h3>${t(name)}</h3>${rows(words.map((w) => [t(`word.${w}`), meaning(w)]))}`).join("")],
    ["refs.program", `<div class="halves"><div><p>${t("add.loop", { n: ADDED.numbers })}</p><pre class="source" dir="ltr">for (i = 0; i &lt; ${ADDED.numbers}; i++)\n  sum[i] = a[i] + b[i];</pre><p>${t("add.threads", { n: ADDED.numbers })}</p><table class="source"><tbody>${ADDING.map(([code, key, p]) => { const [name, ...rest] = code.split(" "); return `<tr><td><code><b>${name.padEnd(5)}</b>${rest.join(" ")}</code></td><td>${key ? t(key, p) : ""}</td></tr>`; }).join("")}</tbody></table></div><div><table class="parts took"><caption>${t("add.took")}</caption><tbody>${ADDED.cycles.map(([who, n]) => `<tr><th scope="row">${t(who)}</th><td class="n">${t("clock.liveShort", { cycles: n })}</td></tr>`).join("")}</tbody></table></div></div>`],
    ["refs.instructions", `<p>${t("refs.instructionsText")}</p><div class="isa">${NAMES.map((name) => { const { syntax, sum, says } = /** @type {NonNullable<ReturnType<typeof helpOf>>} */ (helpOf(name)); return `<div><code>${syntax}</code><p>${sum ? `<code>${sum.replace(/</g, "&lt;")}</code> ` : ""}${says}</p></div>`; }).join("")}</div>`],
    ["refs.real", `<div class="halves"><figure><img src="${PHOTO}" width="720" height="666" alt="${t("real.alt")}" draggable="false"><figcaption>${t("real.photo", { n: REAL_CORES })} <span>${t("real.credit", { name: "Fritzchens Fritz" })}</span></figcaption></figure><div><h3>${t("refs.simpler")}</h3><table class="both"><thead><tr><th scope="col">${t("real.here")}</th><th scope="col">${t("real.there")}</th></tr></thead>${["memory", "raster", "order"].map((k) => `<tbody><tr><th colspan="2" scope="rowgroup">${t(`simpler.${k}`)}</th></tr><tr><td>${t(`simpler.${k}.hereShort`, { latency: config.latency })}</td><td>${t(`simpler.${k}.realShort`)}</td></tr><tr><td colspan="2">${more(t("refs.more"), t(`simpler.${k}.here`, { latency: config.latency }), t(`simpler.${k}.real`))}</td></tr></tbody>`).join("")}</table></div></div>`],
    ["refs.colors", `<div class="samples">${SAMPLES.map(([s, k]) => `<canvas data-s="${s}" aria-hidden="true"></canvas><p>${t(k)}</p>`).join("")}</div>`],
    ["refs.questions", `<div class="halves"><div><h3>${t("refs.screen")}</h3>${more(t("screen.where"), t("screen.where.text"))}${more(t("screen.size", { width, height }), t("screen.size.here"), t("screen.size.real"))}${more(t("screen.none"), t("screen.none.text"))}</div><div><h3>${t("refs.network")}</h3>${NETWORK.map((k) => more(t(`network.${k}`), t(`network.${k}.text`, network))).join("")}</div></div>`],
    ["refs.keys", `<p class="small">${t("refs.keysText")}</p><div class="pairs">${KEYS.map((k) => `<div><h3>${t(`keys.${k}`)}</h3>${rows(keysIn(t(`keys.${k}.text`)).map(({ keys, does }) => [keys.map((x) => `<kbd>${x}</kbd>`).join(" "), does]))}</div>`).join("")}</div>`],
    ["refs.read", `<p class="small">${t("refs.readText")}</p><div class="cards">${LINKS.map(([name, href, k]) => link(href, `<b>${name} ${out}</b><span>${t(k)}</span>`)).join("")}</div>`],
  ];
  return `<nav class="jump" aria-label="${t("refs.jump")}">${sections.map(([k], i) => `<button data-do="jump" data-n="${i}" ${i ? `tabindex="-1"` : ""}>${t(k)}</button>`).join("")}</nav>${sections.map(([k, html]) => `<section data-part="${k}"><h2 tabindex="-1">${t(k)}</h2>${html}</section>`).join("")}`;
}
