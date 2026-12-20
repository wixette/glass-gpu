# UI design

The principles the page is designed by, and what follows from them. **If a change needs to break a principle, change the principle here first, with its reason.** Decisions with their options are in [open_questions.md](../design/open_questions.md), group U.

## Part 1: Principles

Accepted by the owner on 2026-12-17. They are in order of priority: **when two conflict, the earlier one wins.**

The other simulators of the series show a machine one can see. Their panel or their wheels are the subject, and being faithful to them settles most questions. Glass GPU teaches an idea nobody can see. We have to invent how it looks, and the learner should leave understanding GPUs, not our page. P1, P3 and P10 come from that difference.

### P1. Teach the idea, not our simulator

Everything on screen helps someone understand real GPUs. We use the field's usual words, and say where real GPUs, CUDA or AI chips do the same, or differ.

*It fails if* a feature needs explaining but teaches nothing about GPUs.

### P2. The picture comes first, and everything leads back to it

The page opens with the cube already spinning; nothing has to be read first. Any pixel leads to the thread, the core and the cycle that made it, and each of those leads back to its pixels. The picture never leaves the screen. It may shrink.

*It fails if* a learner is looking at something and can't find out which part of the picture it belongs to.

### P3. One moment, many views

No single view is "the machine". The picture, the chip, the core and the timeline always show the same cycle, and what is selected in one is marked in all.

*It fails if* two views can disagree about the time or the selection.

### P4. Show it, then say it

The drawing carries the explanation. Words are few, and stand next to what they describe. Exact numbers come when asked for.

*It fails if* a step makes no sense with its picture covered, and as much sense with its text alone.

### P5. The learner holds the controls

Run, pause, step, step back and undo work everywhere, in lessons too. Nothing can be broken, and Reset is always there. Nothing that matters is on a timer.

*It fails if* a learner sees something interesting and can't go back to it.

### P6. Do, don't just watch

Lessons ask the learner to predict, to change one thing, and to compare. Two runs stand side by side, so that cause and effect can be seen. How learners take part matters more than how polished the animation is (Hundhausen, Douglas and Stasko, 2002).

*It fails if* a lesson can be finished by pressing Next.

### P7. One new idea at a time

One thread before a thousand, one cycle before a frame. Each zoom level and each lesson step adds one idea.

*It fails if* a step uses two words the learner hasn't met.

### P8. Never show something false

Every number and every moving thing comes from the simulation. Where we simplify, slow down or leave out, the page says so on the spot.

*It fails if* someone who knows GPUs would say "that's not how it works", and the page hasn't said so first.

### P9. Motion is the explanation

Animation is beautiful because it shows the machine at work: requests queuing, threads parting and meeting again, the picture filling in. Nothing moves only for decoration.

*It fails if* the animation could be replaced by another one and mean the same.

### P10. One thing, one look

A thread, a core, a memory request looks the same at every zoom level and in every lesson. A color has one meaning, and is never the only sign of it. The look is our drawing, not a photo of a chip: a diagram, with a legend.

*It fails if* the same color or shape means two things, or if a screenshot in gray can't be read.

### P11. Everyone gets the same app

Laptops and Chromebooks come first. A phone has every lesson and every feature, and needs no hovering and no precise dragging. Everything works by keyboard and has a name for screen readers. Motion can be turned off. The page needs no network but its own site.

Every text is in a language file from day one. v0.0.x is in English; all ten languages of the series are ready by the last pre-release before v1.0.0. Until then, a made-up test language with long words keeps the layout honest.

*It fails if* a lesson can't be finished on a phone, or a longer language breaks a layout.

### P12. It feels like the rest of the series

These rules are taken over from the 8800 and Leibniz simulators:

- One dock for the lessons and references, one tab at a time.
- A control has one home. No second copies.
- Nothing moves by itself. The default layout is the same in every view and state; only the learner opens, closes or resizes a part (U5).
- Things done once a session are in menus and dialogs.
- A control that can't be used now is grayed and says why.
- One status line, always visible.
- A link that opens a lesson, a frame or a cycle is a public contract: once released, its fields never change meaning.
- One component for each kind of control.

