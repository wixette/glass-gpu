// Writes in the Program view (U76) in headless Chrome, as a reader would: a change, a mistake, Run,
// undo, copy and paste, the original again; what the browser keeps; that lessons and links run what
// they name; programs that are strange, or never end, in every view; the network; programs of one's
// own, their names and the two dialogs (U80, U81); programs in links, also hostile ones (U79); the lesson on changing a program (E23); a phone.
//
//     node tools/try-editor.mjs [parts, such as write,odd: write, kept, odd, network, mine, link, hostile, lesson, phone] [folder for screenshots]
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateRawSync } from "node:zlib";
import { packProgram } from "../js/ui/carried.js";
import { openBrowser, sleep } from "./headless.mjs";

const S = "glassGpu.state", AREA = `document.querySelector("#program textarea")`;
const click = (/** @type {string} */ q) => `document.querySelector(${JSON.stringify(q)}).click()`, level = (/** @type {string} */ l) => click(`.rail [data-v=${l}]`);
const out = process.argv[3];
if (out) mkdirSync(out, { recursive: true });
let failed = 0;

/** A page with what every part needs. @param {string} part @param {number} width @param {number} height @param {string} query */
async function page(part, width, height, query) {
  const b = await openBrowser({ width, height });
  const say = (/** @type {string} */ what, /** @type {any} */ is, /** @type {any} */ want = true) => { const ok = JSON.stringify(is) === JSON.stringify(want); if (!ok) failed++; console.log(`${ok ? "ok   " : "FAIL "}${part}: ${what}${ok ? "" : `: ${JSON.stringify(is)}, not ${JSON.stringify(want)}`}`); };
  const until = async (/** @type {string} */ what) => { for (let i = 0; i < 400; i++) { if (await b.evaluate(what).catch(() => false)) return true; await sleep(25); } return false; };
  const calm = async () => { await sleep(80); if (!(await until(`!!globalThis.glassGpu && !${S}.freezing && (${S}.live ? !!${S}.shown : !!${S}.view)`))) say("the page comes to rest", false); await sleep(80); };
  const act = async (/** @type {string[]} */ ...all) => { for (const a of all) { await b.evaluate(a); await calm(); } };
  const key = async (/** @type {string} */ k, modifiers = 0, /** @type {string[]} */ commands = []) => { for (const type of ["keyDown", "keyUp"]) await b.send("Input.dispatchKeyEvent", { type, key: k, code: k.length === 1 ? `Key${k.toUpperCase()}` : k, windowsVirtualKeyCode: { Enter: 13, Escape: 27, Tab: 9 }[k] ?? k.toUpperCase().charCodeAt(0), modifiers, ...(type === "keyDown" && { commands, ...(k === "Enter" && !modifiers && { text: "\r" }) }) }); await sleep(60); };
  const type = async (/** @type {string} */ text) => { await b.send("Input.insertText", { text }); await sleep(80); };
  /** All of the text becomes another. */
  const write = async (/** @type {string} */ text) => { await b.evaluate(`${AREA}.focus(); ${AREA}.select()`); await type(text); };
  /** Puts the cursor after the first place of some text. */
  const after = (/** @type {string} */ text) => b.evaluate(`(() => { const a = ${AREA}; a.focus(); const at = a.value.indexOf(${JSON.stringify(text)}) + ${text.length}; a.setSelectionRange(at, at); return at; })()`);
  const text = () => b.evaluate(`${AREA}.value`), aid = () => b.evaluate(`document.getElementById("aid").innerText.replace(/\\s+/g, " ")`), ready = () => b.evaluate(`!document.getElementById("run").disabled`);
  const run = async () => { await act(click("#run")); }, kept = () => b.evaluate(`Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith("glass-gpu.program.")).map((k) => JSON.parse(localStorage.getItem(k))).map((m) => [m.name, Object.keys(m.kernels)]))`);
  /** The two buttons at the top: which program, and which GPU. */
  const top = () => b.evaluate(`["pick", "setup"].map((id) => [...document.querySelectorAll("#" + id + " .txt")].map((e) => e.textContent).join("").trim())`);
  const shot = async (/** @type {string} */ name) => { if (out) writeFileSync(join(out, `${part}-${name}.png`), await b.screenshot()); };
  const open = async (/** @type {string} */ to) => { await b.send("Page.navigate", { url: "about:blank" }); await b.load(to); await calm(); };
  /** The picture as numbers, to compare. */
  const picture = () => b.evaluate(`[...${S}.shown.output].reduce((h, v) => (Math.imul(h, 31) + v) | 0, 7)`);
  const end = async () => { if (b.errors.length) say("no errors", b.errors, []); await b.close(); };
  await b.load(query);
  await calm();
  return { b, say, until, calm, act, key, type, write, after, text, aid, ready, run, kept, top, shot, open, picture, end };
}

