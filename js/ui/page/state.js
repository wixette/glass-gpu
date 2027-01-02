// What the parts of the page share: its state, and the functions that each part gives to the others.
// js/ui/page.js makes the one Page there is. A part is a function that gets it, and returns what the
// others may call; they call it through the page, `page.draw()`, so no part imports another.
import { START_PARTS } from "../../teach/lessons.js";

/** @typedef {import("../../run/gpu.js").Choice} Choice */
/** @typedef {import("../../run/session.js").FrameResult} FrameResult */
/** @typedef {import("../../gpu/config.js").Config} Config */
/** @typedef {import("../frozen.js").Frozen} Frozen */
/** @typedef {import("../frozen.js").Thread} Thread */
/** @typedef {import("../compare.js").Side} Side */
/** @typedef {import("../link.js").Setup} Setup */

/** @typedef {"laptop" | "picture" | "chip" | "core" | "program"} Level */

/** Time between two pictures while the GPU runs, at least: about 20 a second. */
export const PACE = 50;
/** Cycles per second while playing a frozen frame. */
export const SPEEDS = [30, 300, 3000];
/** A dock with less height than this for its text is very low, in pixels. */
export const LOW = 200;
/** What the names in the browser's store begin with. */
export const STORE = "glass-gpu.";

/** What runs, and how it differs from what the page shows by itself, as one text. @param {Choice} c @param {object} [p] */
export const keyOf = (c, p = {}) => JSON.stringify([c.runs ?? "cube", p]);

/** What the page shows, as it is at first. @param {number} middle  the pixel in the middle of the picture */
export const createState = (middle) => ({
    /** The GPU runs at full speed, and the picture turns. */
    live: true,
    /** A frozen frame plays on, at the chosen speed. */
    playing: false,
    level: /** @type {Level} */ ("laptop"),
    tab: /** @type {"start" | "lessons" | "refs"} */ ("start"),
    tall: false,
    menu: false,
    /** Cycles per second while a frozen frame plays. */
    speed: SPEEDS[SPEEDS.length - 1],
    /** A speed of the step's own, for pictures that take very long; 0 if it has none. */
    fast: 0,
    /** @type {FrameResult | null} the last picture while running */
    shown: null,
    /** @type {Frozen | null} */
    view: null,
    cycle: 0,
    pixel: middle,
    /** A thread chosen in the trail or on the timeline; null when it is the pixel's. @type {{launch: number, thread: number} | null} */
    pick: null,
    freezing: false,
    /** Until the learner selects something or moves the time, the status line says what the page did by itself (U4). @type {false | "froze" | "moved" | "other" | "linked"} */
    note: false,
    /** The time is where freezing left it, at the end: the learner hasn't chosen it. */
    fresh: false,
    /** The program's parts are folded away under their comments (U64): all or none, but for `other`, named "kernel.part". */
    folds: { all: false, other: /** @type {Set<string>} */ (new Set()) },
    /** The line marked in the code panel (U16), and in which kernel. @type {{kernel: string, row: number} | null} */
    mark: null,
    /** The kernel that the Program view shows (U76); empty until one is chosen: then it is the one that writes the picture. */
    program: "",
    /** The close-up under the timeline is open (U11). */
    more: false,
    /** What the core view shows on a narrow stage. @type {"numbers" | "code" | "registers"} */
    pane: "numbers",
    /** The whole machine when the cycle begins and ends, for the core view. @type {{cycle: number, before: ReturnType<typeof import("../../gpu/machine.js").machineState>, after: ReturnType<typeof import("../../gpu/machine.js").machineState>, buffers: ArrayBuffer[]} | null} */
    machine: null,
    /** The network after the last frame: how many steps it has had, and what it can do. @type {{step: number, error: number, right: number, all: number} | null} */
    learned: null,
    /** The neuron that the learner has set (U35): its weights for x and y, and its bias. @type {number[] | null} */
    hand: null,
    /** Those the learner has set well (U35): later steps are about that neuron. @type {number[] | null} */
    taught: null,
    /** The GPU that the learner builds (U36). @type {import("../../run/gpu.js").Parts} */
    parts: START_PARTS,
    /** It runs for the first time: until it is done, nothing says how long it takes. */
    trying: false,
    /** The word whose meaning is open in the card (U34). */
    word: "",
    /** What went wrong with the simulator itself, until it goes on. */
    trouble: "",
    /** The second GPU of a comparison, on the right. @type {import("../compare.js").Side | null} */
    other: null,
});

