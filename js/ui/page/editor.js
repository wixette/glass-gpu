// The Program view (U76): which kernel it shows, what the learner has made of each, and running it.
//
// The built-in programs never change (U80). At the first change to one of them the page makes a copy,
// and that is the learner's: it has a name, and only the kernels that were changed. `programs` holds
// what runs: the built-in kernels or, where the learner has changed and run one, theirs. Lessons and
// the comparison use the built-in ones, but for a lesson on changing a program, which has one of its own (E23). The text in the view may be further than what runs, until Run is pressed.
import { INSTRUCTIONS, SPECIAL } from "../../gpu/isa.js";
import { listed, locale, num, t, tn } from "../../l10n/l10n.js";
import { RUNS, fileOf, ofRuns, searchOf } from "../../run/gpu.js";
import { createSelect } from "../dropdown.js";
import { createEditor } from "../editor.js";
import { helpOf } from "../help.js";
import { esc } from "../ink.js";
import { surface } from "../paint.js";
import { packProgram, unpackProgram } from "../carried.js";
import { nextName } from "../mine.js";
import { LONGEST, check, nameIn, spotOf, textOf, tidy, writtenAs } from "../source.js";
import { paintPicture, widthIn } from "../views.js";
import { $, TICK, icon } from "./dom.js";
import { keyOf } from "./state.js";

/** @typedef {import("./state.js").Page} Page */
/** @typedef {import("../source.js").Checked} Checked */
/** @typedef {import("../mine.js").Mine} Mine */
/** @typedef {import("../../run/gpu.js").Choice} Choice */

/** A changed program may take so many times the cycles that the original takes. Then the GPU stops it: it may never end. */
const PATIENCE = 50;
/** And at least so many cycles: one that draws a simple picture may be made to do much more. */
const LEAST = 1_000_000;
/** A phone or a tablet: the focus in a text opens its keyboard. */
const TOUCH = matchMedia("(pointer: coarse)");

/**
 * @param {Page} page
 * @returns {Pick<Page, "textState" | "useOwn" | "limitOf" | "hasOwn" | "keepMine" | "keepGuest" | "teach" | "rewrite" | "inLesson" | "guestOf" | "carried" | "nameOf" | "whoseOf" | "renamed" | "removed" | "enterProgram" | "openProgram" | "drawEditor" | "editorSays" | "failureText">}
 */
