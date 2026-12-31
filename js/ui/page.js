// The page: its state, and what each control does (docs/ui-design.md, Part 3). The views
// draw; this decides what they show.
//
// While the GPU runs, the page asks the Worker for one frame at a time and shows each
// result. Freezing runs the frame on the screen again, recording everything; from then on
// the views read the recording, at the cycle the player is at.
//
// Its parts are in js/ui/page/, one file for each. They share the one object that is made
// here; js/ui/page/state.js says what is in it.
import { RUNS } from "../run/gpu.js";
import { givenPoints } from "./frozen.js";
import { controlsPart } from "./page/controls.js";
import { dialogsPart } from "./page/dialogs.js";
import { dockPart } from "./page/dock.js";
import { canvas } from "./page/dom.js";
import { edgePart } from "./page/edge.js";
import { editorPart } from "./page/editor.js";
import { lessonPart } from "./page/lesson.js";
import { panelPart } from "./page/panel.js";
import { placePart } from "./page/place.js";
import { programPart } from "./page/program.js";
import { runPart } from "./page/run.js";
import { selectPart } from "./page/select.js";
import { createState, keyOf } from "./page/state.js";
import { textsPart } from "./page/texts.js";
import { timePart } from "./page/time.js";
import { viewPart } from "./page/view.js";

/** @typedef {import("./page/state.js").Page} Page */

/** @param {import("./page/state.js").Start} o */
export function startPage(o) {
  const { choice, params } = o, W = params.width, H = params.height, MIDDLE = Math.floor(H / 2) * W + Math.floor(W / 2);
  /** @type {import("./frozen.js").Described} */ const workload = RUNS[choice.runs ?? "cube"].workload;
  const S = createState(MIDDLE), timings = { pictures: [], freeze: [] };
  /** @satisfies {import("./page/state.js").Start & import("./page/state.js").Shared} */
  const shared = {
    ...o, S, W, H, PIXELS: W * H, MIDDLE, timings, workload,
    opened: { key: keyOf(choice), free: true, base: 0 }, took: { frame: 0, is: 0, was: 0 }, chosen: choice, given: givenPoints(workload, params),
    curve: new Float64Array(0), setting: null, wanted: null, opening: false, stage: null, loading: true,
    stepPlace: -1, markKernel: "", viewTip: "", cardHtml: "", query: location.search,
  };
  // the parts add what is still missing, before anything is called
  const page = /** @type {Page} */ (/** @type {unknown} */ (shared));
  // for the tools that try the page
  Object.assign(globalThis, { glassGpu: { state: S, timings } });

  function draw() {
    const had = document.activeElement;
    // the step is done: the time stops, so that the stage shows what the card says
    if (page.player.update()) S.playing = false;
    page.entry();
    if (S.trying && S.other && S.cycle >= S.other.view.end - 1) { S.trying = false; page.player.tried(S.other.view.end); }
    page.drawControls();
    page.drawThumb();
    page.drawTrail();
    page.drawCloseup();
    page.drawView();
    page.drawEditor();
    page.drawTimeline();
    if (S.tab === "lessons" && page.player.step) page.drawCard();
    // focus never moves by itself; but when the part that has it goes away, the stage takes it (U17)
    if (had instanceof HTMLElement && had.closest("#stage, .player") && !had.getClientRects().length) (S.level === "program" ? /** @type {HTMLElement} */ (document.querySelector("#program .field")) : canvas("view")).focus({ preventScroll: true });
  }

  page.draw = draw;
  // the lessons take their hold of the page from the parts before them
  for (const part of [runPart, selectPart, programPart, editorPart, viewPart, timePart, panelPart, lessonPart, dockPart, controlsPart, textsPart, dialogsPart, placePart]) Object.assign(page, part(page));
  edgePart(page);
  page.begin();
}
