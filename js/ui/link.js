// Links into the page (U43, U50): what an address says about where one is, after its #. What
// runs, and on which GPU, is before it (gpu.js). A link is for good: from v1.0.0 on, a field can
// be added, but none can go away or change its meaning, and tests/ui/link.test.js holds them.
//
//     #lesson=wait                                     a lesson, by its name
//     #view=core&picture=37&cycle=8249&thread=744      a moment inside the GPU
//     #view=picture                                    a view, while the GPU runs
//     …&code=plain&line=3&dockwidth=620                and how the page is set up
//
// `picture` counts from 0, the one the page begins with. `thread` is one of those that write
// the picture; `stage`, from 1, says of which stage it is if it is another one. How the page is
// set up says only what the sender changed. A field that is missing or wrong is left as the page
// has it. A link names what to compute and never holds data, so it is short for every GPU.

const VIEWS = /** @type {const} */ (["laptop", "picture", "chip", "core"]);
const NUMBERS = /** @type {const} */ (["picture", "cycle", "stage", "thread"]);

/** @typedef {{view: typeof VIEWS[number], picture?: number, cycle?: number, stage?: number, thread?: number}} Moment */
/** @typedef {{lesson: string} | Moment} Place */

/**
 * How the page is set up, where it isn't as at first: the dock's tab; the speed, in cycles a
 * second; the close-up; what a narrow core view shows; the program folded (it was "in plain
 * words" in v0.1.0, U64), and its marked line, from 1; and the dock's size in pixels, beside the machine and below it.
 * @typedef {{tab?: "lessons" | "refs", speed?: number, closeup?: "open", pane?: "code" | "registers", code?: "plain", line?: number, dockwidth?: number, dockheight?: number | "full"}} Setup
 */
/** For each field the words it can have, and whether it can be a number. @type {Record<keyof Setup, {words?: readonly string[], number?: boolean}>} */
const SETUP = {
  tab: { words: ["lessons", "refs"] }, speed: { number: true }, closeup: { words: ["open"] }, pane: { words: ["code", "registers"] },
  code: { words: ["plain"] }, line: { number: true }, dockwidth: { number: true }, dockheight: { words: ["full"], number: true },
};

const read = (/** @type {string} */ hash) => new URLSearchParams(hash.replace(/^#/, ""));
const isNumber = (/** @type {string | null} */ v) => !!v && /^\d{1,9}$/.test(v);

/** @param {string} hash  with its # or without @returns {Place | null}  null if it names no place */
export function placeOf(hash) {
  const q = read(hash), lesson = q.get("lesson");
  if (lesson) return { lesson };
  /** @type {Omit<Moment, "view">} */ const at = {};
  for (const k of NUMBERS) { const v = q.get(k); if (isNumber(v)) at[k] = Number(v); }
  const view = VIEWS.find((v) => v === q.get("view")) ?? (Object.keys(at).length ? "picture" : null);
  return view && { view, ...at };
}

/** How a link sets the page up. @param {string} hash @returns {Setup} */
export function setupOf(hash) {
  const q = read(hash), /** @type {Record<string, string | number>} */ out = {};
  for (const [k, { words, number }] of Object.entries(SETUP)) {
    const v = q.get(k);
    if (v && words?.includes(v)) out[k] = v;
    else if (number && isNumber(v)) out[k] = Number(v);
  }
  return out;
}

/** @param {Place | null} place @param {Setup} [setup] @returns {string}  with its #; empty for neither */
export function hashOf(place, setup = {}) {
  const q = new URLSearchParams();
  if (place && "lesson" in place) q.set("lesson", place.lesson);
  else if (place) { q.set("view", place.view); for (const k of NUMBERS) if (place[k] !== undefined) q.set(k, String(place[k])); }
  for (const k of /** @type {(keyof Setup)[]} */ (Object.keys(SETUP))) if (setup[k] !== undefined) q.set(k, String(setup[k]));
  const out = q.toString();
  return out && `#${out}`;
}
