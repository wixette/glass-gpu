// The card of a step, as HTML: questions one at a time, words with their meaning where they stand,
// and arrows to go from pixel to pixel (docs/ui-design.md, "Lessons"; U72).
import assert from "node:assert/strict";
import { test } from "node:test";
import { LOCALES, loadLocale, setLocale, t } from "../../js/l10n/l10n.js";
import { LESSONS } from "../../js/teach/lessons.js";
import { readLog } from "../../js/teach/player.js";
import { cardOf } from "../../js/ui/lessons.js";
import { stage } from "../teach/scene.js";

const ICONS = { replay: "(replay)", close: "(close)", back: "(back)", on: "(on)" };
/** @param {string} id @param {string} step */
function opened(id, step) {
  const at = stage(LESSONS, readLog(null)), l = LESSONS.findIndex((x) => x.id === id);
  at.enter(l, LESSONS[l].steps.findIndex((s) => s.id === step));
  return { ...at, card: (more = {}) => cardOf(LESSONS, at.player, "(tick)", /** @type {any} */ (ICONS), { meaning: (w) => `meaning of ${w}`, ...more }) };
}
const count = (/** @type {string} */ html, /** @type {string} */ what) => html.split(what).length - 1;
const nextOf = (/** @type {string} */ html) => /** @type {string} */ (/<button data-do="next"[^>]*>/.exec(html)?.[0]);

test("a quiz asks one question at a time, says why, and Next leads to the next one", () => {
  setLocale("en");
  const { player, card } = opened("wait", "check"), right = /** @type {number[]} */ (player.step?.answers);
  right.forEach((k, q) => {
    const open = card();
    assert.ok(open.includes(t("lesson.question", { n: q + 1, all: right.length })), "which question");
    assert.equal(count(open, 'data-do="guess"'), 3);
    assert.match(nextOf(open), / disabled title="Answer the questions first"/);
    assert.ok(!open.includes('data-do="show"'), "nobody answers for the learner");
    const mine = q ? k : (k + 1) % 3;
    player.guess(mine);
    const done = card(), rows = [.../** @type {string} */ (/<div class="options">(.*?)<\/div>/.exec(done)?.[1]).matchAll(/<p class="(.*?)">.*?<small>(.*?)<\/small><\/p>/g)].map((m) => [m[1].trim(), m[2]]);
    assert.equal(rows.length, 3, "all answers stay");
    assert.deepEqual(rows[mine], [q ? "right mine" : "mine", "your answer"]);
    if (!q) assert.deepEqual(rows[k], ["right", "the answer"]);
    assert.ok(done.includes(t(q ? "lesson.right" : "lesson.wrong")));
    assert.ok(!nextOf(done).includes("disabled"));
    assert.equal(count(done, 'data-do="again"'), q === right.length - 1 ? 1 : 0, "it can be repeated when it is over");
    assert.equal(player.ask(), q < right.length - 1);
  });
});

test("a word that is pressed is explained right under its paragraph", () => {
  setLocale("en");
  const { player, card } = opened("look", "freeze");
  assert.equal(count(card(), 'class="meaning"'), 0);
  player.solve();
  const html = card({ word: "cycle" });
  assert.equal(count(html, 'class="meaning"'), 1);
  assert.match(html, /<div class="turn done">.*data-word="cycle" aria-expanded="true".*?<\/p><p class="meaning"><b>Cycle<\/b> meaning of cycle<\/p>/);
});

test("a word isn't torn from the sign, the article or the ending beside it", async () => {
  const cards = [["look", "end"], ["many", "end"], ["stages", "corners"], ["learning", "errors"]].map(([id, step]) => opened(id, step).card);
  for (const l of LOCALES) {
    await loadLocale(l); setLocale(l);
    for (const card of cards) for (const [, before, after] of card().replace(/<span class="whole">.*?<\/span>/g, "").matchAll(/(.?)<button class="word[^>]*>[^<]*<\/button>(.?)/gu)) {
      assert.doesNotMatch(after, l === "ko" ? /[\p{P}\p{L}]/u : /\p{P}/u, `${l}: “${after}” could begin a line`);
      assert.doesNotMatch(before, /[’'(（「“«]/u, `${l}: “${before}” could end a line`);
    }
  }
  setLocale("fr");
  assert.match(cards[3](), /<span class="whole">l’<button class="word new"[^>]*>erreur<\/button>\.<\/span>/);
});

test("arrows go from pixel to pixel, and have names", () => {
  setLocale("en");
  for (const [id, step] of [["worker", "number"], ["neuron", "undecided"]]) {
    const html = opened(id, step).card();
    assert.deepEqual([...html.matchAll(/data-do="walk"[^>]*data-way="(.*?)"/g)].map((m) => m[1]).length, 4, id);
    for (const way of ["left", "right", "up", "down"]) assert.ok(html.includes(t(`walk.${way}`)), way);
  }
});