One rule is not taken over: there, the machine is the one primary surface. Here P2 and P3 take its place.

## Part 2: Where the principles meet

Checked against each other and against earlier decisions, four points needed settling:

- **Hidden or grayed (P7, P12)?** Views that a lesson hasn't introduced yet are grayed and say "Comes later in this lesson", because a button that appears later would move its neighbors (U5, U12). Controls are grayed, never hidden. Outside lessons, every view is available.
- **Drawings of things we don't simulate (P8, C15).** The core doesn't simulate fetching and decoding as separate stages. The page may still draw them to explain, but labels them as an illustration and gives them no cycles.
- **Where we simplify (P8),** References lists it under "Where this GPU is simpler than a real one", and a lesson says it again on the spot. The first entry: our GPU is deterministic, so its threads finish in the same order every time, and a real GPU's don't. A lesson of its own may come after v1.0.0 ([plan](../design/mvp-plan.md#after-v100)).
- **The picture has colors of its own (P10).** The cube is red, green and blue, and those mean nothing to the interface. So inside the picture, a selection or a state is marked by outlines and by dimming the rest, never by tinting.
- **What isn't translated (P1, P11).** Instruction names, registers and kernel code stay as they are. Terms such as "warp" are translated with the English word beside them at first use, since learners will meet it everywhere else.

## Part 3: Layout and look

### Layout

Decided on 2026-12-17 ([U1](../design/open_questions.md#u1-layout-what-is-on-screen-and-where), [U2](../design/open_questions.md#u2-does-the-zoom-start-outside-at-a-laptop), [U7](../design/open_questions.md#u7-one-dock-and-the-player)): **one stage that zooms, starting at a laptop.** Mockups of every page are in [experiments/ui-pages](../experiments/ui-pages/).

```
Laptop ─┬─ its screen: Picture
        └─ its chip:   Chip ── Core
```

- **The stage** shows one level at a time. Only the laptop is drawn in 3D; everything inside is flat. The chip makes the picture and isn't inside it, so the zoom never goes from one into the other.
- **The rail**, left of the stage, has one button for each level. The one for Picture is the live picture itself, small, so it is on screen everywhere.
- **The player** is a rounded card below the stage and belongs to it, like the controls under a video. It holds the play controls and the timeline, and can't be closed. It has the same controls and the same height at every level. While the GPU runs, stepping is grayed, and the timeline shows only how long each launch took. Freezing fills in what each core did. "More" opens the single cycles of one core.
- **The dock** holds Get started, Lessons and References, and is the only one. It is on the right, or below the player when the window is narrow. Dragging its edge resizes it; when it is below, a tap on the edge opens it fully. A lesson step takes its place in the Lessons tab.
- **The top bar** has one button for what runs and on which GPU, which opens a dialog, and the menu. The **status line** is at the bottom.
- **The GPU dialog** ([U14](../design/open_questions.md#u14-choosing-and-changing-the-gpu-presets-and-which-knobs), built in v0.0.3, `js/ui/gpu.js`): what runs (the cube; the neural network grayed until v0.0.5), the three presets, and three settings each from a short list: warps per core (1, 2, 4, 8), memory channels (1, 2, 4, 8, 32) and the memory delay (6, 24, 96 cycles). The address keeps what differs from the Standard GPU (`?gpu=big&warps=1&delay=96`). Changing the GPU goes on with the same picture: frozen, it freezes again at the same cycle.
- **Comparing** splits the stage into two halves at the same level and the same cycle, with two timelines on one scale below. It works at Picture and Chip; the other levels are grayed.
- **Narrow windows:** see the table below. In a narrow player, words go before controls do. On a phone, "More" opens the single cycles over the stage.
- Only the dock's text scrolls, never the page.
- **A button whose label changes** keeps the room of its longest label.

| Page width | Dock | Rail | Core view |
|---|---|---|---|
| 1200 px and more | Right | Buttons with names beside the icons | Lanes, registers and code |
| 900 to 1199 px | Right, a little narrower | Tiles | Lanes, and code or registers |
| 600 to 899 px, or upright | Below | Tiles | Lanes, and code or registers |
| Under 600 px | Below | A row above the stage | Lanes, code or registers |

**The sizes to design for** are what browsers leave for the page, not the size of the screen: about 1366 × 650 on a small laptop and 390 × 664 on a phone. Between them, 1024 × 640 and 768 × 950 are checked too.

Left for the views to solve:

- **Registers:** 13 rows fit on a small laptop, and our cube kernels use 15 to 26 registers.
- **Core on a phone** has room for one thing at a time: lanes, code or registers.
- **Big on a phone:** lanes are under 4 px. They can be seen but not selected, so selecting starts with the core.
- **Not in the mockups yet:** the training loss, which would go into the player while running, and editing a kernel.

### Home and time

Decided on 2026-12-17 ([U3](../design/open_questions.md#u3-home-what-the-page-opens-with), [U4](../design/open_questions.md#u4-what-happens-to-time-when-the-learner-zooms-in)):

- **The page opens with the simulator, running.** The laptop is on the stage, the cube turns on its screen, and the dock offers the first lesson, or the step where a returning learner left off. Lessons and free play share one stage; leaving a lesson changes nothing on it.
- **Closer in space is slower in time.** Going into the chip or a core freezes the picture, and the page says so. Going back out keeps it frozen, at the same cycle. Only "Full speed" lets the GPU run on.

### Visual language

Decided on 2026-12-17 ([U6](../design/open_questions.md#u6-visual-language-how-things-look)). Everything looks the same at every level and size.

**Shapes**

| Thing | Look |
|---|---|
| Thread | A square, like the pixel it makes |
| Lane | The outline a thread sits in. It stays when the thread is gone |
| Thread that skips an instruction | A gray square |
| Warp | One band around its threads |
| Core | A box around its warps |
| Memory request | A round dot, waiting in a tube |

**States: light is work.** Teal is computing, blue is memory. Bright is running, dark is waiting, an outline is held back by something else. So how bright the chip and the timeline are is how busy the GPU is.

| State | Look |
|---|---|
| Running | Bright teal `#78f3cf` |
| Waiting for a result (also after a branch) | Dark teal `#2b9c7d` |
| Waiting for memory | Dark blue `#1c6ed0`, with a dot |
| Ready, not its turn | Gray outline `#a7b5b3` |
| Queue full | Violet-blue outline `#9690fb`, with a ring |
| No threads | The empty lane |

Below about 5 px, outlines become filled squares of the same color, and dots are left out. These colors can be told apart with every kind of color blindness; anyone who changes one must check all pairs again.

**Colors never change sides**

- **Amber** belongs to the page and means "act here", or now ([U19](../design/open_questions.md#u19-what-amber-means)). One button of the stage and player at a time is filled with it: Freeze or Full speed, or in a lesson the control the step asks for; when the step is done, the card's Next. A way into the lessons in Get started is the dock's own. Lighter, as text or a thin line, it marks a place to press that has no button's shape (a stage's name, a link, the laptop's screen), the moment on the timeline, and the focus ring.
- **Light gray and white** say what is chosen: the level, the tab, a switch.
- **A white outline** is the learner's own selection, in every view.
- **Teal and blue** belong to the machine.
- **The picture's colors** appear only inside pictures.

**Motion:** something that moves goes from one place to another, such as a request from a core to memory. Something that lights up is working. When time runs too fast to follow a single request, nothing travels; only states change.

**Type and icons** are those of the series: Roboto Flex with digits of equal width, and Material Symbols.

### Keys and focus

Decided in [U17](../design/open_questions.md#u17-keyboard-and-focus-across-the-whole-page) (2026-12-19). Seven rules:

- **K1. Keys go to the part that has focus.** No key works everywhere, so two parts never compete for one, and a text field (the code editor of v1.1, a lesson's answer) gets every key it understands.
- **K2. One part, one focus stop, in reading order:** the top bar, the rail, the parts of the stage, the player (its buttons, the timeline, the close-up), the dock. In a core, the warps (the stage) and the code are separate stops; the registers only show.
- **K3. The same key does the same thing in every part.** The arrows move the selection inside it; Enter or Space does its main act (open, or go to); Home and End go to the first and the last; Escape leaves (a dialog, the menu, a mark, editing). Letters are kept for text.
- **K4. Editing is entered and left on purpose.** The editor keeps every key, Tab too; Escape gives focus back to its panel, and Tab moves on from there.
- **K5. Keys for the player wherever focus is:** decided in v0.1.0, with the full list of keys. Until then the player works through its buttons, the timeline and the close-up.
- **K6. Focus never moves by itself.** It moves into a dialog or the menu and comes back when it closes. When the part that has it goes away (the trail, when the core opens), the stage takes it. Pressing a button that opens a lesson's step moves it to the step's title.
- **K7. Focus can always be seen** (the orange ring), and every stop has a name for screen readers that says what its keys do. References lists them all under "Keys".

The keys of v0.0.3:

| Part | Keys |
|---|---|
| Stage, laptop | Enter: the picture |
| Stage, picture | Arrows: the selected pixel |
| Stage, chip | Arrows: the selected core; Home, End: the first and the last; Enter: open it |
| Stage, core | Left, Right: lanes; Up, Down: warps |
| Code panel | Up, Down, Page Up, Page Down, Home, End: the mark; Enter or Space: later; Shift+Enter: earlier; Escape: no mark |
| Timeline | Left, Right: a cycle; Page Up, Page Down: 100; Home, End: the start and the end; 1 to 9: a stage |
| Close-up | Left, Right: a cycle; Page Up, Page Down: 10; Home, End: the start and the end |
| Menu | Up, Down: the items; Escape: close it |

### The picture view

Decided on 2026-12-17 ([U8](../design/open_questions.md#u8-the-picture-view)). It answers **"Who made this pixel?"**

- Beside the picture is **the trail**, newest first: the pixel, its triangle, and the triangle's three corners. Each is a thread, with its core and the cycle its result was written. Selecting one selects that thread everywhere, and outlines it on the picture.
- "Watch this thread" opens the core at that thread's last instruction before its result is written.
- Selecting a pixel that isn't written yet moves the time forward to the moment it is.
- While the picture turns, the trail only says what to do. For a background pixel it says that no triangle covers it.
- **The stages before the pixels** ([U13](../design/open_questions.md#u13-the-stages-before-the-pixels-showing-them-and-how-general-to-make-it)): while frozen, each corner appears on the picture as a dot in the cycle its thread stores it, and each triangle as a thin gray outline when its thread writes it; one that faces away is dashed and fainter. The pixels then fill in under them. The laptop's screen shows them too, since it is the same picture at the same moment (P10); the selection is only on the picture view. Selecting a stage's name on the timeline, or pressing its number, goes to where it begins.
- **Rows and columns** are numbered along the picture's left and top edges, from zero as in the kernels, and those of the selected pixel are white. The trail and the status line name them in the same words: "row 16, column 16".
- **The lines between pixels** are the same on every screen the picture is on: #0c0c0c, one pixel of the screen wide, on whole pixels of the screen, so none is blurred into its neighbours. They are drawn, not left as gaps that show whatever is behind.
- **All of it comes from the workload's description of its memory** (`js/workloads/regions.js`): regions of records, each of a fixed kind, and the kernel that writes them. A kind always looks the same, in every workload (P10), and everything drawn is a word in memory read as the region says (P8). Kinds come with the workload that first needs them: points, triangles and images with the cube; matrices, vectors and series over frames with the neural network.

### The chip view

Decided on 2026-12-17 ([U9](../design/open_questions.md#u9-the-chip-view)). It answers **"Where is the work, and what holds it up?"** It reads from top to bottom:

1. **Threads waiting,** one square for each block. It empties when a core takes the block.
2. **Cores,** with every lane of every warp, and the instruction running now. Selecting a core shows its pixels; the arrow in its corner opens it.
3. **Wires** from every core to every channel. A wire lights up when a request or its answer uses it, white for the selected warp.
4. **Memory channels:** requests waiting for a turn, and below them a tube as long as the memory delay. A request moves one step per cycle.

When it plays too fast to follow a request (more than 6 cycles per screen frame), wires and tubes show how busy they are instead. For the Big GPU the channels stand upright and the wires are left out.

To be checked before v1.0.0: the lanes' quick color changes while playing fast, against the limit for flashing lights.

Built in v0.0.3 (`js/ui/chip.js`, with `chipAt` in `js/ui/frozen.js`). Going into the chip while the GPU runs freezes the picture, and the status line says why until the learner selects something. Selecting a core selects the thread it works on now, or the one nearest to now; selecting a lane selects its thread. On the stage, the arrow keys move between cores. Channels stand upright when there are more than 8 of them.

### The core view

Decided on 2026-12-17 ([U10](../design/open_questions.md#u10-the-core-view)). It answers **"What does this warp do now, with which numbers, and if it waits, for what?"**

- **The warps** are on top. A lane is a column that goes on through everything below.
- **The instruction as a sum:** `r11`, `× r4`, `+ r12`, `= r12`, with each lane's own numbers. Lanes that sit out show a dot. A branch shows "yes" or "no" for each lane.
- **Why the warp waits,** in one line, with the register or the warp it waits for.
- **A number that isn't there yet** sits on the color of what it waits for: teal while it is computed, blue while it comes from memory.
- **All registers of the selected thread,** and only of that one. When there is too little room for all of them, the view says so.
- **The code,** with a narrow column for each warp that marks where it is. It scrolls only when the line would leave the panel.
- **One strip above the numbers and the code** ([U18](../design/open_questions.md#u18-where-the-controls-for-a-warps-instructions-are)) names the selected warp and has "Previous instruction" and "Next instruction", which go to the last and the next time it runs one. It stays in that warp's place when other threads take it over, and is there whichever half a narrow stage shows.
- For the Big GPU there are numbers for the eight lanes around the selected one.

Built in v0.0.3 (`js/ui/core.js`). The numbers come from two copies of the machine that the Worker makes for the cycle: as it begins and as it ends. An instruction's inputs are read after the cycle, since a load can land in the same cycle in which the instruction that needs it issues; a load's result, on its way, is the number the recording says it will get. A test computes every shown result again from the shown inputs. "Watch this thread" in the trail opens the core at the cycle the thread makes its last store. Below 760 pixels the numbers and the code take turns; on a phone, the registers too.

The code panel ([U16](../design/open_questions.md#u16-the-code-panel-its-switch-and-what-selecting-a-line-does), `js/ui/code.js`) is HTML over the room the canvas leaves for it, so it has focus, keys, scrolling and text for screen readers, and the editor of v1.1 can take its place. A switch with both names always shown, "Instructions" and "Plain words", says which is shown ([U15](../design/open_questions.md#u15-the-kernels-in-plain-words-where-and-how): 5 to 10 numbered sentences per kernel). Two things are on its lines, and they never look alike: where the warps are (the selected warp's line in gray, each warp's mark by its line), which follows time; and the line the learner marked, with a white outline, which stays. Selecting a line only marks it. The line under the list says whether the selected warp runs it now, and "◂ Earlier" and "Later ▸" go to the cycles before and after in which it does; their tips name the cycle. The warp stays selected: if a new block of threads is in it by then, its thread in the same lane is selected. Switching keeps the mark: a line becomes its sentence, a sentence its first line.

### The timeline

Decided on 2026-12-17 ([U11](../design/open_questions.md#u11-the-timeline)). It answers **"When did the GPU work, and what held it up the rest of the time?"**

- **One row for each core.** It is bright where one of the core's warps runs. If none does, it has the color of the warp that is closest to running. Where a column stands for many cycles, the bright part grows from the bottom.
- One number for the whole picture: "Cores work 52% of the time".
- The selected thread has a white outline, from its start to its result.
- "More" opens single cycles: the selected core on top, its warps below.
- Built in v0.0.3: the close-up is a row of the player under the timeline, around the moment, at every size. On a phone it takes its room from the stage rather than lying over it, which keeps the stage's controls where they are (U5). Selecting a cycle in it, or the arrow keys, moves there.

### Lessons

Decided on 2026-12-17 ([U12](../design/open_questions.md#u12-lessons-steps-tasks-guesses-and-comparisons)). Two lessons can be tried in the mockups.

- **A step is one card:** lesson and progress, title, two or three sentences, and one box with what to do. When it is done, the box turns gray, gets a check mark, and says what happened, with the real numbers.
- **Next waits** until the step is done. **"Show me"** does the task for the learner, on the same machine. **"Start over"** brings the step's beginning back.
- **Four kinds of steps:**
  - **Task:** asks for one thing. The page looks at the machine, so every way to do it counts.
  - **Guess:** asks what will happen, before the run. Any guess counts. Until the run is over, nothing on the page gives the answer away, and the timeline has marks for 1×, 2×, 3× and 4×. The guess stays marked beside the result. A wrong guess isn't shown as an error.
  - **Comparison:** two GPUs, the same work, the same cycle.
  - **End:** what the learner found out, in three sentences.
- **The controls stay free.** Only what runs on which GPU belongs to the lesson, and is grayed.
- **The control to use is filled with amber** (the timeline, which isn't a button, gets an outline), but not when finding something is the task.
- **References can be read during a step.** A dot on the Lessons tab shows that it is waiting.

As built in v0.0.4, where the design left something open:

- **The lessons** are lesson 0, "Look inside" (5 steps), 1, "One thread per pixel" (6), 2, "Corners, triangles, pixels" (5), and 3, "Waiting for memory" (6). Every step but lesson 0's begins from the same picture, the first of the turn, on the GPU it names, whatever was on the stage before.
- **A lesson begins at its first step,** from the list as well as from the end of the lesson before. Going on where one left off is the button in Get started.
- **A guess is for what can't be seen yet.** What the learner can find by looking is a task, with nothing held back. "Which pixel does thread 300 make?" was first built as a guess, and left the learner with a question and a stage that didn't answer (found by the owner, 2026-12-20).
- **When a step is done, playing stops,** so that the stage shows what the card says. The numbers on the card are kept as they were at that moment.
- **While a guess is open,** everything that could answer it waits: the player, the timeline, and selecting on the picture. The status line says so. A comparison's scale is set by the longest answer, not by the result, and the clock shows no total.
- **Another picture:** if the learner lets the GPU run on during a step, the card says so, and "Start over" brings the step's picture back.
- **Leaving** changes nothing on the stage, except that a comparison ends and its left GPU stays.
- **In a comparison of memory channels** the marks are 1/8, 1/2 and 1×. The Big GPU with 4 channels stands against its usual 32, which is the machine's limit. Eight times the channels save about 4% of the cycles, because all cores read the same triangles in the same order.
- **Inside the chip and a core,** the small picture in the rail shows the pixels the selected core makes brightly and the others darker, in lessons and outside them.
- **Focus:** a new step gives it to the step's title, so that a screen reader reads on from there. After that it stays in the card: when the button that had it goes away, the next one to press takes it (K6).
- **What is kept** in the browser: which steps are done, the guesses, and where the learner was.
