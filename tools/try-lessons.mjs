// Plays every lesson on the page in headless Chrome, with "Do it for me", at the four sizes of
// the UI design, in English and with long words (design/mvp-plan.md, v0.0.4). It checks that each step
// opens, waits and can be done, that Next never moves and nothing takes the place of "Do it for me" (U69), that a guess says how it turned out, that a step and a lesson can start over, that nothing is cut off, and that the page doesn't say how a
// comparison ends before it has.
//
//     node tools/try-lessons.mjs [folder for the screenshots] [which languages and sizes, such as en-phone,long-phone,zh-phone] [which lessons, such as 4,5,6,7]
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { openBrowser, sleep } from "./headless.mjs";
import { longWords } from "./long-words.mjs";
import { LESSONS } from "../js/teach/lessons.js";

const SIZES = { laptop: [1366, 650], window: [1024, 640], tablet: [768, 950], phone: [390, 664] };
const out = process.argv[2], only = process.argv[3]?.split(","), which = process.argv[4]?.split(",").map(Number) ?? LESSONS.map((_, i) => i);
if (out) mkdirSync(out, { recursive: true });
let long = false;
const browser = await openBrowser({ width: 1366, height: 650, answer: longWords(() => long) });
let failed = false;
const fail = (/** @type {string} */ s) => { failed = true; console.log(`FAIL ${s}`); };
// As a person does it with the keys: the focus first, and the press a little later. In the same moment,
// Safari's engine would scroll to whatever has the focus after the press.
const press = async (/** @type {string} */ act) => {
  const on = (/** @type {string} */ what) => browser.evaluate(`(() => { const b = document.querySelector('#sheet [data-do="${act}"]'); if (!b || b.disabled) return false; b.${what}(); return true; })()`);
  if (!(await on("focus"))) return false;
  await sleep(50);
  return on("click");
};
const look = () => browser.evaluate(`(() => {
  const page = document.documentElement, next = document.querySelector('#sheet [data-do=next]'), turn = document.querySelector("#sheet .turn");
  const cut = [...document.querySelectorAll("button:not(#edge), .status, output, .bar span")].filter((e) => e.offsetParent && !e.closest(".stops") && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).textOverflow !== "ellipsis").map((e) => e.id || e.className || e.textContent.slice(0, 30));
  const bar = document.querySelector("#sheet .bar"); if (bar && bar.scrollWidth > bar.clientWidth) cut.push("the steps' row");
  return { title: document.querySelector("#sheet h2")?.textContent ?? "", text: document.getElementById("sheet").innerText, clock: document.getElementById("clock").textContent, next: !!next && !next.disabled, done: !!document.querySelector("#sheet .turn.done"), open: !!turn, options: document.querySelectorAll("#sheet .options button").length, other: glassGpu.state.other?.view.end ?? 0, inDock: document.getElementById("sheet").contains(document.activeElement), half: (() => { const own = document.querySelector("#sheet .lesson"), top = document.getElementById("sheet").getBoundingClientRect().top; if (!own) return false; const r = own.getBoundingClientRect(); return r.top < top - 1 && r.bottom > top + 1; })(), overflow: page.scrollWidth > innerWidth || page.scrollHeight > innerHeight, cut };
})()`);
/** Where a button of the card is: its left, top, right and bottom. @param {string} act @returns {Promise<number[] | null>} */
const placeOf = (act) => browser.evaluate(`(() => { const r = document.querySelector('#sheet [data-do=${act}]')?.getBoundingClientRect(); return r ? [r.left, r.top, r.right, r.bottom].map(Math.round) : null; })()`);
/** @param {(r: any) => boolean} so @param {number} ms */
const until = async (so, ms) => { for (let i = 0; i < ms / 50; i++) { const r = await look(); if (so(r)) return r; await sleep(50); } return look(); };