/**
 * What the page is started with.
 * @typedef {object} Start
 * @property {import("../../run/client.js").Client} client  with the workload open
 * @property {Config} config  of the GPU that runs
 * @property {{width: number, height: number}} params  of what runs; the picture's size among them
 * @property {Record<string, {words: Int32Array, code: string[], labels: Record<string, number>, file?: string, plain?: {of: Int8Array | Int16Array, count: number, errors: string[], texts?: string[]}}>} programs
 *   the kernels of what runs, assembled; each instruction's line of source; and which of the kernel's parts it belongs to (U15)
 *   What the learner has changed and run takes a kernel's place (U76): then its parts' comments are in it too
 * @property {(runs: Choice["runs"]) => Record<string, {words: Int32Array, args: string[], code: string[], labels: Record<string, number>, file?: string, plain?: {of: Int8Array | Int16Array, count: number, errors: string[], texts?: string[]}}>} originals  the kernels of a built-in program as they are in the files
 * @property {Record<string, string>} sources  and the source of each file
 * @property {Choice} choice  what runs, and on which GPU; in a lesson, the step's own
 * @property {boolean} lost  the address names a program of the reader's own that isn't in this browser
 * @property {import("../mine.js").Programs} mine  the reader's own programs (U80)
 * @property {(choice: Choice, params: object, cycleLimit?: number) => Promise<{config: Config, params: any}>} reopen  opens it again, or something else; `params` are the ones that differ from how it runs on the page
 * @property {(choice: Choice, params: object) => Promise<{config: Config, result: FrameResult & {recording: import("../../gpu/trace.js").Recording}} | null>} record  records its first frame, for a comparison
 * @property {(choice: Choice, params: object) => Promise<FrameResult | null>} measure  runs its first frame with the original programs, only to see how long it takes
 * @property {string} version
 */

/**
 * What the parts share, besides the state.
 * @typedef {object} Shared
 * @property {ReturnType<typeof createState>} S  the state
 * @property {number} W  the picture's width
 * @property {number} H  and height
 * @property {number} PIXELS
 * @property {number} MIDDLE  the pixel in its middle
 * @property {{pictures: number[], freeze: number[]}} timings  measured, for the checks of design/mvp-plan.md: pictures shown while running, and how long freezing took
 * @property {import("../frozen.js").Described} workload
 * @property {{key: string, free: boolean, base: number, changed?: string[]}} opened  what the session was opened with: from the start, or going on from another GPU. It is `free` if it is what the page shows by itself; a lesson may ask for something else. `base` is how many pictures came before its first. `changed` names the kernels that the learner has changed, if there are any
 * @property {{frame: number, is: number, was: number}} took  how many cycles a picture took with the learner's programs, and how many it takes with the originals; 0 if that isn't known: the first picture after Run, or the frozen one
 * @property {Choice} chosen  what the reader chose to run, and on which GPU: the address names it. Leaving a lesson brings it back (U67)
 * @property {ReturnType<typeof import("../frozen.js").givenPoints>} given  the points that are on the picture from the start: what the CPU wrote
 * @property {Float64Array} curve  the network's error after 0, 1, 2 … steps, as far as it was seen
 * @property {Promise<void> | null} setting  the learner turns the neuron's knobs (U35): the GPU goes on with the newest setting
 * @property {number[] | null} wanted  the setting that comes next
 * @property {boolean} opening  a step, a link or another GPU is being opened: nothing else may begin
 * @property {import("../../scene/stage.js").Stage | null} stage  the laptop in three.js (U47), once it is there: the page doesn't wait for it, and does with a simpler drawing where there is no WebGL
 * @property {boolean} loading  it may still come
 * @property {number} stepPlace  the warp place whose instructions "Previous" and "Next" go through
 * @property {string} markKernel  the kernel that the code panel shows
 * @property {string} viewTip  what the stage's name says now
 * @property {string} cardHtml  the card as it is drawn, so that it changes only when it says something else
 * @property {string} query  what runs, as the address says it. An older entry may still say what ran before
 */

