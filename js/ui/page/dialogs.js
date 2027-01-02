// The dialogs: which program runs (U81) and on which GPU (U14), the name of a program of one's own, Share, About, and a link that asks for something unknown.
import { PRESETS } from "../../gpu/config.js";
import { marked, num, t, tn, written } from "../../l10n/l10n.js";
import { RUNS, SETTINGS, ofRuns, searchOf } from "../../run/gpu.js";
import { createSelect } from "../dropdown.js";
import { esc } from "../ink.js";
import { hashOf, withZip } from "../link.js";
import { NAME_LENGTH, cleanName } from "../mine.js";
import { $, TICK, icon, sleep } from "./dom.js";

/** @typedef {import("./state.js").Page} Page */
/** @typedef {import("../../run/gpu.js").Runs} Runs */

/**
 * @param {Page} page
 * @returns {Pick<Page, "pick" | "setup" | "rename" | "remove" | "share" | "about" | "strange">}
 */
export function dialogsPart(page) {
  const { W, H, S, version } = page;

  /** A dialog's head: its title, and the way out. @param {string} id @param {string} title */
  const dialogHead = (id, title) => `<div class="dhead"><h2 id="${id}">${title}</h2><button class="quiet" type="button" data-close title="${t("dialog.close")}" aria-label="${t("dialog.close")}">${icon("close")}</button></div>`;
  // the cross, and a click beside a dialog, close it without doing anything
  for (const id of ["about", "shareDialog", "pickDialog", "gpuDialog", "mineDialog", "linkDialog"]) {
    const d = /** @type {HTMLDialogElement} */ ($(id));
    let outside = false;
    d.addEventListener("pointerdown", (e) => { const b = d.getBoundingClientRect(); outside = e.target === d && (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom); });
    d.addEventListener("click", (e) => { if ((outside && e.target === d) || /** @type {HTMLElement} */ (e.target).closest("[data-close]")) d.close(""); outside = false; });
  }

  /** Something else runs, or on another GPU, and the focus goes back to the button that led here. @param {import("../../run/gpu.js").Choice} next @param {string} id */
  function runs(next, id) {
    if (page.runsOn(next)) return;
    S.tall = false; // to be seen
    // the dock is drawn anew: the button that opened the dialog from there is another one now (K6)
    page.change(next).then(() => { if (document.activeElement === document.body) /** @type {HTMLElement} */ ((id === "pick" && $("sheet").querySelector("[data-do=choose]")) || $(id)).focus({ preventScroll: true }); });
  }

  // ---- which program (U81): a picture for each, and a press on it runs it
  /** The pictures of the built-in programs, once the GPU has drawn them. @type {Partial<Record<Runs, Int32Array>>} */ const cards = {};
  /** @param {HTMLElement} tile @param {ArrayLike<number>} output */
  function paint(tile, output) {
    const c = document.createElement("canvas"), g = c.getContext("2d");
    c.width = W; c.height = H;
    if (!g) return;
    const all = g.createImageData(W, H);
    for (let i = 0; i < W * H; i++) { all.data[i * 4] = (output[i] >> 16) & 255; all.data[i * 4 + 1] = (output[i] >> 8) & 255; all.data[i * 4 + 2] = output[i] & 255; all.data[i * 4 + 3] = 255; }
    g.putImageData(all, 0, 0);
    /** @type {HTMLElement} */ (tile.querySelector("i")).replaceChildren(c);
  }
  /** The GPU draws each built-in program's picture, the first time that somebody sees the dialog. @param {HTMLDialogElement} d */
  async function drawCards(d) {
    for (const runs of /** @type {Runs[]} */ (Object.keys(RUNS))) {
      const { workload, params, card } = RUNS[runs], /** @type {import("../frozen.js").Described} */ w = workload;
      // another job may stop this one: then it is asked again, as long as somebody looks
      while (!cards[runs] && d.open) {
        const r = await page.measure({ ...ofRuns(runs), preset: "standard", changes: {} }, w.from?.(card, { ...w.defaults, ...params }) ?? {}).catch(() => null);
        if (r) cards[runs] = r.output; else await sleep(200);
      }
      const tile = /** @type {HTMLElement | null} */ (d.querySelector(`[data-runs="${runs}"]`)), output = cards[runs];
      if (tile && output) paint(tile, output);
    }
  }
  function pick() {
    page.keepMine();
    const d = /** @type {HTMLDialogElement} */ ($("pickDialog")), c = page.chosen, yours = page.mine.all(c.mine), guest = page.mine.guest();
    /** @param {string} at @param {boolean} on @param {string} name @param {string} small */
    const tile = (at, on, name, small) => `<button type="button" class="tile" ${at} ${on ? 'aria-current="true" autofocus' : ""}><i>${icon("description")}</i><b>${esc(name)}</b><span>${esc(small)}</span></button>`;
    const built = /** @type {Runs[]} */ (Object.keys(RUNS)).map((r) => tile(`data-runs="${r}"`, !c.mine && r === (c.runs ?? "cube"), t(`program.${r}.name`), tn("pick.kernels", RUNS[r].workload.kernels.length))).join("");
    const mine = yours.map((m, i) => tile(`data-mine="${i}"`, m.id === c.mine, m.name, t("pick.from", { program: t(`program.${m.runs}.name`) }))).join("");
    d.innerHTML = `<form method="dialog">${dialogHead("pickTitle", t("pick.title"))}${guest ? `<h3>${t("pick.linked")}</h3><div class="tiles">${tile("data-guest", guest.id === c.mine, guest.name, t("pick.from", { program: t(`program.${guest.runs}.name`) }))}</div>` : ""}<h3>${t("pick.builtIn")}</h3><div class="tiles">${built}</div><h3>${t("pick.yours")}</h3>${mine ? `<div class="tiles">${mine}</div>` : `<p class="small">${t("pick.none")}</p>`}</form>`;
    if (guest?.picture) paint(/** @type {HTMLElement} */ (d.querySelector("[data-guest]")), guest.picture);
    yours.forEach((m, i) => { if (m.picture) paint(/** @type {HTMLElement} */ (d.querySelector(`[data-mine="${i}"]`)), m.picture); });
    for (const b of /** @type {NodeListOf<HTMLElement>} */ (d.querySelectorAll(".tile"))) b.onclick = () => {
      const m = b.dataset.mine ? yours[Number(b.dataset.mine)] : "guest" in b.dataset ? guest : null, { preset, changes } = c;
      d.close();
      runs({ ...ofRuns(m ? m.runs : /** @type {Runs} */ (b.dataset.runs)), ...(m && { mine: m.id }), preset, changes }, "pick");
    };
    d.onclose = null;
    d.showModal();
    drawCards(d);
  }

  // ---- a program of one's own: its name, and its end (U80). Both from the Program view, where one sees which it is
  /** @param {import("../mine.js").Mine} m */
  function rename(m) {
    const d = /** @type {HTMLDialogElement} */ ($("mineDialog"));
    d.innerHTML = `<form method="dialog">${dialogHead("mineTitle", t("mine.rename"))}<input class="text" maxlength="${NAME_LENGTH}" autocomplete="off" spellcheck="false" aria-label="${t("mine.name")}" autofocus /><div class="buttons"><button type="button" class="away">${t("mine.delete")}</button><button type="button" data-close>${t("setup.cancel")}</button><button class="go" value="done">${t("mine.save")}</button></div></form>`;
    const field = /** @type {HTMLInputElement} */ (d.querySelector("input")), go = /** @type {HTMLButtonElement} */ (d.querySelector(".go"));
    field.value = m.name;
    field.oninput = () => { go.disabled = !cleanName(field.value); };
    /** @type {HTMLElement} */ (d.querySelector(".away")).onclick = () => { d.close(""); remove(m); };
    d.onclose = () => { const name = cleanName(field.value); if (d.returnValue === "done" && name && name !== m.name) page.renamed(name); };
    d.returnValue = "";
    d.showModal();
    field.select();
  }
  /** @param {import("../mine.js").Mine} m */
  function remove(m) {
    const d = /** @type {HTMLDialogElement} */ ($("mineDialog"));
    d.innerHTML = `<form method="dialog">${dialogHead("mineTitle", esc(t("mine.deleteTitle", { program: m.name })))}<p>${t("mine.deleteText")}</p><div class="buttons"><button type="button" data-close autofocus>${t("setup.cancel")}</button><button class="danger" value="done">${t("mine.delete")}</button></div></form>`;
    d.onclose = () => { if (d.returnValue === "done") page.removed(); };
    d.returnValue = "";
    d.showModal();
  }

  // ---- on which GPU (U14)
  function setup() {
    const d = /** @type {HTMLDialogElement} */ ($("gpuDialog"));
    const gpus = /** @type {(keyof typeof PRESETS)[]} */ (Object.keys(PRESETS)).map((k) => {
      const c = PRESETS[k], on = k === page.choice.preset, facts = [t("setup.cores", { cores: c.cores, lanes: c.lanes }), tn("setup.warps", c.warps), t("setup.channels", { n: c.channels })];
      return `<label class="choice"><input type="radio" name="gpu" value="${k}" ${on ? "checked autofocus" : ""}><span>${t(`gpu.${k}`)}</span><span class="small">${facts.join("<br>")}</span></label>`;
    }).join("");
    const settings = SETTINGS.map((s) => `<div class="setting"><span>${t(`setting.${s.knob}`)}</span><button class="select" type="button" id="set-${s.knob}" aria-haspopup="listbox" aria-expanded="false" aria-controls="set-${s.knob}-list"></button><ul class="droplist" id="set-${s.knob}-list" role="listbox" popover="manual" aria-label="${t(`setting.${s.knob}`)}"></ul></div>`).join("");
    d.innerHTML = `<form method="dialog">${dialogHead("gpuTitle", t("setup.title"))}<fieldset aria-labelledby="gpuTitle"><div class="three">${gpus}</div></fieldset><fieldset><legend>${t("setup.settings")}</legend><div class="beside"><p class="small">${t("setup.settingsText")}</p><button type="button" id="resetGpu"></button></div><div class="settings">${settings}</div></fieldset><div class="buttons"><button value="cancel" formnovalidate>${t("setup.cancel")}</button><button class="go" value="done">${t("setup.done")}</button></div></form>`;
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
      const preset = presetNow(), { runs: program, mine } = page.choice;
      /** @type {import("../../run/gpu.js").Choice} */ const next = { ...(program && { runs: program }), ...(mine && { mine }), preset, changes: {} };
      for (const { s, list } of lists) {
        const v = Number(list.value);
        if (v !== PRESETS[preset][s.knob]) next.changes[s.knob] = v;
      }
      runs(next, "setup");
    };
    d.returnValue = "";
    d.showModal();
  }

  /** Share, as in the 8800 simulator: what the link should open, the link, and a button that copies it. */
  async function share() {
    // a program that isn't built in goes with the link (U79); for the others there is nothing to wait for
    const { zip, waits } = page.choice.mine ? await page.carried() : { zip: "", waits: false };
    const d = /** @type {HTMLDialogElement} */ ($("shareDialog")), site = location.origin + location.pathname, to = page.place(), runs = searchOf("", { ...page.choice, mine: undefined }), setup = page.pageSetup(), hash = hashOf(to, setup), { lesson, step } = page.player;
    /** @type {{title: string, text: string, link: string}[]} */ const all = [];
    // a lesson brings its own GPU
    if (lesson && step) {
      all.push({ title: t("share.lesson", { title: t(`lesson.${lesson.number}`) }), text: t("share.lesson.text"), link: site + hashOf({ lesson: lesson.id }, setup) });
      all.push({ title: t("share.step", { title: `${lesson.steps.indexOf(step) + 1}. ${marked(t(`step.${lesson.id}.${step.id}.title`, written(page.player.facts)))}` }), text: t("share.step.text"), link: site + hash });
    }
    else {
      if (hash) all.push(to && "cycle" in to ? { title: t("share.moment"), text: t("share.moment.text", { cycle: S.cycle }), link: site + runs + withZip(hash, zip ?? "") } : { title: t("share.page"), text: t("share.page.text"), link: site + runs + withZip(hash, zip ?? "") });
      all.push({ title: t("share.runs"), text: t("share.runs.text", { what: t(`setup.what${Object.keys(page.choice.changes).length ? "Changed" : ""}`, { program: page.nameOf(zip ? page.choice : { ...page.choice, mine: undefined }), gpu: t(`gpu.${page.choice.preset}`) }) }), link: site + runs + withZip("", zip ?? "") });
    }
    const choices = all.map((o, i) => `<label class="choice"><input type="radio" name="share" value="${i}" ${i ? "" : "checked"}><span>${o.title}</span><span class="small">${o.text}</span></label>`).join("");
    // with one link to give there is nothing to choose
    const what = all.length > 1 ? `<fieldset><legend>${t("share.question")}</legend>${choices}</fieldset>` : `<p>${all[0].text}</p>`;
    const notes = [zip === null && "share.tooLong", zip && "share.long", waits && "share.waiting"].filter(Boolean).map((k) => `<p class="small">${t(/** @type {string} */ (k))}</p>`).join("");
    d.innerHTML = `<form method="dialog">${dialogHead("shareTitle", t("share.title"))}${what}<input id="shareLink" readonly aria-label="${t("share.link")}" />${notes}<div class="buttons"><span class="unseen" role="status"></span><button class="go" type="button" autofocus>${t("share.copy")}</button></div></form>`;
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

  /**
   * The address asks for something to run that isn't here: what this version doesn't have, or a program
   * of somebody's own. What it names isn't shown: anyone can write a link.
   */
  function strange(what = "strange") {
    const d = /** @type {HTMLDialogElement} */ ($("linkDialog"));
    const [title, text, hint, done] = /** @type {Record<string, string[]>} */ ({ strange: ["strange.title", "strange.text", "strange.newer", "strange.done"], gone: ["gone.title", "gone.text", "gone.share", "gone.done"], broken: ["broken.title", "broken.text", "broken.ask", "gone.done"] })[what];
    d.innerHTML = `<form method="dialog">${dialogHead("linkTitle", t(title))}<p>${t(text)}</p><p>${t(hint)}</p><div class="buttons"><button class="go" autofocus>${t(done)}</button></div></form>`;
    d.showModal();
  }

  function about() {
    const d = /** @type {HTMLDialogElement} */ ($("about"));
    d.innerHTML = `<form method="dialog">${dialogHead("aboutTitle", t("about.title"))}<img class="logo" src="${document.querySelector(".name .full")?.getAttribute("src")}" alt="" draggable="false" /><p class="small">${t("about.version", { version })}</p><p>${t("about.text")}</p><p>${t("about.offline")}</p><p><a href="https://github.com/wixette/glass-gpu" target="_blank" rel="noopener">${t("about.source")} ${icon("open_in_new")}</a></p><p class="small">${t("about.licenses")}</p><div class="buttons"><button autofocus>${t("dialog.close")}</button></div></form>`;
    d.showModal();
  }

  return { pick, setup, rename, remove, share, about, strange };
}
