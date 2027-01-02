// A program in a link (U79): the kernels that were changed, with their comments, and the program's
// name, as JSON, deflated, in signs that an address can have. What it was made from, the link says
// before its #. Nothing is kept on a server.
//
//     #…&zip=…     {"name": "My sunset", "kernels": {"picture": {"asm": ".args width, …"}}}
//
// Anyone can write a link, so what is in one is never trusted: it has to be as it is written here, and
// not too long, packed or unpacked. It is then text to be shown, and numbers for the simulated GPU, and
// nothing else. Each kernel names its language, so that a later version can have another one (v1.3).
import { cleanName } from "./mine.js";
import { LONGEST, tidy } from "./source.js";

/** The most signs that a program may add to a link. Ours add fewer than 5,000. */
export const LONGEST_ZIP = 100_000;
/** The most that may come out of them, in bytes: a few signs could stand for gigabytes. */
const MOST = 1_000_000;
/** Signs that can't be seen, or that turn the writing around, so that a line would look like another one. */
const UNSEEN = /[^\P{Cc}\n\t]|[\u061c\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/gu;

/** Everything a stream gives, or an error once it is more than `most` bytes. @param {ReadableStream<Uint8Array>} stream @param {number} most */
async function all(stream, most) {
  const reader = stream.getReader(), /** @type {Uint8Array[]} */ parts = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > most) { reader.cancel().catch(() => {}); throw new Error("too long"); }
    parts.push(value);
  }
  const out = new Uint8Array(length);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

/** @param {{name: string, kernels: Record<string, string>}} program  each changed kernel's text @returns {Promise<string | null>}  null if it is too long for a link */
export async function packProgram({ name, kernels }) {
  const json = JSON.stringify({ name, kernels: Object.fromEntries(Object.entries(kernels).map(([k, asm]) => [k, { asm }])) });
  const bytes = await all(new Blob([json]).stream().pipeThrough(new CompressionStream("deflate-raw")), MOST).catch(() => null);
  if (!bytes) return null;
  let signs = "";
  for (const b of bytes) signs += String.fromCharCode(b);
  const zip = btoa(signs).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return zip.length <= LONGEST_ZIP ? zip : null;
}

/**
 * @param {string} zip @param {readonly string[]} known  the kernels that there are
 * @returns {Promise<{name: string, kernels: Record<string, string>} | null>}  null if it isn't whole, or has anything that this version doesn't know
 */
export async function unpackProgram(zip, known) {
  if (zip.length > LONGEST_ZIP || !/^[\w-]+$/.test(zip)) return null;
  let o;
  try {
    const bytes = Uint8Array.from(atob(zip.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
    o = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(await all(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw")), MOST)));
  } catch { return null; }
  if (!o?.kernels || typeof o.kernels !== "object") return null;
  const names = Object.keys(o.kernels), /** @type {Record<string, string>} */ kernels = {};
  if (!names.length) return null;
  for (const k of names) {
    const asm = known.includes(k) ? o.kernels[k]?.asm : null;
    if (typeof asm !== "string" || asm.length > LONGEST) return null;
    kernels[k] = tidy(asm.replace(UNSEEN, " "));
  }
  return { name: cleanName(o.name), kernels };
}