/**
 * What the parts do for each other.
 * @typedef {object} Parts
 * @property {() => void} draw  everything, as the state is now
 *
 * run.js
 * @property {(r: FrameResult) => void} shown  a frame is on the screen
 * @property {() => Promise<void>} turn  picture after picture, while the GPU runs
 * @property {(hand: number[]) => void} set  the neuron that the learner turns
 * @property {(then?: () => void, frame?: number) => Promise<void>} freeze
 * @property {() => boolean} toWork  to where the selected thread is at work
 * @property {() => void} fullSpeed
 * @property {() => Promise<void>} fetchMachine  the machine in this cycle, for the core view
 * @property {(n: number) => {p: object, as: Shared["opened"]}} from  what the page shows by itself, beginning with a later picture
 * @property {(next: Choice, again?: boolean) => Promise<void>} change  the same picture on another GPU, or something else; or `again`, on the same GPU with changed programs
 * @property {(next: Choice, p?: object, as?: Shared["opened"]) => Promise<void>} openOn
 *
 * select.js
 * @property {(kernel: string) => string} stageName
 * @property {() => Thread | null} selected
 * @property {(v: Frozen) => Side} left  the GPU at the left of a comparison
 * @property {() => boolean} alone  has a core room for one thread only?
 * @property {() => boolean} secret  may nothing say how long the picture takes?
 * @property {() => number} start  where the time begins
 * @property {() => number} end  and ends
 * @property {(cycle: number) => void} seek
 * @property {(i: number, jump?: boolean) => void} selectPixel
 * @property {(dx: number, dy: number) => void} walk
 * @property {(launch: number, thread: number, jump?: boolean) => void} choose
 * @property {() => void} watch
 * @property {() => number} selectedCore
 * @property {(core: number) => void} pickCore
 *
 * program.js
 * @property {(kernel: string) => {of: Int8Array | Int16Array, count: number, texts?: string[]} | null} partsOf
 * @property {(all: boolean) => void} foldAll
 * @property {(v: Frozen, launch: number, place: number, cycle: number, match: (pc: number) => boolean) => {earlier: number, later: number}} runs
 * @property {(v: Frozen, launch: number, kernel: string, warps: import("../core.js").WarpNow[], sel: number, lane: number) => void} updateCode
 * @property {(dir: -1 | 1) => void} goInstruction
 * @property {(dir: -1 | 1) => void} stepCycle
 *
 * editor.js
 * @property {(c: Choice) => string[]} useOwn  puts in `programs` what is to run, and says which kernels aren't the originals
 * @property {(c: Choice, p: object) => Promise<{was: number, limit: number | undefined}>} limitOf
 * @property {(c: Choice) => boolean} hasOwn  has the learner changed, and run, a kernel of what is chosen?
 * @property {() => void} keepMine  keeps what was typed, and the picture of the program that runs
 * @property {() => void} keepGuest  a program from a link becomes the reader's own (U80)
 * @property {(its: import("../../run/gpu.js").Runs) => string} teach  a program for a step of a lesson (E23)
 * @property {(make: (original: string) => string, then: {run?: boolean, show?: boolean}) => Promise<void>} rewrite  and the lesson writes in it
 * @property {() => import("../../teach/lessons.js").Scene["program"]} inLesson  what the lesson sees of it
 * @property {(zip: string) => Promise<import("../mine.js").Mine | null>} guestOf  the program in a link (U79)
 * @property {() => Promise<{zip: string | null, waits: boolean}>} carried  what runs, for a link
 * @property {(c: Choice) => string} nameOf  what is chosen, by its name
 * @property {(c: Choice) => string} whoseOf  and whose it is
 * @property {() => {changed: boolean, waiting: boolean}} textState
 * @property {(from: Level) => void} enterProgram
 * @property {(kernel: string, row: number) => void} openProgram
 * @property {() => void} drawEditor
 * @property {() => string} editorSays
 * @property {(f: NonNullable<Frozen["failure"]>) => string} failureText  why the GPU stopped, in words
 *
 * view.js
 * @property {() => import("../views.js").Picture} picture
 * @property {() => void} drawView
 * @property {() => boolean} lowStage
 * @property {() => boolean} codeBeside
 * @property {() => import("../../scene/stage.js").Stage | null} byHand
 * @property {() => void} speak
 * @property {(level: Level, back?: boolean) => void} go
 *
 * time.js, panel.js
 * @property {() => void} drawTimeline
 * @property {() => void} drawCloseup
 * @property {() => void} drawThumb
 * @property {() => void} drawTrail
 *
 * lesson.js
 * @property {import("../../teach/player.js").Player} player
 * @property {(c: Choice) => boolean} runsOn
 * @property {(lesson: number, n: number) => Promise<void>} openStep
 * @property {() => boolean} waits
 * @property {() => void} putBack
 *
 * dock.js
 * @property {() => void} drawDock
 * @property {() => void} drawCard
 * @property {() => void} drawTools
 * @property {(past: boolean) => void} settle
 *
 * controls.js
 * @property {() => boolean} clockAbove
 * @property {() => void} drawControls
 * @property {() => void} play
 * @property {ReturnType<typeof import("../dropdown.js").createSelect>} pace
 *
 * texts.js, dialogs.js
 * @property {() => void} texts
 * @property {() => void} setupText
 * @property {() => void} speeds
 * @property {() => void} pick  the dialog in which one chooses a program (U81)
 * @property {() => void} setup  and that for the GPU
 * @property {(m: import("../mine.js").Mine) => void} rename
 * @property {(m: import("../mine.js").Mine) => void} remove
 * @property {(name: string) => void} renamed  editor.js: the program that is open has another name now
 * @property {() => Promise<void>} removed  and it is deleted
 * @property {() => void} share
 * @property {(what?: "strange" | "gone" | "broken") => void} strange
 * @property {() => void} about
 *
 * place.js
 * @property {() => import("../link.js").Place | null} place
 * @property {() => Setup} pageSetup
 * @property {(now: Setup) => void} keep
 * @property {(now: Setup) => void} keepOutside
 * @property {(add?: boolean) => void} entry
 * @property {() => void} begin
 */

/** @typedef {Start & Shared & Parts} Page */
