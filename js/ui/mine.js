// The reader's own programs (U80): each was made from a built-in one, by changing it. It has a name
// and the kernels that were changed; the others are the built-in program's. They are kept in this
// browser, each under a name of its own, so that two tabs of the page never write over each other's.
//
// Nothing that comes from the browser's store is trusted: an older or a newer version may have written it.
import { RUNS, nameOf, runsOf } from "../run/gpu.js";
import { readOwn } from "./source.js";

/** @typedef {import("../run/gpu.js").Runs} Runs */
/** @typedef {import("./source.js").Own} Own */

/**
 * A program of the reader's own.
 * @typedef {object} Mine
 * @property {string} id
 * @property {string} name
 * @property {boolean} named  the reader gave it its name; or else the page did
 * @property {Runs} runs  the built-in program that it was made from
 * @property {Record<string, Own>} kernels  those that were changed
 * @property {Int32Array | null} picture  the last one that it drew
 * @property {number} at  when it was last changed, in ms
 * @property {string} [zip]  it came with a link (U79), and this is what stood there. Such a one is a guest: it is there as long as the page is, and never kept
 * @property {boolean} [lesson]  it belongs to a step of a lesson (E23), and goes with it: neither kept nor listed
 */

/** The longest name, in signs. */
export const NAME_LENGTH = 40;
/** A name on one line, without signs that can't be seen or that turn the writing around. @param {unknown} s @returns {string}  empty if there is nothing left */
export const cleanName = (s) => (typeof s === "string" ? [...s.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, " ").replace(/\s+/gu, " ").trim()].slice(0, NAME_LENGTH).join("").trim() : "");

/** A name that isn't taken: "Ripples 2", "Ripples 3". @param {string} from  the built-in program's @param {readonly string[]} taken */
export function nextName(from, taken) {
  let n = 2;
  while (taken.includes(`${from} ${n}`)) n++;
  return `${from} ${n}`;
}

/** A picture as text, three signs of every four bytes: red, green and blue of each pixel. @param {ArrayLike<number>} picture */
export function packPicture(picture) {
  let bytes = "";
  for (let i = 0; i < picture.length; i++) bytes += String.fromCharCode((picture[i] >> 16) & 255, (picture[i] >> 8) & 255, picture[i] & 255);
  return btoa(bytes);
}
/** @param {unknown} text @param {number} pixels  how many it must have @returns {Int32Array | null} */
export function unpackPicture(text, pixels) {
  if (typeof text !== "string" || text.length !== Math.ceil(pixels) * 4) return null;
  let bytes;
  try { bytes = atob(text); } catch { return null; }
  return bytes.length === pixels * 3 ? Int32Array.from({ length: pixels }, (_, i) => (bytes.charCodeAt(i * 3) << 16) | (bytes.charCodeAt(i * 3 + 1) << 8) | bytes.charCodeAt(i * 3 + 2)) : null;
}

/** @param {Mine} m */
export const writeMine = ({ name, named, runs, kernels, picture, at }) => JSON.stringify({ name, ...(named && { named }), from: nameOf(runs), kernels, ...(picture && { picture: packPicture(picture) }), at });
/** What the browser kept, as far as it can be read: null if it can't. @param {string} id @param {string | null} text @returns {Mine | null} */
export function readMine(id, text) {
  let o;
  try { o = JSON.parse(text ?? ""); } catch { return null; }
  const runs = runsOf(o?.from), name = cleanName(o?.name);
  if (!runs || !name) return null;
  const { workload } = RUNS[runs], { width, height } = workload.defaults;
  return { id, name, named: o.named === true, runs, kernels: readOwn(o.kernels, workload.kernels), picture: unpackPicture(o.picture, width * height), at: Number.isFinite(o.at) ? o.at : 0 };
}

/** What their names in the browser's store begin with. */
const KEY = "glass-gpu.program.";

/**
 * All of them. What can't be kept, because the browser doesn't let the page or has no room, is there as long as the page is.
 * @param {() => Storage} storage  may throw
 */
export function createPrograms(storage) {
  /** @type {Map<string, Mine>} */ const held = new Map();
  /** What was last read or written, as text: another tab may have changed it since. @type {Map<string, string>} */ const known = new Map();

  /** @param {string} id */
  function look(id) {
    let text;
    try { text = storage().getItem(KEY + id); } catch { return; }
    if (text === known.get(id)) return;
    if (text === null) { if (known.delete(id)) held.delete(id); return; } // another tab deleted it
    const m = readMine(id, text);
    if (m) { held.set(id, m); known.set(id, text); }
  }

  return {
    /** @param {string | undefined} id @returns {Mine | null} */
    get(id) {
      if (id === undefined) return null;
      if (!held.has(id)) look(id);
      return held.get(id) ?? null;
    },
    /** The one changed last comes first. @param {string} [open]  the one that the page shows: it stays as it is here */
    all(open) {
      const ids = new Set(held.keys());
      try { const s = storage(); for (let i = 0; i < s.length; i++) { const k = s.key(i); if (k?.startsWith(KEY)) ids.add(k.slice(KEY.length)); } } catch { /* none kept */ }
      for (const id of ids) if (id !== open || !held.has(id)) look(id);
      return [...held.values()].filter((m) => !m.zip && !m.lesson).sort((a, b) => b.at - a.at);
    },
    /** The one that came with a link; a newer one takes its place. @returns {Mine | null} */
    guest: () => [...held.values()].find((m) => m.zip) ?? null,
    /** A new one: it is kept when it has something to keep. There is one from a link at a time, and one of a lesson. @param {Mine} m */
    hold(m) {
      for (const g of [...held.values()]) if ((m.zip && g.zip) || (m.lesson && g.lesson)) held.delete(g.id);
      held.set(m.id, m);
    },
    /** @param {Mine} m @returns {boolean}  whether the browser keeps it */
    keep(m) {
      if (m.zip || m.lesson) return true;
      held.set(m.id, m);
      const text = writeMine(m);
      try { storage().setItem(KEY + m.id, text); known.set(m.id, text); return true; } catch { return false; }
    },
    /** Keeps its picture, unless another tab has changed or deleted it. @param {Mine} m */
    keepPicture(m) {
      try { if (held.get(m.id) === m && known.has(m.id) && storage().getItem(KEY + m.id) === known.get(m.id)) this.keep(m); } catch { /* not kept */ }
    },
    /** @param {string} id */
    forget(id) {
      held.delete(id); known.delete(id);
      try { storage().removeItem(KEY + id); } catch { /* it wasn't kept */ }
    },
    /** A name for a new one: letters and digits, by chance, so that an address from elsewhere doesn't open another one. */
    newId() {
      const signs = "abcdefghijkmnpqrstuvwxyz23456789";
      return Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => signs[b & 31]).join("");
    },
  };
}
/** @typedef {ReturnType<typeof createPrograms>} Programs */
