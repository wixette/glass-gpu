// The page's texts (docs/ui-design.md, P11). Every text is a message in a language file,
// keyed alike in all of them; English is the reference and the fallback. No page here, so
// the tests use it as it is.
//
// A message may hold {name} placeholders, filled from the params of t(). A message whose
// form depends on a number has variants "<key>.one" and "<key>.other" (and the others a
// language needs), chosen by tn() with Intl.PluralRules.
import en from "./en.js";

/** The languages, in the order the page lists them. */
export const LOCALES = /** @type {const} */ (["en", "es", "fr", "de", "it", "pt-BR", "zh", "zh-TW", "ja", "ko"]);
/** @typedef {(typeof LOCALES)[number]} Locale */
/** @typedef {Record<string, string>} Messages */

/** What each language calls itself. */
export const LOCALE_NAMES = /** @type {Record<Locale, string>} */ ({ en: "English", es: "Español", fr: "Français", de: "Deutsch", it: "Italiano", "pt-BR": "Português (Brasil)", zh: "简体中文", "zh-TW": "繁體中文", ja: "日本語", ko: "한국어" });

/** The texts that are here: English, and the languages that loadLocale() has brought. @type {Partial<Record<Locale, Messages>> & {en: Messages}} */
export const MESSAGES = { en };
/** Brings a language's texts, a file of its own, so that the page loads only what it shows. @param {Locale} locale */
export async function loadLocale(locale) { MESSAGES[locale] ??= /** @type {{default: Messages}} */ (await import(`./${locale}.js`)).default; }
/** @type {Locale} */
let current = "en";

/** @param {string} x @returns {x is Locale} */
export const isLocale = (x) => /** @type {readonly string[]} */ (LOCALES).includes(x);

/**
 * The language to start in: the first of these that the page has. What the address asks for,
 * what was chosen here before, then the languages of the browser, in their order, and English.
 * @param {string | null} asked  must be the name of one of LOCALES, like the next
 * @param {string | null} kept
 * @param {readonly string[]} tags  as the browser gives them: "fr-CA", "zh-Hant-HK"
 * @returns {Locale}
 */
export function pickLocale(asked, kept, tags) {
  for (const l of [asked, kept]) if (l && isLocale(l)) return l;
  for (const tag of tags) {
    const [base, ...rest] = tag.toLowerCase().split("-");
    // Traditional characters are read in Taiwan, Hong Kong and Macao, unless the tag says which
    if (base === "zh") return !rest.includes("hans") && rest.some((x) => ["hant", "tw", "hk", "mo"].includes(x)) ? "zh-TW" : "zh";
    const l = base === "pt" ? "pt-BR" : base;
    if (isLocale(l)) return l;
  }
  return "en";
}

/** Its texts are loaded before (loadLocale); until then, they are in English. @param {Locale} locale */
export function setLocale(locale) { current = locale; }

/** @returns {Locale} */
export const locale = () => current;

/** A whole number, as the language writes it: 11,668. @param {number} n */
export const num = (n) => n.toLocaleString(current).replace("-", "−");

/** A large number in little room: 60K. @param {number} n */
export const brief = (n) => (n < 10000 ? num(n) : n.toLocaleString(current, { notation: "compact" }).replace("-", "−"));

/** A number with so many digits after the point: −0.24. @param {number} x @param {number} digits */
export const dec = (x, digits) => x.toLocaleString(current, { minimumFractionDigits: digits, maximumFractionDigits: digits }).replace("-", "−");

/** A share, as the language writes it: 52%, or 52 %. @param {number} x  from 0 to 1 */
export const percent = (x) => x.toLocaleString(current, { style: "percent", maximumFractionDigits: 0 });

/**
 * A message in the current language (English if it has none), with its placeholders filled.
 * A key no language has comes back as itself, so a missing text shows rather than breaks.
 * @param {string} key
 * @param {Record<string, string | number>} [params]  numbers are written as the language writes them
 * @returns {string}
 */
export function t(key, params = {}) {
  const msg = MESSAGES[current]?.[key] ?? MESSAGES.en[key] ?? key;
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
  const rule = new Intl.PluralRules(current).select(n), table = MESSAGES[current] ?? en;
  const k = [`${key}.${rule}`, `${key}.other`].find((v) => v in table) ?? key;
  return t(k, { n, ...params });
}

// Texts that the page puts together, with the punctuation of the language
/** One after the other: "core 1, cycle 5". @param {(string | number)[]} parts */
export const listed = (parts) => parts.join(t("text.comma"));
/** What it is about, and what is said of it: "Lane 1: 5". @param {string} what @param {string | number} says */
export const about = (what, says) => what + t("text.colon") + says;
/** Sentences, each with its full stop. @param {(string | undefined)[]} parts */
export const sentences = (parts) => parts.filter(Boolean).map((s) => (/[.!?…。！？]$/.test(String(s)) ? String(s) : s + t("text.stop").trimEnd())).join(t("text.stop").endsWith(" ") ? " " : "");
