// Resizes the page through many windows in headless Chrome, from a small phone to a wide
// screen, and checks what docs/ui-design.md says of its layout ("One frame, three places"):
//
// - the page is never larger than its window;
// - the rail, the bar, the player and the dock are in the same place at every level, frozen
//   or running (U5);
// - the panel at the stage's right stands on its edge, from the bar to the player;
// - no control is cut off by the part it is in;
// - in no language does a button have to shorten its words (with long words it may);
// - the dock has two columns when it is wide enough, and one otherwise (U27), and a press on its
//   edge makes it wide and puts it back, with everything else still in order;
// - only what is there to read can be selected, and only links can be dragged.
//
//     node tools/try-layout.mjs [folder for a screenshot of each window that fails] [languages, such as en,zh]
//
// "long" is English with long words. Without a choice it tries that, and every language there is.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { LOCALES } from "../js/l10n/l10n.js";
import { openBrowser, sleep } from "./headless.mjs";
import { longWords } from "./long-words.mjs";

const WINDOWS = [
  // phones, upright and on their side
  [360, 560], [375, 548], [390, 664], [430, 750], [599, 800], [667, 340], [740, 360], [844, 390], [932, 430],
  // small windows and tablets
  [600, 700], [640, 800], [768, 950], [820, 1100], [899, 600], [900, 700], [1000, 560], [1023, 640], [1024, 640], [1024, 1300],
  // laptops and larger
  [1100, 700], [1199, 720], [1200, 800], [1200, 1000], [1280, 640], [1366, 650], [1440, 820], [1599, 900], [1600, 900], [1920, 1000], [2560, 1300],
];
const out = process.argv[2];
if (out) mkdirSync(out, { recursive: true });

/** What is measured in the page, at one level. */
const LOOK = `(() => {
  const at = (q) => { const e = document.querySelector(q); if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom }; };
  const page = document.documentElement, wrong = [];
  if (page.scrollWidth > innerWidth || page.scrollHeight > innerHeight) wrong.push("the page is larger than its window");
  const stage = at(".stage"), bar = at(".viewbar"), side = at("#trail") ?? (document.body.classList.contains("hasfoot") ? null : at("#aid")) ?? (document.querySelector("#code.inside") ? null : at("#code")), view = at("#view");
  if (side && (Math.abs(side.r - stage.r) > 1 || Math.abs(side.y - bar.b) > 1 || Math.abs(side.b - stage.b) > 1 || Math.abs(side.x - view.r) > 1)) wrong.push("the panel doesn't stand on the stage's edge");
  if (view.b - view.y < 110 || view.r - view.x < 150) wrong.push("the view has only " + Math.round(view.r - view.x) + " by " + Math.round(view.b - view.y));
  for (const [part, sel] of [[".rail", "button, #mini"], [".viewbar", "button, h2"], [".player", "button, select, output, canvas"], [".tabs", "button"], [".top", "button"], [".side:not([hidden])", "footer button, .when button, .says button"]]) {
    const p = at(part);
    if (!p) continue;
    for (const e of document.querySelector(part).querySelectorAll(sel)) {
      if (!e.getClientRects().length || e.closest(".menu") || e.closest(".legend")) continue;
      const r = e.getBoundingClientRect();
      if (r.left < p.x - 1 || r.right > p.r + 1 || r.top < p.y - 1 || r.bottom > p.b + 1) wrong.push((e.id || e.textContent.trim().slice(0, 20)) + " leaves " + part);
    }
  }
  // a text is shortened as soon as a fraction of a pixel is missing, which scrollWidth rounds away
  const short = (e) => {
    if (e.scrollWidth > e.clientWidth) return true;
    if (e.children.length || !e.firstChild) return false;
    const all = document.createRange(), c = getComputedStyle(e);
    all.selectNodeContents(e);
    return all.getBoundingClientRect().width > e.getBoundingClientRect().width - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight) - parseFloat(c.borderLeftWidth) - parseFloat(c.borderRightWidth) + 0.05;
  };
  const cut = [...document.querySelectorAll(".top button .txt, .rail button > span, .viewbar button span, .viewbar button, .transport .txt, .transport output, .tabs button > span, .side footer .txt, #trail .row b, #trail .row b i:first-child")]
    .filter((e) => e.getClientRects().length && getComputedStyle(e).visibility === "visible" && short(e)).map((e) => e.textContent.trim().slice(0, 24)).filter((s) => !s.startsWith("Wide ")); // a name as long as that may be
  for (const e of document.querySelectorAll(".rail button")) if (e.scrollHeight > e.clientHeight + 1) wrong.push(e.textContent.trim() + " is too high for its button");
  const rail = at("#levels"), mini = at("#mini"), says = document.getElementById("miniText");
  if (mini.y < rail.b - 1 && mini.x < rail.r - 1) wrong.push("the small picture covers the levels");
  if (says.getClientRects().length && says.scrollHeight > says.clientHeight + 1) cut.push(says.textContent);
  const same = Object.fromEntries([".rail", "#mini", "#thumb", ".viewbar", ".player", ".dock", "#freeze", "#play", "#speed", "#more", "#timeline"].map((q) => { const r = at(q); return [q, r && [r.x, r.y, r.r, r.b].map(Math.round).join(" ")]; }));
  return { wrong, cut, same };
})()`;

