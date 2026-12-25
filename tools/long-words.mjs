// Every word of the page about 40% longer, with accents, for the tools that try its layout:
// other languages need more room than English. The page knows nothing of it; the tools' own
// server sends it another English file.
import en from "../js/l10n/en.js";

const ACCENT = /** @type {Record<string, string>} */ ({ a: "å", e: "é", i: "î", o: "ö", u: "ü", c: "ç", n: "ñ" });

/**
 * A text with long words: each word of two letters or more gets accents and grows. The product's
 * name, placeholders, numbers, instruction names and the names of marked words stay as they are.
 * @param {string} s
 */
export const lengthen = (s) => s.replace(/Glass GPU|\{\w+\}|\]\(\w+\)|\b[A-Z0-9]+\b|[A-Za-z]{2,}/g, (w) => (w === "Glass GPU" || /^[{\]]/.test(w) || /^[A-Z0-9]+$/.test(w) ? w : w.replace(/[aeioucn]/g, (c) => ACCENT[c]) + "åöîéü".repeat(4).slice(0, Math.ceil(w.length * 0.4))));

const FILE = `export default ${JSON.stringify(Object.fromEntries(Object.entries(en).map(([k, v]) => [k, lengthen(v)])))};\n`;
/** For openBrowser's `answer`. @param {() => boolean} on  whether the words are long now @returns {(path: string, body: Buffer) => Buffer | string} */
export const longWords = (on) => (path, body) => (path === "/js/l10n/en.js" && on() ? FILE : body);
