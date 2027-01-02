// Where the page is, as an address says it: links (U43, U50), what the browser keeps for the next
// visit (U51), Back and Forward (U52). And where the page begins.
import { knownRun, searchOf } from "../../run/gpu.js";
import { LESSONS } from "../../teach/lessons.js";
import { hashOf, placeOf, setupOf, withZip, zipOf } from "../link.js";
import { $, STILL, below, root, sleep } from "./dom.js";
import { PACE, SPEEDS, STORE } from "./state.js";

/** @typedef {import("./state.js").Page} Page */
/** @typedef {import("./state.js").Level} Level */

/**
 * @param {Page} page
 * @returns {Pick<Page, "keepOutside" | "entry" | "place" | "pageSetup" | "keep" | "begin">}
 */
export function placePart(page) {
  const { S, programs, client } = page;

  // ---- links (U43, U50)
  /** Where the page is, as a link says it: a step of a lesson, a moment, a view, or no more than what runs. @returns {import("../link.js").Place | null} */
  function place() {
    const { lesson, at: step } = page.player;
    if (lesson && step) return { lesson: lesson.id, step: step.step + 1 };
    // a picture that a lesson made has no number: the view alone
    if (!S.view || !page.opened.free) return S.level === "laptop" ? null : { view: S.level };
    const th = page.selected(), writes = S.view.image?.thread(0)?.launch;
    return { view: S.level, picture: page.opened.base + (S.shown?.frame ?? 0), cycle: S.cycle, ...(th && { ...(th.launch !== writes && { stage: th.launch + 1 }), thread: th.thread }) };
  }

  /** How the page is set up, where the reader has changed it. In a lesson, its steps do the rest. @returns {import("../link.js").Setup} */
  function pageSetup() {
    const w = parseInt(root.getPropertyValue("--dock-w")), h = parseInt(root.getPropertyValue("--dock-h"));
    const dock = { ...(w && { dockwidth: w }), ...(S.tall && below() ? { dockheight: /** @type {const} */ ("full") } : h && { dockheight: h }) };
    if (page.player.lesson) return dock;
    return {
      ...(S.tab !== "start" && { tab: S.tab }), ...(S.speed !== SPEEDS[SPEEDS.length - 1] && !S.fast && { speed: S.speed }), ...(S.more && { closeup: /** @type {const} */ ("open") }),
      ...(S.pane !== "numbers" && { pane: S.pane }), ...(S.folds.all && !S.folds.other.size && { code: /** @type {const} */ ("plain") }), ...(S.level === "core" && S.view && S.mark?.kernel === page.markKernel && { line: S.mark.row + 1 }), ...(S.level === "program" && S.program && { program: S.program }), ...dock,
    };
  }
  /** Sets the page up as a link says; the rest stays as it is. The marked line waits for its program. @param {import("../link.js").Setup} to @param {boolean} lesson  its steps choose all but the dock */
  function setUp(to, lesson) {
    if (to.dockwidth) root.setProperty("--dock-w", Math.max(280, to.dockwidth) + "px"); // the style sheet keeps room for the machine
    if (typeof to.dockheight === "number") root.setProperty("--dock-h", Math.max(120, Math.min(innerHeight - 380, to.dockheight)) + "px");
    S.tall = to.dockheight === "full" && below();
    if (lesson) return;
    if (to.tab) S.tab = to.tab;
    if (to.speed && SPEEDS.includes(to.speed)) S.speed = to.speed;
    if (to.closeup) S.more = true;
    if (to.pane) S.pane = to.pane;
    if (to.program) S.program = to.program;
    // a marked line can be seen, so what it is in isn't folded
    if (to.code || to.line) page.foldAll(!!to.code);
    page.speeds();
  }

  /**
   * How this reader likes the page (U51): it is kept in the browser, in the words of a link, for the
   * next time. Only their own choices are kept, not what a link or a lesson's step sets up.
   */
  let own = /** @type {import("../link.js").Setup} */ ({});
  try { own = setupOf(localStorage.getItem(STORE + "page") ?? ""); } catch { /* none kept */ }
  /** @param {import("../link.js").Setup} now  what was chosen; undefined is as at first */
  function keep(now) {
    own = { ...own, ...now };
    const text = hashOf(null, own);
    try { if (text) localStorage.setItem(STORE + "page", text); else localStorage.removeItem(STORE + "page"); } catch { /* not kept */ }
  }
  /** In a lesson the controls belong to its steps. @param {import("../link.js").Setup} now */
  function keepOutside(now) { if (!page.player.lesson) keep(now); }

  /**
   * The instruction that a link's line is, or -1. In links of v0.1.0 a line of `code=plain` is one of
   * the kernel's comments: it becomes the first line of that part, which is unfolded.
   * @param {string} kernel @param {number} line  from 1 @param {boolean} old
   */
  function lineIn(kernel, line, old) {
    const parts = page.partsOf(kernel);
    if (!old || !parts) return line <= (programs[kernel]?.code.length ?? 0) ? line - 1 : -1;
    // the first comment of the pixels' program has become two since then
    const part = kernel === "raster" && line > 1 ? line + 1 : line;
    if (part > parts.count) return -1;
    S.folds.other.add(`${kernel}.${part}`);
    return parts.of.indexOf(part);
  }

  /** The program in the address that couldn't be read: it stays there until the reader goes on, since a newer version may know it. */ let broken = "";
  /**
   * A link with a program in it (U79). That becomes what is chosen to run, as a guest: what the reader
   * has of their own isn't touched. If it can't be read, the built-in one runs, and the page says so.
   * @param {string} hash
   */
  async function arrive(hash) {
    const zip = zipOf(hash), { mine, ...rest } = page.chosen;
    if (page.mine.get(mine)?.zip !== zip) {
      page.chosen = rest;
      const guest = await page.guestOf(zip);
      if (guest) { page.mine.hold(guest); page.chosen = { ...rest, mine: guest.id }; }
      broken = guest ? "" : zip;
    }
    follow(hash, true);
    if (broken) page.strange("broken");
  }

  /** Goes where a link says. False if it names no place that there is. @param {string} hash @param {boolean} [always]  then it is the laptop: there is something else to run */
  function follow(hash, always = false) {
    const named0 = placeOf(hash), lesson = named0 && "lesson" in named0 ? LESSONS.findIndex((l) => l.id === named0.lesson) : -1, guest = !!page.mine.get(page.chosen.mine)?.zip;
    /** @type {import("../link.js").Place | null} */ const to = always && (!named0 || ("lesson" in named0 && lesson < 0)) ? { view: "laptop" } : named0;
    const wish = setupOf(hash), known = !!to && !("lesson" in to && lesson < 0);
    if (known || Object.keys(wish).length) setUp(wish, lesson >= 0);
    if (!to || !known) { if (hashOf(null, wish)) { named = hash; followed = here(); page.drawDock(); page.draw(); } return false; }
    (async () => {
      while (page.opening || S.freezing) await sleep(PACE);
      if ("lesson" in to) await page.openStep(lesson, page.player.whereIn(lesson, to.step));
      else {
        page.opening = true;
        try {
          // the link's own setup goes before the reader's
          if (page.player.step) { page.putBack(); setUp(wish, false); }
          S.tab = wish.tab ?? "start";
          page.drawDock();
          const inside = to.view === "chip" || to.view === "core", still = inside || STILL.matches || guest || Object.keys(to).length > 1, { p, as } = page.from(to.picture ?? 0);
          await page.openOn(page.chosen, p, as);
          S.freezing = false;
          S.level = to.view;
          if (still) await page.freeze(() => {
            const v = S.view, launch = to.stage === undefined ? v?.image?.thread(0)?.launch : to.stage - 1;
            if (v && to.thread !== undefined && launch !== undefined && to.thread < (v.launches[launch]?.threads ?? 0)) page.choose(launch, to.thread, false);
            if (to.cycle !== undefined) page.seek(to.cycle);
            // the line is one of the program that the view opens on
            const th = page.selected(), kernel = v && th ? v.launches[th.launch].kernel : "", row = wish.line ? lineIn(kernel, wish.line, !!wish.code) : -1;
            if (row >= 0) S.mark = { kernel, row };
            // what somebody else wrote runs on when the reader wants it to (U80)
            if (guest && !v?.failure) S.note = "linked";
          }, 0);
          else page.fullSpeed();
        } finally { page.opening = false; }
      }
      // the address keeps the place until the learner goes on from it
      named = hash; followed = here();
      waiting = false;
      entry();
    })();
    return true;
  }

  // ---- Back and Forward (U52): each view that the reader goes to is an entry in the browser's history
  /** The place that a link named, in its own words, and in those of `place`; the second is null once the learner has gone on. */
  let named = "", followed = /** @type {string | null} */ (null);
  /** The same, of the page as it is now. A link to a whole lesson goes on being true from step to step. */
  function here() {
    const to = place(), link = placeOf(named);
    return hashOf(to && "lesson" in to && !(link && "lesson" in link && link.step) ? { lesson: to.lesson } : to);
  }
  /** Does the address ask for something to run that there isn't? It keeps that until the reader goes on: a newer version may know it. */
  let unknown = !knownRun(page.query);
  /** The entry that the browser is at, counted from the first, and the last one there is. */
  let at = Number(history.state?.n ?? 0), last = at;
  /** The browser is at an entry that the page hasn't got to yet: until then it isn't written to. */
  let waiting = true;
  let presses = 0;

  /** The address of where the page is: a link's own as long as it is true, or else the view. In a lesson the steps choose the view. */
  function address() {
    if (followed !== null && here() !== followed) followed = null;
    if (unknown && followed === null) { unknown = false; page.query = searchOf(page.query, page.chosen); }
    return (page.query || location.pathname) + withZip(followed !== null ? named : page.player.lesson || S.level === "laptop" ? "" : hashOf({ view: S.level }, S.level === "program" && S.program ? { program: S.program } : {}), page.mine.get(page.chosen.mine)?.zip ?? (followed !== null ? broken : ""));
  }
  /** Keeps the browser's entry true to the page; or adds one, for a view that the reader went to. */
  function entry(add = false) {
    if (add) { last = ++at; waiting = false; presses++; history.pushState({ view: S.level, n: at }, "", address()); return; }
    if (waiting || page.opening || S.freezing) return;
    const to = address();
    if (history.state?.view !== S.level || (location.search || location.pathname) + location.hash !== to) history.replaceState({ view: S.level, n: at }, "", to);
  }
  addEventListener("popstate", async (e) => {
    const view = /** @type {Level | undefined} */ (e.state?.view), mine = ++presses;
    waiting = true;
    // no entry of the page's own: a link was put into the address, and hashchange follows it
    if (!view) { last = ++at; return; }
    const step = Math.sign(e.state.n - at);
    at = e.state.n;
    while (page.opening || S.freezing) await sleep(PACE);
    if (mine !== presses) return;
    waiting = false;
    // the view may be under a dialog
    for (const d of /** @type {NodeListOf<HTMLDialogElement>} */ (document.querySelectorAll("dialog[open]"))) d.close();
    const b = /** @type {HTMLButtonElement | null} */ ($("levels").querySelector(`[data-v=${view}]`));
    if (view !== S.level && b && !b.disabled) { page.go(view, true); return; }
    // nothing would change, or a lesson hasn't come to that view yet: on to the next one
    entry();
    if (step < 0 ? at > 0 : step > 0 && at < last) history.go(step);
  });
  addEventListener("hashchange", () => {
    if (history.state?.view) return; // Back or Forward
    followed = null;
    if (zipOf(location.hash)) { arrive(location.hash); return; }
    if (!follow(location.hash)) { waiting = false; entry(); }
  });

  /** The page begins: the GPU runs, unless the reader's system asks for less motion, or a link says where to begin. */
  function begin() {
    setUp(own, false);
    page.texts();
    // a lesson brings what it runs; a moment of something else would be a wrong one here
    const asked = placeOf(location.hash);
    if (unknown && !(asked && "lesson" in asked)) { named = location.hash; followed = here(); waiting = false; page.strange(); }
    else if (zipOf(location.hash)) { waiting = true; arrive(location.hash); }
    else if (page.lost && !(asked && "lesson" in asked)) { page.query = searchOf(page.query, page.chosen); waiting = follow(location.hash); page.strange("gone"); }
    else waiting = follow(location.hash);
    if (waiting) { /* a link says where to begin */ }
    else (async () => {
      // what the reader has made of the programs, the last time
      if (page.hasOwn(page.chosen)) { page.opening = true; try { await page.openOn(page.chosen); S.freezing = false; } finally { page.opening = false; } S.live = true; }
      if (STILL.matches) { const r = await client.run(); if (r) { page.shown(r); page.freeze(); } } else page.turn();
    })();
  }

  return { keepOutside, entry, place, pageSetup, keep, begin };
}