/** The way back to the threads, with the longest number that each can have: which triangle is under the middle pixel depends on the picture. */
const LONGEST = `for (const r of document.querySelectorAll("#trail .row")) { const s = r.querySelector("span:not(.at)"); s.textContent = s.textContent.replace(/\\d[\\d.,\\s]*/, (glassGpu.state.view.launches[r.dataset.launch].threads - 1).toLocaleString(document.documentElement.lang)); }`;

/** Texts that can be selected but shouldn't, or the other way round; and what can be dragged. */
const HOLD = `(() => {
  const wrong = [], READ = ".sheet, .code ol, .field, #aid p, .status, dialog p", PRESS = "button, select, .bar, canvas, .ink .n";
  for (const e of document.querySelectorAll("body *")) {
    if (e.draggable && !e.matches("a[href]")) wrong.push("can be dragged: " + (e.id || e.className || e.tagName));
    if (e.closest("script, noscript, svg") || ![...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) continue;
    const c = getComputedStyle(e), can = (c.userSelect || c.webkitUserSelect) !== "none", should = !!e.closest(READ) && !e.closest(PRESS);
    if (can !== should) wrong.push((can ? "can be selected: " : "can't be selected: ") + e.textContent.trim().slice(0, 24));
  }
  return wrong.join("; ");
})()`;

