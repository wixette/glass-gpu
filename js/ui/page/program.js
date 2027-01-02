// The code panel (U16, U64): which parts are folded, which line is marked, and the way from one
// instruction to the next. js/ui/code.js draws it.
import { locale, t } from "../../l10n/l10n.js";
import { codePanel } from "../code.js";
import { $, icon } from "./dom.js";

/** @typedef {import("./state.js").Page} Page */
/** @typedef {import("../frozen.js").Frozen} Frozen */

/**
 * @param {Page} page
 * @returns {Pick<Page, "runs" | "updateCode" | "foldAll" | "goInstruction" | "stepCycle" | "partsOf">}
 */
export function programPart(page) {
  const { S, programs } = page;

  const code = codePanel($("code"), {
    mark: (row) => { S.mark = row < 0 || !page.markKernel ? null : { kernel: page.markKernel, row }; page.drawView(); },
    go: (dir) => goMarked(dir),
    fold: (part, folded) => { foldPart(page.markKernel, part + 1, folded); hideMark(); page.drawView(); },
    foldAll: (folded) => { foldAll(folded); page.keepOutside({ code: folded ? "plain" : undefined }); page.drawView(); },
  }, { open: icon("keyboard_arrow_down"), folded: icon("chevron_right"), foldAll: icon("unfold_less"), unfoldAll: icon("unfold_more") });
  /** The comments of a kernel's parts, if it has them. @param {string} kernel */
  const partsOf = (kernel) => { const p = programs[kernel]?.plain; return p && !p.errors.length ? p : null; };
  /** A number for each program that was ever shown: after a change, the lines are others. @type {WeakMap<object, number>} */ const versions = new WeakMap();
  let shown = 0;
  const versionOf = (/** @type {object} */ p) => { const n = versions.get(p) ?? ++shown; versions.set(p, n); return n; };
  // what stands before the first comment, in a program of the learner's, belongs to no part
  const folded = (/** @type {string} */ kernel, /** @type {number} */ part) => part > 0 && S.folds.all !== S.folds.other.has(`${kernel}.${part}`);
  /** @param {string} kernel @param {number} part  from 1 @param {boolean} folded */
  function foldPart(kernel, part, folded) { S.folds.other[folded === S.folds.all ? "delete" : "add"](`${kernel}.${part}`); }
  /** @param {boolean} all */
  function foldAll(all) { S.folds.all = all; S.folds.other.clear(); hideMark(); }
  /** A line that is folded away can't stay marked. */
  function hideMark() { const p = S.mark && partsOf(S.mark.kernel); if (S.mark && p && folded(S.mark.kernel, p.of[S.mark.row])) S.mark = null; }
  /**
   * The cycle that the learner has stepped to, until the program is drawn in it: a step unfolds the
   * part that the selected warp is in, as a debugger does. Playing unfolds nothing, since the list
   * would jump, and a part that is folded by hand stays so until the next step (U64).
   */
  let steppedTo = -1;
  const edit = /** @type {HTMLButtonElement} */ ($("code").querySelector(".edit"));
  // at the marked line, or else where the selected warp is
  edit.onclick = () => page.openProgram(page.markKernel, S.mark?.kernel === page.markKernel ? S.mark.row : Math.max(0, warpRow));
  let warpRow = -1;
  /** What the code panel shows now. */
  let markWhen = { earlier: -1, later: -1, now: false }, markPlace = -1, markLane = 0;

  /**
   * The cycles before and after this one in which a warp place runs an instruction that matches.
   * @param {Frozen} v @param {number} launch @param {number} place @param {number} cycle @param {(pc: number) => boolean} match
   */
  function runs(v, launch, place, cycle, match) {
    const { issues } = v.trace.recording, info = v.launches[launch];
    let earlier = -1, later = -1;
    for (let i = v.trace.issuesIn(cycle + 1, info.end)[0]; i < issues.cycle.length && issues.cycle[i] < info.end; i++) if (issues.warp[i] === place && match(issues.pc[i])) { later = issues.cycle[i]; break; }
    for (let i = v.trace.issuesIn(info.start, cycle)[1] - 1; i >= 0 && issues.cycle[i] >= info.start; i--) if (issues.warp[i] === place && match(issues.pc[i])) { earlier = issues.cycle[i]; break; }
    return { earlier, later };
  }

  /** @param {Frozen} v @param {number} launch @param {string} kernel @param {import("../core.js").WarpNow[]} warps @param {number} sel @param {number} lane */
  function updateCode(v, launch, kernel, warps, sel, lane) {
    const p = programs[kernel], parts = partsOf(kernel);
    // the machine's answer for a cycle comes a little after the step
    if ((S.machine?.cycle ?? S.cycle) === steppedTo) {
      const { who, pc } = warps[sel];
      if (parts && who && pc >= 0 && parts.of[pc]) foldPart(kernel, parts.of[pc], false);
      steppedTo = -1;
    }
    const mark = S.mark && S.mark.kernel === kernel ? S.mark.row : -1, x = warps[sel];
    warpRow = x.who ? x.pc : -1;
    edit.disabled = !!page.player.step && page.player.step.tools !== "program"; edit.title = t(edit.disabled ? "edit.notInLesson" : "edit.openTip");
    page.markKernel = kernel; markPlace = x.place; markLane = Math.max(0, lane);
    markWhen = mark < 0 ? { earlier: -1, later: -1, now: false } : { ...runs(v, launch, x.place, S.machine?.cycle ?? S.cycle, (pc) => pc === mark), now: !!x.issued && x.pc === mark };
    code.update({
      key: `${kernel} ${locale()} ${page.config.warps} ${versionOf(p)}`, alone: page.alone(), title: kernel, rows: p.code, labels: p.labels,
      parts: Array.from({ length: parts?.count ?? 0 }, (_, i) => ({ text: parts?.texts?.[i] ?? t(`plain.${p.file ?? kernel}.${i + 1}`), from: parts?.of.indexOf(i + 1) ?? 0, to: parts?.of.lastIndexOf(i + 1) ?? 0, folded: folded(kernel, i + 1) })),
      warps: warps.map((w) => ({ row: w.who ? w.pc : -1, state: w.state })), selected: sel, mark, when: markWhen,
    });
  }

  /** Goes to the cycle before or after this one in which the selected warp runs the marked line, and keeps that warp selected. @param {-1 | 1} dir */
  function goMarked(dir) {
    goWith(markPlace, dir > 0 ? markWhen.later : markWhen.earlier);
  }

  /** Goes to the selected warp's instruction before or after this cycle (U18). @param {-1 | 1} dir */
  function goInstruction(dir) {
    const v = S.view;
    if (!v || page.stepPlace < 0) return;
    const { earlier, later } = runs(v, v.trace.launchAt(S.cycle), page.stepPlace, S.cycle, () => true);
    steppedTo = dir > 0 ? later : earlier;
    goWith(page.stepPlace, steppedTo);
  }

  /** Goes to a cycle and keeps a warp place selected, whichever threads are in it then. @param {number} place @param {number} to */
  function goWith(place, to) {
    const v = S.view;
    if (!v || to < 0 || page.player.locked) return;
    S.playing = false; S.fresh = false; S.note = false;
    S.cycle = to;
    const th = page.selected(), who = v.trace.warpIn(place, to), launch = v.trace.launchAt(to);
    if (who && !(th && th.launch === launch && th.thread >= who.thread && th.thread < who.thread + who.threads)) page.choose(launch, who.thread + Math.min(markLane, who.threads - 1), false);
    else page.draw();
  }

  const stepCycle = (/** @type {-1 | 1} */ dir) => { S.playing = false; page.seek(S.cycle + dir); if (S.level === "core") { steppedTo = S.cycle; page.drawView(); } };

  return { runs, updateCode, foldAll, goInstruction, stepCycle, partsOf };
}