try {
  for (const lang of new Set(["en", "long", ...(only ?? []).map((x) => x.replace(/-\w+$/, ""))])) for (const [size, [w, h]] of Object.entries(SIZES)) {
    if (only && !only.includes(`${lang}-${size}`)) continue;
    long = lang === "long";
    await browser.resize(w, h);
    await browser.load(`?lang=${lang}`);
    await browser.evaluate("localStorage.removeItem('glass-gpu.lessons')");
    await browser.load(`?lang=${lang}`);
    await sleep(400);
    const shot = async (/** @type {string} */ name) => { if (out) writeFileSync(join(out, `${lang}-${size}-${name}.png`), await browser.screenshot()); };
    await shot("start");
    if (which[0]) await browser.load(`?lang=${lang}#lesson=${LESSONS[which[0]].id}`);
    else if (!(await press("resume"))) fail(`${lang} ${size}: no way into the lessons`);
    let steps = 0, corner = "";
    for (const lesson of which) {
      for (let step = 0; ; step++) {
        const at = `${lang} ${size} lesson ${lesson} step ${step + 1}`, name = `${lesson}-${step + 1}`;
        const log = await (async () => { for (let i = 0; i < 100; i++) { const ok = await browser.evaluate("!glassGpu.state.freezing && !!document.querySelector('#sheet .bar')"); if (ok) break; await sleep(50); } await sleep(350); return look(); })();
        steps++;
        if (log.overflow) fail(`${at}: the page is larger than the window`);
        if (log.cut.includes("the steps' row")) fail(`${at}: the steps' row is wider than the dock`);
        if (log.cut.length) console.log(`  ${at}, cut off: ${log.cut.join(", ")}`);
        if (/[{}]|NaN|undefined|step\.[a-z]/.test(log.text)) fail(`${at}: ${log.text}`);
        if (!log.inDock) fail(`${at}: the focus isn't in the card`);
        const here = String((await placeOf("next"))?.slice(2)), tab = await browser.evaluate(`document.querySelector("#tab-lessons span").textContent`);
        if (here !== (corner ||= here)) fail(`${at}: Next has moved, from ${corner} to ${here}`);
        if (!tab.includes(String(lesson))) fail(`${at}: the tab says “${tab}”`);
        await shot(name);
        if (!log.open) { if (!(await press(lesson === LESSONS.length - 1 ? "list" : lesson % 2 ? "next" : "nextLesson"))) fail(`${at}: no way on`); await sleep(300); break; }
        if (log.next || log.done) { fail(`${at}: done before it began`); break; }
        // a quiz: one question after the other, always the first answer (U72)
        const all = LESSONS[lesson].steps[step].answers?.length ?? 0;
        if (all) {
          for (let q = 1; q <= all; q++) {
            if ((await look()).options !== 3) fail(`${at}: question ${q} hasn't three answers`);
            if ((await look()).next) fail(`${at}: Next is open before question ${q} is answered`);
            await press("guess");
            await sleep(150);
            const r = await look(), v = await browser.evaluate(`(() => { const q = (x) => document.querySelectorAll("#sheet .turn " + x).length; return [q(".verdict"), q(".options .right"), q(".options .mine"), q(".verdict.hit") - q(".options .right.mine")].join(); })()`);
            if (v !== "1,1,1,0" || !r.next || r.done !== true) fail(`${at}: question ${q} doesn't say how it turned out: ${v}`);
            if (r.cut.length) console.log(`  ${at}, question ${q}, cut off: ${r.cut.join(", ")}`);
            if (/[{}]|NaN|undefined|step\.[a-z]/.test(r.text)) fail(`${at}: ${r.text}`);
            if (!r.inDock) fail(`${at}: the focus left the card`);
            await shot(`${name}-answer${q}`);
            if (q < all) { await press("next"); await sleep(100); }
          }
          await press("next");
          continue;
        }
        if (log.options) {
          if (await browser.evaluate("!document.getElementById('play').disabled")) fail(`${at}: Play doesn't wait for the guess`);
          const before = await browser.evaluate("glassGpu.state.cycle");
          await browser.evaluate(`document.getElementById("timeline").dispatchEvent(new KeyboardEvent("keydown", { key: "End" }))`);
          if (before !== (await browser.evaluate("glassGpu.state.cycle"))) fail(`${at}: the timeline doesn't wait for the guess`);
          const total = log.other && log.other.toLocaleString("en");
          if (total && (log.text + log.clock).includes(total)) fail(`${at}: the page says how it ends`);
          await press("guess");
          await sleep(150);
          await shot(`${name}-guessed`);
        }
        // while there is only something to watch, there is no button (U42)
        const idle = () => browser.evaluate(`(() => { const s = glassGpu.state, b = !!document.querySelector("#sheet .turn:not(.done) [data-do=show]"), waits = s.playing && !!document.querySelector("#play.asked"); return waits && b; })()`);
        const watching = LESSONS[lesson].steps[step].tools !== "program" && await browser.evaluate(`glassGpu.state.live && !!document.querySelector("#sheet .options .mine")`);
        const was = await placeOf("show");
        if (watching === (await press("show"))) fail(`${at}: “Do it for me” is ${watching ? "there with nothing to do" : "missing"}`);
        await sleep(100);
        if ((await look()).half) fail(`${at}: half of the lesson's row is in sight`);
        if (await idle()) fail(`${at}: “Do it for me” stays while it plays`);
        const after = await until((r) => r.done, 30000);
        if (!after.done || !after.next) { fail(`${at}: “Do it for me” didn't do it`); break; }
        if (/[{}]|NaN|undefined|step\.[a-z]/.test(after.text)) fail(`${at}: ${after.text}`);
        if (after.cut.length) console.log(`  ${at} done, cut off: ${after.cut.join(", ")}`);
        if (log.half || after.half) fail(`${at}: half of the lesson's row is in sight`);
        if (!after.inDock) fail(`${at}: the focus left the card`);
        await sleep(350);
        await shot(`${name}-done`);
        if (log.options) {
          // always the first answer: right or wrong, the card says so, and marks the right one (U40)
          const v = await browser.evaluate(`(() => { const q = (x) => document.querySelectorAll("#sheet .turn " + x).length; return { hit: q(".verdict.hit"), miss: q(".verdict.miss"), right: q(".options .right"), mine: q(".options .mine"), both: q(".options .right.mine"), buttons: q("button[data-do]:not(.word)") }; })()`);
          if (v.hit + v.miss !== 1 || v.right !== 1 || v.mine !== 1 || v.hit !== v.both) fail(`${at}: how the guess turned out isn't clear: ${JSON.stringify(v)}`);
        }
        const again = await placeOf("again"), then = String((await placeOf("next"))?.slice(2));
        if (was && again && was[0] < again[2] && again[0] < was[2] && was[1] < again[3] && again[1] < was[3]) (long ? (/** @type {string} */ x) => console.log(`  ${x}`) : fail)(`${at}: “Repeat step” comes where “Do it for me” was`);
        if (then !== corner) fail(`${at}: Next has moved, from ${corner} to ${then}`);
        const helps = await browser.evaluate(`document.querySelectorAll("#sheet :is(.act, .verdict) button").length`);
        if (helps !== 1) fail(`${at}: ${helps} buttons in the card`);
        if (lesson === 0 && log.options) {
          await press("again");
          const anew = await until((r) => r.options > 0, 8000);
          if (!anew.options || !anew.next) fail(`${at}: “Repeat step” doesn't ask again, or closes Next`);
          await press("guess"); await press("show");
          await until((r) => r.done, 20000);
        }
        await press("next");
      }
    }
    if (which.length < LESSONS.length) { console.log(`${lang} ${size}, lessons ${which.join(", ")}: ${steps} steps`); continue; }
    await shot("list");
    const list = await browser.evaluate(`document.querySelectorAll("#sheet .list em .icon").length`);
    if (list !== LESSONS.length) fail(`${lang} ${size}: the list has ${list} lessons done`);
    // a step that was done begins anew when it is opened by its number, and a whole lesson can start over (U37)
    const go = async (/** @type {string} */ q) => { await browser.evaluate(`document.querySelector('#sheet ${q}').click()`); await sleep(200); await until((r) => r.open, 8000); await sleep(200); return look(); };
    await go('[data-do=lesson][data-n="1"]');
    const back = await go('[data-do=step][data-n="2"]'), restarted = await go("[data-do=restart]");
    if (!back.options || !back.next) fail(`${lang} ${size}: a step that was done doesn't begin anew`);
    if (restarted.next || restarted.done || restarted.title === back.title) fail(`${lang} ${size}: “Restart lesson” doesn't`);
    if (await browser.evaluate(`!!document.querySelector("#sheet .stops .was")`)) fail(`${lang} ${size}: a lesson that starts over has steps done`);
    if (browser.errors.length) fail(`${lang} ${size}: ${browser.errors.join("; ")}`);
    console.log(`${lang} ${size}: ${steps} steps`);
  }
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
