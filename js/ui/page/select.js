// What is selected, a pixel or a thread, and the time that the player is at.
import { t } from "../../l10n/l10n.js";

/** @typedef {import("./state.js").Page} Page */
/** @typedef {import("../frozen.js").Frozen} Frozen */
/** @typedef {import("../frozen.js").Thread} Thread */

/**
 * @param {Page} page
 * @returns {Pick<Page, "selected" | "choose" | "alone" | "left" | "stageName" | "selectedCore" | "pickCore" | "selectPixel" | "secret" | "end" | "start" | "seek" | "walk" | "watch">}
 */
export function selectPart(page) {
  const { S, PIXELS, W, H } = page;

  /** A launch's name, from the region its kernel writes. @param {string} kernel */
  const stageName = (kernel) => { const r = page.workload.regions?.(page.params).find((x) => x.by === kernel); return r ? t(`region.${r.name}.stage`) : t("launch.other"); };

  /** The selected thread: the pixel's, or the triangle's or corner's chosen in the trail. @returns {Thread | null} */
  const selected = () => (S.view ? (S.pick ? S.view.thread(S.pick.launch, S.pick.thread) : S.view.image?.thread(S.pixel) ?? null) : null);

  /** How many points a step of training learns from: what a comparison can differ in. @returns {number | undefined} */
  const pointsNow = () => /** @type {any} */ (page.params).points;
  /** The GPU at the left of a comparison: the one that is open. @param {Frozen} v @returns {import("../compare.js").Side} */
  const left = (v) => ({ view: v, config: page.config, points: pointsNow(), hand: /** @type {any} */ (page.params).hand });
  /** Has a core of this GPU room for one thread only? */
  const alone = () => page.config.lanes * page.config.warps === 1;
  /** May nothing on the page say how long the picture takes? */
  const secret = () => page.player.secret || S.trying;

  /** Where the time ends: with the slower of two GPUs, in a comparison. */
  const end = () => Math.max(S.view?.end ?? 0, S.other?.view.end ?? 0);
  /** Where it begins: with the recording, which hasn't the beginning of a very long frame (U70). A comparison shows both from the start. */
  const start = () => (S.other ? 0 : S.view?.first ?? 0);
  /** @param {number} c */
  const seek = (c) => { if (S.view && !page.player.locked) { S.cycle = Math.max(start(), Math.min(end() - 1, Math.round(c))); S.fresh = false; S.note = false; } page.draw(); };

  /**
   * A pixel is chosen. On the picture, if it isn't written yet, the time moves on to when it is.
   * @param {number} i @param {boolean} [jump]
   */
  function selectPixel(i, jump = true) {
    if (page.player.locked || S.other) return;
    S.pixel = Math.max(0, Math.min(PIXELS - 1, i));
    S.pick = null; S.note = false;
    if (S.live) { page.freeze(); return; }
    const at = S.view?.image?.appears[S.pixel] ?? -1;
    if (jump && at > S.cycle) { S.playing = false; S.cycle = at; }
    page.draw();
  }

  /** From the selected pixel to one beside it. @param {number} dx @param {number} dy */
  function walk(dx, dy) {
    const x = S.pixel % W + dx, y = Math.floor(S.pixel / W) + dy;
    if (x >= 0 && x < W && y >= 0 && y < H) selectPixel(y * W + x);
  }

  /** A thread is chosen: in the trail, or on the chip. @param {number} launch @param {number} thread @param {boolean} [jump] */
  function choose(launch, thread, jump = true) {
    if (page.player.locked) return;
    const place = S.view?.recordOf(launch, thread);
    if (place && place.held === S.view?.image) return selectPixel(place.record, jump);
    // what will become a pixel is that pixel's too
    if (place?.held.region.kind === "map") S.pixel = place.record;
    S.pick = { launch, thread }; S.note = false;
    page.draw();
  }

  /** Opens the core at the selected thread's last instruction before its result is written (U8). */
  function watch() {
    const v = S.view, th = selected();
    if (!v || !th || page.player.locked || v.isEarly(th)) return;
    S.playing = false;
    S.cycle = v.workOf(th);
    page.go("core");
  }

  /** The core of the selected thread, or the first. */
  const selectedCore = () => selected()?.core ?? 0;

  /**
   * A core is chosen on the chip: the thread of the running launch that it works on now, or
   * the one it worked on nearest to now.
   * @param {number} core
   */
  function pickCore(core) {
    const v = S.view;
    if (!v) return;
    const th = v.nearestOn(core, S.cycle);
    if (th) choose(th.launch, th.thread, false);
  }

  return { selected, choose, alone, left, stageName, selectedCore, pickCore, selectPixel, secret, end, start, seek, walk, watch };
}
