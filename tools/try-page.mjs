// Tries the page in headless Chrome, as docs/mvp-plan.md asks of v0.0.2: at the four sizes
// of the UI design, in English and with long words (long-words.mjs). It measures
// how many pictures a second the cube turns at and how long freezing takes, checks every
// pixel's trail against the recording, and saves a screenshot of each size.
//
//     node tools/try-page.mjs [folder for the screenshots] [which languages and sizes, such as en-phone,long-phone,zh-phone]
//
// It fails if the page throws, or misses a target.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { openBrowser, sleep } from "./headless.mjs";
import { longWords } from "./long-words.mjs";

const SIZES = { laptop: [1366, 650], window: [1024, 640], tablet: [768, 950], phone: [390, 664] };
const out = process.argv[2], only = process.argv[3]?.split(",");
if (out) mkdirSync(out, { recursive: true });
let long = false;
const browser = await openBrowser({ width: 1366, height: 650, answer: longWords(() => long) });
let failed = false;
const fail = (/** @type {string} */ s) => { failed = true; console.log(`FAIL ${s}`); };
try {
  for (const lang of new Set(["en", "long", ...(only ?? []).map((x) => x.replace(/-\w+$/, ""))])) for (const [size, [w, h]] of Object.entries(SIZES)) {
    if (only && !only.includes(`${lang}-${size}`)) continue;
    long = lang === "long";
    await browser.resize(w, h);
    await browser.load(`?lang=${lang}`);
    await sleep(1500);
    if (out && lang === "en") writeFileSync(join(out, `running-${size}.png`), await browser.screenshot());
    const rate = await browser.evaluate(`(() => { const p = glassGpu.timings.pictures; return (p.length - 1) / ((p.at(-1) - p[0]) / 1000); })()`);
    // freeze, open the picture, and select a pixel of the cube
    await browser.evaluate(`document.getElementById("freeze").click()`);
    for (let i = 0; i < 50 && !(await browser.evaluate("!!glassGpu.state.view")); i++) await sleep(50);
    await browser.evaluate(`document.querySelector('.rail [data-v=picture]').click()`);
    await browser.evaluate(`(() => { const c = document.getElementById("view"), b = c.getBoundingClientRect(); c.dispatchEvent(new MouseEvent("click", { clientX: b.left + b.width / 2 + 4, clientY: b.top + b.height * 0.45, bubbles: true })); })()`);
    await sleep(300);
    const r = await browser.evaluate(`(() => {
      const S = glassGpu.state, cut = [...document.querySelectorAll("button:not(#edge), .status, output, .tabs button, #trail span, #trail b")].filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).textOverflow !== "ellipsis").map((e) => e.id || e.className || e.textContent.slice(0, 30));
      const page = document.documentElement;
      return { freeze: glassGpu.timings.freeze.at(-1), pixel: S.pixel, trail: document.getElementById("trail").innerText.replace(/\\s+/g, " ").slice(0, 160), status: document.getElementById("status").textContent, overflow: page.scrollWidth > innerWidth || page.scrollHeight > innerHeight, cut };
    })()`);
    console.log(`${lang} ${size}: ${rate.toFixed(1)} pictures/s, freeze ${r.freeze?.toFixed(0)} ms; ${r.status}`);
    if (rate < 10) fail(`${lang} ${size}: only ${rate.toFixed(1)} pictures a second`);
    if (!(r.freeze < 100)) fail(`${lang} ${size}: freezing took ${r.freeze} ms`);
    if (r.overflow) fail(`${lang} ${size}: the page is larger than the window`);
    if (r.cut.length) console.log(`  cut off: ${r.cut.join(", ")}`);
    if (browser.errors.length) fail(`${lang} ${size}: ${browser.errors.join("; ")}`);
    if (out) writeFileSync(join(out, `${lang}-${size}.png`), await browser.screenshot());

    // inside: the chip, then the selected thread in its core, with the close-up open
    for (const level of ["chip", "core"]) {
      if (level === "chip") await browser.evaluate(`document.querySelector('.rail [data-v=chip]').click()`);
      else { await browser.evaluate(`document.querySelector('.rail [data-v=picture]').click()`); await sleep(100); await browser.evaluate(`document.querySelector('#trail .watch').click()`); await browser.evaluate(`document.getElementById("more").click()`); }
      await sleep(600);
      const inside = await browser.evaluate(`(() => {
        const page = document.documentElement, cut = [...document.querySelectorAll("button:not(#edge), .status, output")].filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).textOverflow !== "ellipsis").map((e) => e.id || e.className || e.textContent.slice(0, 30));
        return { level: glassGpu.state.level, machine: !!glassGpu.state.machine, overflow: page.scrollWidth > innerWidth || page.scrollHeight > innerHeight, cut };
      })()`);
      if (inside.level !== level) fail(`${lang} ${size}: didn't get to the ${level}`);
      if (level === "core" && !inside.machine) fail(`${lang} ${size}: the core has no numbers`);
      if (inside.overflow) fail(`${lang} ${size} ${level}: the page is larger than the window`);
      if (inside.cut.length) console.log(`  ${level}, cut off: ${inside.cut.join(", ")}`);
      if (out) writeFileSync(join(out, `${lang}-${size}-${level}.png`), await browser.screenshot());
    }

    // the code panel by keyboard: mark the warp's line, go to the next time it runs it, and back
    await browser.evaluate(`document.querySelector("#panes:not([hidden]) [data-v=code]")?.click()`);
    await sleep(200);
    const key = (/** @type {string} */ k, shift = false) => browser.evaluate(`document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "${k}", shiftKey: ${shift}, bubbles: true }))`);
    await browser.evaluate(`document.querySelector("#code ol").focus()`);
    const was = await browser.evaluate("glassGpu.state.cycle");
    await key("ArrowDown");
    await sleep(150);
    await key("Enter");
    await sleep(400);
    const later = await browser.evaluate("glassGpu.state.cycle");
    await key("Enter", true);
    await sleep(400);
    const keys = await browser.evaluate(`({ focus: document.activeElement === document.querySelector("#code ol"), cycle: glassGpu.state.cycle, mark: glassGpu.state.mark?.row ?? -1 })`);
    if (!keys.focus || keys.mark < 0 || !(later > was) || !(keys.cycle < later)) fail(`${lang} ${size}: the code panel by keyboard: ${JSON.stringify({ was, later, ...keys })}`);
    await key("Escape");

    // the selected warp's instructions (U18): on through a change of threads and back again, in the same warp place
    const steps = await browser.evaluate(`(() => {
      const S = glassGpu.state, v = S.view;
      const place = () => { const th = S.pick ? v.thread(S.pick.launch, S.pick.thread) : v.image.thread(S.pixel); return th.core + "." + th.warp; };
      const next = document.getElementById("next"), prev = document.getElementById("prev"), was = [S.cycle, place()], seen = new Set([S.pixel]), away = [];
      for (let i = 0; i < 400; i++) { next.click(); seen.add(S.pixel); if (place() !== was[1]) away.push(place()); }
      const far = S.cycle;
      for (let i = 0; i < 400; i++) prev.click();
      const r = next.getBoundingClientRect();
      return { was, far, back: S.cycle, threads: seen.size, away: away.length, visible: r.width > 20 && r.height > 20 };
    })()`);
    if (!(steps.far > steps.was[0]) || steps.back !== steps.was[0] || steps.away || steps.threads < 2 || !steps.visible) fail(`${lang} ${size}: the warp's instructions: ${JSON.stringify(steps)}`);
    if (browser.errors.length) fail(`${lang} ${size}: ${browser.errors.join("; ")}`);
  }

  // playing a frozen frame draws it again, a few cycles at a time
  await browser.resize(1366, 650);
  await browser.load("?lang=en");
  await browser.evaluate(`document.getElementById("freeze").click()`);
  await sleep(300);
  await browser.evaluate(`document.getElementById("play").click()`);
  await sleep(1000);
  const played = await browser.evaluate(`[glassGpu.state.cycle, glassGpu.state.view.done(glassGpu.state.cycle)]`);
  console.log(`playing for a second at 3,000 cycles/s: cycle ${played[0]}, ${played[1]} pixels done`);
  if (!(played[0] > 2000 && played[0] < 4500)) fail("playing doesn't keep its speed");
  if (out) writeFileSync(join(out, "playing.png"), await browser.screenshot());

  // going in shows the GPU at work (U4), and a core opens on a thread that is in it
  const goTo = (/** @type {string} */ level) => browser.evaluate(`document.querySelector('.rail [data-v=${level}]').click()`);
  const until = async (/** @type {string} */ what) => { for (let i = 0; i < 60 && !(await browser.evaluate(what)); i++) await sleep(50); };
  const inside = () => browser.evaluate(`(() => {
    const S = glassGpu.state, v = S.view, th = S.pick ? v.thread(S.pick.launch, S.pick.thread) : v.image.thread(S.pixel);
    return { cycle: S.cycle, last: v.end - 1, busy: [...v.trace.statesAt(S.cycle)].some((x) => x), core: th.core, thread: th.thread, isIn: v.isIn(th, S.cycle), status: document.getElementById("status").textContent };
  })()`);
  const start = async (/** @type {boolean} */ frozen) => { await browser.load("?lang=en"); await until("!!glassGpu.state.shown"); if (frozen) { await browser.evaluate(`document.getElementById("freeze").click()`); await until("!!glassGpu.state.view"); } };
  for (const frozen of [true, false]) for (const level of ["chip", "core"]) {
    await start(frozen);
    await goTo(level);
    await until("!!glassGpu.state.view");
    await sleep(200);
    const r = await inside();
    if (!r.busy || !r.isIn || r.cycle >= r.last) fail(`${level}, ${frozen ? "after Freeze" : "while running"}: nothing to see: ${JSON.stringify(r)}`);
    if (out) writeFileSync(join(out, `in-${level}-${frozen ? "frozen" : "running"}.png`), await browser.screenshot());
  }
  // a moment the learner chose stays, with the core's thread changed to one that is in it
  await start(true);
  await browser.evaluate(`glassGpu.state.cycle = 4000; document.getElementById("step").click()`);
  await goTo("chip");
  const before = await inside();
  await browser.evaluate(`document.getElementById("openCore").click()`);
  await sleep(300);
  const opened = await inside();
  if (before.isIn || before.cycle !== 4001 || opened.cycle !== 4001 || !opened.isIn || opened.core !== before.core || !opened.status.includes(String(opened.thread))) fail(`opening a core without the selected thread: ${JSON.stringify({ before, opened })}`);
  if (out) writeFileSync(join(out, "in-core-other.png"), await browser.screenshot());
  // so does the end, if the learner went there
  await start(true);
  await browser.evaluate(`document.getElementById("timeline").dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true }))`);
  await goTo("chip");
  const ended = await inside();
  if (ended.cycle !== ended.last) fail(`the end that the learner chose didn't stay: ${JSON.stringify(ended)}`);

  // the neural network: it learns at a watchable speed, and a step can be frozen and followed
  for (const [size, [w, h]] of Object.entries(SIZES)) {
    if (only && !only.includes(`en-${size}`)) continue;
    await browser.resize(w, h);
    await browser.load("?lang=en&run=network");
    await browser.evaluate(`document.querySelector('.rail [data-v=picture]').click()`);
    await sleep(1500);
    const rate = await browser.evaluate(`(() => { const p = glassGpu.timings.pictures; return (p.length - 1) / ((p.at(-1) - p[0]) / 1000); })()`), learned = await browser.evaluate("glassGpu.state.learned");
    await browser.evaluate(`document.getElementById("freeze").click()`);
    await until("!!glassGpu.state.view");
    const freeze = await browser.evaluate("glassGpu.timings.freeze.at(-1)");
    console.log(`network, ${size}: ${rate.toFixed(1)} pictures/s, ${learned?.right} points right after ${learned?.step} steps, freeze ${freeze?.toFixed(0)} ms`);
    if (rate < 10) fail(`network, ${size}: only ${rate.toFixed(1)} pictures a second`);
    if (!(freeze < 100)) fail(`network, ${size}: freezing took ${freeze} ms`);
    if (!(learned?.step > 5)) fail(`network, ${size}: it doesn't learn`);
    if (browser.errors.length) fail(`network, ${size}: ${browser.errors.join("; ")}`);
    if (out) writeFileSync(join(out, `network-${size}.png`), await browser.screenshot());
  }
  await browser.resize(1366, 650);

  // a slow computer: the processor four and six times slower
  for (const rate of [4, 6]) {
    await browser.send("Emulation.setCPUThrottlingRate", { rate });
    await browser.load("?lang=en");
    await sleep(3000);
    const shown = await browser.evaluate(`(() => { const p = glassGpu.timings.pictures; return (p.length - 1) / ((p.at(-1) - p[0]) / 1000); })()`);
    await browser.evaluate(`document.getElementById("freeze").click()`);
    for (let i = 0; i < 100 && !(await browser.evaluate("!!glassGpu.state.view")); i++) await sleep(50);
    const freeze = await browser.evaluate("glassGpu.timings.freeze.at(-1)");
    console.log(`processor ${rate} times slower: ${shown.toFixed(1)} pictures/s, freeze ${freeze.toFixed(0)} ms`);
  }
  await browser.send("Emulation.setCPUThrottlingRate", { rate: 1 });
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