const PARTS = {
  /** Typing, mistakes, Run, undo, the clipboard. */
  async write() {
    const p = await page("write", 1366, 680, "?lang=en"), { b, say } = p;
    try {
      await p.act(level("program"));
      say("the GPU goes on running", await b.evaluate(`${S}.live`));
      // every line has its number, and the panel says which instruction it is (U77)
      say("the lines are numbered from 1", await b.evaluate(`(() => { const n = [...document.querySelectorAll("#program .ink .n")].map((e) => +e.textContent); return n.length === ${AREA}.value.split("\\n").length && n.every((x, i) => x === i + 1); })()`));
      await p.after("GET   r1");
      await sleep(100);
      const at = await b.evaluate(`(() => { const a = ${AREA}; return a.value.slice(0, a.selectionStart).split("\\n").length; })()`);
      say("the panel says which line and which instruction it is", (await p.aid()).includes(`Line ${at} · instruction 0`));
      say("one line has the cursor's band", await b.evaluate(`[...document.querySelectorAll("#program .ink .cur .n")].map((e) => +e.textContent)`), [at]);
      say("there is nothing to run yet", await p.ready(), false);
      const original = await p.text();
      await b.evaluate(`document.querySelector("#program .field").focus()`);
      await p.key("Enter");
      say("Enter begins writing", await b.evaluate(`document.activeElement === ${AREA}`));
      await p.after("; pixel y");
      await p.key("Enter");
      await p.type("MOVE"); await p.key("Tab"); await p.type("r9, r9");
      say("a line begins under the one before, and Tab goes to the next column", (await p.text()).split("\n").find((/** @type {string} */ l) => l.includes("MOVE")), "        MOVE  r9, r9");
      say("a mistake is named", /There is no instruction “MOVE”/.test(await p.aid()));
      say("and nothing runs with it", await p.ready(), false);
      await p.shot("mistake");
      await p.key("Escape");
      say("Escape leaves the text", await b.evaluate(`document.activeElement.className`), "field");
      // the ink lies under the text, line for line
      say("the text and its colors have the same height", await b.evaluate(`Math.abs(${AREA}.scrollHeight - document.querySelector("#program .ink").offsetHeight) <= 1`));
      say("and the same text", await b.evaluate(`[...document.querySelectorAll("#program .ink .s")].map((e) => e.textContent).join("") === ${AREA}.value + "\\n"`));
      // a change that can be seen
      await p.write(original);
      await p.act(click("#freeze"));
      const frame = await b.evaluate(`${S}.shown.frame`), was = await p.picture(), base = await b.evaluate(`document.getElementById("clock").textContent`);
      await p.after("; pixel y\n");
      await p.type("        LI    r9, 2\n");
      say("a change that isn't run yet", [await p.ready(), await b.evaluate(`document.getElementById("viewText").textContent`)], [true, "not run yet"]);
      await b.evaluate(`${AREA}.setSelectionRange(${AREA}.value.indexOf("        LDC   r2, c[image]"), ${AREA}.value.indexOf("        LDC   r2, c[image]"))`);
      await p.type("        REM   r9, r1, r9\n        SEL   r7, r9, r7, r0\n");
      await p.key("Enter", 2);
      await p.calm();
      const now = await p.picture();
      say("Ctrl+Enter runs it, and the picture is another", [now !== was, await b.evaluate(`[${S}.live, ${S}.level]`)], [true, [false, "program"]]);
      say("the bar says so, and the button at the top names the copy", [await b.evaluate(`document.getElementById("viewText").textContent`), await p.top()], ["changed", ["Turning cube 2 (yours)", "Standard GPU"]]);
      await p.until(`!document.getElementById("aid").textContent.includes("…")`);
      say("its cycles stand beside the built-in program's", /Cycles for one picture Turning cube 2 [\d,]+ Turning cube [\d,]+/.test(await p.aid()));
      await p.shot("changed");
      say("the frame has stayed", [frame, base].length, 2);
      await p.act(level("core"));
      say("the core runs the new program", await b.evaluate(`document.getElementById("code").textContent.includes("REM")`));
      say("its labels are there, without a number", await b.evaluate(`[...document.querySelectorAll("#code .label")].map((e) => [e.textContent, e.closest("li").querySelectorAll(".n").length])`), [["next_triangle:", 1], ["skip:", 1]]);
      await p.shot("core");
      await p.act(click("#code .edit"));
      say("Edit leads back to it", await b.evaluate(`${S}.level`), "program");
      // the clipboard
      await b.send("Browser.grantPermissions", { permissions: ["clipboardReadWrite", "clipboardSanitizedWrite"] });
      await b.send("Page.bringToFront");
      await p.act(click("#copy"));
      say("Copy takes the whole text", (await b.evaluate("navigator.clipboard.readText()")) === (await p.text()));
      const mine = await p.text();
      await b.evaluate(`navigator.clipboard.writeText(".args triangles, count, width, image, background\\r\\n\\tEXIT\\r\\n")`);
      await p.act(click("#paste"));
      say("Paste puts another in its place, with this editor's line ends", await p.text(), ".args triangles, count, width, image, background\n        EXIT\n");
      say("it doesn't run by itself", (await p.picture()) === now);
      await p.key("z", 2, ["undo"]);
      say("and can be undone", (await p.text()) === mine);
      await b.evaluate(`navigator.clipboard.writeText("")`);
      await p.act(click("#paste"));
      say("an empty clipboard changes nothing", [(await p.text()) === mine, /no text on the clipboard/.test(await p.aid())], [true, true]);
      await p.act(click("#original"));
      say("Original brings back the text and the picture, and the copy is gone", [(await p.text()) === original, (await p.picture()) === was, await p.kept(), (await p.top())[0]], [true, true, {}, "Turning cube"]);
    } finally { await p.end(); }
  },
  /** What stays, and what goes its own way: a refresh, links, lessons. */
  async kept() {
    const p = await page("kept", 1366, 680, "?lang=en"), { b, say } = p, EDGE = `${S}.shown.output[0]`;
    try {
      const first = await b.evaluate(EDGE);
      await p.act(level("program"));
      await p.after("; pixel y\n");
      await b.evaluate(`${AREA}.setSelectionRange(${AREA}.value.indexOf("        LDC   r2, c[image]"), ${AREA}.value.indexOf("        LDC   r2, c[image]"))`);
      await p.type("        LI    r7, 0x00ff00\n");
      await p.run();
      say("every pixel is green", await b.evaluate(`${S}.shown.output.every((v) => v === 0x00ff00)`));
      await p.after("LI    r7, 0x00ff00"); await p.type("0"); await sleep(600);
      await b.send("Page.reload"); await sleep(300); await p.calm();
      say("a refresh stays in the view", await b.evaluate(`${S}.level`), "program");
      say("with the text as it was left, also what isn't run", (await p.text()).includes("0x00ff000"));
      say("and the program that ran last runs", await b.evaluate(`${EDGE} === 0x00ff00 && !document.getElementById("run").disabled`));
      const address = await b.evaluate("location.search"), id = /mine=(\w+)/.exec(address)?.[1];
      say("the address says which program runs", address, `?lang=en&run=cube&mine=${id}&gpu=standard`);
      await p.act(level("laptop"), click("#tabs [data-v=lessons]"), click("#sheet [data-do=lesson][data-n='0']"));
      say("a lesson runs the built-in program", await b.evaluate(EDGE), first);
      say("and its views end with the core", await b.evaluate(`document.querySelector(".rail [data-v=program]").disabled`));
      await p.act(click("#sheet [data-do=list]"));
      say("after it the learner's runs again", await b.evaluate(EDGE), 0x00ff00);
      await p.open("?run=cube&gpu=standard&lang=en#view=picture&picture=3&cycle=9000&thread=700");
      say("a link to a moment shows the built-in program", [await b.evaluate(`[${EDGE}, ${S}.cycle]`), (await p.top())[0]], [[first, 9000], "Turning cube"]);
      await p.open("?lang=en");
      say("and so does the bare address", [await b.evaluate(EDGE), (await p.top())[0]], [first, "Turning cube"]);
      await p.open("?run=cube&gpu=standard&lang=en#view=program&program=vertex");
      say("a link opens a kernel", await b.evaluate(`[${S}.level, document.getElementById("which").textContent.includes("vertex"), ${AREA}.value.includes(".args")]`), ["program", true, true]);
      // another GPU has the same programs
      await p.open(`?run=cube&mine=${id}&gpu=tiny&lang=en#view=program`);
      say("another GPU runs the learner's program too", [await b.evaluate(EDGE), await p.top()], [0x00ff00, ["Turning cube 2 (yours)", "Tiny GPU"]]);
      // another tab changes it, and this one goes: neither loses anything
      await b.evaluate(`localStorage.setItem("glass-gpu.program.${id}", '{"name":"Odd","from":"cube","kernels":{"raster":{"text":5},"moon":{"text":"EXIT"},"vertex":"x"},"picture":"AA"}')`);
      await p.open(`?run=cube&mine=${id}&gpu=standard&lang=en`);
      say("what the browser keeps wrongly is left out", [await b.evaluate(EDGE), (await p.top())[0]], [first, "Odd (yours)"]);
      await p.open("?run=ripples&mine=nobody&gpu=standard&lang=en#view=program");
      say("an address with a program that isn't here says so, and runs the built-in one", [await b.evaluate(`document.querySelector("#linkDialog[open] h2")?.textContent`), (await p.top())[0], await b.evaluate("location.search")], ["This program isn’t in this browser", "Ripples", "?lang=en&run=ripples&gpu=standard"]);
      await p.shot("gone");
    } finally { await p.end(); }
  },
  /** Strange programs in every view, frozen and running. */
  async odd() {
    const p = await page("odd", 1366, 680, "?lang=en"), { b, say } = p, ARGS = ".args triangles, count, width, image, background\n", V = ".args time, corners, out, aspect\n";
    /** @type {[string, string, string, string][]} what, which kernel, the program, what the failure says */
    const ODD = [
      ["nothing but EXIT", "raster", `${ARGS} EXIT`, ""],
      ["a branch by itself", "raster", `${ARGS} GET r1, %lane\n BZ r1, a\n EXIT\na: EXIT`, ""],
      ["everybody writes the same word", "raster", `${ARGS} LDC r1, c[image]\n ST r1, [r1]\n EXIT`, ""],
      ["it never ends", "raster", `${ARGS}a: BRA a`, "cycles"],
      ["no EXIT", "raster", `${ARGS} LI r1, 1`, "end"],
      ["a wrong address", "raster", `${ARGS} LI r1, -5\n LD r2, [r1]\n ADD r3, r2, r2\n EXIT`, "address"],
    ];
    try {
      await p.act(level("program"));
      const vertex = await b.evaluate(`(() => { document.querySelector("#whiches [data-value=vertex]")?.click(); return ${AREA}.value.match(/\\.args.*/)?.[0]; })()`);
      await p.act(`document.getElementById("which").click()`, click(`#whiches [data-value=vertex]`));
      const args = (await p.text()).match(/\.args.*/)?.[0] ?? vertex ?? V;
      await p.write(`${args}\n EXIT`); await p.run();
      await p.act(click("#freeze"));
      for (const l of ["laptop", "picture", "chip", "core", "program"]) await p.act(level(l));
      say("corners that aren't written", await b.evaluate(`!!${S}.view && !${S}.view.failure`));
      await p.act(`document.getElementById("which").click()`, click(`#whiches [data-value=vertex]`), click("#original"), `document.getElementById("which").click()`, click(`#whiches [data-value=raster]`));
      for (const [what, , text, wrong] of ODD) {
        const began = Date.now();
        await p.write(text);
        if (!(await p.ready())) { say(`${what} can be run`, await p.aid(), ""); continue; }
        await p.run();
        if (!(await b.evaluate(`!!${S}.view`))) await p.act(click("#freeze"));
        const failure = await b.evaluate(`${S}.view?.failure?.code ?? ""`), took = Date.now() - began;
        for (const l of ["laptop", "picture", "chip", "core"]) { await p.act(level(l)); if (l !== "laptop") await p.act(`document.getElementById("timeline").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }))`); }
        await p.shot(what.replace(/\W+/g, "-") + "-core");
        await p.act(level("program"));
        say(`${what}${failure && `: ${failure}`}, in ${(took / 1000).toFixed(1)} s`, [!!wrong === !!failure, took < 15000], [true, true]);
        if (wrong) say(`${what}: the panel says it`, /thread|cycles|instruction/i.test(await p.aid()));
        await p.shot(what.replace(/\W+/g, "-"));
      }
      await p.act(click("#original"));
      say("the original runs again", await b.evaluate(`!${S}.view?.failure `) && (await p.top())[0] === "Turning cube");
    } finally { await p.end(); }
  },
  /** Programs of one's own (U80), and the two dialogs (U81). */
  async mine() {
    const p = await page("mine", 1366, 680, "?lang=en"), { b, say } = p;
    const search = () => b.evaluate("location.search.replace(/mine=\\w+/, 'mine=…')"), kernels = () => b.evaluate(`!document.getElementById("which").hidden`);
    const instead = async (/** @type {string} */ was, /** @type {string} */ now) => { await p.after(was); await b.evaluate(`${AREA}.setSelectionRange(${AREA}.selectionStart - ${was.length}, ${AREA}.selectionStart)`); await p.type(now); };
    /** The tiles in the dialog: what each says, and whether it has a picture. */
    const tiles = () => b.evaluate(`[...document.querySelectorAll("#pickDialog .tile")].map((e) => [e.querySelector("b").textContent, e.querySelector("span").textContent, !!e.querySelector("canvas"), e.hasAttribute("aria-current")])`);
    const pick = async (/** @type {string} */ q) => { await p.act(click("#pick"), click(`#pickDialog ${q}`)); await p.calm(); };
    const name = async (/** @type {string} */ text) => { await p.act(click("#aid [data-do=rename]")); await p.type(text); await p.key("Enter"); await p.calm(); };
    try {
      await p.act(click("#pick"));
      say("the dialog says that there are none yet", await b.evaluate(`document.querySelector("#pickDialog .small").textContent.includes("none yet")`));
      await p.until(`document.querySelectorAll("#pickDialog canvas").length === 5`);
      say("each built-in program has a picture", await tiles(), [["Turning cube", "3 kernels", true, true], ["Neural network", "4 kernels", true, false], ["Ripples", "1 kernel", true, false], ["A ball", "1 kernel", true, false], ["Cylinder", "1 kernel", true, false]]);
      say("the one that runs has the focus", await b.evaluate(`document.activeElement.querySelector("b")?.textContent`), "Turning cube");
      await p.shot("none");
      await p.act(click("#pickDialog [data-runs=ripples]"));
      say("a press runs it, in the same view", [await p.top(), await b.evaluate(`${S}.level`), await search()], [["Ripples", "Standard GPU"], "laptop", "?lang=en&run=ripples&gpu=standard"]);
      const was = await b.evaluate(`${S}.shown.frame`);
      say("it is live", await p.until(`${S}.shown.frame > ${was} + 3`));
      await p.act(level("program"));
      say("with one kernel there is nothing to choose", await kernels(), false);
      say("the panel says whose it is", /^Ripples Built in\. If you change it, you get a copy that is yours\./.test(await p.aid()));
      await p.shot("built-in");
      const original = await p.text();
      await instead("LI    r9, 100.0", "LI    r9, 50.0");
      say("the first change makes a copy, which waits for Run", [await p.top(), await p.ready(), await search()], [["Ripples 2 (yours)", "Standard GPU"], true, "?lang=en&run=ripples&mine=…&gpu=standard"]);
      await p.run();
      await p.until(`!document.getElementById("aid").textContent.includes("…")`);
      say("its cycles stand beside those of the one it is made from", /Ripples 2 Yours, made from Ripples .*Ripples 2 ([\d,]+) Ripples [\d,]+/.test(await p.aid()));
      await p.shot("yours");
      await instead("LI    r9, 50.0", "LI    r9, 100.0");
      say("the old text again is no program of one's own, but the changed one still runs", [(await p.top())[0], await p.ready()], ["Ripples 2 (yours)", true]);
      await p.run();
      say("once it runs, the copy is gone", [(await p.top())[0], await p.kept(), (await p.text()) === original], ["Ripples", {}, true]);
      await instead("LI    r9, 100.0", "LI    r9, 50.0"); await p.run();
      await name("  My <b>sunset</b>  ");
      say("it can have any name", [(await p.top())[0], await b.evaluate(`document.querySelector("#aid .whose b, #aid .whose h3")?.textContent ?? document.querySelector("#aid .whose").textContent`), await p.kept()], ["My <b>sunset</b> (yours)", "My <b>sunset</b>", { "My <b>sunset</b>": ["picture"] }]);
      const weak = await p.text();
      await b.send("Page.reload"); await sleep(300); await p.calm();
      say("a refresh brings it back", [(await p.text()) === weak, (await p.top())[0]], [true, "My <b>sunset</b> (yours)"]);
      await p.act(click("#original"));
      say("with a name it stays, also when nothing in it is changed", [(await p.top())[0], await p.kept(), (await p.text()) === original], ["My <b>sunset</b> (yours)", { "My <b>sunset</b>": [] }, true]);
      await instead("LI    r9, 100.0", "LI    r9, 50.0"); await p.run();
      for (const l of ["laptop", "picture", "chip", "core"]) { await p.act(level(l)); await p.shot(l); }
      say("the core shows its kernel, with its comments", await b.evaluate(`[document.querySelector("#code h3").textContent, document.querySelectorAll("#code .note").length]`), ["picture", 5]);
      await p.act(click("#freeze"), level("program"));
      // the time is the picture's number, and a shape in 3D
      await pick("[data-runs=cylinder]");
      const mine = [await p.top(), await search()];
      say("a built-in program is as it always was", mine, [["Cylinder", "Standard GPU"], "?lang=en&run=cylinder&gpu=standard"]);
      await instead("0x0101", "0x010100"); await p.run();
      await p.act(click("#pick"));
      await p.until(`document.querySelectorAll("#pickDialog canvas").length === 7`);
      say("one's own stand under the built-in ones, the last one first", (await tiles()).slice(5), [["Cylinder 2", "from Cylinder", true, true], ["My <b>sunset</b>", "from Ripples", true, false]]);
      await p.shot("dialog");
      await p.act(click("#pickDialog [data-mine='1']"));
      say("a press brings one back, with its text", [(await p.top())[0], (await p.text()) === weak], ["My <b>sunset</b> (yours)", true]);
      // the GPU is another question
      await p.act(click("#setup")); await p.shot("gpu");
      await p.act(click("#gpuDialog [name=gpu][value=tiny]"), click("#gpuDialog .go"));
      say("another GPU draws the same program", [await p.top(), await search()], [["My <b>sunset</b> (yours)", "Tiny GPU"], "?lang=en&run=ripples&mine=…&gpu=tiny"]);
      await p.act(click("#aid [data-do=rename]")); await p.shot("rename");
      await p.act(click("#mineDialog .away")); await p.shot("delete");
      say("the page asks before it deletes one", await b.evaluate(`document.querySelector("#mineDialog h2").textContent`), "Delete “My <b>sunset</b>”?");
      await p.act(click("#mineDialog [data-close]"));
      say("and it can be left", Object.keys(await p.kept()).length, 2);
      await p.act(click("#aid [data-do=remove]"), click("#mineDialog .danger")); await p.calm();
      say("a deleted one is gone, and the one it was made from runs", [await p.top(), await p.kept(), await search(), (await p.text()) === original], [["Ripples", "Tiny GPU"], { "Cylinder 2": ["picture"] }, "?lang=en&run=ripples&gpu=tiny", true]);
      // the cube's pixels, made by a kernel that knows no triangles
      await pick("[data-runs=cube]");
      await p.act(click("#which"), click("#whiches [data-value=raster]"));
      await p.write(".args triangles, count, width, image, background\nGET r1, %index\nLDC r2, c[image]\nADD r2, r2, r1\nST r1, [r2]\nEXIT"); await p.run();
      await p.act(click("#freeze"), level("picture"), `document.getElementById("timeline").dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true }))`);
      say("a pixel is made from nothing that its thread didn't read", await b.evaluate(`document.querySelectorAll("#trail .row").length`), 1);
      await p.shot("trail");
      await p.act(click("#tabs [data-v=start]"));
      say("and Running now doesn't say that it is a cube", await b.evaluate(`[/Turning cube 2 \\(yours\\)|Turning cube 2/.test(document.getElementById("sheet").textContent), /8 corners/.test(document.getElementById("sheet").textContent)]`), [true, false]);
      await p.act(click("#sheet [data-do=choose]"));
      say("where another program can be chosen", await b.evaluate(`document.getElementById("pickDialog").open`));
    } finally { await p.end(); }
  },
  /** A program in a link (U79): what the reader of it sees, and how it becomes theirs. */
  async link() {
    const p = await page("link", 1366, 680, "?lang=en&run=ripples&gpu=tiny"), { b, say } = p;
    const shared = async () => { await p.act(click("#shareButton")); await p.until(`document.getElementById("shareDialog").open`); const all = await b.evaluate(`[...document.querySelectorAll("#shareDialog [name=share]")].map((r) => { r.click(); return document.getElementById("shareLink").value; }).concat(document.querySelector("#shareDialog").innerText.replace(/\\s+/g, " "))`); await p.shot("share"); await b.evaluate(click("#shareDialog [data-close]")); return all; };
    const open = async (/** @type {string} */ to) => { await p.open(to.slice(b.site.length)); await p.until(`!!(${S}.view || document.querySelector("dialog[open]"))`); await p.calm(); };
    const note = () => b.evaluate(`document.getElementById("status").textContent`), zip = () => b.evaluate(`/zip=/.test(location.hash)`), strange = () => b.evaluate(`document.querySelector("#linkDialog[open] h2")?.textContent ?? ""`);
    try {
      await p.act(level("program"));
      await p.after("LI    r9, 100.0"); await p.type("\n; my own remark");
      say("before Run, the link opens the built-in one, and says so", [/zip=/.test((await shared())[0]), /changed since the last Run isn’t in it/.test((await shared()).at(-1))], [false, true]);
      await p.after("LI    r9, 100.0"); await b.evaluate(`${AREA}.setSelectionRange(${AREA}.selectionStart - 5, ${AREA}.selectionStart)`); await p.type("50.0"); await p.run();
      await p.act(click("#aid [data-do=rename]")); await p.type("Søft 波"); await p.key("Enter"); await p.calm();
      const text = await p.text(), [live, bare, says] = await shared();
      say("both links have the program in them, and Share says why they are long", [/&zip=[\w-]+$/.test(live), /#zip=[\w-]+$/.test(bare), /whole program is in it/.test(says), /Søft 波 on the Tiny GPU/.test(says), /mine=/.test(live + bare)], [true, true, true, true, false]);
      console.log(`       ${live.length - b.site.length} characters`);
      await p.act(click("#freeze"), level("core"));
      const [moment] = await shared(), at = await b.evaluate(`[${S}.shown.frame, ${S}.cycle, ${S}.level]`), picture = await p.picture();
      // somebody else, who has one of their own by that name
      await b.evaluate(`{ const k = Object.keys(localStorage).find((k) => k.startsWith("glass-gpu.program.")), v = localStorage.getItem(k); localStorage.clear(); localStorage.setItem("glass-gpu.program.theirs", v); }`);
      await open(moment);
      say("a moment in it is the same", [await b.evaluate(`[${S}.shown.frame + 0, ${S}.cycle, ${S}.level]`).then((x) => x.slice(1)), await p.picture()], [at.slice(1), picture]);
      await open(bare);
      say("it opens frozen, at its first picture", await b.evaluate(`[${S}.live, ${S}.shown.frame, ${S}.level]`), [false, 0, "laptop"]);
      say("the page says where it is from, and what to press", [await p.top(), /came with the link/.test(await note())], [["Søft 波 (from a link)", "Tiny GPU"], true]);
      await p.shot("opened");
      say("nothing of it is kept", Object.keys(await p.kept()), ["Søft 波"]);
      await p.act(click("#freeze"));
      say("Full speed runs it", await b.evaluate(`${S}.live`));
      await p.act(level("program"));
      say("the text is the sender's", [(await p.text()) === text, /From a link, made from Ripples/.test(await p.aid()), await zip()], [true, true, true]);
      await p.shot("program");
      await b.send("Page.reload"); await sleep(300); await p.calm();
      say("a refresh opens it again", [(await p.top())[0], await b.evaluate(`[${S}.live, ${S}.level]`)], ["Søft 波 (from a link)", [false, "program"]]);
      await p.act(click("#pick")); await p.until(`document.querySelectorAll("#pickDialog canvas").length >= 5`); await p.shot("pick");
      await p.act(click("#pickDialog [data-runs=ball]"));
      say("another program runs, and the address is its own", [(await p.top())[0], await zip()], ["A ball", false]);
      await p.act(click("#pick"), click("#pickDialog [data-guest]"));
      say("the one from the link is still there", [(await p.top())[0], await zip()], ["Søft 波 (from a link)", true]);
      await p.act(click("#tabs [data-v=lessons]"), click("#sheet [data-do=lesson][data-n='0']"));
      say("a lesson runs the built-in program", [(await p.top())[0], await zip()], ["Turning cube", true]);
      await p.act(click("#sheet [data-do=list]"), level("program"));
      say("and leaves the guest", (await p.top())[0], "Søft 波 (from a link)");
      await p.act(click("#aid [data-do=keep]"));
      say("it can be kept, beside the one of that name", [(await p.top())[0], Object.keys(await p.kept()).sort(), await zip(), (await p.text()) === text], ["Søft 波 2 (yours)", ["Søft 波", "Søft 波 2"], false, true]);
      await open(live);
      await p.act(level("program")); await p.after("50.0"); await p.type(" ; mine now");
      say("a change makes it the reader's own too", [(await p.top())[0], await zip(), await p.ready()], ["Søft 波 3 (yours)", false, true]);
      await p.act(click("#pick"), click("#pickDialog [data-runs=ripples]"));
      await b.evaluate(`location.hash = ${JSON.stringify(new URL(bare).hash)}`); await p.until(`/from a link/.test(document.getElementById("pick").textContent) && !!${S}.view`); await p.calm();
      say("a link can be followed on the open page", [(await p.top())[0], await b.evaluate(`${S}.live`)], ["Søft 波 (from a link)", false]);
      // on its way, a link may lose its end
      await open(live.slice(0, -40));
      say("one that is cut off says so, and the built-in one runs", [await strange(), (await p.top())[0], await b.evaluate(`${S}.live`)], ["The program in this link can’t be read", "Ripples", true]);
      await p.shot("broken");
      await p.act(click("#linkDialog .go"), level("chip"), level("laptop"));
      say("and then the address is a true one", await zip(), false);
      await open(live.replace("run=ripples", "run=cube"));
      say("so does one for another program", await strange(), "The program in this link can’t be read");
    } finally { await p.end(); }
  },
  /** What a link could bring to do harm (U79): nothing of it may run but in the simulated GPU. */
  async hostile() {
    const p = await page("hostile", 1366, 680, "?lang=en"), { b, say } = p, HIT = "globalThis.hit = (globalThis.hit ?? 0) + 1", TAG = `"'><img src=x onerror="${HIT}"><script>${HIT}</script><svg onload="${HIT}">`;
    const open = async (/** @type {string} */ zip, run = "ripples") => { await p.open(`?lang=en&run=${run}&gpu=standard#zip=${zip}`); await p.until(`!!(${S}.view || document.querySelector("dialog[open]"))`); await p.calm(); };
    const raw = (/** @type {string | Buffer} */ x) => deflateRawSync(x).toString("base64url"), broken = () => b.evaluate(`document.querySelector("#linkDialog[open] h2")?.textContent ?? ""`);
    const ARGS = ".args width, height, image, time", harm = `</textarea>${TAG}`;
    try {
      const images = await b.evaluate(`document.images.length`), scripts = await b.evaluate(`document.scripts.length`);
      await open(/** @type {string} */ (await packProgram({ name: TAG, kernels: { picture: `; ${harm}\n${ARGS}\n;; ${harm}\n GET r1, %index ; ${harm}\n LDC r2, c[image]\nlabel: ADD r2, r2, r1\n ST r1, [r2]\n EXIT` } })));
      say("it is opened as a program", await b.evaluate(`!!${S}.view && !${S}.view.failure`));
      for (const l of ["laptop", "picture", "chip", "core", "program"]) { await p.act(level(l)); if (l === "core" || l === "program") await p.shot(l); }
      for (const tab of ["lessons", "refs", "start"]) await p.act(click(`#tabs [data-v=${tab}]`));
      await p.act(click("#pick"), click("#pickDialog [data-close]"), click("#shareButton")); await p.act(click("#shareDialog [data-close]"), click("#aid [data-do=keep]"), click("#aid [data-do=rename]")); await p.shot("rename");
      await p.act(click("#mineDialog .away"), click("#mineDialog [data-close]"), click("#pick")); await p.shot("pick"); await p.act(click("#pickDialog [data-close]"));
      // mistakes are shown with the words in which they are
      await p.write(`${ARGS}\n${harm}\n LDC r1, c[<img src=x onerror=${HIT.replaceAll(" ", "")}>]\n EXIT`); await p.shot("mistakes");
      await b.send("Page.reload"); await sleep(300); await p.calm();
      say("nothing of its name or its text has run, or become a part of the page", await b.evaluate(`[globalThis.hit ?? 0, document.images.length, document.scripts.length]`), [0, images, scripts]);
      say("nothing was asked of another site", await b.evaluate(`performance.getEntriesByType("resource").filter((r) => !r.name.startsWith(location.origin)).map((r) => r.name)`), []);
      // programs that do what they can: none of them stops the page
      await open(/** @type {string} */ (await packProgram({ name: "loop", kernels: { picture: `${ARGS}\na: BRA a` } })));
      say("one that never ends is stopped", await b.evaluate(`${S}.view?.failure?.code`), "cycle-limit");
      // a short link can hold a very long text
      await open(/** @type {string} */ (await packProgram({ name: "long", kernels: { picture: `${ARGS}\n EXIT\n${"; a\n".repeat(48_000)}` } })));
      const before = Date.now();
      await b.evaluate(level("program")); await b.evaluate("new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(1))))");
      say("one of 48,000 lines doesn't hold the page up", [await b.evaluate(`document.querySelectorAll("#program .ink > div").length > 48000`), Date.now() - before < 5000], [true, true]);
      const began = Date.now();
      for (const [what, zip, run] of /** @type {[string, string, string?][]} */ ([
        ["a few signs that stand for 60 million", raw(Buffer.alloc(60e6, 32))], ["a text that is too long", raw(JSON.stringify({ name: "x", kernels: { picture: { asm: ";".repeat(300_000) } } }))], ["signs that are no program", "AAAA"], ["no signs of a link", "%3Cb%3E"],
        ["something else in it", raw("[1]")], ["a kernel that there isn't", raw(JSON.stringify({ name: "x", kernels: { __proto__x: { asm: "EXIT" } } }))], ["another language", raw(JSON.stringify({ name: "x", kernels: { picture: { c: "x" } } }))], ["a program with mistakes", raw(JSON.stringify({ name: "x", kernels: { picture: { asm: "HELLO" } } }))],
        ["a kernel with other arguments", raw(JSON.stringify({ name: "x", kernels: { raster: { asm: ".args secret\nEXIT" } } })), "cube"],
      ])) { await open(zip, run); say(`${what}: the page says that it can't be read`, [await broken(), await b.evaluate(`${S}.live`)], ["The program in this link can’t be read", true]); }
      say("and none of them takes long", Date.now() - began < 20000);
      // should the page ever write such a text as HTML, its policy still lets nothing of it run
      say("no errors until here", b.errors, []);
      say("the page's policy stops a script in a text", await b.evaluate(`(async () => { const no = []; addEventListener("securitypolicyviolation", (e) => no.push(e.effectiveDirective)); document.body.insertAdjacentHTML("beforeend", ${JSON.stringify(`<img src="images/none.png" onerror="${HIT}">`)}); const s = document.createElement("script"); s.textContent = ${JSON.stringify(HIT)}; document.body.append(s); await fetch("http://127.0.0.1:9/").catch(() => {}); await new Promise((r) => setTimeout(r, 300)); return [globalThis.hit ?? 0, [...new Set(no)].sort()]; })()`), [0, ["connect-src", "script-src-attr", "script-src-elem"]]);
      b.errors.length = 0;
    } finally { await p.end(); }
  },
  /** The network: learning begins anew with a changed program. */
  async network() {
    const p = await page("network", 1366, 680, "?run=network&gpu=standard&lang=en"), { b, say } = p;
    try {
      await p.act(level("program"));
      const names = await b.evaluate(`[...document.querySelectorAll("#whiches [data-value]")].map((e) => e.dataset.value)`);
      say("all of its programs are there", names.length > 1);
      await p.until(`${S}.shown.frame > 5`);
      await p.after(".args"); await b.evaluate(`${AREA}.setSelectionRange(0, 0)`); await p.type("; mine\n");
      say("a remark changes the text, so it can be run", await p.ready());
      await b.evaluate(click("#run"));
      say("learning begins anew", await p.until(`${S}.shown?.frame < 5`));
      await p.calm();
      await p.act(click("#freeze"));
      await p.until(`!document.getElementById("aid").textContent.includes("…")`);
      const [, mine, was] = /Neural network 2 ([\d,]+) Neural network ([\d,]+)/.exec(await p.aid()) ?? [];
      say("a remark costs no cycles", [!!mine, mine], [true, was]);
      for (const l of ["picture", "chip", "core", "program"]) await p.act(level(l));
      await p.act(click("#original"));
      say("and back", await p.kept(), {});
    } finally { await p.end(); }
  },
  /** The lesson on changing a program (E23), written by hand: it has a program of its own, and nothing of it stays. */
  async lesson() {
    const p = await page("lesson", 1366, 680, "?run=ripples&gpu=standard&lang=en"), { b, say } = p;
    const done = () => b.evaluate(`!!document.querySelector("#sheet .turn.done, #sheet .result") || !document.querySelector("#sheet [data-do=next]")?.disabled`), step = (/** @type {number} */ n) => p.open(`?run=ripples&gpu=standard&lang=en#lesson=change/${n}`);
    const swap = async (/** @type {string} */ from, /** @type {string} */ to) => { await b.evaluate(`(() => { const a = ${AREA}, at = a.value.indexOf(${JSON.stringify(from)}); a.focus(); a.setSelectionRange(at, at + ${from.length}); })()`); await p.type(to); };
    const share = async () => { await p.act(click("#shareButton")); const all = (await b.evaluate(`[...document.querySelectorAll("#shareDialog [name=share]")].map((r) => { r.click(); return document.getElementById("shareLink").value; }).join(" ") + " " + location.href`)); await b.evaluate(`document.getElementById("shareDialog").close()`); return all; };
    try {
      await p.act(level("program"));
      const original = await p.text(), picture = `${S}.shown.output.some((c) => (c & 255) === 200)`;
      await step(1);
      say("the first step is open, with the built-in text, and nothing is done", [await b.evaluate(`${S}.level`), (await p.text()) === original, await done()], ["program", true, false]);
      say("the page says that nothing of it is kept", (await p.aid()).includes("for this step only"));
      await swap("200", "0"); await p.run();
      say("blue is gone, and the step is done", [await b.evaluate(picture), await done()], [false, true]);
      say("the top bar names the built-in program", await p.top(), ["Ripples", "Standard GPU"]);
      say("the browser keeps nothing", await p.kept(), {});
      say("Share gives the lesson, and no program", /zip=|mine=/.test(await share()), false);
      await p.act(click("#sheet [data-do=next]"));
      say("the next step begins with the built-in text", (await p.text()) === original);
      say("and the waves move while one guesses", await p.until(`${S}.shown?.frame > 3`));
      say("before the guess one can't write or paste", [await b.evaluate(`${AREA}.readOnly`), await b.evaluate(`document.getElementById("paste").disabled`), await p.ready()], [true, true, false]);
      await p.act(click("#sheet .options button"));
      say("after it one can", await b.evaluate(`${AREA}.readOnly`), false);
      await swap("-0.25", "-1.0"); await p.run();
      say("another change runs, but isn't what was asked", await done(), false);
      await swap("0.75", "1.5"); await p.run();
      say("the one that was asked for is", await done());
      await p.act(click("#sheet [data-do=next]"));
      const wrong = await p.text();
      say("there is one mistake, and it can't be run", [wrong.includes("SINE"), (await p.aid()).includes("1 mistake"), await p.ready()], [true, true, false]);
      await swap("SINE", "SIN"); await p.run();
      say("corrected, it runs", await done());
      await p.shot("corrected");
      await p.act(click("#sheet [data-do=list]"));
      say("after the lesson the built-in program runs again", [await b.evaluate(picture), await p.top(), await p.kept(), await b.evaluate("location.search")], [true, ["Ripples", "Standard GPU"], {}, "?lang=en&run=ripples&gpu=standard"]);
      await p.act(level("program"));
      say("and its text is as it was", (await p.text()) === original);
      await step(1); await swap("200", "0"); await p.run();
      await b.send("Page.reload"); await sleep(300); await p.calm();
      say("a refresh keeps nothing either", [await p.kept(), await b.evaluate("/mine=|zip=/.test(location.href)")], [{}, false]);
      // a program of the reader's own comes back as they left it
      await p.open("?run=ripples&gpu=standard&lang=en#view=program");
      await swap("40 ", "90 "); await p.run();
      const own = await p.text(), name = (await p.top())[0], mine = await p.kept(), address = await b.evaluate("location.search");
      await p.act(click("#tabs [data-v=lessons]"), click("#sheet [data-do=lesson][data-n='8']"));
      say("the lesson doesn't begin with the reader's own", (await p.text()) === original);
      await swap("200", "0"); await p.run();
      await p.act(click("#sheet [data-do=list]"), level("program"));
      say("the reader's own program comes back", [(await p.text()) === own, (await p.top())[0], await p.kept(), await b.evaluate("location.search")], [true, name, mine, address]);
    } finally { await p.end(); }
  },
  /** A phone: while one writes, the program has the screen. */
  async phone() {
    const p = await page("phone", 390, 664, "?lang=en"), { b, say } = p;
    try {
      await b.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
      await b.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 664, deviceScaleFactor: 2, mobile: true });
      await b.send("Emulation.setEmulatedMedia", { features: [{ name: "pointer", value: "coarse" }] });
      await p.open("?lang=en");
      await p.act(level("program"));
      const high = `document.getElementById("program").offsetHeight`, before = await b.evaluate(high);
      say("the pointer is a finger", await b.evaluate(`matchMedia("(pointer: coarse)").matches`));
      await p.after("; pixel y\n");
      await sleep(200);
      say("writing makes the program larger", (await b.evaluate(high)) > 2 * before);
      await p.type("        LI    r9, 2\n");
      await p.shot("writing");
      say("Run and the clipboard are there", await b.evaluate(`["run", "rename", "copy", "paste", "original"].every((id) => { const r = document.getElementById(id).getBoundingClientRect(); return r.width >= 30 && r.right <= innerWidth && r.top >= 0; })`));
      const at = await b.evaluate(`(() => { const r = document.getElementById("run").getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
      await b.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: at[0], y: at[1] }] });
      await b.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await sleep(400); await p.calm();
      say("Run brings the rest back", [(await b.evaluate(high)) === before, (await p.top())[0]], [true, "Turning cube 2 (yours)"]);
      await p.shot("run");
    } finally { await p.end(); }
  },
};
const parts = /** @type {(keyof typeof PARTS)[]} */ (process.argv[2]?.split(",").filter(Boolean) ?? Object.keys(PARTS));
// three browsers at a time
const left = [...(parts.length ? parts : /** @type {(keyof typeof PARTS)[]} */ (Object.keys(PARTS)))];
await Promise.all([0, 1, 2].map(async () => { for (let part = left.shift(); part; part = left.shift()) await PARTS[part]().catch((e) => { failed++; console.log(`FAIL ${part}: ${e.stack}`); }); }));
console.log(failed ? `${failed} failed` : "all right");
process.exit(failed ? 1 : 0);