let failed = 0;
/** @param {string} lang @param {string} run  what runs: "" is the cube */
async function sweep(lang, run) {
  const browser = await openBrowser({ width: 1366, height: 650, answer: longWords(() => lang === "long") });
  try {
    await browser.load(`?lang=${lang}${run && `&run=${run}`}`);
    // a program of the reader's own, with the longest name there can be
    if (run === "cylinder") { await browser.evaluate(`localStorage.setItem("glass-gpu.program.long", JSON.stringify({ name: "Wide ".repeat(8).trim(), named: true, from: "cylinder", kernels: { picture: { text: ".args width, height, image, time\\nEXIT" } } }))`); await browser.send("Page.navigate", { url: "about:blank" }); await browser.load(`?lang=${lang}&run=cylinder&mine=long`); }
    for (const frozen of [false, true]) {
      if (frozen) {
        await browser.evaluate(`document.getElementById("freeze").click()`);
        for (let i = 0; i < 50 && !(await browser.evaluate("!!glassGpu.state.view")); i++) await sleep(50);
      }
      for (const [w, h] of WINDOWS) {
        await browser.resize(w, h);
        await sleep(60);
        /** @type {Record<string, string> | null} */ let first = null;
        for (const level of frozen ? ["laptop", "picture", "chip", "core", "program"] : ["laptop", "picture", "program"]) {
          await browser.evaluate(`document.querySelector('.rail [data-v=${level}]').click()`);
          await sleep(level === "core" ? 120 : 40);
          if (frozen && level === "picture") await browser.evaluate(LONGEST);
          const { wrong, cut, same } = await browser.evaluate(LOOK);
          /** @type {Record<string, string>} */ const was = first ?? same;
          first = was;
          for (const q of Object.keys(same)) if (same[q] !== was[q]) wrong.push(`${q} moved: ${was[q]} is now ${same[q]}`);
          if (lang !== "long" && cut.length) wrong.push(`cut off: ${cut.join(", ")}`);
          if (!wrong.length) continue;
          failed++;
          console.log(`FAIL ${lang} ${run} ${w} × ${h}, ${level}${frozen ? "" : ", running"}: ${wrong.join("; ")}`);
          if (out) writeFileSync(join(out, `${lang}${run}-${w}x${h}-${level}.png`), await browser.screenshot());
        }
      }
    }
    for (const id of ["pick", "setup", "shareButton", "aboutButton"]) await browser.evaluate(`document.getElementById("${id}")?.click()`);
    for (const tab of ["start", "lessons", "refs"]) {
      await browser.evaluate(`document.querySelector("#tabs [data-v=${tab}]").click()`);
      const wrong = await browser.evaluate(HOLD);
      if (wrong) { failed++; console.log(`FAIL ${lang}, ${tab}: ${wrong}`); }
    }
    await browser.evaluate(`document.querySelectorAll("dialog[open]").forEach((d) => d.close())`);
    // the dock's columns, and a press on its edge
    const columns = `new Set([...document.querySelectorAll("#sheet .halves > *")].map((e) => Math.round(e.getBoundingClientRect().left))).size`;
    const width = `document.querySelector(".dock").offsetWidth`;
    /** @param {string} where @param {string} wrong */
    const fail = (where, wrong) => { failed++; console.log(`FAIL ${lang} ${run} ${where}: ${wrong}`); };
    await browser.evaluate(`document.querySelector("#tabs [data-v=start]").click()`);
    for (const [w, h, below, wide] of [[390, 664, 1, 1], [600, 700, 2, 2], [1024, 1300, 2, 2], [1000, 560, 1, 1], [1024, 640, 1, 1], [1200, 800, 1, 1], [1366, 650, 1, 2], [1920, 1000, 1, 2]]) {
      await browser.resize(w, h);
      await sleep(80);
      const n = await browser.evaluate(columns);
      if (n !== below) fail(`${w} × ${h}`, `the dock has ${n} columns`);
      if (h > w) continue; // the dock is below: see "lifted"
      const was = await browser.evaluate(width), [x, y] = await browser.evaluate(`(() => { const r = document.getElementById("edge").getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
      const press = async (/** @type {number} */ at, high = y) => { for (const type of ["mousePressed", "mouseReleased"]) await browser.send("Input.dispatchMouseEvent", { type, x: at, y: high, button: "left", clickCount: 1 }); await sleep(80); };
      await press(x, y - 60);
      if ((await browser.evaluate(width)) !== was) fail(`${w} × ${h}`, "a press on the edge beside its bar changes the dock");
      await press(x);
      const now = await browser.evaluate(width), cols = await browser.evaluate(columns);
      if (now <= was || cols !== wide) fail(`${w} × ${h}`, `a press on the edge makes the dock ${now} px wide after ${was}, with ${cols} columns`);
      for (const level of ["laptop", "picture", "chip", "core", "program"]) {
        await browser.evaluate(`document.querySelector('.rail [data-v=${level}]').click()`);
        await sleep(60);
        const { wrong, cut } = await browser.evaluate(LOOK);
        if (lang !== "long" && cut.length) wrong.push(`cut off: ${cut.join(", ")}`);
        if (wrong.length) { fail(`${w} × ${h}, wide dock, ${level}`, wrong.join("; ")); if (out) writeFileSync(join(out, `${lang}${run}-${w}x${h}-wide-${level}.png`), await browser.screenshot()); }
      }
      await press(await browser.evaluate(`(() => { const r = document.getElementById("edge").getBoundingClientRect(); return r.left + r.width / 2; })()`));
      const back = await browser.evaluate(width);
      if (back !== was) fail(`${w} × ${h}`, `the dock was ${was} px wide, and is ${back} after two presses`);
    }
    // the list of languages opens right under its button, inside the window, also when it is long
    for (const [w, h] of [[320, 568], [390, 664], [667, 340], [768, 950], [932, 430], [1366, 650]]) {
      await browser.resize(w, h);
      await sleep(80);
      const wrong = await browser.evaluate(`(() => {
        const $ = (id) => document.getElementById(id), folded = $("menuButton").offsetWidth > 0, list = $("languages");
        if (folded) $("menuButton").click();
        $("language").click();
        for (let i = list.children.length; i < 10; i++) list.append(list.lastElementChild.cloneNode(true));
        const b = $("language").getBoundingClientRect(), r = list.getBoundingClientRect(), inside = (folded ? $("menu") : list).getBoundingClientRect(), seen = document.activeElement === list.querySelector("[aria-selected=true]");
        const says = !seen ? "the chosen language doesn't have the focus" : r.top < b.bottom - 1 || r.top > b.bottom + 8 || Math.abs(r.right - b.right) > 1 ? "the list isn't right under its button" : inside.bottom > innerHeight || inside.left < 0 || inside.right > innerWidth ? "the list leaves the window" : "";
        document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        const after = !list.hidden || document.activeElement !== $("language") ? "Escape doesn't lead back to the button" : folded && !$("menu").classList.contains("open") ? "Escape closes the menu too" : "";
        while (list.children.length > ${LOCALES.length}) list.lastElementChild.remove();
        if (folded) $("menuButton").click();
        return says || after;
      })()`);
      if (wrong) { failed++; console.log(`FAIL ${lang} ${run} ${w} × ${h}, languages: ${wrong}`); }
    }
    // the dock lifted over the stage: only the rail stays above it
    await browser.evaluate(`document.querySelector('.rail [data-v=laptop]').click()`);
    for (const [w, h] of [[320, 568], [390, 664], [640, 800], [768, 950], [1024, 1300]]) {
      await browser.resize(w, h);
      await browser.evaluate(`glassGpu.state.tall || document.getElementById("edge").dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }))`);
      await sleep(80);
      const wrong = await browser.evaluate(`(() => {
        if (!glassGpu.state.tall) return "the dock can't be lifted";
        const rail = document.querySelector(".rail").getBoundingClientRect(), dock = document.querySelector(".dock").getBoundingClientRect();
        if (dock.top < rail.bottom - 1 || dock.height < innerHeight / 2) return "the lifted dock has the wrong place";
        const cut = [...document.querySelectorAll(".rail button")].filter((e) => e.getClientRects().length && e.scrollHeight > e.clientHeight + 1);
        // the way back is there to see, and hides nothing
        const back = document.getElementById("lower").getBoundingClientRect(), row = document.querySelector(".tabrow").getBoundingClientRect(), last = document.querySelector("#tabs button:last-child").getBoundingClientRect();
        if (back.width < 32 || back.right > row.right || back.top < row.top || back.bottom > row.bottom || back.left < last.right) return "the button that brings the stage back has the wrong place";
        ${lang !== "long" ? `if ([...document.querySelectorAll("#tabs button > span")].some((e) => e.scrollWidth > e.clientWidth + 1)) return "a tab's name is cut off";` : ""}
        return cut.length ? "cut off: " + cut.map((e) => e.textContent.trim()).join(", ") : "";
      })()`);
      if (wrong) { failed++; console.log(`FAIL ${lang} ${run} ${w} × ${h}, dock lifted: ${wrong}`); if (out) writeFileSync(join(out, `${lang}${run}-${w}x${h}-lifted.png`), await browser.screenshot()); }
      await browser.evaluate(w < 700 ? `document.getElementById("lower").click()` : `document.querySelector('.rail [data-v=laptop]').click()`);
      if (await browser.evaluate(`glassGpu.state.tall || document.getElementById("stage").offsetHeight < 100 || document.getElementById("lower").offsetWidth > 0`)) { failed++; console.log(`FAIL ${lang} ${run} ${w} × ${h}: the stage doesn't come back`); }
    }
    if (browser.errors.length) { failed++; console.log(`FAIL ${lang} ${run}: ${browser.errors.join("; ")}`); }
  } finally { await browser.close(); }
}
const langs = process.argv[3]?.split(",") ?? ["long", ...LOCALES];
// every language with each program, in four browsers at a time
const jobs = langs.flatMap((lang) => ["", "network", "cylinder"].map((run) => ({ lang, run })));
await Promise.all(Array.from({ length: 4 }, async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await sweep(j.lang, j.run); }));
console.log(failed ? `${failed} failed` : `${WINDOWS.length} windows, in ${langs.join(", ")}, with the cube, the network and a program of one's own: all right`);
process.exit(failed ? 1 : 0);
