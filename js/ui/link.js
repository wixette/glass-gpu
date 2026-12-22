// Links into the page (U43): what an address says about where one is, after its #. What runs,
// and on which GPU, is before it (gpu.js). A link is for good: from v1.0.0 on, a field can be
// added, but none can go away or change its meaning, and tests/ui/link.test.js holds them.
//
//     #lesson=wait                                     a lesson, by its name
//     #view=core&picture=37&cycle=8249&thread=744      a moment inside the GPU
//
// `picture` counts from 0, the one the page begins with. `thread` is one of those that write
// the picture; `stage`, from 1, says of which stage it is if it is another one. A field that
// is missing or wrong is left as the page has it.

const VIEWS = /** @type {const} */ (["laptop", "picture", "chip", "core"]);
const NUMBERS = /** @type {const} */ (["picture", "cycle", "stage", "thread"]);

/** @typedef {{view: typeof VIEWS[number], picture?: number, cycle?: number, stage?: number, thread?: number}} Moment */
/** @typedef {{lesson: string} | Moment} Place */

/** @param {string} hash  with its # or without @returns {Place | null}  null if it names no place */
export function placeOf(hash) {
  const q = new URLSearchParams(hash.replace(/^#/, "")), lesson = q.get("lesson");
  if (lesson) return { lesson };
  /** @type {Omit<Moment, "view">} */ const at = {};
  for (const k of NUMBERS) { const v = q.get(k); if (v && /^\d{1,9}$/.test(v)) at[k] = Number(v); }
  const view = VIEWS.find((v) => v === q.get("view")) ?? (Object.keys(at).length ? "picture" : null);
  return view && { view, ...at };
}

/** @param {Place | null} place @returns {string}  with its #; empty for no place */
export function hashOf(place) {
  if (!place) return "";
  const q = new URLSearchParams();
  if ("lesson" in place) q.set("lesson", place.lesson);
  else { q.set("view", place.view); for (const k of NUMBERS) if (place[k] !== undefined) q.set(k, String(place[k])); }
  return `#${q}`;
}
