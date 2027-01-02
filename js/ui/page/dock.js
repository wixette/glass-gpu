// The dock: Get started, the list of lessons or the card of a step, and References.
import { floatOf } from "../../gpu/bits.js";
import { dec, num, t, tn } from "../../l10n/l10n.js";
import { BUDGET, RUNS, costOf, costsOf } from "../../run/gpu.js";
import { GOALS, LESSONS } from "../../teach/lessons.js";
import { POINTS, WEIGHTS } from "../../workloads/mlp.js";
import { esc } from "../ink.js";
import { PARTS, cardOf, listOf, wayIn } from "../lessons.js";
import { refsOf } from "../refs.js";
import { paintSample } from "../views.js";
import { $, TICK, arrows, icon } from "./dom.js";
import { LOW } from "./state.js";

/** @typedef {import("./state.js").Page} Page */

/**
 * @param {Page} page
 * @returns {Pick<Page, "drawCard" | "settle" | "drawDock" | "drawTools">}
 */
export function dockPart(page) {
  const { W, H, S, PIXELS } = page;

  const CARD = { replay: icon("replay"), close: icon("close"), back: icon("chevron_left"), on: icon("chevron_right") };
  /** What a word means, with the numbers of the GPU that runs. @param {string} w */
  const meaning = (w) => t(`word.${w}.text`, { lanes: page.config.lanes, width: W, height: H });
  function drawDock() {
    const sheet = $("sheet");
    if (S.tab === "start") {
      // the page says the same whatever runs; what a built-in program does is its own to say (U56), and what the
      // reader's own does, the page can't know (U80)
      const own = !!page.choice.mine, what = own ? t("program.yours.text") : t(`program.${page.choice.runs ?? "cube"}.text`);
      sheet.innerHTML = `<div class="halves"><div><h2>${t("start.title")}</h2><p>${t("start.text", { pixels: PIXELS })}</p>${wayIn(LESSONS, page.player)}</div><div><h3>${t("start.try")}</h3><ol class="steps"><li>${tn("start.step1", page.config.cores)}</li><li>${t("start.step2")}</li><li>${t("start.step3")}</li><li>${t("start.step4")}</li></ol><h3>${t("start.now")}</h3><p><b>${esc(page.nameOf(page.choice))}</b><br>${own ? `${esc(page.whoseOf(page.choice))}<br>` : ""}${what}</p><p>${page.mine.get(page.choice.mine)?.zip ? `<button data-do="keep">${t("mine.keep")}</button> ` : ""}<button data-do="choose" aria-haspopup="dialog" ${page.player.step ? `disabled title="${t("lesson.gpuFixed")}"` : ""}>${t("start.choose")}</button></p></div></div>`;
    } else if (S.tab === "lessons") {
      page.cardHtml = "";
      if (page.player.step) { drawCard(); return; }
      sheet.innerHTML = listOf(LESSONS, page.player, TICK);
    } else {
      sheet.innerHTML = refsOf({ config: page.config, meaning, width: W, height: H, network: { points: POINTS, weights: WEIGHTS, steps: RUNS.mlp.workload.defaults.steps }, out: icon("open_in_new"), open: icon("chevron_right") });
      arrows(/** @type {HTMLElement} */ (sheet.querySelector(".jump")), "button");
      for (const c of sheet.querySelectorAll("canvas")) paintSample(/** @type {HTMLCanvasElement} */ (c), /** @type {HTMLElement} */ (c).dataset.s ?? "");
    }
    sheet.scrollTop = 0;
  }

  function drawCard() {
    if (!page.player.ready) return;
    const sheet = $("sheet"), html = cardOf(LESSONS, page.player, TICK, CARD, { word: S.word, meaning, goals: GOALS, running: page.waits() });
    if (html !== page.cardHtml) {
      const first = !page.cardHtml, only = page.cardHtml.replace(/<p class="meaning">.*?<\/p>/, "").replace(/aria-expanded="\w+"/g, "") === html.replace(/<p class="meaning">.*?<\/p>/, "").replace(/aria-expanded="\w+"/g, "");
      const had = /** @type {HTMLElement | null} */ (document.activeElement), act = had && sheet.contains(had) ? `[data-do="${had.dataset.do ?? ""}"]${had.dataset.n && had.dataset.do === "step" ? `[data-n="${had.dataset.n}"]` : ""}${had.dataset.word ? `[data-word="${had.dataset.word}"]` : ""}` : null;
      write(sheet, page.cardHtml = html);
      if (!first) sheet.querySelector(only ? ".meaning" : ".turn")?.scrollIntoView({ block: "nearest" });
      if (!first) settle(sheet.scrollTop > 4);
      // the button that had the focus may be gone: then the next thing to press takes it
      if (act !== null && !had?.isConnected) /** @type {HTMLElement | null} */ (sheet.querySelector(`${act}:enabled`) ?? sheet.querySelector('[data-do="next"].go:enabled') ?? sheet.querySelector(".turn button:not(.word)") ?? sheet.querySelector("h2"))?.focus({ preventScroll: true });
    }
    drawTools();
  }

  /**
   * Where a dock is too low for the whole card, the lesson's own row is above, out of sight: whole,
   * never half of it (U38). The tab says which lesson it is.
   * @param {boolean} past  whether to scroll past it
   */
  function settle(past) {
    const sheet = $("sheet"), own = /** @type {HTMLElement | null} */ (sheet.querySelector(".lesson"));
    sheet.style.removeProperty("--room");
    if (!own) return;
    const row = own.offsetHeight + parseFloat(getComputedStyle(sheet).paddingTop);
    const rest = sheet.scrollHeight - sheet.clientHeight;
    // it goes only where it has to: not where all fits, but on a phone, where the card may grow at any moment
    if (!past || (rest <= 0 && sheet.clientHeight >= LOW)) { if (sheet.scrollTop < row) sheet.scrollTop = 0; return; }
    if (sheet.scrollTop >= row) return;
    // a short card has nothing to scroll: it gets just the room that it needs, and what is free above the steps' row
    const more = Math.ceil(row - rest), free = parseFloat(getComputedStyle(/** @type {Element} */ (sheet.querySelector(".bar"))).marginTop);
    if (more > 0) sheet.style.setProperty("--room", `${more + free}px`);
    sheet.scrollTop = row;
  }

  /**
   * Writes the card. What the learner is turning stays the very same element, or a slider would
   * be lost in the middle of a drag.
   * @param {HTMLElement} sheet @param {string} html
   */
  function write(sheet, html) {
    const tools = /** @type {HTMLElement | null} */ (sheet.querySelector(".tools")), made = document.createElement("template");
    made.innerHTML = html;
    if (!tools || /** @type {HTMLElement | null} */ (made.content.querySelector(".tools"))?.dataset.for !== tools.dataset.for) { sheet.replaceChildren(made.content); return; }
    /** @param {Element} old @param {Element | DocumentFragment} now */
    const each = (old, now) => {
      const next = [...now.children];
      [...old.children].forEach((x, i) => { if (x === tools) return; if (x.contains(tools)) each(x, next[i]); else if (!x.isEqualNode(next[i])) x.replaceWith(next[i]); });
    };
    each(sheet, made.content);
  }

  /** The numbers of what the learner turns. */
  function drawTools() {
    const box = /** @type {HTMLElement | null} */ ($("sheet").querySelector(".tools"));
    if (!box) return;
    const out = (/** @type {string} */ name, /** @type {string} */ s) => { const e = box.querySelector(`[data-out="${name}"]`); if (e && e.textContent !== s) e.textContent = s; };
    if (box.dataset.for === "neuron") {
      const hand = S.hand ?? /** @type {any} */ (page.params).hand, now = S.learned;
      box.querySelectorAll("input").forEach((e, i) => { if (Number(e.value) !== hand[i]) e.value = String(hand[i]); e.style.setProperty("--at", String((hand[i] - Number(e.min)) / (Number(e.max) - Number(e.min)))); out(`knob${i}`, dec(hand[i], 1)); });
      out("score", now ? t("neuron.of", { n: now.right, all: now.all }) : "");
      return;
    }
    if (box.dataset.for === "walk") {
      const said = S.view?.held.get("answers"), x = S.pixel % W, y = Math.floor(S.pixel / W);
      out("where", t("region.pixels.at", { y, x }));
      out("what", said ? t("region.answers.trail", { value: dec(floatOf(said.word(S.pixel, 0)), 2) }) : t("trail.thread", { n: S.view?.image?.thread(S.pixel)?.thread ?? S.pixel }));
      return;
    }
    const costs = costsOf(S.parts), spent = costOf(S.parts), run = /** @type {HTMLButtonElement} */ (box.querySelector("[data-do=build]")), { best } = page.player.entry;
    for (const { part, values } of PARTS) {
      out(part, num(S.parts[part])); out(`cost.${part}`, num(costs[part]));
      for (const b of /** @type {NodeListOf<HTMLButtonElement>} */ (box.querySelectorAll(`button[data-part=${part}]`))) b.setAttribute("aria-disabled", String(S.parts[part] === (b.dataset.do === "less" ? values[0] : values[values.length - 1])));
    }
    out("spending", t(spent > BUDGET ? "build.over" : "build.spent"));
    out("spent", t("build.of", { n: spent, all: BUDGET }));
    box.classList.toggle("over", spent > BUDGET);
    run.disabled = spent > BUDGET;
    run.title = spent > BUDGET ? t("build.tooMuch") : "";
    box.querySelectorAll("[data-goal]").forEach((e, i) => { const got = best !== undefined && best < GOALS[i]; e.classList.toggle("got", got); e.setAttribute("aria-label", t(got ? "build.reached" : "build.open", { n: GOALS[i] })); const s = /** @type {HTMLElement} */ (e.lastElementChild); if (s.textContent !== num(GOALS[i])) s.textContent = num(GOALS[i]); });
    out("best", best === undefined ? "" : t("build.best", { n: best }));
  }

  return { drawCard, settle, drawDock, drawTools };
}
