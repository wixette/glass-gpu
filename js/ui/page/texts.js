// The texts that are in the page itself, in the language that is chosen; and the menu that chooses it.
import { STATE } from "../../gpu/machine.js";
import { LOCALES, LOCALE_NAMES, about as said, brief, isLocale, loadLocale, locale, setLocale, t } from "../../l10n/l10n.js";
import { isWorker } from "../../run/gpu.js";
import { createDropdown } from "../dropdown.js";
import { paintKey } from "../views.js";
import { $, TICK, icon } from "./dom.js";
import { SPEEDS, STORE } from "./state.js";

/** @typedef {import("./state.js").Page} Page */
/** @typedef {import("./dom.js").Icon} Icon */

/**
 * @param {Page} page
 * @returns {Pick<Page, "speeds" | "setupText" | "texts">}
 */
export function textsPart(page) {
  const { S } = page;

  function texts() {
    document.documentElement.lang = locale();
    for (const e of document.querySelectorAll("[data-l10n]")) e.textContent = t(/** @type {HTMLElement} */ (e).dataset.l10n ?? "");
    for (const e of document.querySelectorAll("[data-l10n-tip]")) { const s = t(/** @type {HTMLElement} */ (e).dataset.l10nTip ?? ""); e.setAttribute("title", s); if (!e.textContent?.trim()) e.setAttribute("aria-label", s); }
    for (const e of document.querySelectorAll("[data-l10n-label]")) e.setAttribute("aria-label", t(/** @type {HTMLElement} */ (e).dataset.l10nLabel ?? ""));
    page.viewTip = "";
    // a low rail shows only the levels' icons (css/style.css)
    for (const e of $("levels").querySelectorAll("button")) e.setAttribute("aria-label", e.textContent?.trim() ?? "");
    for (const e of document.querySelectorAll("[data-l10n-title]")) e.setAttribute("title", t(/** @type {HTMLElement} */ (e).dataset.l10nTitle ?? ""));
    for (const e of document.querySelectorAll("[data-icon]")) e.innerHTML = icon(/** @type {Icon} */ (/** @type {HTMLElement} */ (e).dataset.icon));
    setupText();
    speeds();
    // a tab's bold label takes no more room than its plain one (css/style.css)
    for (const e of $("tabs").querySelectorAll("span")) e.dataset.text = e.textContent ?? "";
    $("legend").innerHTML = [[STATE.issued, "state.issued"], [STATE.result, "state.result"], [STATE.memory, "state.memory"], [STATE.ready, "state.ready"], [STATE.full, "state.full"], [STATE.empty, "state.empty"]].map(([s, k]) => `<span><canvas data-key="${s}" aria-hidden="true"></canvas>${t(String(k))}</span>`).join("");
    for (const c of $("legend").querySelectorAll("canvas")) paintKey(/** @type {HTMLCanvasElement} */ (c), Number(/** @type {HTMLElement} */ (c).dataset.key));
    $("language").setAttribute("aria-label", said(t("menu.language"), LOCALE_NAMES[locale()]));
    /** @type {HTMLElement} */ (document.querySelector("#language .now")).textContent = LOCALE_NAMES[locale()];
    languages.fill(LOCALES.map((l) => ({ value: l, label: LOCALE_NAMES[l], lang: l })), locale(), TICK);
    page.drawDock();
    page.draw();
  }

  /** What runs, and on which GPU, on the two buttons that change it (U81). */
  const setupText = () => {
    const c = page.choice, pick = $("pick"), gpu = $("setup"), name = page.nameOf(c), [name0, whose] = /** @type {HTMLElement[]} */ ([...pick.querySelectorAll(".txt")]), on = /** @type {HTMLElement} */ (gpu.querySelector(".txt"));
    // the page says whose it is, so no program can pass for a built-in one by its name; what is cut off is the name
    const [before, after] = (c.mine && !page.mine.get(c.mine)?.lesson ? t(page.mine.get(c.mine)?.zip ? "program.linked" : "program.yours", { program: "\n" }) : "\n").split("\n");
    name0.textContent = before + name; whose.textContent = after;
    pick.setAttribute("aria-label", said(t("pick.button"), before + name + after));
    // "a simple processor" is what the lessons call it; one's own choice is named as in the dialog (U67)
    const worker = !!page.player.step && isWorker(page.config), its = t(`gpu.${c.preset}`), changed = Object.keys(c.changes).length > 0, all = worker ? t("setup.worker") : t(changed ? "setup.onChanged" : "setup.on", { gpu: its });
    on.textContent = all;
    gpu.setAttribute("aria-label", said(t("setup.button"), all));
    // where both have no room, the GPU's gives way first
    if (name0.scrollWidth > name0.clientWidth || on.scrollWidth > on.clientWidth) on.textContent = worker ? t("setup.workerShort") : its;
  };

  /** The speeds, in few words when the player is narrow. */
  const narrowPlayer = () => $("timeline").clientWidth < 600;
  let short = narrowPlayer();
  function speeds() {
    page.pace.fill(t("player.speed"), [...SPEEDS, ...(S.fast ? [S.fast] : [])].map((v) => ({ value: String(v), label: t(short ? "player.speedShort" : "player.speedOption", { n: short ? brief(v) : v }) })), String(S.speed));
  }

  // Share, the language and About: side by side, or in a menu when the window is narrow (U50)
  const menu = $("menu");
  const openMenu = (/** @type {boolean} */ on) => { S.menu = on; if (!on) languages.close(); menu.classList.toggle("open", on); $("menuButton").setAttribute("aria-expanded", String(on)); if (on) $("shareButton").focus(); };
  $("menuButton").onclick = (e) => { e.stopPropagation(); openMenu(!S.menu); };
  document.addEventListener("click", (e) => { if (S.menu && !menu.contains(/** @type {Node} */ (e.target))) openMenu(false); });
  menu.addEventListener("keydown", (e) => { if (S.menu && e.key === "Escape") { openMenu(false); $("menuButton").focus(); } });
  // Tab leaves the menu, and closes it
  menu.addEventListener("focusout", (e) => { if (S.menu && e.relatedTarget && !menu.contains(/** @type {Node} */ (e.relatedTarget)) && e.relatedTarget !== $("menuButton")) openMenu(false); });
  /** From the menu, the focus is on its button when the dialog closes. @param {() => void} dialog */
  const fromMenu = (dialog) => () => { if (S.menu) { openMenu(false); $("menuButton").focus(); } dialog(); };
  $("shareButton").onclick = fromMenu(() => page.share());
  $("aboutButton").onclick = fromMenu(() => page.about());
  /** The language chosen last: its texts may come after those of another one. */
  let speaks = "";
  const languages = createDropdown($("language"), $("languages"), (value) => {
    if (S.menu) { openMenu(false); $("menuButton").focus(); }
    if (!isLocale(value)) return;
    speaks = value;
    loadLocale(value).then(() => {
      if (speaks !== value) return;
      setLocale(value);
      try { localStorage.setItem(STORE + "language", value); } catch { /* not kept */ }
      texts();
    }, () => { /* no network: the page stays as it is */ });
  });

  new ResizeObserver(() => { if (short !== narrowPlayer()) { short = narrowPlayer(); speeds(); } setupText(); page.draw(); }).observe($("stage"));

  return { speeds, setupText, texts };
}
