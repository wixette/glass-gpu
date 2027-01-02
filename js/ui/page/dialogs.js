// The dialogs: what runs and on which GPU (U14), Share, About, and a link that asks for something unknown.
import { PRESETS } from "../../gpu/config.js";
import { marked, num, t, tn, written } from "../../l10n/l10n.js";
import { SETTINGS, searchOf } from "../../run/gpu.js";
import { POINTS, WEIGHTS } from "../../workloads/mlp.js";
import { createSelect } from "../dropdown.js";
import { hashOf } from "../link.js";
import { $, TICK, icon } from "./dom.js";

/** @typedef {import("./state.js").Page} Page */

/**
 * @param {Page} page
 * @returns {Pick<Page, "setup" | "share" | "about" | "strange">}
 */
export function dialogsPart(page) {
  const { W, H, S, version } = page;

  /** A dialog's head: its title, and the way out. @param {string} id @param {string} title */
  const dialogHead = (id, title) => `<div class="dhead"><h2 id="${id}">${title}</h2><button class="quiet" type="button" data-close title="${t("dialog.close")}" aria-label="${t("dialog.close")}">${icon("close")}</button></div>`;
  // the cross, and a click beside a dialog, close it without doing anything
  for (const id of ["about", "shareDialog", "gpuDialog", "linkDialog"]) {
    const d = /** @type {HTMLDialogElement} */ ($(id));
    let outside = false;
    d.addEventListener("pointerdown", (e) => { const b = d.getBoundingClientRect(); outside = e.target === d && (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom); });
    d.addEventListener("click", (e) => { if ((outside && e.target === d) || /** @type {HTMLElement} */ (e.target).closest("[data-close]")) d.close(""); outside = false; });
  }

  // ---- what runs, and on which GPU (U14)
  function setup() {
    const d = /** @type {HTMLDialogElement} */ ($("gpuDialog"));
    const radio = (/** @type {string} */ name, /** @type {string} */ value, /** @type {string} */ title, /** @type {string} */ small, /** @type {boolean} */ on) =>
      `<label class="choice"><input type="radio" name="${name}" value="${value}" ${on ? "checked" : ""} ${on && name === "gpu" ? "autofocus" : ""}><span>${title}</span><span class="small">${small}</span></label>`;
    const gpus = /** @type {(keyof typeof PRESETS)[]} */ (Object.keys(PRESETS)).map((k) => { const c = PRESETS[k]; return radio("gpu", k, t(`gpu.${k}`), tn("setup.gpuText", c.warps, { cores: c.cores, lanes: c.lanes, channels: c.channels }), k === page.choice.preset); }).join("");
    const settings = SETTINGS.map((s) => `<div class="setting"><span>${t(`setting.${s.knob}`)}</span><button class="select" type="button" id="set-${s.knob}" aria-haspopup="listbox" aria-expanded="false" aria-controls="set-${s.knob}-list"></button><ul class="droplist" id="set-${s.knob}-list" role="listbox" popover="manual" aria-label="${t(`setting.${s.knob}`)}"></ul></div>`).join("");
    d.innerHTML = `<form method="dialog">${dialogHead("gpuTitle", t("setup.title"))}<fieldset><legend>${t("setup.runs")}</legend><div class="three">${radio("runs", "cube", t("program.cube.name"), t("program.cube.card", { width: W, height: H }), !page.choice.runs)}${radio("runs", "mlp", t("program.mlp.name"), t("program.mlp.card", { points: POINTS, weights: WEIGHTS }), page.choice.runs === "mlp")}${radio("runs", "own", t("program.own.name"), t("program.own.card"), page.choice.runs === "own")}</div></fieldset><fieldset><legend>${t("setup.gpu")}</legend>${gpus}</fieldset><fieldset><legend>${t("setup.settings")}</legend><div class="beside"><p class="small">${t("setup.settingsText")}</p><button type="button" id="resetGpu"></button></div><div class="settings">${settings}</div></fieldset><div class="buttons"><button value="cancel" formnovalidate>${t("setup.cancel")}</button><button class="go" value="done">${t("setup.done")}</button></div></form>`;
    const form = /** @type {HTMLFormElement} */ (d.querySelector("form"));
    const lists = SETTINGS.map((s) => ({ s, list: createSelect($(`set-${s.knob}`), $(`set-${s.knob}-list`), { tick: TICK, arrow: icon("keyboard_arrow_down") }, () => differs()) }));
    const presetNow = () => /** @type {keyof typeof PRESETS} */ (/** @type {HTMLInputElement} */ (form.querySelector("[name=gpu]:checked")).value);
    /** Back to the chosen GPU as it is (U68): there is something to do only where a setting differs. */
    const reset = /** @type {HTMLButtonElement} */ ($("resetGpu")), differs = () => { reset.disabled = lists.every(({ s, list }) => Number(list.value) === PRESETS[presetNow()][s.knob]); };
    /** The settings' lists, each with the chosen preset's own value marked. @param {boolean} keep  the values chosen so far */
    const fill = (keep) => {
      const preset = presetNow();
      for (const { s, list } of lists) {
        const own = PRESETS[preset][s.knob];
        const was = keep ? Number(list.value || (page.choice.changes[s.knob] ?? PRESETS[page.choice.preset][s.knob])) : own;
        const values = [...new Set([...s.values, own])].sort((a, b) => a - b);
        list.fill(t(`setting.${s.knob}`), values.map((v) => ({ value: String(v), label: v === own ? t("setup.asChosen", { n: v, gpu: t(`gpu.${preset}`) }) : num(v) })), String(was));
      }
      reset.textContent = t("setup.reset", { gpu: t(`gpu.${preset}`) });
      differs();
    };
    fill(true);
    // the button is off then, so the focus goes on to Run
    reset.onclick = () => { fill(false); /** @type {HTMLElement} */ (form.querySelector(".go")).focus({ preventScroll: true }); };
    form.addEventListener("change", (e) => { if (/** @type {HTMLInputElement} */ (e.target).name === "gpu") fill(false); });
    d.onclose = () => {
      if (d.returnValue !== "done") return;
      const preset = presetNow(), WHAT = { cube: {}, mlp: { runs: /** @type {const} */ ("mlp") }, own: { runs: /** @type {const} */ ("own"), example: page.ownExample() } };
      /** @type {import("../../run/gpu.js").Choice} */ const next = { ...WHAT[/** @type {keyof typeof WHAT} */ (/** @type {HTMLInputElement} */ (form.querySelector("[name=runs]:checked")).value)], preset, changes: {} };
      for (const { s, list } of lists) {
        const v = Number(list.value);
        if (v !== PRESETS[preset][s.knob]) next.changes[s.knob] = v;
      }
      // who chooses a picture of one's own came to write it (U78)
      const write = next.runs === "own" && page.choice.runs !== "own";
      if (page.runsOn(next)) return;
      S.tall = false; // to be seen
      // the dock is drawn anew: the button that opened the dialog from there is another one now (K6)
      page.change(next).then(() => { if (write) page.go("program"); if (document.activeElement === document.body) /** @type {HTMLElement} */ ($("sheet").querySelector("[data-do=choose]") ?? $("setup")).focus({ preventScroll: true }); });
    };
    d.returnValue = "";
    d.showModal();
  }

  /** Share, as in the 8800 simulator: what the link should open, the link, and a button that copies it. */
  function share() {
    const d = /** @type {HTMLDialogElement} */ ($("shareDialog")), site = location.origin + location.pathname, to = page.place(), runs = searchOf("", page.choice), setup = page.pageSetup(), hash = hashOf(to, setup), { lesson, step } = page.player;
    /** @type {{title: string, text: string, link: string}[]} */ const all = [];
    // a lesson brings its own GPU
    if (lesson && step) {
      all.push({ title: t("share.lesson", { title: t(`lesson.${lesson.number}`) }), text: t("share.lesson.text"), link: site + hashOf({ lesson: lesson.id }, setup) });
      all.push({ title: t("share.step", { title: `${lesson.steps.indexOf(step) + 1}. ${marked(t(`step.${lesson.id}.${step.id}.title`, written(page.player.facts)))}` }), text: t("share.step.text"), link: site + hash });
    }
    else {
      if (hash) all.push(to && "cycle" in to ? { title: t("share.moment"), text: t("share.moment.text", { cycle: S.cycle }), link: site + runs + hash } : { title: t("share.page"), text: t("share.page.text"), link: site + runs + hash });
      all.push({ title: t("share.runs"), text: t("share.runs.text", { what: $("setup").textContent?.trim() ?? "" }), link: site + runs });
    }
    const choices = all.map((o, i) => `<label class="choice"><input type="radio" name="share" value="${i}" ${i ? "" : "checked"}><span>${o.title}</span><span class="small">${o.text}</span></label>`).join("");
    // with one link to give there is nothing to choose
    const what = all.length > 1 ? `<fieldset><legend>${t("share.question")}</legend>${choices}</fieldset>` : `<p>${all[0].text}</p>`;
    d.innerHTML = `<form method="dialog">${dialogHead("shareTitle", t("share.title"))}${what}<input id="shareLink" readonly aria-label="${t("share.link")}" /><div class="buttons"><span class="unseen" role="status"></span><button class="go" type="button" autofocus>${t("share.copy")}</button></div></form>`;
    const field = /** @type {HTMLInputElement} */ ($("shareLink")), copy = /** @type {HTMLButtonElement} */ (d.querySelector(".go")), said = /** @type {HTMLElement} */ (d.querySelector("[role=status]"));
    const chosen = () => { field.value = all[Number(/** @type {HTMLInputElement | null} */ (d.querySelector("[name=share]:checked"))?.value ?? 0)].link; copy.textContent = t("share.copy"); said.textContent = ""; };
    chosen();
    for (const r of d.querySelectorAll("[name=share]")) r.addEventListener("change", chosen);
    field.onfocus = () => field.select();
    copy.onclick = async () => {
      let done = "share.copied";
      // where the browser doesn't let the page copy, the link is marked, to be copied by hand
      try { await navigator.clipboard.writeText(field.value); } catch { field.focus(); field.select(); done = "share.byHand"; }
      copy.textContent = said.textContent = t(done);
    };
    d.showModal();
  }

  /** A link asks for something to run that this version doesn't have. What it names isn't shown: anyone can write a link. */
  function strange() {
    const d = /** @type {HTMLDialogElement} */ ($("linkDialog"));
    d.innerHTML = `<form method="dialog">${dialogHead("linkTitle", t("strange.title"))}<p>${t("strange.text")}</p><p>${t("strange.newer")}</p><div class="buttons"><button class="go" autofocus>${t("strange.done")}</button></div></form>`;
    d.showModal();
  }

  function about() {
    const d = /** @type {HTMLDialogElement} */ ($("about"));
    d.innerHTML = `<form method="dialog">${dialogHead("aboutTitle", t("about.title"))}<img class="logo" src="${document.querySelector(".name .full")?.getAttribute("src")}" alt="" draggable="false" /><p class="small">${t("about.version", { version })}</p><p>${t("about.text")}</p><p>${t("about.offline")}</p><p><a href="https://github.com/wixette/glass-gpu" target="_blank" rel="noopener">${t("about.source")} ${icon("open_in_new")}</a></p><p class="small">${t("about.licenses")}</p><div class="buttons"><button autofocus>${t("dialog.close")}</button></div></form>`;
    d.showModal();
  }

  return { setup, share, about, strange };
}
