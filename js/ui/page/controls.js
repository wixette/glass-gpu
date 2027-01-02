// The bar above the view, the player under it, and the status line: what they say, and what pressing
// them does.
import { listed, num, t } from "../../l10n/l10n.js";
import { createSelect } from "../dropdown.js";
import { $, TICK, arrows, canvas, icon, phone } from "./dom.js";
import { SPEEDS } from "./state.js";

/** @typedef {import("./state.js").Page} Page */
/** @typedef {import("./state.js").Level} Level */
/** @typedef {import("./dom.js").Icon} Icon */

/**
 * @param {Page} page
 * @returns {Pick<Page, "clockAbove" | "drawControls" | "play" | "pace">}
 */
export function controlsPart(page) {
  const { S, PIXELS } = page;

  /** What stopped the GPU, or one of two that are compared, once the time has come to it (U71). */
  function failedNow() {
    const v = [S.view, S.other?.view].find((x) => x?.failure && S.cycle >= x.end - 1), f = v?.failure;
    if (!f) return "";
    return page.failureText(f);
  }

  /** A button whose label changes keeps the room of its longest label, so its neighbors stay put. @param {string} id @param {[Icon, string][]} labels @param {number} k */
  function label(id, labels, k) {
    const b = $(id);
    b.setAttribute("aria-label", labels[k][1]);
    const html = labels.map(([i, s], n) => `<span style="visibility:${n === k ? "visible" : "hidden"}" aria-hidden="${n !== k}">${icon(i)}<span class="txt">${s}</span></span>`).join("");
    if (b.dataset.html !== html) { b.innerHTML = html; b.dataset.html = html; }
  }

  /** What the player's controls say when they can be used. @type {Record<string, string>} */
  const TIPS = { play: "player.playTip", back: "player.back", step: "player.step", speed: "player.speed", more: "player.moreTip" };

  /** The clock stands above the timeline, not beside the buttons: as in css/style.css. */
  const clockAbove = () => $("timeline").clientWidth <= 560;

  const camera = $("camera");
  camera.addEventListener("click", (e) => {
    const b = /** @type {HTMLElement} */ (e.target).closest("button"), it = page.byHand();
    if (!b || !it) return;
    if (b.dataset.do === "home") it.reset(); else it.zoom(b.dataset.do === "in" ? 1.25 : 1 / 1.25);
  });

  /** The bar above the view: its name, what it shows now, and what can be done with it. */
  function drawBar() {
    const v = S.view, at = S.level, core = page.selectedCore();
    $("viewbar").classList.toggle("incore", at === "core" && !!v);
    $("viewbar").classList.toggle("inprog", at === "program");
    $("viewTitle").textContent = at === "core" && v ? t("chip.core", { n: core + 1 }) : t(`rail.${at}`);
    $("viewText").hidden = at === "core" && !!v;
    const { changed, waiting } = at === "program" ? page.textState() : { changed: false, waiting: false };
    $("viewText").textContent = S.freezing ? "" : S.other ? t("stage.compare") : at === "laptop" ? t(page.byHand() || page.loading ? "view.laptop" : "view.laptop.still") : at === "chip" ? t("view.chip") : at === "picture" ? (v ? t("picture.done", { done: v.done(S.cycle), all: PIXELS }) : t("picture.running")) : waiting ? t("edit.waiting") : changed ? t("edit.changed") : "";
    camera.hidden = !page.byHand() && !(page.loading && at === "laptop");
    const open = $("openCore");
    open.hidden = at !== "chip" || !v || !!S.other;
    const says = t("chip.open", { n: core + 1 }), span = /** @type {HTMLElement} */ (open.firstElementChild);
    if (span.textContent !== says) span.textContent = says;
    open.toggleAttribute("disabled", !!page.player.step?.knows && !page.player.step.knows.includes("core"));
    open.title = open.hasAttribute("disabled") ? t("lesson.levelLater") : "";
  }

  function drawControls() {
    drawBar();
    const frozen = !!S.view && !S.freezing, step = page.player.step, use = step && !page.player.done && !page.player.locked && !page.player.away ? step.use : undefined;
    document.body.classList.toggle("live", S.live);
    // a drag turns the laptop; elsewhere the view is only pressed
    page.stage?.drag(page.byHand() ? canvas("view") : null);
    // the panel at the stage's right: the trail of the picture, or the code of a core
    document.body.classList.toggle("hasside", (S.level === "picture" && !S.other) || page.codeBeside() || (S.level === "program" && $("stage").clientWidth >= 760));
    // a narrow core view shows its numbers, its code or (on a phone) its registers in turn
    $("steps").hidden = S.level !== "core" || !S.view;
    $("panes").hidden = S.level !== "core" || !S.view || page.codeBeside();
    if (!page.lowStage() && S.pane === "registers") S.pane = "numbers";
    for (const b of $("panes").querySelectorAll("button")) {
      b.setAttribute("aria-pressed", String(b.dataset.v === S.pane));
      /** @type {HTMLElement} */ (b).hidden = b.dataset.v === "registers" && !page.lowStage();
    }
    document.body.classList.toggle("tall", S.tall);
    // the stage's name says what its keys do here (U17)
    const tip = t(S.other ? "stage.compare" : `stage.${S.level}`);
    if (tip !== page.viewTip) { page.viewTip = tip; canvas("view").setAttribute("aria-label", tip); }
    for (const b of $("levels").querySelectorAll("button")) {
      const v = /** @type {Level} */ (b.dataset.v), own = v === "program" && !!step && step.tools !== "program", later = !own && !!step?.knows && !step.knows.includes(v), not = !!S.other && v !== "picture" && v !== "chip";
      b.classList.toggle("on", v === S.level);
      if (v === S.level) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current");
      b.classList.toggle("asked", use === v);
      b.disabled = own || later || not;
      b.title = own ? t("edit.notInLesson") : later ? t("lesson.levelLater") : not ? t("compare.notHere") : "";
    }
    const tab = /** @type {HTMLElement} */ ($("tabs").querySelector("[data-v=lessons]")), name = /** @type {HTMLElement} */ (tab.querySelector("span"));
    tab.classList.toggle("busy", !!step && S.tab !== "lessons");
    // in a lesson its tab says which, also when the lesson's name has scrolled away (U69)
    name.textContent = name.dataset.text = page.player.lesson ? t("lesson.number", { n: page.player.lesson.number }) : t("tab.lessons");
    for (const id of ["freeze", "play", "next", "timeline", "run"]) $(id).classList.toggle("asked", use === id);
    // amber is for the next thing to press (U19): in a lesson, the step or its card says what that is
    // where one writes a program, that is Run
    const write = S.level === "program";
    for (const [id, first] of /** @type {[string, boolean][]} */ ([["freeze", !step && !frozen], ["play", !step && frozen]])) { $(id).classList.toggle("first", first); $(id).classList.toggle("go", first && !write); }
    // what runs, and on which GPU, belongs to the lesson (U12)
    for (const [id, tip] of [["pick", "pick.title"], ["setup", "setup.title"]]) { $(id).toggleAttribute("disabled", !!step); $(id).title = step ? t("lesson.gpuFixed") : t(tip); }
    $("sheet").setAttribute("aria-labelledby", `tab-${S.tab}`);
    // most of References is to be read, so the keys that scroll need the sheet itself
    if (S.tab === "refs") $("sheet").tabIndex = 0; else $("sheet").removeAttribute("tabindex");
    for (const b of $("tabs").querySelectorAll("button")) { const on = b.dataset.v === S.tab; b.classList.toggle("on", on); b.setAttribute("aria-selected", String(on)); /** @type {HTMLElement} */ (b).tabIndex = on ? 0 : -1; }
    label("freeze", [["ac_unit", t("player.freeze")], ["fast_forward", t("player.full")]], S.live ? 0 : 1);
    label("play", [["play_arrow-fill", t("player.play")], ["pause-fill", t("player.pause")]], S.playing ? 1 : 0);
    $("freeze").toggleAttribute("disabled", S.freezing || !(S.shown || S.trouble) || !!S.other || page.player.locked);
    $("freeze").title = S.other ? t("compare.notHere") : page.player.locked ? t("lesson.guessFirst") : S.live ? "" : t("player.fullTip");
    $("more").setAttribute("aria-expanded", String(S.more && frozen && !S.other));
    for (const id of ["play", "back", "step", "speed", "more"]) {
      const not = id === "more" && !!S.other, key = $(id).getAttribute("aria-keyshortcuts");
      $(id).toggleAttribute("disabled", !frozen || page.player.locked || not);
      $(id).title = !frozen ? t("player.freezeFirst") : page.player.locked ? t("lesson.guessFirst") : not ? t("compare.notHere") : `${t(id === "play" && S.playing ? "player.pause" : TIPS[id])}${key ? ` (${key})` : ""}`;
    }
    pace.set(String(S.speed));
    // how long the slower GPU takes is what the learner guesses
    const above = clockAbove(), few = canvas("timeline").clientWidth < 760;
    // a number keeps the room of the largest one it can be, so that the buttons beside it stay put
    const wide = (/** @type {number} */ n, /** @type {number} */ most) => { const s = num(n), like = num(Math.max(n, most)); return like.slice(0, like.length - s.length).replace(/\d/g, "\u2007").replace(/[^\u2007]/g, "\u2008") + s; };
    $("clock").textContent = S.view && page.secret() ? (above ? num(S.cycle) : t("clock.secret", { cycle: wide(S.cycle, 10000) })) : S.view
      ? (above ? num(S.cycle) : t(few ? "clock.frozenShort" : "clock.frozen", { cycle: wide(S.cycle, page.end() - 1), end: page.end() - 1 }))
      : S.shown ? (above ? num(S.shown.cycles) : t(few ? "clock.liveShort" : "clock.live", { cycles: wide(S.shown.cycles, 10000) })) : "";
    const th = page.selected();
    const failed = S.freezing ? "" : failedNow();
    let says = "";
    if (S.freezing) says = t("status.freezing");
    else if (S.trouble) says = t("status.trouble", { message: S.trouble });
    else if (page.player.ready && page.player.locked) says = t("status.guess");
    else if (failed) says = failed;
    else if (S.other) says = t(S.other.points ? "status.compareSame" : "status.compare");
    // Play isn't full speed made slow: it goes through the frozen picture again (U60). In a lesson, the step says what is seen
    else if (S.playing && S.view && !step) says = t(`status.playing${phone() ? "Short" : ""}`);
    else if (S.note && S.view) says = t(`status.${S.note}${phone() ? "Short" : ""}`, { thread: th?.thread ?? 0, core: page.selectedCore() + 1 });
    else if (S.view?.first && !S.other && !S.playing && S.cycle === S.view.first) says = t("status.early", { cycle: S.view.first });
    else if (!S.view) says = t("status.running");
    // a program of the reader's own may leave pixels out (U76)
    else if (!th) says = t("trail.nobody");
    else {
      const place = S.view.recordOf(th.launch, th.thread), region = place?.held.region;
      const r = place?.record ?? th.thread, width = region?.kind === "image" || region?.kind === "map" ? region.width : 1;
      const name = region ? t(`region.${region.name}.name`, { n: r + 1, x: r % width, y: Math.floor(r / width) }) : t("trail.thread", { n: th.thread });
      const where = { name, thread: th.thread, core: th.core + 1, warp: th.warp + 1, lane: th.lane + 1, cycle: th.made };
      says = t(`status.thread${page.alone() ? "Alone" : ""}${phone() || th.made < 0 ? "Short" : th.made <= S.cycle ? "" : "Later"}`, where);
    }
    // written only when it changes, or a screen reader would say it again and again
    if ($("status").textContent !== says) $("status").textContent = says;
    $("status").setAttribute("aria-live", S.live ? "off" : "polite");
    $("status").classList.toggle("failed", !S.freezing && !!S.trouble || !!failed && says === failed);
    // the time, as a slider says it
    for (const id of ["timeline", "closeup"]) {
      const v = S.view, now = v ? S.cycle : 0, e = $(id);
      const says = v ? listed([page.stageName(v.launches[v.trace.launchAt(S.cycle)].kernel), page.secret() ? t("clock.secret", { cycle: num(now) }) : t("clock.frozen", { cycle: num(now), end: num(page.end() - 1) })]) : t("timeline.freezeFirst");
      for (const [k, s] of [["valuemin", page.start()], ["valuemax", page.secret() || !v ? now : page.end() - 1], ["valuenow", now], ["valuetext", says], ["disabled", !v]]) e.setAttribute(`aria-${k}`, String(s));
    }
    page.speak();
  }

  $("levels").addEventListener("click", (e) => {
    const b = /** @type {HTMLElement} */ (e.target).closest("button");
    if (b && !b.hasAttribute("disabled")) page.go(/** @type {Level} */ (b.dataset.v));
  });
  $("tabs").addEventListener("click", (e) => {
    const b = /** @type {HTMLElement} */ (e.target).closest("button");
    if (b) { S.tab = /** @type {typeof S.tab} */ (b.dataset.v); page.drawDock(); drawControls(); }
  });

  arrows($("levels"), "button:enabled");
  arrows($("trail"), "button:enabled");
  // the tabs are one stop, and going to a tab opens it
  arrows($("tabs"), "button", (b) => b.click());
  $("openCore").onclick = () => page.go("core");
  $("pick").onclick = () => page.pick();
  $("setup").onclick = () => page.setup();
  $("panes").addEventListener("click", (e) => {
    const b = /** @type {HTMLElement} */ (e.target).closest("button");
    if (b) { S.pane = /** @type {typeof S.pane} */ (b.dataset.v); page.draw(); }
  });
  $("freeze").onclick = () => {
    if (S.live) { page.freeze(); return; }
    // from inside the chip this goes back to the laptop, and it is the reader who goes
    if (S.level === "chip" || S.level === "core") { S.level = "laptop"; page.entry(true); }
    page.fullSpeed();
  };
  $("prev").onclick = () => page.goInstruction(-1);
  $("next").onclick = () => page.goInstruction(1);
  $("more").onclick = () => { S.more = !S.more; page.keepOutside({ closeup: S.more ? "open" : undefined }); page.draw(); };

  $("back").onclick = () => page.stepCycle(-1);
  $("step").onclick = () => page.stepCycle(1);
  const pace = createSelect($("speed"), $("speeds"), { tick: TICK, arrow: icon("keyboard_arrow_down") }, (v) => { S.speed = Number(v); if (SPEEDS.includes(S.speed)) page.keepOutside({ speed: S.speed === SPEEDS[SPEEDS.length - 1] ? undefined : S.speed }); });
  $("trail").addEventListener("click", (e) => {
    if (/** @type {HTMLElement} */ (e.target).closest(".watch")) { page.watch(); return; }
    const b = /** @type {HTMLElement} */ (e.target).closest("button[data-launch]");
    if (b instanceof HTMLElement) page.choose(Number(b.dataset.launch), Number(b.dataset.thread));
  });

  // playing a frozen frame: so many cycles a second, until its end
  let before = 0, carry = 0, next = 0;
  /** @param {number} now */
  function tick(now) {
    if (!S.playing || !S.view) return;
    carry += ((now - before) / 1000) * S.speed;
    before = now;
    const d = Math.floor(carry);
    carry -= d;
    if (d) page.seek(S.cycle + d);
    // between two cycles, the lanes go on fading
    else if (S.level === "chip" || S.level === "core") page.drawView();
    if (S.cycle >= page.end() - 1) { S.playing = false; page.draw(); return; }
    if (!S.playing) return;
    next = requestAnimationFrame(tick);
  }
  $("play").onclick = play;
  // the player's keys work while the focus is anywhere in the machine's frame, and nowhere else (U44):
  // the dock, and an editor to come, keep every key
  /** @type {HTMLElement} */ (document.querySelector(".machine")).addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !S.view || /** @type {HTMLElement} */ (e.target).closest("[role=listbox], input, textarea")) return;
    // on a keyboard with other letters, the key in the same place
    const key = e.key.toLowerCase(), k = key === "k" || (key > "\x7f" && e.code === "KeyK"), d = /** @type {Record<string, -1 | 1>} */ ({ ",": -1, ".": 1 })[key];
    if (!k && !d) return;
    e.preventDefault();
    if (k) { if (!e.repeat) play(); } else page.stepCycle(d);
  });
  function play() {
    if (!S.view || page.player.locked) return;
    S.playing = !S.playing;
    if (S.playing) {
      if (S.cycle >= page.end() - 1) S.cycle = page.start();
      before = performance.now(); carry = 0;
      // paused and played again within one frame: only one goes on
      cancelAnimationFrame(next);
      next = requestAnimationFrame(tick);
    }
    page.draw();
  }

  return { clockAbove, drawControls, play, pace };
}