export function editorPart(page) {
  const { S, programs, originals, sources, H, W } = page;

  // ---- whose program it is, and what it is called (U80)
  /** The program that is chosen, if it is one of the reader's own or came with a link; null for a built-in one. @param {Choice} [c] */
  const mineOf = (c = page.choice) => page.mine.get(c.mine);
  /** The same, but only if it is the reader's own: nobody changes a guest. */
  const ownOf = () => { const m = mineOf(); return m?.zip ? null : m; };
  /** @param {Choice} c */
  const builtIn = (c) => t(`program.${c.runs ?? "cube"}.name`);
  /** @param {Choice} c */
  const nameOf = (c) => mineOf(c)?.name ?? builtIn(c);
  /** @param {Choice} c */
  const whoseOf = (c) => { const m = mineOf(c); return t(!m ? "program.builtIn" : m.lesson ? "program.inLesson" : m.zip ? "program.linkedFrom" : "program.yoursFrom", { program: builtIn(c) }); };

  /** @type {ReturnType<typeof setTimeout> | undefined} */ let saving;
  /** The browser has no room for it, or doesn't let the page keep anything. */ let unkept = "";
  /** Keeps the program that is open; with `picture`, as it looks now. @param {boolean} [picture] */
  function keep(picture = false) {
    clearTimeout(saving); saving = undefined;
    const m = ownOf();
    if (!m) return;
    if (picture) look(m);
    unkept = page.mine.keep(m) ? "" : m.id;
  }
  /** The picture on the screen stands for the program in the dialog, if it is the one that runs (U81). @param {Mine} m */
  const look = (m) => { if (!page.player.step && page.opened.free && page.choice.mine === m.id && S.shown && !S.shown.failure && S.shown.output.length === W * H) m.picture = S.shown.output; };
  /** What was typed is kept, if it still waits, and the picture of the program that runs. */
  function keepMine() {
    const m = mineOf();
    if (!m) return;
    if (saving) keep(true); else { look(m); page.mine.keepPicture(m); }
  }

  /** What is open is another program now, though the GPU goes on with the same kernels. @param {string | undefined} id  of the reader's own, or none for the built-in one */
  function becomes(id) {
    const { mine: _, runs, ...gpu } = page.choice;
    page.choice = page.chosen = { ...ofRuns(runs ?? "cube"), ...(id && { mine: id }), ...gpu };
    page.query = searchOf(page.query, page.chosen);
    inField &&= fieldOf(shown());
    page.setupText();
    page.drawDock();
    page.entry();
  }
  /** The first change to a built-in program, or to one from a link, makes a copy of it, and that is what one changes. */
  function begin() {
    const taken = page.mine.all().map((x) => x.name), guest = mineOf();
    const /** @type {Mine} */ m = {
      id: page.mine.newId(), name: !guest ? nextName(builtIn(page.choice), taken) : taken.includes(guest.name) ? nextName(guest.name.replace(/ \d+$/, ""), taken) : guest.name, named: !!guest, runs: page.choice.runs ?? "cube",
      kernels: Object.fromEntries(Object.entries(guest?.kernels ?? {}).map(([k, own]) => [k, { ...own }])), picture: guest?.picture ?? null, at: Date.now(),
    };
    page.mine.hold(m);
    becomes(m.id);
    return m;
  }
  /** The reader takes a program from a link for their own. */
  function keepGuest() {
    if (!mineOf()?.zip || page.player.step) return;
    begin();
    keep(true);
    page.draw();
  }
  let taught = 0;
  /** A program for a step of a lesson to change (E23): as the built-in one, until somebody writes in it. @param {import("../../run/gpu.js").Runs} its @returns {string}  what it is chosen by */
  function teach(its) {
    const id = `~lesson ${++taught}`;
    page.mine.hold({ id, name: t(`program.${its}.name`), named: true, runs: its, kernels: {}, picture: null, at: Date.now(), lesson: true });
    return id;
  }
  /** The lesson writes in it, as the learner would. @param {(original: string) => string} make  the text, from the built-in one @param {{run?: boolean, show?: boolean}} then  runs it; puts the cursor on the first line that is another */
  async function rewrite(make, { run: runs = false, show = false }) {
    const m = ownOf(), k = shown();
    if (!m?.lesson) return;
    const text = make(original(k)), old = original(k).split("\n");
    m.kernels[k] = { ...m.kernels[k], text };
    inField = ""; notice = "";
    page.draw();
    if (show && S.level === "program") editor.goTo(text.split("\n").findIndex((s, i) => s !== old[i]) + 1);
    if (runs) await run();
  }
  /** What a lesson sees of its program, or null if the step has none. */
  function inLesson() {
    const m = mineOf(), k = shown();
    return m?.lesson ? { original: original(k), runs: runs(k), ...(page.took.is && page.took.was && !S.freezing && { cost: { is: page.took.is, was: page.took.was } }) } : null;
  }
  /** What a link brings, as a program of what the address names; null if it can't be run. @param {string} zip @returns {Promise<Mine | null>} */
  async function guestOf(zip) {
    const c = page.chosen, runs = c.runs ?? "cube", p = await unpackProgram(zip, RUNS[runs].workload.kernels);
    if (!p || Object.entries(p.kernels).some(([k, text]) => check(text, k, argsOf(k, c)).errors.length)) return null;
    return { id: `~${page.mine.newId()}`, name: p.name || builtIn(c), named: true, runs, kernels: Object.fromEntries(Object.entries(p.kernels).map(([k, text]) => [k, { text, ran: text }])), picture: null, at: Date.now(), zip };
  }
  /** What runs, for a link: nothing for a built-in program, and null if it is too long. `waits` if there is more that hasn't run yet. */
  async function carried() {
    const m = mineOf(), all = Object.entries(m?.lesson ? {} : m?.kernels ?? {}), kernels = /** @type {Record<string, string>} */ (Object.fromEntries(all.filter(([, k]) => k.ran !== undefined).map(([k, { ran }]) => [k, ran])));
    return { zip: m?.zip ?? (m && Object.keys(kernels).length ? await packProgram({ name: m.name, kernels }) : ""), waits: all.some(([, { text, ran }]) => text !== ran) };
  }
  /** A copy in which nothing is changed is no program of one's own, unless it was given a name. @param {Mine} m */
  function drop(m) {
    if (m.named || Object.keys(m.kernels).length) return false;
    clearTimeout(saving); saving = undefined;
    page.mine.forget(m.id);
    becomes(undefined);
    return true;
  }

  /** The built-in kernels as texts, in the language of the page. */
  const texts = { of: "", all: /** @type {Record<string, string>} */ ({}) };
  /** The kernel as it is in the built-in program that is open, or that this one was made from. @param {string} kernel */
  function original(kernel) {
    if (texts.of !== locale()) { texts.of = locale(); texts.all = {}; }
    const name = fileOf(page.choice.runs ?? "cube", kernel);
    return (texts.all[name] ??= textOf(sources[name], (n) => t(`plain.${name}.${n}`)));
  }
  /** The text that runs now. @param {string} kernel */
  const runs = (kernel) => running[kernel] ?? original(kernel);
  /** The text of a kernel as it stands. @param {string} kernel */
  const textNow = (kernel) => mineOf()?.kernels[kernel]?.text ?? original(kernel);
  /** @type {Map<string, {text: string, checked: Checked}>} */ const known = new Map();
  /** What a kernel is given: the CPU's side of a program can't be changed. @param {string} kernel @param {Choice} [c] */
  const argsOf = (kernel, c = page.choice) => originals(c.runs)[kernel].args;
  /** @param {string} kernel @param {string} text @returns {Checked} */
  function checked(kernel, text) {
    const k = known.get(kernel);
    if (k?.text === text) return k.checked;
    const now = check(text, kernel, argsOf(kernel));
    known.set(kernel, { text, checked: now });
    return now;
  }
  /** The text of each kernel that runs now, where it isn't the original. @type {Record<string, string>} */ let running = {};

  /** @param {Choice} c */
  const hasOwn = (c) => Object.values(mineOf(c)?.kernels ?? {}).some((k) => k.ran !== undefined);
  /** @param {Choice} c */
  function useOwn(c) {
    const kernels = originals(c.runs), m = mineOf(c);
    running = {};
    for (const k of Object.keys(programs)) delete programs[k];
    Object.assign(programs, kernels);
    for (const [k, { ran }] of Object.entries(m?.kernels ?? {})) {
      if (ran === undefined) continue;
      const p = check(ran, k, argsOf(k, c));
      if (p.errors.length) continue; // kept by a version that took it
      programs[k] = p; running[k] = ran;
    }
    return Object.keys(running);
  }

  /** How long the originals take, for the same picture on the same GPU. */ let measured = { key: "", cycles: 0 };
  /** The cycles after which a changed program is stopped. @param {import("../../run/gpu.js").Choice} c @param {object} p */
  async function limitOf(c, p) {
    const key = searchOf("", c) + keyOf(c, p);
    if (measured.key !== key) { const r = await page.measure(c, p); measured = { key, cycles: r?.cycles ?? 0 }; }
    return { was: measured.cycles, limit: measured.cycles ? Math.max(measured.cycles * PATIENCE, LEAST) : undefined };
  }

  // ---- the view
  /** The kernels of what runs, in the order in which they run. */
  const kernelsNow = () => page.workload.kernels ?? [];
  /** The kernel that is shown: the one chosen last, or that of the picture. */
  const shown = () => { const all = kernelsNow(); return all.includes(S.program) ? S.program : all[all.length - 1]; };
  /** Which text is in the field: a kernel, of which program. */ let inField = "";
  /** @param {string} kernel */
  const fieldOf = (kernel) => `${page.choice.mine ?? page.choice.runs ?? "cube"} ${kernel}`;
  /** Said in the panel until the learner goes on, after something didn't work. */ let notice = "";
  /** Where one was in each program. @type {Map<string, {line: number, top: number}>} */ const places = new Map();

  const editor = createEditor(/** @type {HTMLElement} */ ($("program").querySelector(".field")), {
    changed() {
      const kernel = shown(), text = editor.text;
      if (!ownOf() && text === textNow(kernel)) { drawEditor(); return; }
      const m = ownOf() ?? begin(), was = m.kernels[kernel];
      if (text === original(kernel) && was?.ran === undefined) delete m.kernels[kernel];
      else m.kernels[kernel] = { ...was, text };
      m.at = Date.now();
      notice = "";
      clearTimeout(saving); saving = undefined;
      if (!drop(m)) saving = setTimeout(() => { keep(); if (unkept) drawEditor(); }, 400);
      page.drawControls();
      drawEditor();
    },
    moved: () => drawEditor(),
    run: () => run(),
  });
  addEventListener("pagehide", keepMine);

  const which = createSelect($("which"), $("whiches"), { tick: TICK, arrow: icon("keyboard_arrow_down") }, (name) => { showProgram(name); page.draw(); });
  /** @param {string} kernel */
  function showProgram(kernel) {
    if (kernel !== shown()) notice = "";
    S.program = kernel;
  }

  /** What stands in the way of running the text as it is: null if nothing does. @returns {{why: string, kernel?: string} | null} */
  function hindrance() {
    if (page.player.locked) return { why: t("lesson.guessFirst") };
    const kernels = kernelsNow(), wrong = kernels.find((k) => k !== shown() && checked(k, textNow(k)).errors.length);
    if (checked(shown(), textNow(shown())).errors.length) return { why: t("edit.fix") };
    if (wrong) return { why: t("edit.elsewhere", { kernel: wrong }), kernel: wrong };
    if (kernels.every((k) => textNow(k) === runs(k))) return { why: t("edit.same") };
    return null;
  }

  /** The GPU runs the programs as they stand, all of them. */
  async function run() {
    const m = ownOf();
    if (hindrance() || S.freezing || page.opening || !m || (page.player.step && !m.lesson)) return;
    for (const k of kernelsNow()) {
      if (m.kernels[k] && m.kernels[k].text !== original(k)) m.kernels[k] = { text: m.kernels[k].text, ran: m.kernels[k].text };
      else delete m.kernels[k];
    }
    m.at = Date.now();
    if (!drop(m)) keep();
    // on a phone, the keyboard makes room for the picture
    if (TOUCH.matches) editor.area.blur();
    await page.change(page.choice, true);
  }

  /** @param {string} name */
  function renamed(name) {
    const m = ownOf();
    if (!m) return;
    m.name = name; m.named = true;
    keep(); page.setupText(); page.drawDock(); page.draw();
  }
  /** The program that is open is deleted: the built-in one that it was made from runs in its place. */
  async function removed() {
    const m = ownOf();
    if (!m || S.freezing || page.opening) return;
    clearTimeout(saving); saving = undefined;
    page.mine.forget(m.id);
    becomes(undefined);
    inField = ""; // the text goes with it, also where the cursor is in it
    await page.change(page.choice, true);
  }

  /** Into the view, from another one: from a core, with the program that it runs. @param {import("./state.js").Level} from */
  function enterProgram(from) { if (from === "core" && S.view && page.markKernel) S.program = page.markKernel; }
  /** From the code panel: the same program, at the same instruction. @param {string} kernel @param {number} row */
  function openProgram(kernel, row) {
    page.go("program");
    S.program = kernel;
    page.draw();
    // what one was reading may have been changed since then
    const { lines } = checked(kernel, textNow(kernel)), same = textNow(kernel) === runs(kernel);
    if (same && lines[row]) editor.goTo(lines[row]);
    /** @type {HTMLElement} */ ($("program").querySelector(".field")).focus({ preventScroll: true });
    page.entry();
  }

  /** @param {NonNullable<import("../frozen.js").Frozen["failure"]>} f */
  function failureText(f) {
    // the instruction, and its line in the text that runs, as the Program view shows it (U77)
    const kernel = f.kernel, code = programs[kernel]?.code[f.pc]?.replace(/\s*;.*/, "").replace(/\s+/g, " ") ?? "", line = checked(kernel, runs(kernel)).lines[f.pc] ?? 0;
    return t(/** @type {Record<string, string>} */ ({ "illegal-instruction": "failure.instruction", "address-out-of-range": "failure.address", "pc-out-of-program": "failure.end", "cycle-limit": "failure.cycles" })[f.code], { kernel, code, n: f.pc, line, thread: f.thread, address: f.address, cycles: f.cycle });
  }

  /** What is wrong, in words. @param {import("../source.js").Message} m @param {string} kernel */
  function told(m, kernel) {
    const args = argsOf(kernel), { code, text } = m;
    switch (code) {
      case "operand-count": return t("mistake.operands", { syntax: writtenAs(text.split(/\s/)[0]) ?? "" });
      case "bad-argument": return t("mistake.argument", { text, list: listed([...args].map((a) => `c[${a}]`)) });
      case "unknown-argument": return t("mistake.newArgument", { text, list: listed([...args]) });
      case "missing-argument": return t("mistake.noArgument", { text });
      case "unknown-special": return t("mistake.special", { text, list: listed(SPECIAL.map((s) => `%${s}`)) });
      case "too-many-arguments": return t("mistake.newArgument", { text, list: listed([...args]) });
      default: return t(/** @type {Record<string, string>} */ ({
        "bad-line": "mistake.line", "unknown-instruction": "mistake.instruction", "bad-register": "mistake.register", "bad-number": "mistake.number", "needs-integer": "mistake.whole",
        "out-of-range": "mistake.range", "bad-address": "mistake.address", "unknown-label": "mistake.label", "duplicate-name": "mistake.twice", "too-long": "mistake.long", empty: "mistake.empty",
        "writes-r0": "mistake.zero", "unset-register": "mistake.unset",
      })[code], { text });
    }
  }

  let barKey = "", aidHtml = "";
  /** Everything in the view that isn't as it should be. It is called for every picture, so it writes only what changes. */
  function drawEditor() {
    const on = S.level === "program", width = $("stage").clientWidth, wide = width >= 760, brief = page.lowStage() || width < 620, writing = on && editor.writing;
    document.body.classList.toggle("inprogram", on);
    document.body.classList.toggle("hasfoot", on && !wide);
    document.body.classList.toggle("writing", writing && TOUCH.matches && page.lowStage());
    for (const id of ["program", "aid", "edits", "run"]) $(id).hidden = !on;
    // where there is one kernel, there is nothing to choose: another program is chosen at the top (U81)
    $("which").hidden = !on || kernelsNow().length < 2;
    $("rename").hidden = !on || wide || !ownOf() || !!ownOf()?.lesson;
    if (!on) return;
    const kernels = kernelsNow(), kernel = shown(), text = textNow(kernel), p = checked(kernel, text), same = text === runs(kernel);
    if (inField !== fieldOf(kernel) || (editor.text !== text && !writing)) {
      const was = inField, box = /** @type {HTMLElement} */ (editor.area.closest(".field"));
      if (was && was !== fieldOf(kernel)) places.set(was, { line: editor.line, top: box.scrollTop });
      // first, since going to a line draws again
      inField = fieldOf(kernel);
      editor.set(text);
      const at = was === inField ? undefined : places.get(inField);
      if (at) { editor.goTo(at.line); box.scrollTop = at.top; }
    }

    // where the GPU stopped, as long as the text is what runs
    const v = S.view;
    const stopped = v?.failure && same && v.failure.kernel === kernel ? v.failure : null;
    editor.mark({
      failed: stopped && stopped.pc >= 0 ? p.lines[stopped.pc] ?? 0 : 0,
      marks: [...p.errors.map((m) => ({ line: m.line, text: m.text, bad: true })), ...p.warnings.map((m) => ({ line: m.line, text: m.text, bad: false }))],
    });

    compare();
    // the bar
    const no = hindrance(), busy = S.freezing || page.opening || page.player.locked, changed = text !== original(kernel);
    const key = JSON.stringify([locale(), kernels, kernel, page.lowStage(), no, busy, changed, same, on, brief]);
    if (key !== barKey) {
      barKey = key;
      // a guess comes before the run, and before any change
      editor.area.readOnly = page.player.locked;
      $("paste").toggleAttribute("disabled", page.player.locked);
      which.fill(t("edit.which"), kernels.map((k) => ({ value: k, label: brief ? k : `${page.stageName(k)} · ${k}` })), kernel);
      $("run").toggleAttribute("disabled", !!no || busy);
      $("run").title = no?.why ?? t("edit.runTip");
      $("original").toggleAttribute("disabled", !changed || busy);
    }

    drawAid(p, kernel, stopped, wide, no?.kernel);
  }

  /** A frozen picture has numbers of its own: how long the originals take for the same one. */
  async function compare() {
    const r = S.shown;
    if (!page.opened.changed || S.freezing || !S.view || !r || r.failure || page.took.frame === r.frame) return;
    const mine = page.took = { frame: r.frame, is: r.cycles, was: 0 }, now = await page.measure(page.choice, page.from(page.opened.base + r.frame).p);
    mine.was = now?.cycles ?? 0;
    if (page.took === mine) drawEditor();
  }

  /** The panel: the picture that the programs draw, and what is wrong, or else what the instruction at the cursor does. @param {Checked} p @param {string} kernel @param {import("../frozen.js").Frozen["failure"]} stopped @param {boolean} wide @param {string | undefined} elsewhere */
  function drawAid(p, kernel, stopped, wide, elsewhere) {
    const lost = !!unkept && unkept === page.choice.mine, box = $("aid"), line = editor.line, row = editor.text.split("\n")[line - 1] ?? "";
    /** @param {import("../source.js").Message} m @param {boolean} bad */
    const one = (m, bad) => `<button class="${bad ? "bad" : ""}" data-line="${m.line}" data-text="${esc(m.text)}"><b>${m.line}</b><span>${esc(told(m, kernel))}</span></button>`;
    const all = [...p.errors.map((m) => ({ m, bad: true })), ...p.warnings.map((m) => ({ m, bad: false }))];
    // a narrow view has room for one: that of the cursor's line, or the first
    const some = wide ? all.slice(0, 12) : all.filter((x) => x.m.line === line).concat(all).slice(0, 1);
    const help = helpOf(nameIn(row));
    // which instructions of the machine the line stands for; with mistakes there are none yet
    const made = p.errors.length ? [] : Array.from(p.lines.keys()).filter((pc) => p.lines[pc] === line), [from] = made, to = made[made.length - 1];
    const where = made.length > 1 ? t("edit.lineMany", { line, from, to }) : made.length ? t("edit.lineOne", { line, n: from }) : t("edit.line", { line });
    const says = [
      (notice || lost) && `<p class="notice">${esc(notice || t("edit.notKept"))}</p>`,
      stopped && `<p class="notice bad">${esc(failureText(stopped))}</p>`,
      p.errors.length && wide ? `<h3>${tn("edit.mistakes", p.errors.length)}</h3>` : "",
      some.map(({ m, bad }) => one(m, bad)).join(""),
      elsewhere && `<button class="bad" data-kernel="${elsewhere}"><b></b><span>${esc(t("edit.elsewhere", { kernel: elsewhere }))}</span></button>`,
      help && (wide || !(notice || lost || stopped || some.length)) ? `<p class="where">${esc(where)}</p><h3 class="syntax">${esc(help.syntax)}</h3>${help.sum ? `<p class="sum">${esc(help.sum)}</p>` : ""}<p>${esc(help.says)}</p>` : "",
    ].filter(Boolean).join("") || `<p>${t("edit.hint")}</p>`;
    const m = mineOf(), name = nameOf(page.choice), its = `<div class="whose"><h3>${esc(name)}</h3>${m && !m.zip && !m.lesson ? `<button class="quiet" data-do="rename" title="${t("mine.rename")}" aria-label="${t("mine.rename")}">${icon("edit")}</button><button class="quiet" data-do="remove" title="${t("mine.delete")}" aria-label="${t("mine.delete")}">${icon("delete")}</button>` : ""}<p>${esc(whoseOf(page.choice))}</p>${m?.zip ? `<button class="keep" data-do="keep">${t("mine.keep")}</button>` : ""}</div>`;
    const took = page.opened.changed && page.took.is ? `<table><caption>${t("edit.cycles")}</caption><tr><th scope="row">${m?.lesson ? t("edit.yours") : esc(name)}</th><td>${num(page.took.is)}</td></tr><tr><th scope="row">${builtIn(page.choice)}</th><td>${page.took.was ? num(page.took.was) : "…"}</td></tr></table>` : "";
    const html = `<div class="draws">${its}<canvas role="img" aria-label="${t("edit.draws")}"></canvas>${took}</div><div class="says">${says}</div><footer><button class="quiet" data-all>${t("refs.isa", { n: INSTRUCTIONS.length })}</button></footer>`;
    if (html !== aidHtml) {
      const had = box.contains(document.activeElement);
      box.innerHTML = aidHtml = html;
      if (had) /** @type {HTMLElement | null} */ (box.querySelector("button"))?.focus({ preventScroll: true });
    }
    const c = /** @type {HTMLCanvasElement} */ (box.querySelector("canvas")), s = wide ? surface(c) : null;
    if (!s) return;
    const size = widthIn(s.w - 6, s.h - 6, page.params);
    paintPicture(s.g, (s.w - size) / 2, (s.h - (size * H) / W) / 2, size, page.picture(), v0());
  }
  const v0 = () => (S.view && !S.pick ? { pixel: S.pixel } : {});

  /** For screen readers, once one stops typing. */
  const editorSays = () => { const { errors } = checked(shown(), textNow(shown())); return notice || (errors.length ? `${tn("edit.mistakes", errors.length)}. ${t("edit.line", { line: errors[0].line })}: ${told(errors[0], shown())}` : ""); };

  $("aid").addEventListener("click", (e) => {
    const b = /** @type {HTMLElement} */ (e.target).closest("button");
    if (!b) return;
    const m = ownOf();
    if (b.dataset.do === "keep") keepGuest();
    else if (b.dataset.do) { if (m) (b.dataset.do === "rename" ? page.rename : page.remove)(m); }
    else if (b.dataset.kernel) { showProgram(b.dataset.kernel); page.draw(); const m = checked(shown(), textNow(shown())).errors[0]; if (m) editor.goTo(m.line, spotOf(editor.text.split("\n")[m.line - 1] ?? "", m.text), !TOUCH.matches); }
    else if (b.dataset.line) { const n = Number(b.dataset.line); editor.goTo(n, spotOf(editor.text.split("\n")[n - 1] ?? "", b.dataset.text ?? ""), !TOUCH.matches); }
    else { S.tab = "refs"; page.drawDock(); page.draw(); /** @type {HTMLElement | null} */ (document.querySelector("#sheet [data-part='refs.instructions'] h2"))?.scrollIntoView({ block: "start" }); }
  });

  // ---- the bar's buttons. A press on them leaves the focus in the text, or a phone's keyboard would go, and the button with it
  for (const id of ["edits", "run"]) $(id).addEventListener("pointerdown", (e) => { if (editor.writing) e.preventDefault(); });
  $("rename").onclick = () => { const m = ownOf(); if (m) page.rename(m); };
  $("run").onclick = () => { run(); };
  $("copy").onclick = async () => {
    // from here it can go into any other editor
    try { await navigator.clipboard.writeText(editor.text); } catch { notice = t("edit.noCopy"); editor.area.focus({ preventScroll: true }); editor.area.select(); page.draw(); return; }
    const b = $("copy");
    b.classList.add("done"); $("viewSays").textContent = t("edit.copied");
    /** @type {HTMLElement} */ (b.querySelector(".txt")).textContent = t("edit.copied"); b.title = t("edit.copied");
    setTimeout(() => { b.classList.remove("done"); /** @type {HTMLElement} */ (b.querySelector(".txt")).textContent = t("edit.copy"); b.title = t("edit.copyTip"); }, 1500);
  };
  $("paste").onclick = async () => {
    let text = "";
    // not every browser lets a page read the clipboard, and the reader may say no
    try { text = await navigator.clipboard.readText(); } catch { notice = t("edit.noPaste"); page.draw(); return; }
    if (!text.trim() || text.length > LONGEST) { notice = t(text.trim() ? "edit.tooLong" : "edit.nothing"); page.draw(); return; }
    editor.replace(tidy(text), TOUCH.matches && !editor.writing);
  };
  $("original").onclick = async () => {
    editor.replace(original(shown()), TOUCH.matches && !editor.writing);
    // the picture is the original's again at once, unless something else is wrong
    await run();
  };
  editor.area.addEventListener("focus", () => page.draw());
  editor.area.addEventListener("blur", () => page.draw());
  editor.area.maxLength = LONGEST;
  // while one writes on a phone, the page is as high as its keyboard leaves it
  const room = () => document.documentElement.style.setProperty("--seen", `${Math.round(window.visualViewport?.height ?? innerHeight)}px`);
  window.visualViewport?.addEventListener("resize", room);
  room();
  // an iPhone zooms in on a field whose letters are small, unless it is told not to; one can still zoom with two fingers there
  if (CSS.supports("-webkit-touch-callout", "none")) document.querySelector("meta[name=viewport]")?.setAttribute("content", "width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover");

  /** Is the text that is shown another than the original, and another than what runs? */
  const textState = () => { const k = shown(), text = textNow(k); return { changed: text !== original(k), waiting: text !== runs(k) }; };

  return { textState, useOwn, limitOf, hasOwn, enterProgram, openProgram, drawEditor, editorSays, failureText, keepMine, keepGuest, teach, rewrite, inLesson, guestOf, carried, nameOf, whoseOf, renamed, removed };
}
