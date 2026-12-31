// Playing a lesson: which step it is at, what has been done and guessed, and when Next
// opens (docs/ui-design.md, "Lessons"; U12). It touches no page: the page and the tests
// give it the same kind of scene (lessons.js), so both run the same lessons the same way.

/** @typedef {import("./lessons.js").Lesson} Lesson */
/** @typedef {import("./lessons.js").Step} Step */
/** @typedef {import("./lessons.js").Scene} Scene */
/** @typedef {import("./lessons.js").From} From */
/** @typedef {import("./lessons.js").Values} Values */

/**
 * What is kept of a step. `values` are the numbers of its last text, as they were measured
 * when it was done, so that the text stays true when the learner goes on from there.
 * `best` is the fewest cycles that a GPU of the learner's own has needed (U36).
 * `hits` are the questions of a quiz that were answered right.
 * It outlasts a visit: a step that is opened again begins anew, and `done` only says that Next is open there.
 * @typedef {{done?: boolean, guess?: number, hit?: boolean, hits?: number, best?: number}} Entry
 */
/** What has happened since the step was opened; `right` is the guess that was the right one. A quiz is at its question `asked`, with an answer for each one so far. @typedef {{done?: boolean, guess?: number, right?: number, values?: Values, asked?: number, answers?: number[]}} Visit */
/** The lessons that a log is about: those before v0.0.6 were others, so what was kept of them says nothing here. */
const EDITION = 2;
/** What is kept between visits. @typedef {{edition: number, entries: Record<string, Entry>, last: {lesson: number, step: number} | null}} Log */

/** Numbers that every text can use: the GPU's and the picture's. @param {Scene} s @returns {Values} */
function common(s) {
  const { cores, lanes, warps, channels, latency, alu } = s.config;
  const width = s.view?.width ?? 0, height = s.view?.height ?? 0;
  return { cores, lanes, warps, channels, latency, alu, width, height, pixels: width * height };
}

/**
 * @param {Lesson[]} lessons
 * @param {Scene} scene
 * @param {Log} log  changed in place
 * @param {() => void} [keep]  called when it has changed
 */
