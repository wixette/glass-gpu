// The panel beside the picture: the way back from the selected pixel (U8), and the network (U30).
// And the small picture that is there at every level (U24).
import { floatOf } from "../../gpu/bits.js";
import { dec, listed, t, tn } from "../../l10n/l10n.js";
import { KIND, paintNetwork } from "../network.js";
import { surface } from "../paint.js";
import { paintPicture, widthIn } from "../views.js";
import { $, canvas, icon, phone } from "./dom.js";

/** @typedef {import("./state.js").Page} Page */
/** @typedef {import("../frozen.js").Thread} Thread */

/**
 * @param {Page} page
 * @returns {Pick<Page, "drawThumb" | "drawTrail">}
 */
export function panelPart(page) {
  const { S, PIXELS, H, W } = page;

  /** The picture as it is now, in its own window at every level (U24), and a line that says what it shows. */
  function drawThumb() {
    const v = S.view, inside = S.level === "chip" || S.level === "core";
    const says = !v ? (S.live ? t("mini.live") : "") : S.other ? t("mini.left") : inside ? t("mini.core", { n: page.selectedCore() + 1 }) : t("picture.done", { done: v.done(S.cycle), all: PIXELS });
    if ($("miniText").textContent !== says) { $("miniText").textContent = says; $("thumb").setAttribute("aria-label", t("mini.label", { what: says })); }
    const s = surface(canvas("thumb"));
    if (!s) return;
    const size = widthIn(s.w - 6, s.h - 6, page.params);
    /** @type {Parameters<typeof paintPicture>[5]} */ const sel = {};
    // where the selected pixel is, at every level; inside the chip, also which pixels the selected core makes
    if (v && !S.other && (!S.pick || v.recordOf(S.pick.launch, S.pick.thread)?.held.region.kind === "map")) sel.pixel = S.pixel;
    if (v && !S.other && inside) {
      const cores = v.coresOf(), core = page.selectedCore();
      sel.dim = (i) => cores[i] !== core;
    }
    paintPicture(s.g, (s.w - size) / 2, (s.h - (size * H) / W) / 2, size, page.picture(), sel);
  }

  /** A thread's shape in the trail is that of what it made: a pixel in its color, a triangle, a corner's dot. @param {string} kind @param {Thread} th */
  function glyph(kind, th) {
    if (kind === "image") {
      const c = S.shown?.output[S.pixel] ?? 0;
      return `<i class="glyph" style="background:#${(c & 0xffffff).toString(16).padStart(6, "0")};box-shadow:inset 0 0 0 1px rgba(255,255,255,.28)"></i>`;
    }
    // an answer that isn't a color yet: a dot in the color of the kind it is for
    if (kind === "map") return `<i class="glyph dot" style="background:${KIND[answer() > 0 ? 1 : 0]}"></i>`;
    const shape = kind === "triangles" ? '<path d="M7 2 12.6 12H1.4Z"/>' : '<circle cx="7" cy="7" r="3.6"/>';
    return `<svg class="glyph" viewBox="0 0 14 14" data-of="${th.thread}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true">${shape}</svg>`;
  }

  /** The network's answer for the selected pixel: above 0 for the second kind of points. */
  const answer = () => floatOf(S.view?.held.get("answers")?.word(S.pixel, 0) ?? 0);

  let trailHtml = "";
  /**
   * The picture's panel: the way back from the selected pixel, newest first (U8). For the
   * cube: the pixel, its triangle, that triangle's corners. It is there while the picture
   * turns too, and says what to do.
   */
  function drawTrail() {
    const box = $("trail");
    box.hidden = S.level !== "picture" || !!S.other;
    if (box.hidden) return;
    // the network has its place under the way back, whether it runs or not (U30)
    const net = page.choice.runs === "mlp" ? `<li class="net"><b></b><canvas role="img" aria-label="${t("net.label")}"></canvas><p>${t(S.view ? "net.legend" : "net.legendLive")}</p></li>` : "";
    const head = `<header><h3>${t("trail.title")}</h3></header>`, foot = (/** @type {boolean} */ on, tip = t("trail.watchTip")) => `<footer><button class="watch" ${on ? "" : "disabled"} title="${tip}">${icon("visibility")}<span class="txt">${t("trail.watch")}</span></button></footer>`;
    const set = (/** @type {string} */ html) => {
      if (html === trailHtml) { drawNetwork(); return; }
      // the row that had the focus keeps it
      const had = /** @type {HTMLElement | null} */ (document.activeElement), row = had && box.contains(had) ? had : null;
      const key = row ? (row.dataset.launch ? `[data-launch="${row.dataset.launch}"][data-thread="${row.dataset.thread}"]` : ".watch") : "", scroll = box.querySelector("ol")?.scrollTop ?? 0;
      box.innerHTML = trailHtml = html;
      const list = box.querySelector("ol");
      if (list) list.scrollTop = scroll;
      if (key) /** @type {HTMLElement | null} */ (box.querySelector(key) ?? box.querySelector(".row"))?.focus({ preventScroll: true });
      drawNetwork();
    };
    if (!S.view?.image) { set(`${head}<ol class="${net ? "withnet" : ""}"><li><p>${t(S.freezing ? "status.freezing" : "trail.live")}</p></li>${net}</ol>${foot(false)}`); return; }
    const { steps, none } = S.view.trail(S.view.image.region.name, S.pixel);
    // the GPU stopped before
    if (!steps[0].threads.length) { set(`${head}<ol class="${net ? "withnet" : ""}"><li><p>${t(S.view.failure ? "trail.unwritten" : "trail.nobody")}</p></li>${net}</ol>${foot(false)}`); return; }
    const sel = page.selected(), small = phone() || box.clientWidth <= 200;
    // a narrow and low panel has one line for each thread (css/style.css): the pixel's place is in the status line
    const tight = box.clientWidth < 272 && box.clientHeight < (net ? 480 : 292);
    /** @param {Thread} th @param {string} kind @param {string} title @param {{short?: string, one?: boolean}} [o] */
    const step = (th, kind, title, { short = title, one = false } = {}) => {
      const who = t("trail.thread", { n: th.thread }), where = t("trail.where", { core: th.core + 1, cycle: th.made });
      const shown = small || (tight && kind !== "triangles" && !one) ? short : title, at = one ? t("trail.cycle", { n: th.made }) : where, chosen = !!sel && sel.launch === th.launch && sel.thread === th.thread;
      // its name begins with what one sees, so that it can be called by voice
      const name = listed([`${shown.replace(/<\/i><i>/g, " ").replace(/<.*?>/g, "")} ${who} ${at}`, ...(shown === title ? [] : [title]), ...(at === where ? [] : [where])]);
      return `<button data-launch="${th.launch}" data-thread="${th.thread}" class="row ${one ? "one" : ""} ${chosen ? "sel" : ""}" aria-label="${name}"${chosen ? ' aria-current="true"' : ""}>${glyph(kind, th)}<b>${shown}</b> <span>${who}</span> <span class="at">${at}</span></button>`;
    };
    const items = steps.map(({ held, records, threads }) => {
      const { name, kind } = held.region;
      // a record of an image is named by its place in it; a phone has that in the status line
      if (kind === "image") {
        const { width } = held.region, r = records[0];
        return `<li>${step(threads[0], kind, t(`region.${name}.at`, { x: r % width, y: Math.floor(r / width) }), { short: t(`region.${name}.trail`) })}</li>`;
      }
      if (kind === "map") return `<li class="more">${step(threads[0], kind, t(`region.${name}.trail`, { value: dec(answer(), 2) }), { short: `<i>${dec(answer(), 2)}</i><i>${t(`region.${name}.trailShort`)}</i>` })}</li>`;
      if (threads.length === 1) return `<li class="more">${step(threads[0], kind, t(`region.${name}.trail`))}</li>`;
      const each = threads.map((th, i) => step(th, kind, t(`region.${name}.trail`, { n: i + 1 }), { short: String(i + 1), one: true }));
      return small ? `<li class="three"><em>${t(`region.${name}.group`)}</em>${each.join("")}</li>` : each.map((x, i) => `<li class="${i ? "" : "more"}">${x}</li>`).join("");
    });
    if (none) items.push(`<li><p>${t(`region.${none}.none`)}</p></li>`);
    set(`${head}<ol class="${net ? "withnet" : ""}">${items.join("")}${net}</ol>${sel && S.view.isEarly(sel) ? foot(false, t("timeline.early", { cycle: S.view.first })) : foot(true)}`);
  }

  /** The network in the picture's panel, as it is in this cycle: its weights change while it learns. */
  function drawNetwork() {
    const c = /** @type {HTMLCanvasElement | null} */ ($("trail").querySelector(".net canvas")), now = S.learned;
    if (!c || !now) return;
    const words = S.view ? S.view.watchedAt(S.cycle) : S.shown?.watched?.after, title = /** @type {HTMLElement} */ (c.previousElementSibling);
    // a step is over when its last weight has changed
    const changed = S.view?.held.get("weights")?.appears, over = !changed || changed.every((at) => at <= S.cycle);
    title.textContent = /** @type {any} */ (page.params).hand ? t("net.titleHand") : tn("net.title", over ? now.step : now.step - 1);
    const s = words && surface(c);
    if (s) paintNetwork(s.g, s.w, s.h, words, S.view ? S.pixel : -1, { width: W, height: H });
  }

  return { drawThumb, drawTrail };
}
