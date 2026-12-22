// What the dock shows of the lessons: the list, a step's card, and where to go on
// (docs/ui-design.md, "Lessons"; U12). It only writes HTML; every button names what it does
// in data-do, and the page does it.
import { t, written } from "../l10n/l10n.js";
import { LATER } from "../teach/lessons.js";

/** @typedef {import("../teach/player.js").Player} Player */
/** @typedef {import("../teach/lessons.js").Lesson} Lesson */

/** @param {Lesson} l */
const title = (l) => t(`lesson.${l.number}`);
const button = (/** @type {string} */ act, /** @type {string} */ text, more = "") => `<button data-do="${act}" ${more}>${text}</button>`;

/** The list: each lesson, how long it takes, and how far the learner has come. @param {Lesson[]} lessons @param {Player} player @param {string} tick */
export function listOf(lessons, player, tick) {
  const items = lessons.map((l, i) => {
    const done = player.doneIn(i), all = l.steps.length;
    const how = done === all ? `<em>${tick}${t("lessons.allDone")}</em>` : done ? `<em>${t("lessons.progress", { done, all })}</em>` : "";
    return `<li>${button("lesson", `<b>${l.number}. ${title(l)}</b><span class="small">${t("lessons.minutes", { n: l.minutes })}</span>${how}`, `data-n="${i}"`)}</li>`;
  });
  const later = LATER.map((n) => `<li><button disabled><b>${n}. ${t(`lesson.${n}`)}</b><span class="small">${t("lessons.comesLater")}</span></button></li>`);
  return `<p class="small">${t("lessons.intro")}</p><ul class="list">${items.join("")}${later.join("")}</ul>`;
}

/** The main button of Get started: the first lesson, the step where the learner was, or the next lesson. @param {Lesson[]} lessons @param {Player} player */
export function wayIn(lessons, player) {
  const to = player.resume();
  if (!to) return "";
  const l = lessons[to.lesson], first = to.lesson === 0 && to.step === 0;
  const text = to.step ? t("start.goOn", { n: l.number, step: to.step + 1 }) : first ? t("start.first") : t("start.lesson", { n: l.number });
  const small = first ? t("lessons.minutes", { n: l.minutes }) : t(to.step ? "start.goOnText" : "start.lessonText", { title: title(l) });
  return `<div class="way"><button class="invite big" data-do="resume">${text}</button><span class="small">${small}</span></div>`;
}

/**
 * The card of the step that is open.
 * @param {Lesson[]} lessons @param {Player} player @param {string} tick
 */
export function cardOf(lessons, player, tick) {
  const { at, step, lesson, entry } = player;
  if (!at || !step || !lesson) return "";
  const name = `step.${lesson.id}.${step.id}`, facts = written(player.facts), all = lesson.steps.length, end = step.kind === "end";
  const say = (/** @type {string} */ part, values = facts) => t(`${name}.${part}`, values);
  const why = player.locked ? "lesson.guessFirst" : step.kind === "guess" ? "lesson.runFirst" : "lesson.doFirst";
  const dots = lesson.steps.map((_, i) => `<i class="${i === at.step ? "now" : player.isDone(at.lesson, i) ? "was" : ""}"></i>`).join("");
  const bar = `<div class="bar"><div class="dots" aria-hidden="true">${dots}</div><span class="small"><span class="which">${t("lesson.name", { n: lesson.number, title: title(lesson) })}</span> <span>${t("lesson.step", { n: at.step + 1, all })}</span></span>${button("leave", t("lesson.leave"), 'class="quiet"')}${button("back", t("lesson.back"), at.step ? "" : "disabled")}${button("next", t("lesson.next"), `${!end && player.done ? 'class="go"' : "disabled"} ${!end && !player.done ? `title="${t(why)}"` : ""}`)}</div>`;
  const head = `<h2 tabindex="-1">${say("title")}</h2>`;
  if (end) {
    const points = Array.from({ length: step.points ?? 0 }, (_, i) => `<li>${tick}<span>${say(`point${i}`)}</span></li>`).join("");
    const { all: asked, hit } = player.guesses(at.lesson), next = at.lesson + 1 < lessons.length;
    return `${bar}<div class="halves"><div>${head}<ul class="points">${points}</ul></div><div>${asked ? `<p>${t("lesson.guesses", { hit, all: asked })}</p>` : ""}${step.note ? `<p class="small"><b>${t("lesson.note")}</b> ${say("note")}</p>` : ""}<p class="ways">${next ? button("nextLesson", t("lesson.nextLesson", { title: title(lessons[at.lesson + 1]) }), 'class="go big"') : ""}${button("list", t("lesson.all"), next ? "" : 'class="go"')}</p></div></div>`;
  }
  const again = button("again", t("lesson.again")), show = button("show", t("lesson.showMe"));
  const guessed = entry.guess === undefined ? "" : `<b>${t("lesson.yourGuess")}</b> ${say(`option${entry.guess}`)}.`;
  let turn;
  if (player.done) turn = `<div class="turn done">${tick}<div>${guessed ? `<p class="guessed">${guessed}</p>` : ""}<p>${guessed ? "" : `<b>${t("lesson.done")}</b> `}${say("done", written(entry.values ?? {}))}</p><div class="act">${again}</div></div></div>`;
  else if (player.away) turn = `<div class="turn"><p>${t("lesson.away")}</p><div class="act">${button("again", t("lesson.again"), 'class="go"')}</div></div>`;
  else if (player.locked) turn = `<div class="turn"><p><b>${t("lesson.think")}</b> ${say("ask")}</p><div class="options">${Array.from({ length: step.options ?? 0 }, (_, k) => button("guess", say(`option${k}`), `data-n="${k}"`)).join("")}</div></div>`;
  else if (step.kind === "guess") turn = `<div class="turn"><p class="guessed">${guessed}</p><p>${say("find")}</p><div class="act">${again}${show}</div></div>`;
  else turn = `<div class="turn"><p><b>${t("lesson.yourTurn")}</b> ${say("task")}</p><div class="act">${show}</div></div>`;
  return `${bar}<div class="halves"><div>${head}<p>${say("text")}</p></div><div aria-live="polite">${turn}</div></div>`;
}
