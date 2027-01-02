// Links into the page (U43, U50): what an address says about where one is, after its #. What
// runs, and on which GPU, is before it (gpu.js). A link is for good: from v1.0.0 on, a field can
// be added, but none can go away or change its meaning, and tests/ui/link.test.js holds them.
//
//     #lesson=wait                                     a lesson, by its name, where the learner left off
//     #lesson=wait/4                                   one step of it, counted from 1 (U73)
//     #view=core&picture=37&cycle=8249&thread=744      a moment inside the GPU
//     #view=picture                                    a view, while the GPU runs
//     #view=program&program=vertex                     the Program view, with one of the programs
//     …&code=plain&line=3&dockwidth=620                and how the page is set up
//
// `picture` counts from 0, the one the page begins with. `thread` is one of those that write
// the picture; `stage`, from 1, says of which stage it is if it is another one. How the page is
// set up says only what the sender changed. A field that is missing or wrong is left as the page
// has it. A link names what to compute, and holds no data but a program that was changed: `zip`
// (U79, js/ui/carried.js). So it is short for every GPU.
import { RUNS } from "../run/gpu.js";

const VIEWS = /** @type {const} */ (["laptop", "picture", "chip", "core", "program"]);
/** The programs that the Program view can show (U76): every kernel there is. */
const PROGRAMS = [...new Set(Object.values(RUNS).flatMap((r) => r.workload.kernels))];
const NUMBERS = /** @type {const} */ (["picture", "cycle", "stage", "thread"]);

/** @typedef {{view: typeof VIEWS[number], picture?: number, cycle?: number, stage?: number, thread?: number}} Moment */
/** @typedef {{lesson: string, step?: number} | Moment} Place */

/**
 * How the page is set up, where it isn't as at first: the dock's tab; the speed, in cycles a
 * second; the close-up; what a narrow core view shows; the program folded (it was "in plain
 * words" in v0.1.0, U64), and its marked line, from 1; and the dock's size in pixels, beside the machine and below it.
 * @typedef {{tab?: "lessons" | "refs", speed?: number, closeup?: "open", pane?: "code" | "registers", program?: string, code?: "plain", line?: number, dockwidth?: number, dockheight?: number | "full"}} Setup
 */
/** For each field the words it can have, and whether it can be a number. @type {Record<keyof Setup, {words?: readonly string[], number?: boolean}>} */
const SETUP = {
  tab: { words: ["lessons", "refs"] }, speed: { number: true }, closeup: { words: ["open"] }, pane: { words: ["code", "registers"] }, program: { words: PROGRAMS },
  code: { words: ["plain"] }, line: { number: true }, dockwidth: { number: true }, dockheight: { words: ["full"], number: true },
};

const read = (/** @type {string} */ hash) => new URLSearchParams(hash.replace(/^#/, ""));
const isNumber = (/** @type {string | null | undefined} */ v) => !!v && /^\d{1,9}$/.test(v);

/** @param {string} hash  with its # or without @returns {Place | null}  null if it names no place */
export function placeOf(hash) {
  const q = read(hash), lesson = q.get("lesson");
  if (lesson) {
    const [name, step] = lesson.split("/");
    return name ? { lesson: name, ...(isNumber(step) && Number(step) && { step: Number(step) }) } : null;
  }
  /** @type {Omit<Moment, "view">} */ const at = {};
  for (const k of NUMBERS) { const v = q.get(k); if (isNumber(v)) at[k] = Number(v); }
  const view = VIEWS.find((v) => v === q.get("view")) ?? (Object.keys(at).length ? "picture" : null);
  return view && { view, ...at };
}

/** The program that a link brings, still packed (carried.js). @param {string} hash */
export const zipOf = (hash) => read(hash).get("zip") ?? "";
/** The same link with another program in it, or with none. @param {string} hash @param {string} [zip] @returns {string} */
export function withZip(hash, zip) {
  const all = [...hash.replace(/^#/, "").split("&").filter((f) => f && !f.startsWith("zip=")), ...(zip ? [`zip=${zip}`] : [])].join("&");
  return all && `#${all}`;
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
  if (place && "lesson" in place) q.set("lesson", place.lesson + (place.step ? `/${place.step}` : ""));
  else if (place) { q.set("view", place.view); for (const k of NUMBERS) if (place[k] !== undefined) q.set(k, String(place[k])); }
  for (const k of /** @type {(keyof Setup)[]} */ (Object.keys(SETUP))) if (setup[k] !== undefined) q.set(k, String(setup[k]));
  const out = q.toString().replace("%2F", "/"); // a slash may stand there as it is, and can be read
  return out && `#${out}`;
}