export function createPlayer(lessons, scene, log, keep = () => {}) {
  /** @type {{lesson: number, step: number} | null} */ let at = null;
  /** @type {From} */ let from = { cycle: 0, pixel: 0, core: 0 };
  /** @type {Values} */ let facts = {};
  /** The frozen picture the step began with; null for a step that begins at full speed. @type {Scene["view"]} */ let began = null;
  let ready = false;
  /** @type {Visit} */ let visit = {};

  const key = (/** @type {number} */ l, /** @type {number} */ s) => `${lessons[l].id}.${lessons[l].steps[s].id}`;
  const step = () => (at ? lessons[at.lesson].steps[at.step] : null);
  /** @returns {Entry} */
  const entry = () => (at ? log.entries[key(at.lesson, at.step)] ?? {} : {});
  /** @param {Entry} change */
  const note = (change) => { if (at) { log.entries[key(at.lesson, at.step)] = { ...entry(), ...change }; keep(); } };
  /** A guess comes before the run. */
  const locked = () => step()?.kind === "guess" && !visit.done && visit.guess === undefined;
  /** The learner let the GPU run on, or froze another picture. */
  const away = () => ready && !!began && scene.view !== began;

  const player = {
    get at() { return at; },
    get lesson() { return at ? lessons[at.lesson] : null; },
    get step() { return step(); },
    get entry() { return entry(); },
    get facts() { return facts; },
    get ready() { return ready; },
    /** What has happened in this step since it was opened. */
    get visit() { return visit; },
    get done() { return !!visit.done; },
    /** It was done before, or now: Next is open. */
    get passed() { return !!entry().done; },
    get locked() { return locked(); },
    get away() { return away(); },
    /** Until a comparison is over, nothing on the page may say how it ends. */
    get secret() { const s = step(); return s?.secret === "always" || (!!(s?.other || s?.secret) && !visit.done); },

    /** Goes to a step. The page then brings the machine to where it begins, and calls `begin`. @param {number} lesson @param {number} n */
    open(lesson, n) {
      at = { lesson, step: n };
      ready = false;
      visit = {};
      log.last = { ...at };
      keep();
    },
    /** The machine is where the step begins. */
    begin() {
      const s = step();
      if (!s) return;
      from = { cycle: scene.cycle, pixel: scene.pixel, core: scene.core() };
      began = s.live ? null : scene.view;
      facts = { ...common(scene), ...s.facts?.(scene) };
      ready = true;
      if (s.kind === "end") { visit.done = true; note({ done: true }); }
    },
    /** @param {number} k */
    guess(k) {
      const s = step();
      if (s?.kind === "quiz" && ready && s.answers && visit.guess === undefined && k >= 0 && k < 3) {
        const asked = visit.asked ?? 0, answers = [...(visit.answers ?? []), k], done = answers.length === s.answers.length;
        visit = { asked, answers, guess: k, right: s.answers[asked], ...(done && { done }) };
        // here too, the first answers are the ones that count
        if (done) note({ done: true, ...(!entry().done && { hits: answers.filter((a, i) => a === s.answers?.[i]).length }) });
      }
      if (s?.kind === "guess" && ready && !visit.done && k >= 0 && k < (s.options ?? 0)) visit = { ...visit, guess: k };
    },
    /** A quiz goes on to its next question, once this one is answered. True if it did. */
    ask() {
      if (step()?.kind !== "quiz" || visit.guess === undefined || visit.done) return false;
      visit = { asked: (visit.asked ?? 0) + 1, answers: visit.answers };
      return true;
    },
    /** Looks at the machine. True if the step has just been done. */
    update() {
      const s = step();
      if (!s?.check || !ready || visit.done || locked() || away()) return false;
      if (!s.live && !scene.view) return false;
      if (!s.check(scene, from)) return false;
      visit = { ...visit, done: true, values: { ...common(scene), ...facts, ...s.values?.(scene, from) }, ...(s.right && { right: s.right(scene) }) };
      // the first guess is the one that counts
      note({ done: true, ...(s.right && !entry().done && { guess: visit.guess, hit: visit.right === visit.guess }) });
      return true;
    },
    /** "Do it for me": does the task, on the same machine. */
    solve() { if (ready && !visit.done && !locked() && !away()) step()?.solve?.(scene, from); },
    /** "Restart lesson": forgets all its steps. The page then opens the first one. @param {number} lesson */
    restart(lesson) { lessons[lesson].steps.forEach((_, s) => delete log.entries[key(lesson, s)]); keep(); },
    /** A GPU of the learner's own has drawn the picture. @param {number} cycles */
    tried(cycles) { if (cycles < (entry().best ?? Infinity)) note({ best: cycles }); },
    leave() { at = null; ready = false; began = null; },

    /** @param {number} lesson  how many of its steps are done */
    doneIn: (lesson) => lessons[lesson].steps.filter((_, s) => log.entries[key(lesson, s)]?.done).length,
    /** @param {number} lesson @param {number} s */
    isDone: (lesson, s) => !!log.entries[key(lesson, s)]?.done,
    /** Can be opened: it was done, or all before it were. @param {number} lesson @param {number} s */
    isOpen: (lesson, s) => player.isDone(lesson, s) || lessons[lesson].steps.slice(0, s).every((_, i) => player.isDone(lesson, i)),
    /** Where a link to a lesson opens it: at the step that it names, counted from 1, whatever was done before it (U73); or else where the learner left off, or at the first that isn't done. @param {number} lesson @param {number} [named] @returns {number} */
    whereIn(lesson, named) {
      const { last } = log, { steps } = lessons[lesson];
      if (named && named <= steps.length) return named - 1;
      if (last?.lesson === lesson && last.step < steps.length - 1) return last.step;
      return Math.max(0, steps.findIndex((_, s) => !player.isDone(lesson, s)));
    },
    /** The lesson's guesses that were run and its questions that were answered, and how many were right. @param {number} lesson */
    guesses(lesson) {
      let all = 0, hit = 0;
      lessons[lesson].steps.forEach((x, s) => {
        const e = log.entries[key(lesson, s)];
        if (e?.done && e.guess !== undefined) { all++; hit += e.hit ? 1 : 0; }
        if (e?.done && x.answers) { all += x.answers.length; hit += e.hits ?? 0; }
      });
      return { all, hit };
    },
    /** Where a returning learner goes on: the step they were at, or the next lesson. Null when all are done. @returns {{lesson: number, step: number} | null} */
    resume() {
      const { last } = log;
      if (!last || !lessons[last.lesson]?.steps[last.step]) return { lesson: 0, step: 0 };
      if (last.step < lessons[last.lesson].steps.length - 1) return { ...last };
      const next = lessons.findIndex((x, l) => player.doneIn(l) < x.steps.length);
      return next < 0 ? null : { lesson: next, step: 0 };
    },
  };
  return player;
}

/** A log as it was kept, or a new one if that can't be read. @param {string | null} text @returns {Log} */
export function readLog(text) {
  try {
    const x = JSON.parse(text ?? "");
    if (x?.edition === EDITION && typeof x.entries === "object" && x.entries) return { edition: EDITION, entries: x.entries, last: x.last ?? null };
  } catch { /* none, or damaged */ }
  return { edition: EDITION, entries: {}, last: null };
}

/** @typedef {ReturnType<typeof createPlayer>} Player */
