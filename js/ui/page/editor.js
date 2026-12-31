// The Program view (U76): which program it shows, what the learner has made of each, and running it.
//
// `programs` holds what runs: the kernels as they are in the files, or, where the learner has changed
// and run one, theirs. Lessons, and links to a moment, always use the originals; what the learner
// wrote stays where it is. The text in the view may be further than what runs, until Run is pressed.
import { INSTRUCTIONS, SPECIAL } from "../../gpu/isa.js";
import { listed, locale, num, t, tn } from "../../l10n/l10n.js";
import { RUNS, searchOf } from "../../run/gpu.js";
import { createSelect } from "../dropdown.js";
import { createEditor } from "../editor.js";
import { helpOf } from "../help.js";
import { surface } from "../paint.js";
import { LONGEST, check, nameIn, readOwn, spotOf, textOf, tidy, writtenAs } from "../source.js";
import { paintPicture, widthIn } from "../views.js";
import { $, TICK, icon } from "./dom.js";
import { STORE, keyOf } from "./state.js";

/** @typedef {import("./state.js").Page} Page */
/** @typedef {import("../source.js").Checked} Checked */

/** A changed program may take so many times the cycles that the original takes. Then the GPU stops it: it may never end. */
const PATIENCE = 50;
/** A phone or a tablet: the focus in a text opens its keyboard. */
const TOUCH = matchMedia("(pointer: coarse)");

/** @param {string} s */
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * @param {Page} page
 * @returns {Pick<Page, "textState" | "useOwn" | "limitOf" | "hasOwn" | "enterProgram" | "openProgram" | "drawEditor" | "editorSays" | "failureText">}
 */
