// What the dock shows of the lessons: the list, a step's card, and where to go on
// (docs/ui-design.md, "Lessons"; U12). It only writes HTML; every button names what it does
// in data-do, and the page does it.
import { PRICES, SETTINGS } from "./gpu.js";
import { listed, marked, t, written } from "../l10n/l10n.js";

/** @typedef {import("../teach/player.js").Player} Player */
/** @typedef {import("../teach/lessons.js").Lesson} Lesson */

/** @param {Lesson} l */
const title = (l) => t(`lesson.${l.number}`);
const button = (/** @type {string} */ act, /** @type {string} */ text, more = "") => `<button data-do="${act}" ${more}>${text}</button>`;

/** One that is there without calling for a press; where there is no room for its words, its icon stays. */
const quiet = (/** @type {string} */ act, /** @type {string} */ icon, /** @type {string} */ text) => button(act, `${icon}<span>${text}</span>`, `class="quiet" title="${text}" aria-label="${text}"`);

/** The list: each lesson, how long it takes, and how far the learner has come. @param {Lesson[]} lessons @param {Player} player @param {string} tick */
export function listOf(lessons, player, tick) {
  const items = lessons.map((l, i) => {
    const done = player.doneIn(i), all = l.steps.length;
    const how = done === all ? `<em>${tick}${t("lessons.allDone")}</em>` : done ? `<em>${t("lessons.progress", { done, all })}</em>` : "";
    return `<li>${button("lesson", `<b>${l.number}. ${title(l)}</b><span class="small">${t("lessons.minutes", { n: l.minutes })}</span>${how}`, `data-n="${i}"`)}</li>`;
  });
  return `<p>${t("lessons.why")}</p><p>${t("lessons.intro")}</p><ul class="list">${items.join("")}</ul>`;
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

/** The knobs of a neuron (U35): its weights for x and y, and its bias. */
export const KNOBS = [{ name: "across", most: 2 }, { name: "down", most: 2 }, { name: "shift", most: 1 }];
/** The parts of a GPU of one's own (U36), and the numbers each can have. */
export const PARTS = SETTINGS.flatMap((s) => (s.knob === "latency" ? [] : [{ part: s.knob, values: s.values }]));

/**
 * What a step has to turn. It is written once and then stays, so that a slider can be dragged
 * while the card around it changes; the page writes the numbers into its `data-out`s.
 * @param {"neuron" | "gpu"} tools @param {string} tick @param {number[]} goals  in cycles
 */
function toolsOf(tools, tick, goals) {
  if (tools === "neuron") {
    const knobs = KNOBS.map(({ name, most }, i) => `<label><span>${t(`neuron.${name}`)}</span><input type="range" data-knob="${i}" min="${-most}" max="${most}" step="0.1"><output data-out="knob${i}"></output></label>`).join("");
    return `<div class="tools neuron" data-for="neuron">${knobs}<p class="sum"><span>${t("neuron.score")}</span><b data-out="score"></b></p></div>`;
  }
  const press = (/** @type {string} */ part, /** @type {"less" | "more"} */ way) => `<button data-do="${way}" data-part="${part}" aria-label="${t(`build.${way}`, { part: t(`build.${part}`) })}">${way === "less" ? "−" : "+"}</button>`;
  const parts = PARTS.map(({ part }) => `<div role="group" aria-label="${t(`build.${part}`)}"><span>${t(`build.${part}`)}<small>${t(`build.price.${part}`, { n: PRICES[part] })}</small></span>${press(part, "less")}<output data-out="${part}"></output>${press(part, "more")}<b data-out="cost.${part}"></b></div>`).join("");
  const aims = goals.map((_, i) => `<li data-goal="${i}">${tick}<span></span></li>`).join("");
  return `<div class="tools gpu" data-for="gpu">${parts}<div class="sum"><span data-out="spending"></span><b data-out="spent"></b><button class="go" data-do="build">${t("build.run")}</button></div><h3>${t("build.goals")}</h3><ul class="goals">${aims}</ul><p class="small" data-out="best"></p></div>`;
}

/**
 * The card of the step that is open.
 * @param {Lesson[]} lessons @param {Player} player @param {string} tick @param {{replay: string, close: string, back: string, on: string}} icons
 * @param {{word?: string, meaning?: (word: string) => string, goals?: number[], running?: boolean}} [look]  `word`: the one whose meaning is open (U34); `running`: what the step waits for goes on by itself (U42)
 */
export function cardOf(lessons, player, tick, icons, { word = "", meaning = () => "", goals = [], running = false } = {}) {
  const { at, step, lesson } = player;
  if (!at || !step || !lesson) return "";
  const name = `step.${lesson.id}.${step.id}`, facts = written(player.facts), all = lesson.steps.length, end = step.kind === "end";
  // a new word is bold where it is explained; one that was explained before can be pressed for its meaning (U34)
  const say = (/** @type {string} */ part, values = facts) => marked(t(`${name}.${part}`, values), (text, w) => (w === step.word ? `<b class="new">${text}</b>` : `<button class="word" data-do="word" data-word="${w}" aria-expanded="${w === word}">${text}</button>`));
  const means = word ? `<p class="meaning"><b>${t(`word.${word}`)}</b> ${meaning(word)}</p>` : "";
  const why = player.locked ? "lesson.guessFirst" : step.kind === "guess" ? "lesson.runFirst" : "lesson.doFirst";
  // three places for three kinds of acts (U38, U69): the lesson, at the top; what helps in this step, in its card; the way through the steps, at the bottom
  const top = `<div class="lesson"><b class="which">${t("lesson.name", { n: lesson.number, title: title(lesson) })}</b><span class="acts">${quiet("restart", icons.replay, t("lesson.restart"))}${quiet("list", icons.close, t("lesson.leave"))}</span></div>`;
  const steps = lesson.steps.map((_, i) => {
    const now = i === at.step, was = player.isDone(at.lesson, i), open = now || player.isOpen(at.lesson, i);
    return `<li>${button("step", `${i + 1}${was ? `<i>${tick}</i>` : ""}`, `data-n="${i}" class="${now ? "now" : was ? "was" : ""}" ${now ? 'aria-current="step"' : ""} aria-label="${t(was ? "lesson.stepDone" : "lesson.step", { n: i + 1, all })}" ${open ? "" : "disabled"}`)}</li>`;
  }).join("");
  // Next is open wherever a step was done, but is what to do next only when it has just been done
  // a lesson's last page leads to the next lesson
  const then = end ? lessons[at.lesson + 1] : undefined;
  const onward = then ? `class="go" title="${t("lesson.nextLesson", { title: title(then) })}"` : end ? "disabled" : !player.passed ? `disabled title="${t(why)}"` : player.done ? 'class="go"' : "";
  const back = button("back", `${icons.back}<span class="txt">${t("lesson.back")}</span>`, `aria-label="${t("lesson.back")}" ${at.step ? "" : "disabled"}`), next = button("next", `<span>${t("lesson.next")}</span>${icons.on}`, onward);
  const bar = `<div class="bar"><ol class="stops">${steps}</ol><div class="group">${back}${next}</div></div>`;
  const head = `<h2 tabindex="-1">${at.step + 1}. ${say("title")}</h2>`;
  if (end) {
    const points = Array.from({ length: step.points ?? 0 }, (_, i) => `<li>${tick}<span>${say(`point${i}`)}</span></li>`).join("");
    const { all: asked, hit } = player.guesses(at.lesson);
    return `${top}<div class="halves"><div>${head}<ul class="points">${points}</ul></div><div>${asked ? `<p>${t("lesson.guesses", { hit, all: asked })}</p>` : ""}${step.note ? `<p class="small"><b>${t("lesson.note")}</b> ${say("note")}</p>` : ""}${step.next ? `<p class="onward">${say("next")}</p>` : ""}<p class="ways">${then ? button("nextLesson", t("lesson.nextLesson", { title: title(then) }), 'class="big"') : ""}${button("list", t("lesson.all"), then ? "" : 'class="go"')}</p></div></div>${bar}`;
  }
  // one act at a time: what helps while there is something to do, none while there is only something to watch (U42), or once more when it is done
  const act = (/** @type {string} */ b) => `<div class="act">${b}</div>`, show = running ? "" : act(button("show", t("lesson.doIt"))), again = quiet("again", icons.replay, t("lesson.again"));
  const { visit } = player;
  /** The answers to choose from. They stay in their places: first to be pressed, then with the learner's marked, then with the right one marked too. */
  const answers = () => {
    const rows = Array.from({ length: step.options ?? 0 }, (_, k) => {
      const text = say(`option${k}`), mine = k === visit.guess, right = player.done && k === visit.right;
      if (player.locked) return button("guess", text, `data-n="${k}"`);
      const says = listed([...(right ? [t("lesson.theAnswer")] : []), ...(mine ? [t("lesson.yourGuess")] : [])]);
      return `<p class="${right ? "right" : ""} ${mine ? "mine" : ""}"><i>${right ? tick : player.done && mine ? icons.close : ""}</i><span>${text}</span><small>${says}</small></p>`;
    });
    return `<div class="options">${rows.join("")}</div>`;
  };
  const hit = visit.guess === visit.right;
  /** How it turned out. "Repeat step" is up here: where "Do it for me" was, a second press would start the step again (U69). */
  const verdict = (/** @type {boolean} */ good, /** @type {string} */ says) => `<div class="verdict ${good ? "hit" : "miss"}">${good ? tick : icons.close}<b>${says}</b>${again}</div>`;
  let turn;
  if (player.done && step.kind === "guess") turn = `<div class="turn done">${verdict(hit, t(hit ? "lesson.right" : "lesson.wrong"))}${answers()}<p>${say("done", written(visit.values ?? {}))}</p></div>`;
  else if (player.done) turn = `<div class="turn done">${verdict(true, t("lesson.done"))}<p>${say("done", written(visit.values ?? {}))}</p></div>`;
  else if (player.away) turn = `<div class="turn"><p>${t("lesson.away")}</p>${act(button("again", t("lesson.bringBack"), 'class="go"'))}</div>`;
  else if (player.locked) turn = `<div class="turn"><p><b>${t("lesson.think")}</b> ${say("ask")}</p>${answers()}</div>`;
  else if (step.kind === "guess") turn = `<div class="turn"><p><b>${t("lesson.think")}</b> ${say("ask")}</p>${answers()}<p>${step.live ? "" : `<b>${t("lesson.yourTurn")}</b> `}${say("find")}</p>${show}</div>`;
  else turn = `<div class="turn"><p><b>${t("lesson.yourTurn")}</b> ${say("task")}</p>${show}</div>`;
  // a meaning stands where its word was pressed, not under what comes after it
  return `${top}<div class="halves"><div>${head}<p>${say("text")}</p>${means}</div><div><div aria-live="polite">${turn}</div>${step.tools && !player.away ? toolsOf(step.tools, tick, goals) : ""}</div></div>${bar}`;
}
