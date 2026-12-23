// The page's texts (docs/ui-design.md, P11). Every text is a message in a language file,
// keyed alike in all of them; English is the reference and the fallback. No page here, so
// the tests use it as it is.
//
// A message may hold {name} placeholders, filled from the params of t(). A message whose
// form depends on a number has variants "<key>.one" and "<key>.other" (and the others a
// language needs), chosen by tn() with Intl.PluralRules.
//
// Until the other nine languages come (v0.1.0), a made-up one keeps the layouts honest:
// every word of the English about 40% longer, with accents.
import en from "./en.js";

/** The languages, in the order the menu lists them. "long" is the made-up test language. */
export const LOCALES = /** @type {const} */ (["en", "long"]);
/** @typedef {(typeof LOCALES)[number]} Locale */
/** @typedef {Record<string, string>} Messages */

/** What each language calls itself, for the menu. */
export const LOCALE_NAMES = /** @type {Record<Locale, string>} */ ({ en: "English", long: "Long words (a layout test)" });

const ACCENT = /** @type {Record<string, string>} */ ({ a: "å", e: "é", i: "î", o: "ö", u: "ü", c: "ç", n: "ñ" });

/**
 * A text in the made-up language: each word of two letters or more gets accents and grows
 * by 40%. The product's name, placeholders, numbers, instruction names and the names of marked words stay as they are.
 * @param {string} s
 */
export const lengthen = (s) => s.replace(/Glass GPU|\{\w+\}|\]\(\w+\)|\b[A-Z0-9]+\b|[A-Za-z]{2,}/g, (w) => (w === "Glass GPU" || /^[{\]]/.test(w) || /^[A-Z0-9]+$/.test(w) ? w : w.replace(/[aeioucn]/g, (c) => ACCENT[c]) + "åöîéü".repeat(4).slice(0, Math.ceil(w.length * 0.4))));

/** @type {Record<Locale, Messages>} */
const tables = { en, long: Object.fromEntries(Object.entries(en).map(([k, v]) => [k, lengthen(v)])) };
/** @type {Locale} */
let current = "en";

/** @param {string} x @returns {x is Locale} */
export const isLocale = (x) => /** @type {readonly string[]} */ (LOCALES).includes(x);

/** @param {Locale} locale */
export function setLocale(locale) { current = locale; }

/** @returns {Locale} */
export const locale = () => current;

/** The language that numbers are written in: the made-up one writes them as English does. */
const numbers = () => (current === "long" ? "en" : current);

/** A whole number, as the language writes it: 11,668. @param {number} n */
export const num = (n) => n.toLocaleString(numbers());

/** A large number in little room: 60K. @param {number} n */
export const brief = (n) => (n < 10000 ? num(n) : n.toLocaleString(numbers(), { notation: "compact" }));

/** A number with so many digits after the point: −0.24. @param {number} x @param {number} digits */
export const dec = (x, digits) => x.toLocaleString(numbers(), { minimumFractionDigits: digits, maximumFractionDigits: digits }).replace("-", "−");

/** A share, as the language writes it: 52%. @param {number} x  from 0 to 1 */
export const percent = (x) => Math.round(x * 100).toLocaleString(numbers()) + "%";

/**
 * A message in the current language (English if it has none), with its placeholders filled.
 * A key no language has comes back as itself, so a missing text shows rather than breaks.
 * @param {string} key
 * @param {Record<string, string | number>} [params]  numbers are written as the language writes them
 * @returns {string}
 */
export function t(key, params = {}) {
  const msg = tables[current][key] ?? tables.en[key] ?? key;
  return msg.replace(/\{(\w+)\}/g, (_, k) => (k in params ? (typeof params[k] === "number" ? num(/** @type {number} */ (params[k])) : String(params[k])) : `{${k}}`));
}

/** A text without the marks of its words (U34): "[warps](warp) wait" is "warps wait". @param {string} s @param {(text: string, word: string) => string} [as]  what to write in place of each */
export const marked = (s, as = (text) => text) => s.replace(/\[([^\]]+)\]\((\w+)\)/g, (_, text, word) => as(text, word));

/**
 * Measured values, ready for t(): a share is written as one, and numbers are left to t().
 * @param {Record<string, number | {share: number}>} values
 * @returns {Record<string, string | number>}
 */
export const written = (values) => Object.fromEntries(Object.entries(values).map(([k, v]) => [k, typeof v === "number" ? v : percent(v.share)]));

/**
 * A message whose form depends on a number n (also the {n} placeholder).
 * @param {string} key @param {number} n @param {Record<string, string | number>} [params]
 */
export function tn(key, n, params = {}) {
  const rule = new Intl.PluralRules(numbers()).select(n), table = tables[current];
  const k = [`${key}.${rule}`, `${key}.other`].find((v) => v in table) ?? key;
  return t(k, { n, ...params });
}