export function editorPart(page) {
  const { S, programs, originals, sources, H, W } = page;

  // ---- what the learner has made of the kernels
  /** @type {ReturnType<typeof setTimeout> | undefined} */ let saving;
  let own = /** @type {Record<string, import("../source.js").Own>} */ ({});
  try { own = readOwn(localStorage.getItem(STORE + "programs"), Object.keys(originals)); } catch { /* none kept */ }
  function keep() { clearTimeout(saving); saving = undefined; try { if (Object.keys(own).length) localStorage.setItem(STORE + "programs", JSON.stringify(own)); else localStorage.removeItem(STORE + "programs"); } catch { /* not kept */ } }

  /** The originals as texts, in the language of the page. */
  const texts = { of: "", all: /** @type {Record<string, string>} */ ({}) };
  /** @param {string} kernel */
  function original(kernel) {
    if (texts.of !== locale()) { texts.of = locale(); texts.all = {}; }
    return (texts.all[kernel] ??= textOf(sources[kernel], (n) => t(`plain.${kernel}.${n}`)));
  }
  /** The text of a kernel as it stands. @param {string} kernel */
  const textNow = (kernel) => own[kernel]?.text ?? original(kernel);
  /** @type {Map<string, {text: string, checked: Checked}>} */ const known = new Map();
  /** @param {string} kernel @param {string} text @returns {Checked} */
  function checked(kernel, text) {
    const k = known.get(kernel);
    if (k?.text === text) return k.checked;
    const now = check(text, kernel, originals[kernel].args);
    known.set(kernel, { text, checked: now });
    return now;
  }
  /** The text of each kernel that runs now, where it isn't the original. @type {Record<string, string>} */ let running = {};

  /** @param {import("../../run/gpu.js").Choice} c */
  const kernelsOf = (c) => RUNS[c.runs ?? "cube"].workload.kernels;
  /** Has the learner changed, and run, a program of what is chosen? @param {import("../../run/gpu.js").Choice} c */
  const hasOwn = (c) => kernelsOf(c).some((k) => own[k]?.ran !== undefined);
  /**
   * Puts in `programs` what is to run next: the learner's programs or the originals. True if one isn't the original.
   * @param {import("../../run/gpu.js").Choice} c @param {boolean} mine
   */
  function useOwn(c, mine) {
    running = {};
    for (const k of Object.keys(originals)) {
      programs[k] = originals[k];
      const ran = mine ? own[k]?.ran : undefined;
      if (ran === undefined) continue;
      const p = check(ran, k, originals[k].args);
      if (p.errors.length) continue; // kept by a version that took it
      programs[k] = p; running[k] = ran;
    }
    return kernelsOf(c).some((k) => k in running);
  }

  /** How long the originals take, for the same picture on the same GPU. */ let measured = { key: "", cycles: 0 };
  /** The cycles after which a changed program is stopped. @param {import("../../run/gpu.js").Choice} c @param {object} p */
  async function limitOf(c, p) {
    const key = searchOf("", c) + keyOf(c, p);
    if (measured.key !== key) { const r = await page.measure(c, p); measured = { key, cycles: r?.cycles ?? 0 }; }
    return { was: measured.cycles, limit: measured.cycles ? measured.cycles * PATIENCE : undefined };
  }

  // ---- the view
  /** The kernels of what runs, in the order in which they run. */
  const kernelsNow = () => page.workload.kernels ?? [];
  /** The kernel that is shown: the one chosen last, or that of the picture. */
  const shown = () => { const all = kernelsNow(); return all.includes(S.program) ? S.program : all[all.length - 1]; };
  /** The kernel whose text is in the field. */ let inField = "";
  /** Said in the panel until the learner goes on, after something didn't work. */ let notice = "";
  /** Where one was in each program. @type {Map<string, {line: number, top: number}>} */ const places = new Map();

  const editor = createEditor(/** @type {HTMLElement} */ ($("program").querySelector(".field")), {
    changed() {
      const kernel = shown(), text = editor.text;
      if (text === original(kernel) && own[kernel]?.ran === undefined) delete own[kernel];
      else own[kernel] = { ...own[kernel], text };
      notice = "";
      clearTimeout(saving); saving = setTimeout(keep, 400);
      page.drawControls();
      drawEditor();
    },
    moved: () => drawEditor(),
    run: () => run(),
  });
  // only what waits to be kept: another tab may have kept something since
  addEventListener("pagehide", () => { if (saving) keep(); });

  const which = createSelect($("which"), $("whiches"), { tick: TICK, arrow: icon("keyboard_arrow_down") }, (kernel) => { showProgram(kernel); page.draw(); });
  /** @param {string} kernel */
  function showProgram(kernel) {
    if (kernel !== shown()) notice = "";
    S.program = kernel;
  }

  /** What stands in the way of running the text as it is: null if nothing does. @returns {{why: string, kernel?: string} | null} */
  function hindrance() {
    const kernels = kernelsNow(), wrong = kernels.find((k) => k !== shown() && checked(k, textNow(k)).errors.length);
    if (checked(shown(), textNow(shown())).errors.length) return { why: t("edit.fix") };
    if (wrong) return { why: t("edit.elsewhere", { kernel: wrong }), kernel: wrong };
    if (kernels.every((k) => textNow(k) === (running[k] ?? original(k)))) return { why: t("edit.same") };
    return null;
  }

  /** The GPU runs the programs as they stand, all of them. */
  async function run() {
    if (hindrance() || S.freezing || page.opening || page.player.step) return;
    for (const k of kernelsNow()) {
      if (own[k] && own[k].text !== original(k)) own[k] = { text: own[k].text, ran: own[k].text };
      else delete own[k];
    }
    keep();
    // on a phone, the keyboard makes room for the picture
    if (TOUCH.matches) editor.area.blur();
    page.opened.original = false;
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
    const { lines } = checked(kernel, textNow(kernel)), same = textNow(kernel) === (running[kernel] ?? original(kernel));
    if (same && lines[row]) editor.goTo(lines[row]);
    /** @type {HTMLElement} */ ($("program").querySelector(".field")).focus({ preventScroll: true });
    page.entry();
  }

  /** @param {NonNullable<import("../frozen.js").Frozen["failure"]>} f */
  function failureText(f) {
    const kernel = f.kernel, code = programs[kernel]?.code[f.pc]?.replace(/\s*;.*/, "").replace(/\s+/g, " ") ?? "";
    return t(/** @type {Record<string, string>} */ ({ "illegal-instruction": "failure.instruction", "address-out-of-range": "failure.address", "pc-out-of-program": "failure.end", "cycle-limit": "failure.cycles" })[f.code], { kernel, code, line: f.pc, thread: f.thread, address: f.address, cycles: f.cycle });
  }

  /** What is wrong, in words. @param {import("../source.js").Message} m @param {string} kernel */
  function told(m, kernel) {
    const { args } = originals[kernel], { code, text } = m;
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
    for (const id of ["program", "aid", "which", "edits", "run"]) $(id).hidden = !on;
    if (!on) return;
    const kernels = kernelsNow(), kernel = shown(), text = textNow(kernel), p = checked(kernel, text), same = text === (running[kernel] ?? original(kernel));
    if (inField !== kernel || (editor.text !== text && !writing)) {
      const was = inField, box = /** @type {HTMLElement} */ (editor.area.closest(".field"));
      if (was && was !== kernel) places.set(was, { line: editor.line, top: box.scrollTop });
      // first, since going to a line draws again
      inField = kernel;
      editor.set(text);
      const at = was === kernel ? undefined : places.get(kernel);
      if (at) { editor.mark({ numbers: numbersOf(p), marks: [], now: 0, failed: 0 }); editor.goTo(at.line); box.scrollTop = at.top; }
    }

    // where the selected thread is, and where the GPU stopped, as long as the text is what runs
    const v = S.view, th = page.selected(), at = v && Math.min(S.cycle, v.end - 1), row = v && same && th && at !== null && v.launches[th.launch]?.kernel === kernel && v.isIn(th, at) ? v.lastPc(th.core * page.config.warps + th.warp, at) : -1;
    const stopped = v?.failure && same && v.failure.kernel === kernel ? v.failure : null;
    editor.mark({
      numbers: numbersOf(p), now: row >= 0 ? p.lines[row] ?? 0 : 0, failed: stopped && stopped.pc >= 0 ? p.lines[stopped.pc] ?? 0 : 0,
      marks: [...p.errors.map((m) => ({ line: m.line, text: m.text, bad: true })), ...p.warnings.map((m) => ({ line: m.line, text: m.text, bad: false }))],
    });

    compare();
    // the bar
    const no = hindrance(), busy = S.freezing || page.opening, changed = text !== original(kernel);
    const key = JSON.stringify([locale(), kernels, kernel, page.lowStage(), no, busy, changed, same, on, brief]);
    if (key !== barKey) {
      barKey = key;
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

  /** Each line's number: that of its first instruction. @param {Checked} p */
  function numbersOf(p) {
    /** @type {Map<number, number>} */ const out = new Map();
    p.lines.forEach((l, pc) => { if (!out.has(l)) out.set(l, pc); });
    return out;
  }

  /** The panel: the picture that the programs draw, and what is wrong, or else what the instruction at the cursor does. @param {Checked} p @param {string} kernel @param {import("../frozen.js").Frozen["failure"]} stopped @param {boolean} wide @param {string | undefined} elsewhere */
  function drawAid(p, kernel, stopped, wide, elsewhere) {
    const box = $("aid"), numbers = numbersOf(p), line = editor.line, row = editor.text.split("\n")[line - 1] ?? "";
    /** @param {import("../source.js").Message} m @param {boolean} bad */
    const one = (m, bad) => `<button class="${bad ? "bad" : ""}" data-line="${m.line}" data-text="${esc(m.text)}"><b>${numbers.has(m.line) ? num(numbers.get(m.line) ?? 0) : ""}</b><span>${esc(told(m, kernel))}</span></button>`;
    const all = [...p.errors.map((m) => ({ m, bad: true })), ...p.warnings.map((m) => ({ m, bad: false }))];
    // a narrow view has room for one: that of the cursor's line, or the first
    const some = wide ? all.slice(0, 12) : all.filter((x) => x.m.line === line).concat(all).slice(0, 1);
    const help = helpOf(nameIn(row));
    const says = [
      notice && `<p class="notice">${esc(notice)}</p>`,
      stopped && `<p class="notice bad">${esc(failureText(stopped))}</p>`,
      p.errors.length && wide ? `<h3>${tn("edit.mistakes", p.errors.length)}</h3>` : "",
      some.map(({ m, bad }) => one(m, bad)).join(""),
      elsewhere && `<button class="bad" data-kernel="${elsewhere}"><b></b><span>${esc(t("edit.elsewhere", { kernel: elsewhere }))}</span></button>`,
      help && (wide || !(notice || stopped || some.length)) ? `<h3 class="syntax">${esc(help.syntax)}</h3>${help.sum ? `<p class="sum">${esc(help.sum)}</p>` : ""}<p>${esc(help.says)}</p>` : "",
    ].filter(Boolean).join("") || `<p>${t("edit.hint")}</p>`;
    const took = page.opened.changed && page.took.is ? `<table><caption>${t("edit.cycles")}</caption><tr><th scope="row">${t("edit.yours")}</th><td>${num(page.took.is)}</td></tr><tr><th scope="row">${t("edit.originals")}</th><td>${page.took.was ? num(page.took.was) : "…"}</td></tr></table>` : "";
    const html = `<div class="draws"><h3>${t("edit.draws")}</h3><canvas role="img" aria-label="${t("edit.draws")}"></canvas>${took}</div><div class="says">${says}</div><footer><button class="quiet" data-all>${t("refs.isa", { n: INSTRUCTIONS.length })}</button></footer>`;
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
  const editorSays = () => { const { errors } = checked(shown(), textNow(shown())); return notice || (errors.length ? `${tn("edit.mistakes", errors.length)}. ${told(errors[0], shown())}` : ""); };

  $("aid").addEventListener("click", (e) => {
    const b = /** @type {HTMLElement} */ (e.target).closest("button");
    if (!b) return;
    if (b.dataset.kernel) { showProgram(b.dataset.kernel); page.draw(); const m = checked(shown(), textNow(shown())).errors[0]; if (m) editor.goTo(m.line, spotOf(editor.text.split("\n")[m.line - 1] ?? "", m.text), !TOUCH.matches); }
    else if (b.dataset.line) { const n = Number(b.dataset.line); editor.goTo(n, spotOf(editor.text.split("\n")[n - 1] ?? "", b.dataset.text ?? ""), !TOUCH.matches); }
    else { S.tab = "refs"; page.drawDock(); page.draw(); /** @type {HTMLElement | null} */ (document.querySelector("#sheet [data-part='refs.instructions'] h2"))?.scrollIntoView({ block: "start" }); }
  });

  // ---- the bar's buttons. A press on them leaves the focus in the text, or a phone's keyboard would go, and the button with it
  for (const id of ["edits", "run"]) $(id).addEventListener("pointerdown", (e) => { if (editor.writing) e.preventDefault(); });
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
  const textState = () => { const k = shown(), text = textNow(k); return { changed: text !== original(k), waiting: text !== (running[k] ?? original(k)) }; };

  return { textState, useOwn, limitOf, hasOwn, enterProgram, openProgram, drawEditor, editorSays, failureText };
}
