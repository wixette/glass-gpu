// The English of the page and of the documents is in US spelling (docs/development.md).
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import en from "../../js/l10n/en.js";

/** Common British forms. Words that are the same in both, such as "exercise", aren't here. */
const BRITISH = new RegExp(`\\b(${[
  "\\w*(colour|favour|behaviour|neighbour|honour|labour|flavour)\\w*", "(centre|metre|litre|fibre|theatre)[sd]?", "grey\\w*",
  "\\w*(al|er|ar|in|im|or|at|an|on|og|ic)is(e|ed|es|er|ing|ation|ations)", "\\w*(anal|paral|catal)ys(e|ed|er|ing)",
  "(travel|cancel|label|model|signal|level|fuel|channel|total)l(ed|ing|er)", "catalogues?", "programmes?", "licences?", "defence", "offence", "practis(e|ed|es|ing)", "judgements?",
  "(to|after|back|for|up|down)wards", "whilst", "amongst", "learnt", "burnt", "spelt", "artefacts?", "aluminium", "sceptic\\w*", "maths", "fulfil", "anticlockwise",
].join("|")})\\b`, "gi");
/** Forms that the endings above also find. */
const FINE = /^(otherwise|likewise|precise|promis\w+|surpris\w+|rais\w+|ris\w+|aris\w+|nois\w+|rasteris|advertis\w+|comparis\w+|clockwise)$/i;

/** @param {string} text */
const british = (text) => [...text.matchAll(BRITISH)].map((m) => m[0]).filter((w) => !FINE.test(w));

test("the page's English is in US spelling", () => {
  for (const [k, text] of Object.entries(en)) assert.deepEqual(british(text), [], k);
});

test("the documents are in US spelling", () => {
  const root = new URL("../../", import.meta.url);
  // what this rule itself, a name of a browser's or a quotation has to say stands as code
  const files = ["README.md", "CHANGELOG.md", "index.html", ...["docs/", "design/"].flatMap((d) => readdirSync(new URL(d, root)).filter((f) => f.endsWith(".md")).map((f) => d + f))];
  for (const f of files) assert.deepEqual(british(readFileSync(new URL(f, root), "utf8").replace(/`[^`\n]*`|aria-labelledby|https?:\S+/g, "")), [], f);
});

test("the British forms are found", () => {
  assert.deepEqual(british("The coloured neighbours are initialised towards the centre; otherwise labelled grey"), ["coloured", "neighbours", "initialised", "towards", "centre", "labelled", "grey"]);
});
