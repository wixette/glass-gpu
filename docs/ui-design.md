# UI design

The principles the page is designed by, and what follows from them. **If a change needs to break a principle, change the principle here first, with its reason.** Decisions with their options are in [open_questions.md](../design/open_questions.md), group U.

## Part 1: Principles

Accepted by the owner on 2026-12-17; P10 to P12 revised in the [review of 2026-12-22](../design/ui-review-v0.0.4.md), P13 added. They are in order of priority: **when two conflict, the earlier one wins.**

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

*It fails if* the same color or shape means two things, if a screenshot in gray can't be read, or if two controls of one kind look different.

### P11. Everyone gets the same app

Laptops and Chromebooks come first. A phone, upright or on its side, has every lesson and every feature, and needs no hovering and no precise dragging. What hovering or a second tap does, a visible button does too. Everything works by keyboard and has a name for screen readers. Motion can be turned off. The page needs no network but its own site.

Every text is in a language file from day one. The English is in US spelling. It says what it is about: a title, a label or a button can be understood alone, and a question and its answers are whole ([U55](../design/open_questions.md#u55-english-that-can-be-translated-texts-that-say-what-they-are-about)). It is there in the ten languages of the series: English, Spanish, French, German, Italian, Brazilian Portuguese, Chinese (Simplified and Traditional), Japanese and Korean. The first visit is in the first of the browser's languages that is among them, or in English; a link with `?lang=` and the reader's own choice come before that. [translating.md](translating.md) says how the texts are written.

*It fails if* a lesson can't be finished on a phone, a longer language breaks a layout, or something can only be done by an action nothing on the page mentions.

### P12. It works like the rest of the series, and has a look of its own

These rules of use are taken over from the 8800 and Leibniz simulators. The look isn't: a dark page is all they share. What proves itself here may go back to them.

- One dock for the lessons and references, one tab at a time.
- A control has one home. No second copies.
- Nothing moves by itself. The default layout is the same in every view and state; only the learner opens, closes or resizes a part (U5).
- Things done once a session are in menus and dialogs.
- A control that can't be used now is grayed and says why.
- One status line, always visible.
- A link that opens a lesson, a frame or a cycle is a public contract: once released, its fields never change meaning.
- One component for each kind of control.

One rule is not taken over: there, the machine is the one primary surface. Here P2 and P3 take its place.

### P13. Everything stands on an edge

Every part has a fixed place in one frame, and is as large as the frame says, never as large as what it holds. The same things are in the same places at every level, in every state and in every window. Only a drawing is centered, alone in its own area; no panel, label or button is placed relative to something that changes its size.

*It fails if* a part moves when the learner changes the level, freezes the picture or selects something, or if a window of any size leaves a part floating, cut off or covered.

## Part 2: Where the principles meet

Checked against each other and against earlier decisions, four points needed settling:

- **Hidden or grayed (P7, P12)?** Views that a lesson hasn't introduced yet are grayed and say "Comes later in this lesson", because a button that appears later would move its neighbors (U5, U12). Controls are grayed, never hidden. Outside lessons, every view is available.
- **Drawings of things we don't simulate (P8, C15).** The core doesn't simulate fetching and decoding as separate stages. The page may still draw them to explain, but labels them as an illustration and gives them no cycles.
- **Where we simplify (P8),** References lists it under "Where this GPU is simpler than a real one", and a lesson says it again on the spot. The first entry: our GPU is deterministic, so its threads finish in the same order every time, and a real GPU's don't. A lesson of its own comes in v1.4 ([plan](../design/mvp-plan.md#after-v100)).
- **The picture has colors of its own (P10).** The cube is red, green and blue, and those mean nothing to the interface. So inside the picture, a selection or a state is marked by outlines and by dimming the rest, never by tinting.
- **What isn't translated (P1, P11).** The name "Glass GPU" ([The logo](#the-logo)). Instruction names, registers and kernel code stay as they are. Terms such as "warp" are translated with the English word beside them at first use, since learners will meet it everywhere else. How to translate, and the terms: [translating.md](translating.md).

## Part 3: Layout and look

### Layout

Decided on 2026-12-17 ([U1](../design/open_questions.md#u1-layout-what-is-on-screen-and-where), [U2](../design/open_questions.md#u2-does-the-zoom-start-outside-at-a-laptop), [U7](../design/open_questions.md#u7-one-dock-and-the-player)): **one stage that zooms, starting at a laptop.** Mockups of every page are in [experiments/ui-pages](../experiments/ui-pages/); they show the look before the review.

```
Laptop ─┬─ its screen: Picture
        └─ its chip:   Chip ── Core ── Program
```

**One frame, three places** ([U20](../design/open_questions.md#u20-one-frame-and-the-same-three-places-at-every-level), 2026-12-22):

```
┌ top bar: name, what runs ─────────── share, language, about ┐
│ ┌ the machine ───────────────────────────┐ ┌ the dock ─────┐ │
│ │ rail │ bar: name, what it shows, acts  │ │ tabs          │ │
│ │      ├──────────────────────┬──────────┤ │               │ │
│ │      │ view                 │ panel    │ │ text          │ │
│ ├──────┴──────────────────────┴──────────┤ │               │ │
│ │ player: buttons, timeline, close-up    │ │               │ │
│ └────────────────────────────────────────┘ └───────────────┘ │
└ status line ─────────────────────────────────────────────────┘
```

- **The machine** is one framed part: the rail, the stage and the player. The dock is the other. Nothing else is on the page.
- **The stage** shows one level at a time, always in the same three places. **The bar** names the level, says what it shows, and holds the level's own actions at its right end ("Open core 2"; the steps through a warp's instructions; the switch of a narrow core view). **The view** is the drawing, in a darker well. **The panel** stands on the stage's right edge, from the bar to the player: the trail beside the picture, the code beside a core. Its list scrolls, and its action is at its foot. The laptop and the chip have no panel. In the Program view, the panel is a strip of two lines under the text where the stage is narrower than 760 px.
- **The rail** has one button for each level, all five of one kind. In the row of an upright phone, a longer name gets more of the width.
- **The small picture** stands at the foot of the rail, like the map in a strategy game, so the picture is on screen everywhere (P2, [U24](../design/open_questions.md#u24-the-small-live-picture-a-button-of-the-rail-or-a-part-of-its-own)). It only shows, and is no button. The selected pixel is marked on it at every level. A line under it says what it shows: "Live", how many pixels are done, or inside the chip, "Bright: made by core 2". On an upright phone it stands at the end of the row of buttons. A low or narrow rail gives up the line first, then the picture's size, then the names of the levels.
- **The player** belongs to the stage, like the controls under a video, and can't be closed. It has the same controls and the same height at every level: Freeze or Full speed; a group of -1 cycle, Play and +1 cycle; the speed; the clock; and "Close-up", which opens the single cycles of one core. While the GPU runs, stepping is grayed, and the timeline shows only how long each launch took. Freezing fills in what each core did.
- **The dock** holds Get started, Lessons and References, and is the only one. It is on the right, or below the player when the window is narrow. Dragging its edge, or the arrow keys on it, resizes it. A press on the small bar in the middle of the edge, or Enter, gives it much more room, and another puts it back: below, it opens fully; on the right, it gets wide enough for two columns, as far as the window has room. **From 540 px of room for the text on, it has two columns** ([U27](../design/open_questions.md#u27-how-the-dock-uses-its-width-when-it-is-below-the-machine)), since a wide dock is often a low one: a step's text beside its task, and lessons, words and topics two in a row, read row by row. A lesson step takes its place in the Lessons tab.
- **Get started says the same whatever runs** ([U56](../design/open_questions.md#u56-what-get-started-says-when-there-are-more-workloads)): what this is, the way into the lessons, and four steps to try. Under them, "Running now" has the program's name, what it does, and "Choose another program", which opens the dialog of the programs. Name and text belong to the program (`program.<name>.*` in the language files), so a new one needs no other text here. Of a program of the reader's own the page says only what it knows: its name, what it was made from, and which kernels are changed.
- **A dock that covers the stage always shows the way back** ([U54](../design/open_questions.md#u54-finding-the-way-back-from-a-dock-that-covers-the-stage)): "Show the GPU" at the right end of its tabs, with an arrow down. A press on any view brings the stage back too, also on the one that is chosen, and so does what a lesson does on the stage ("Do it for me"). A press on the edge beside its bar does nothing, so that the dock isn't lifted by mistake; dragging works along the whole edge.
- **The top bar** ([U50](../design/open_questions.md#u50-the-top-bar-and-what-a-link-brings-back)) has on its left what acts on the machine: a button for the program and one for the GPU, each with a dialog of its own ([U81](../design/open_questions.md#u81-choosing-a-program-and-choosing-a-gpu)). On its right is what acts on the app: Share, the language and About, side by side. Below 760 px of width, these three fold into a menu. The **status line** is at the bottom.
- **Every list to choose from** is drawn by the page (`js/ui/dropdown.js`), as in the 8800 simulator: a browser's own list opens in another place on each system. These are the languages, the speeds of the player and the settings in the GPU dialog. A list opens right under its button, or right over it where there is more room; that of the languages opens in place, under its row, in the folded menu. A button that shows what is chosen is as wide as the longest choice needs, so nothing beside it moves. The arrows, Home and End move in the list, Enter or Space chooses, Escape or a press elsewhere closes the list and nothing else.
- **Where an action goes:** what is pressed again and again is in the player. What belongs to one level is in that level's bar, or at the foot of its panel. What is done once a session is in the top bar.
- **The dialog of the programs** ([U81](../design/open_questions.md#u81-choosing-a-program-and-choosing-a-gpu)) has a tile for each: its picture, its name, and how many kernels it has or what it was made from. First those that are built in, then the reader's own, the one changed last first. A press runs it, and there is nothing else to confirm. On a phone each is a row. The pictures aren't files: the GPU draws them, the first time that somebody opens the dialog, and each built-in program names the picture that stands for it (`card` in `js/run/gpu.js`). One's own shows what it drew last.
- **The GPU dialog** ([U14](../design/open_questions.md#u14-choosing-and-changing-the-gpu-presets-and-which-knobs), built in v0.0.3, `js/run/gpu.js`): the three presets, and five settings each from a short list: cores (1 to 8) and lanes per core (1, 2, 4, 8, 16, 32), both since v0.0.6, warps per core (1, 2, 4, 8), memory channels (1, 2, 4, 8, 32) and the memory delay (6, 24, 96 cycles). A choice is written into the address, always with what runs and the preset by name, and with the settings that differ from the preset (`?run=network&gpu=tiny&lanes=4`). Get started has a button that goes from one to the other as well. Changing the GPU goes on with the same picture: frozen, it freezes again at the same cycle. "Reset to Standard" (or whichever GPU is chosen) sets all of them back; it is off when none differs ([U68](../design/open_questions.md#u68-resetting-the-settings-of-a-gpu)).
- **Comparing** splits the stage into two halves at the same level and the same cycle, with two timelines on one scale below. It works at Picture and Chip; the other levels are grayed.
- **Narrow windows:** see the table below. In a narrow player, words go before controls do: every control is there at every size. When there is no room beside the buttons, the clock stands above the timeline's right end.
- Only the dock, the panel's list and a dialog scroll, never the page.
- **A button whose label changes** keeps the room of its longest label.
- **The machine keeps a least height** when the dock is below it. It is the sum of its parts, so it is the same at every level, and the player never covers the stage.

| Page | Dock | Rail | Core view |
|---|---|---|---|
| 1600 px wide and more | Right, 400 px | 116 px | Numbers and registers, with the code beside them |
| 1200 to 1599 px | Right, 344 px | 116 px | The same, where the stage has 760 px; if not, numbers and code take turns |
| 1024 to 1199 px | Right, 304 px | 116 px | Numbers and code take turns |
| 900 to 1023 px | Right, 280 px | 80 px | Numbers and code take turns |
| 600 to 899 px, or any upright window | Below | 80 px | Numbers and code take turns |
| Under 600 px, upright (a phone) | Below | A row above the stage | Numbers, code and registers take turns |
| 520 px high or less, on its side (a phone) | Right | 64 px, icons only | Numbers, code and registers take turns |

What a panel or the player shows depends on its own width, not on the window's, since the learner can drag the dock's edge.

**The sizes to design for** are what browsers leave for the page, not the size of the screen: about 1366 × 650 on a small laptop and 390 × 664 on a phone. Between them, 1024 × 640 and 768 × 950 are looked at too. **Every size in between has to work as well:** `tools/try-layout.mjs` goes through 30 windows, from 360 × 560 to 2560 × 1300, and fails when a part moves between levels, leaves its place or is cut off (P13).

Left for the views to solve:

- **Big on a phone:** lanes are under 4 px. They can be seen but not selected, so selecting starts with the core.

### Home and time

Decided on 2026-12-17 ([U3](../design/open_questions.md#u3-home-what-the-page-opens-with), [U4](../design/open_questions.md#u4-what-happens-to-time-when-the-learner-zooms-in)):

- **The page opens with the simulator, running.** The laptop is on the stage, the cube turns on its screen, and the dock offers the first lesson, or the step where a returning learner left off. Lessons and free play share one stage; leaving a lesson brings back what the reader had chosen to run ([U67](../design/open_questions.md#u67-what-a-lesson-leaves-behind)).
- **Closer in space is slower in time.** Going into the chip or a core freezes the picture, and the page says so. Going back out keeps it frozen, at the same cycle. Only "Full speed" lets the GPU run on.
- **Inside, there is always something to see.** Freezing shows the finished picture, in its last cycle, when the chip is already empty. So whoever goes into the chip or a core from there comes to the cycle in which the selected thread makes its last store, as with "Watch this thread". A core opens on a thread that is in it in that cycle: if the selected one isn't, another is selected. The status line says both. A moment the learner chose stays, the end too, and in a lesson's step that isn't done the page changes neither the time nor the selection.

### Visual language

Decided on 2026-12-17 ([U6](../design/open_questions.md#u6-visual-language-how-things-look)). Everything looks the same at every level and size. The page's colors, type and controls were drawn anew on 2026-12-22 ([U21](../design/open_questions.md#u21-the-palette-glass-seen-from-its-edge), [U22](../design/open_questions.md#u22-type-sizes-and-one-look-for-each-control)); the shapes and the colors of the states are as they were.

**The page is glass, seen from its edge.** A thick pane of glass is clear from the front and deep green-blue at its edge. The page's darks have that tint, in steps of depth: what is deeper is darker. They are in `css/style.css`, and for the canvases in `js/ui/theme.js`; a test keeps the two the same and checks the contrast of the text.

| Depth | Color | For |
|---|---|---|
| Well | `#081012` | What one looks into: the view, a switch's groove |
| Page | `#0d1719` | Behind everything |
| Panel | `#142124` | The machine's frame, the dock |
| Raised | `#1b2b2f` | Dialogs, the menu, cards |
| Control | `#26393e`, hovered `#334a50` | Everything that can be pressed |
| Line, edge | `#26383c`, `#40585e` | Between parts; around raised ones |

Text has three levels: `#e9f1f1` to read, `#b9c8ca` for what goes with it, `#8fa2a6` for remarks. All reach a contrast of 4.5 on what they stand on.

**The machine is lit when it works.** While the GPU runs at full speed, the frame's edge glows faintly teal; frozen, it is dark. Running threads have a slight halo. That is all the glow there is.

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

- **Amber** (`#ffb224`) belongs to the page and means "act here", or now ([U19](../design/open_questions.md#u19-what-amber-means), revised by [U23](../design/open_questions.md#u23-the-one-filled-button-is-the-next-step)). One button of the stage and player at a time is filled with it, and it is the next step: Freeze while the GPU runs, Play once the picture is frozen, in a lesson the control the step asks for, and when the step is done, the card's Next. "Full speed" is a button like the others. The way into the lessons in Get started has an amber edge and wash, not a fill, so that it doesn't compete. In the Program view the one button is Run. Lighter, as text or a thin line, amber marks a place to press that has no button's shape (a stage's name, a link, the laptop's screen), the moment on the timeline, and the focus ring.
- **Light gray and white** say what is chosen: the level, the tab, a switch.
- **A white outline** is the learner's own selection, in every view.
- **Teal and blue** belong to the machine.
- **A muted green** (`#86ad73`) is for the comments over a program's parts, as in code editors, and for nothing else.
- **Inside a line of a program** ([U77](../design/open_questions.md#u77-the-cores-instructions-and-the-programs-text), `js/ui/ink.js`), the instruction is white and bold, registers are light gray, numbers are sand (`#dcc49a`), and names are pale lilac (`#c6bcec`): labels, `c[width]`, `%index`. It is the same in the core view and in the Program view.
- **A light red** (`#ff9d8f`, with a wash of it over the line) marks a mistake in a program that one writes, and the line in which the GPU stopped. It is always beside words.
- **The picture's colors** appear only inside pictures. The neural network's pink `#f57bec` and green `#85c814` ([U29](../design/open_questions.md#u29-the-colors-of-the-two-kinds-of-points)) are on its picture and in its drawing, and always mean the two kinds of points.

**Motion:** something that moves goes from one place to another, such as a request from a core to memory. Something that lights up is working. When time runs too fast to follow a single request, nothing travels; only states change.

**Type and icons** are those of the series: Roboto Flex with digits of equal width, and Material Symbols. Titles use the font's width axis: they are a little wider, not larger. Instructions are in the system's monospace, on the canvas and in the code. There are five sizes, 12, 13, 14, 16 and 21 px, and nothing is smaller than 12 but numbers in a crowded drawing (11). Distances are multiples of 4 px. Corners are 4 px on a mark, 8 on a control, 10 on a card and 14 on the frame.

**Controls** ([U22](../design/open_questions.md#u22-type-sizes-and-one-look-for-each-control)). One look for each kind, and all of one height: 32 px, on an upright phone 36, on a larger touch screen 38, on a phone on its side 30.

| Kind | For | Look |
|---|---|---|
| Button | An act | Filled with the control color |
| The next step | The one act the page suggests now | Filled with amber |
| Way in | Beginning or going on with a lesson | Amber edge and wash |
| Quiet button | Leaving, and what is used once a session | No fill until hovered |
| Group | Acts that belong together, such as a cycle back, Play, a cycle on | Joined buttons |
| Switch | One of two or three, always all shown | A groove; what is chosen is light |
| Choice from a list | One of many | A button with an arrow |
| Card to choose | One of a few that need explaining | A box with a round mark |
| Slider | A value to feel one's way to, such as a weight | A groove, amber up to its knob, with the number at its right |
| Stepper | How many of a part, from a short list | − and + around the number |
| Word | A word explained in an earlier step | A thin dotted line under it |
| Step | A step of a lesson | A circle with its number: light for the current one, with a small check mark when done, an outline for later |
| Row | A thread in the trail, a lesson in the list | The whole row is pressed; the chosen one has a white outline |
| Dialog | Choosing the GPU, About | A title, a cross, the main act at the right of its foot |

**What can be selected and dragged** follows what every app does. What is there to read can be selected and copied: the dock's texts, the program, the status line, a dialog's paragraphs. Controls, names and readings can't, so no press or drag on them marks text by accident. Only links can be dragged out of the page, and only the dock's edge, the timeline and the laptop are there to be dragged. `tools/try-layout.mjs` checks it.

**What can be pressed shows it:** the pointer becomes a hand, and the pixel, core or lane under it gets a thin light outline. A press beside a dialog closes it, like its cross and Escape, and changes nothing.

### The logo

A pane of glass over a chip, and under the glass its cores ([U49](../design/open_questions.md#u49-one-logo-and-where-it-is-used), 2026-12-23). It comes as the icon alone, and as the icon with "Glass GPU" in our own lettering: "Glass" thin and clear, "GPU" solid. `js/scene/logo.js` is its only drawing; `pnpm icons` makes the files in `images/` from it, and the laptop draws it itself.

| Place | Version |
|---|---|
| Top bar | Icon and text, in color; on a phone the icon alone |
| Browser tab | Icon alone, in its small drawing |
| Home screen, installed app | Icon alone, in color, on a dark ground of its own |
| Laptop's lid | Icon alone, in one bright metal |
| GPU in the laptop | Icon and "GPU", in one light gray, below the cores. The cores stay plain squares: they show what the chip does, and aren't the logo |
| About, README | Icon and text, large; in the README in one color on a light page |
| Get started, Lessons, References | None: the top bar has it already |

- **The name is never translated.** "Glass GPU" is a product's name, as "Windows" is: it is written this way in every language and every script, in the logo and in every text, so one drawing serves all of them. Where a language needs it, a short explanation in that language stands beside the name or after it, as text, and never inside the logo. A test checks that no text loses the name.
- **The small drawing** is for 24 px or less: the cores stand further apart, and at 16 px every edge is on a whole pixel.
- **In color only on a dark ground.** Elsewhere it has one color, and the glass is clear.
- **No amber:** that means "act here" (P10).
- **Free room** around it is at least a quarter of the icon's height. It is never stretched, outlined or drawn at an angle; only the laptop in the scene turns, and the logo with it.
- **It doesn't act:** no button and no link looks like the logo.

### Keys and focus

Decided in [U17](../design/open_questions.md#u17-keyboard-and-focus-across-the-whole-page) (2026-12-19). Seven rules:

- **K1. Keys go to the part that has focus.** No key works everywhere, so two parts never compete for one, and a text field (the Program view's, a lesson's answer) gets every key it understands.
- **K2. In reading order, and one focus stop for each drawing, the code and the tabs:** the top bar, the rail, the bar and the parts of the stage, the player (its buttons, the timeline, the close-up), the dock. In a core, the warps (the stage) and the code are separate stops; the registers only show.
- **K3. The same key does the same thing in every part.** The arrows move the selection inside it; Enter or Space does its main act (open, or go to); Home and End go to the first and the last; Escape leaves (a dialog, the menu, a mark, editing). Letters are kept for text, but for the player's K.
- **K4. Editing is entered and left on purpose.** The editor keeps every key, Tab too; Escape gives focus back to its panel, and Tab moves on from there.
- **K5. The player has three keys** (v0.1.0, [U44](../design/open_questions.md#u44-keys-for-the-player-wherever-the-focus-is)): K plays or pauses, comma goes a cycle back, period a cycle on. They work while the focus is anywhere in the machine's frame (the rail, the stage, the player), and not in the dock, the menu, a list or a dialog. So they need no switch to turn them off, which WCAG 2.2 (2.1.4) asks of keys that work everywhere.
- **K6. Focus never moves by itself.** It moves into a dialog, to what is chosen there, or the menu, and comes back when it closes. Nothing takes it when the page opens. Redrawing a part leaves it where it was. When the part that has it goes away (the trail, when the core opens), the stage takes it. Pressing a button that opens a lesson's step moves it to the step's title.
- **K7. Focus can always be seen** (the amber ring), and every stop has a name for screen readers that says what its keys do. References lists them all under "Keys".

**For screen readers** (v0.1.0):

- **The chip and the core say what they show** (`js/ui/spoken.js`): "Cycle 8,366. Warp 3: Running in this cycle. GET r1, %index. Lane 2: %index, = r1: 817." The sentence is made from the views' own data and words. It comes after each step, and when another core, warp or lane is selected, but never while the GPU plays, since it would be over before it is said.
- **The stage takes the arrow keys itself,** so its role is `application`; the timeline and the close-up are sliders whose value is the stage and the cycle.
- **What is said is written only when it changes.** The cycle counter isn't said at all.
- **A button's name begins with the words that can be seen on it,** so that it can be called by voice. Its tooltip is its description.
- **In high contrast,** where the system chooses the colors, what is chosen has the system's color for it. At 400% zoom, which is 320 pixels, everything still fits.

The keys:

| Part | Keys |
|---|---|
| Anywhere in the machine | K: play or pause; comma: a cycle back; period: a cycle on |
| Rail | Arrows: the levels; Home, End: the first and the last; Enter: open it |
| Stage, laptop | Enter: the picture; arrows: turn it; Shift and arrows: move it; + and −: zoom; Home: as it was at first |
| Stage, picture | Arrows: the selected pixel |
| Trail | Up, Down: its threads; Home, End: the first and the last; Enter: select it |
| Stage, chip | Arrows: the selected core; Home, End: the first and the last; Enter: open it |
| Stage, core | Left, Right: lanes; Up, Down: warps |
| Code panel | Up, Down, Page Up, Page Down, Home, End: the mark; Left, Right: fold and unfold the section; Enter or Space: later, or on a section's comment fold and unfold it; Shift+Enter: earlier; Escape: no mark |
| Timeline | Left, Right: a cycle; Page Up, Page Down: 100; Home, End: the start and the end; 1 to 9: a stage |
| Close-up | Left, Right: a cycle; Page Up, Page Down: 10; Home, End: the start and the end |
| Program | Enter: write; Escape: stop; Ctrl+Enter (⌘+Enter): run it; while writing, Tab, Shift+Tab: the next column or the one before, or the marked lines to the right or left |
| Edge of the dock | Arrows: its size; Enter: much more room, or put it back |
| Tabs | Left, Right: the next one; Home, End: the first and the last |
| Menu | Up, Down: the items; Home, End: the first and the last; Escape: close it |

### Links

Decided in [U43](../design/open_questions.md#u43-links-to-a-lesson-or-a-cycle) and [U50](../design/open_questions.md#u50-the-top-bar-and-what-a-link-brings-back) (`js/ui/link.js`). What runs, and on which GPU, is in the address after `?`. **A link always names both,** also the cube on the Standard GPU (`?run=cube&gpu=standard`): what the page shows by itself may change one day, and a link may not. For the same reason the three presets are never changed once v1.0.0 is out; another GPU gets another name. A lesson brings its own GPU, so its link needs neither. **Share** in the top bar opens a dialog, as in the 8800 simulator: what the link should open (this moment, or only what runs; in a lesson, the lesson), the link itself, and "Copy link". Where one is comes after `#`:

| Link | Opens |
|---|---|
| `#lesson=wait` | A lesson, by its name, at the step where the learner left off |
| `#lesson=wait/4` | One step of it, by its number from 1, also for somebody who hasn't done those before it ([U73](../design/open_questions.md#u73-opening-any-step-of-a-lesson)). None of them is marked as done, and their circles open one after the other, as always. A number that the lesson doesn't have opens the lesson |
| `#view=core&picture=37&cycle=8249&thread=744` | A moment: a view, the picture by its number from 0, the cycle, and the selected thread |
| `#view=chip&picture=0&cycle=80&stage=1&thread=3` | The same, with a thread of another stage than the one that writes the picture |
| `#view=picture` | A view, while the GPU runs |
| `#view=program&program=vertex` | The Program view, with one of the kernels |
| `#…&zip=…` | Any of these, or nothing more, with a program that isn't built in ([U79](../design/open_questions.md#u79-a-kernel-in-a-link), `js/ui/carried.js`): its name and its changed kernels with their comments, packed. `run` says what it was made from. It opens [as a guest](#programs) |

After the place comes how the page is set up, and only what the sender changed:

| Field | Values |
|---|---|
| `tab` | `lessons`, `refs`: the dock's tab |
| `speed` | Cycles a second: 30 or 300 |
| `closeup` | `open` |
| `pane` | `code`, `registers`: what a narrow core view shows |
| `code`, `line` | `plain`: the whole program is folded; the marked line, from 1. With both, as v0.1.0 wrote them, `line` is one of the comments, and the page marks the first line of its part |
| `program` | The kernel that the Program view shows |
| `dockwidth`, `dockheight` | The dock's size in pixels, beside the machine and below it; `full`: lifted over the stage. A smaller window gives it what it has room for |

- **A link is short for every GPU and every workload.** It names what to compute, and the page computes it again: a run is always the same (C13). It never holds memory or a recording. With every field it is about 250 characters, and browsers take thousands. Only a program that somebody has changed has to be in it, whole: that is about 900 characters for a short one and 4,400 for all four kernels of the network, and Share says why the link is long.
- **Not in a link:** the language, which is the reader's own choice; the way the laptop is turned; how far a text is scrolled; and which steps of the lessons are done.
- **In a lesson** the address goes on naming the reader's own program and GPU, not the step's ([U67](../design/open_questions.md#u67-what-a-lesson-leaves-behind)). Share gives the link to the lesson, or to the step.

A field that is missing or wrong is left as the page has it. If a link asks for a workload that there isn't, which a newer version may have, a dialog says so, and the cube runs from the beginning. The address keeps what it asked for until the reader goes on. The same happens if a program in a link can't be read, most often because the link was cut off on its way. From v1.0.0 on the fields keep their meaning for good, but a later release may time a program differently, and then a cycle is another moment. The address bar doesn't follow the learner; it keeps a link's place only until they go on from it.

### Back and Forward

Decided in [U52](../design/open_questions.md#u52-the-browsers-back-and-forward) (2026-12-24). The browser's Back and Forward go through the five views, and nothing else: each view fills the stage, so it is a page to its reader.

- **They do what the view's own button does.** A frozen picture stays frozen, in the same cycle, and going to the chip or a core while the GPU runs freezes it (U4). A dialog over the stage closes.
- **Only a view that the reader goes to is an entry:** by its button, on the stage, by "Watch this thread", and by "Full speed", which leads from inside the chip to the laptop. A view that a lesson's step or the page itself opens takes the place of the entry before it. Back doesn't leave a lesson or go back to an earlier step, and it passes by a view that the lesson hasn't come to.
- **The address names the view** (`#view=chip`), but for the laptop, where the page begins, and for lessons, whose steps choose the view. So a refresh stays in the view. It doesn't keep the moment: in the chip and in a core it freezes the first picture again. Share has the link to the moment. An opened link stays in the address as long as it is true.
- What runs, and on which GPU, isn't undone by Back.

### What the browser keeps

Decided in [U51](../design/open_questions.md#u51-what-the-browser-keeps) (2026-12-24). The page keeps a reader's own choices in the browser's local storage, for the next time at the bare address:

| Name | Holds |
|---|---|
| `glass-gpu.language` | The language, once chosen. Until then, the browser's own |
| `glass-gpu.lessons` | Which steps of the lessons are done, and the guesses |
| `glass-gpu.program.<id>` | A program of the reader's own ([U80](../design/open_questions.md#u80-whose-program-it-is-and-what-it-is-called)): its name, what it was made from, the text of each changed kernel and the text that ran last, and its last picture. Each has an entry of its own, so two tabs don't lose each other's |
| `glass-gpu.page` | How the page is set up, in the words of a link: `dockwidth`, `dockheight`, `speed`, `closeup`, `code` |

- **How one likes the page is kept, and where one is isn't.** The view, the frozen moment, the open tab and the lifted dock are not (the view is in the address): the bare address begins at the beginning, and for a place there are links. What runs, and on which GPU, is in the address, so it is still there after a refresh.
- **Only one's own choices.** What a link sets up is for that visit, and in a lesson the steps set the controls, so neither changes what is kept. The dock's size is kept from anywhere.
- **A link goes before what is kept,** field by field.
- **What is as at first isn't kept,** so a later release can change it. A dock dragged to within 10 px of its own size has its own size again, which depends on the window.
- Nothing is sent anywhere, and without local storage the page works the same, but forgets.

### The laptop

Decided on 2026-12-17 ([U2](../design/open_questions.md#u2-does-the-zoom-start-outside-at-a-laptop)), built in v0.1.0, and since [U47](../design/open_questions.md#u47-a-laptop-that-can-be-turned-and-looks-like-one) a model that can be turned (`js/scene/`, `js/ui/laptop.js`). It answers **"Where is the GPU, and where is its picture?"**

- It is the only thing in 3D, drawn with three.js as in the 8800 and Leibniz simulators, so that the models of the series could stand in one scene one day. It is made in code from few faces, lit so that round corners look round, and isn't any real laptop.
- **By hand** it is turned with a drag, moved with the other button or two fingers, and zoomed with the wheel or a pinch, within limits: never from underneath, and never out of sight. A press without a drag selects. Three buttons in the bar, "Reset view", − and +, and the keys do the same. It never turns by itself, and whoever leaves it and comes back finds it as it was at first.
- **The screen** shows the GPU's own picture, pixel by pixel, and **the chip** has as many cores as this GPU, each in the color of what it does now. It lies inside the case, under a window that closes level with the right palm rest, and lights the board around it while cores run. The logo's icon and "GPU" are printed on it, the same in every language, and the icon is on the back of the lid ([The logo](#the-logo)). Both places have an amber edge, which turns white under the pointer, and nothing is written around the laptop ([U48](../design/open_questions.md#u48-the-laptop-without-names-around-it-and-the-gpu-inside-it)). What can't be seen can't be selected.
- Nothing stands out of the case that wouldn't on a real one: the keys are level with it, and the pad lies a little lower.
- **While three.js loads,** the stage stays empty, for about 0.3 seconds on a fast connection. **Without WebGL,** a simpler drawing with the same proportions has its place. It can't be turned, and the buttons for it aren't shown. A slow computer gets the model without cast shadows and in fewer pixels.
- **Going in and out** moves the eye. Into the screen, it ends straight in front of it, with every pixel exactly where the picture view has it; into the chip, straight above it. The level changes at once, and only the drawing takes its 0.9 seconds, so nothing waits for it. Any press or key ends it, and with less motion asked for, there is none.

### The picture view

Decided on 2026-12-17 ([U8](../design/open_questions.md#u8-the-picture-view)). It answers **"Who made this pixel?"**

- In the panel at the stage's right edge is **the trail**, newest first: the pixel, its triangle, and the triangle's three corners. Each is a thread, with its core and the cycle its result was written. Selecting one selects that thread everywhere, and outlines it on the picture.
- "Watch this thread", at the panel's foot, opens the core at that thread's last instruction before its result is written.
- Selecting a pixel that isn't written yet moves the time forward to the moment it is.
- While the picture turns, the trail only says what to do. For a background pixel it says that no triangle covers it.
- **The stages before the pixels** ([U13](../design/open_questions.md#u13-the-stages-before-the-pixels-showing-them-and-how-general-to-make-it)): while frozen, each corner appears on the picture as a dot in the cycle its thread stores it, and each triangle as a thin gray outline when its thread writes it; one that faces away is dashed and fainter. The pixels then fill in under them. The laptop's screen shows them too, since it is the same picture at the same moment (P10); the selection is only on the picture view. Selecting a stage's name on the timeline, or pressing its number, goes to where it begins.
- **The picture is as large as the laptop's screen,** 48 × 30 pixels, for every workload that draws ([U25](../design/open_questions.md#u25-the-shape-of-the-picture-square-or-as-wide-as-a-laptops-screen)). The size belongs to the screen, not to the GPU, and the texts say it so: a kernel is told the width as an argument, and the machine knows of no picture. References explains it under "The GPU and the screen": where the picture is, why it has this size, and that a GPU doesn't always make one. On the laptop the picture fills the screen to its edges.
- **Rows and columns** are numbered along the picture's left and top edges, from zero as in the kernels, and those of the selected pixel are white. The trail and the status line name them in the same words: "row 15, column 24".
- **The lines between pixels** are the same on every screen the picture is on: #0c0c0c, one pixel of the screen wide, on whole pixels of the screen, so none is blurred into its neighbors. They are drawn, not left as gaps that show whatever is behind.
- **All of it comes from the workload's description of its memory** (`js/workloads/regions.js`): regions of records, each of a fixed kind, and the kernel that writes them. A kind always looks the same, in every workload (P10), and everything drawn is a word in memory read as the region says (P8). Kinds come with the workload that first needs them: points, triangles and images with the cube; maps (numbers that become an image), plain numbers and points of two sorts with the neural network.

### The neural network

Decided on 2026-12-22 ([U26](../design/open_questions.md#u26-what-does-the-screen-show-when-a-workload-makes-no-picture), [U28 to U31](../design/open_questions.md#u28-what-the-neural-network-does-while-it-runs)), built in v0.0.5 (`js/workloads/mlp.js`, `js/ui/network.js`). It learns to tell two kinds of points apart, pink and green.

- **It learns while you watch.** Every frame is a step of training and its picture, in four stages: Errors, Weights, Answers, Colors. After 400 steps, about 20 seconds, it begins again with its first weights.
- **On the picture** is what the network says of every place: the hue is the kind, the brightness how sure it is, and the dark seam is where it is undecided. Only the last stage, a kernel of ours that is no part of the network, makes colors of the answers, and the texts say so. The 64 points it learns from lie on the picture in the color they should get, with a light ring. A point on the wrong ground is a mistake one can see.
- **While a frozen step finds its errors,** each point gets a circle in the cycle its thread writes its error: the larger, the more wrong. The circles go when the next stage is over, since they are about the weights from before.
- **The network is drawn in the picture's panel,** under the pixel and its answer, and never on the picture. It has no grids and no plain numbers:
  - **A line** is a weight, as wide as the weight is large. With a pixel selected, its color is the side to which it pushes that pixel's answer; it is gray and faint if nothing goes through it. Exactly: the weight, times how much the answer would change with it.
  - **A neuron** is a small picture of the whole plane, bright where its value is large. In the first layer these are straight edges, in the second they are put together, and at the right are the two outputs in their colors. A white edge says that the neuron has something to say about the selected pixel, whose place is a white dot in each.
  - While the network runs no pixel is selected, so the lines are gray. In a frozen step the drawing changes in the cycles in which the weights are written.
- **The error** is a curve in the player while the network learns, where the timeline is once it is frozen, with the number of steps and of points that are right.
- **What the page works out itself** is the curve and the drawing of the network, from the weights that it finds in the GPU's memory after each frame. References says so.

### The chip view

Decided on 2026-12-17 ([U9](../design/open_questions.md#u9-the-chip-view)). It answers **"Where is the work, and what holds it up?"** It reads from top to bottom:

1. **Threads waiting,** one square for each block. It empties when a core takes the block.
2. **Cores,** with every lane of every warp, and the instruction running now. Selecting a core shows its pixels; "Open core 2" in the bar, or selecting it again, opens it.
3. **Wires** from every core to every channel. A wire lights up when a request or its answer uses it, white for the selected warp.
4. **Memory channels:** requests waiting for a turn, and below them a tube as long as the memory delay. A request moves one step per cycle.

When it plays too fast to follow a request (more than 6 cycles per screen frame), wires and tubes show how busy they are instead. For the Big GPU the channels stand upright and the wires are left out.

**Nothing flashes.** While it plays, a lane fades to the color of its next state, in about 0.2 seconds, instead of jumping ([U46](../design/open_questions.md#u46-lanes-that-flash-while-the-gpu-plays), `js/ui/fade.js`). Where it changes faster than one can see, its color is a mixture that says how much it works. As soon as it stops, and at each single step, every lane has exactly its state's color. `tools/try-flashes.mjs` measures the page against the limit of WCAG 2.2 (2.3.1), three large flashes a second.

Built in v0.0.3 (`js/ui/chip.js`, with `chipAt` in `js/ui/frozen.js`). Going into the chip while the GPU runs freezes the picture, and the status line says why until the learner selects something or moves the time. Selecting a core selects the thread it works on now, or the one nearest to now; selecting a lane selects its thread. On the stage, the arrow keys move between cores. Channels stand upright when there are more than 8 of them.

### The core view

Decided on 2026-12-17 ([U10](../design/open_questions.md#u10-the-core-view)). It answers **"What does this warp do now, with which numbers, and if it waits, for what?"**

- **The warps** are on top. A lane is a column that goes on through everything below.
- **The instruction as a sum:** `r11`, `× r4`, `+ r12`, `= r12`, with each lane's own numbers. Lanes that sit out show a dot. A branch shows "yes" or "no" for each lane.
- **Why the warp waits,** in one line, with the register or the warp it waits for.
- **A number that isn't there yet** sits on the color of what it waits for: teal while it is computed, blue while it comes from memory.
- **All registers of the selected thread,** and only of that one. A thread that sits out keeps its numbers, and the box shows them ([U58](../design/open_questions.md#u58-the-registers-of-a-thread-that-sits-out-an-instruction)). When there is too little room for all of them, the view says so.
- **The code,** with a narrow column for each warp that marks where it is. It scrolls only when the line would leave the panel.
- **The bar above the numbers and the code** ([U18](../design/open_questions.md#u18-where-the-controls-for-a-warps-instructions-are)) names the selected warp and has "Previous instruction" and "Next instruction", which go to the last and the next time it runs one. It stays in that warp's place when other threads take it over, and is there whichever half a narrow stage shows.
- For the Big GPU there are numbers for the eight lanes around the selected one.

Built in v0.0.3 (`js/ui/core.js`). The numbers come from two copies of the machine that the Worker makes for the cycle: as it begins and as it ends. An instruction's inputs are read after the cycle, since a load can land in the same cycle in which the instruction that needs it issues; a load's result, on its way, is the number the recording says it will get. A test computes every shown result again from the shown inputs. "Watch this thread" in the trail opens the core at the cycle the thread makes its last store. When the stage has less than 760 pixels the numbers and the code take turns; on a phone, upright or on its side, the registers too.

The code panel ([U16](../design/open_questions.md#u16-the-code-panel-its-switch-and-what-selecting-a-line-does), `js/ui/code.js`) is HTML over the room the canvas leaves for it, so it has focus, keys, scrolling and text for screen readers. It has the instructions that the GPU runs, to be read and stepped through, while the Program view has the text that a person writes ([U77](../design/open_questions.md#u77-the-cores-instructions-and-the-programs-text)). So it lies on the panel's own ground, and its "Edit" opens the Program view at the same place. Instructions are numbered from 0, as the machine counts them; a label stands over its instruction, without a number. It folds like a code editor ([U64](../design/open_questions.md#u64-a-program-that-is-recognized-as-one)). The program is one list in parts, and over each part stands a comment that says what it is for ([U15](../design/open_questions.md#u15-the-kernels-in-plain-words-where-and-how): 5 to 10 per kernel, in the page's language). Selecting a comment folds its part away or unfolds it, and a button at the top does so for the whole program. A folded comment has "⋯" after it, and carries the marks of the warps that are inside. A step by an instruction or a cycle unfolds the part that the selected warp is in then; playing unfolds nothing. A line's own comment, from the kernel's source and in English in every language, stands after the instruction, or above it where there is no room ([U65](../design/open_questions.md#u65-comments-at-the-ends-of-lines-that-are-cut-off)). The two kinds are told apart by sign and color ([U66](../design/open_questions.md#u66-two-kinds-of-comments-in-a-program)): `;;` in green over a part, `;` in gray for a line. Two things are on its lines, and they never look alike: where the warps are (the selected warp's line in gray, each warp's mark by its line), which follows time; and the line the learner marked, with a white outline, which stays. Selecting a line only marks it. The line under the list says whether the selected warp runs it now, and "◂ Earlier" and "Later ▸" go to the cycles before and after in which it does; their tips name the cycle. The warp stays selected: if a new block of threads is in it by then, its thread in the same lane is selected. Only instructions can be marked, and folding a part takes a mark in it away.

### The Program view

Decided on 2026-12-31 ([U76](../design/open_questions.md#u76-the-kernel-editor)). A core runs the instructions of a program, so this view lies inside the core, as the core lies inside the chip. Here one reads a program whole, and changes it.

- **The text is the browser's own text field** (`js/ui/editor.js`), so undo, the clipboard, a phone's keyboard and screen readers work by themselves. Its letters are transparent, and the same text lies behind it in colors, line for line. What scrolls is the box around both, so they can't come apart.
- **Every line of the text has its number,** from 1, comments and labels too, as in other editors ([U77](../design/open_questions.md#u77-the-cores-instructions-and-the-programs-text)). The panel joins it to the machine's: "Line 23 · instruction 13". The page says "line" only for the text and "instruction" only for the machine; where a program stopped, it says both.
- **It looks like an editor:** a dark ground, a margin for the numbers with a line beside it, and a band on the line of the cursor. It doesn't show where threads are; stepping belongs to the core view.
- **Comments** over a part begin with `;;`, in the reader's language, and each begins a part that folds in the core view. A remark after an instruction begins with `;`.
- **Mistakes are marked while one types,** and the panel says each in a sentence; pressing it goes to its place. A program with a mistake doesn't run: Run is gray, and says why.
- **Run** runs all kernels of the program as they stand now. The cube goes on with the same picture. The network learns from the beginning, since each of its pictures depends on every step before.
- **The panel** has the picture that the programs draw, its name and whose it is, how many cycles it takes beside those of the built-in one, what is wrong, and what the instruction at the cursor does.
- **Going there doesn't freeze the GPU,** so one sees at once what a change does.
- **A program that may never end** is stopped after 50 times the cycles of the original, but never before a million: a program with one short kernel may be made to do much more. The page then says so, like any other error.
- **Copy and Paste** take the whole text out and put another in, for those who like their own editor better. Pasting can be undone, and runs nothing by itself.
- **Original** brings the original back and runs it. That, too, can be undone.
- **What one wrote stays** in the browser. Lessons always run the built-in programs; in a lesson the view's button is gray.
- **On a phone,** the program has the whole screen while one writes. Run brings the rest back.

### Programs

Decided on 2027-01-02 ([U80](../design/open_questions.md#u80-whose-program-it-is-and-what-it-is-called)). What the GPU runs is a **program**, and its parts are **kernels**: the cube has three, the network four, and Ripples, A ball and Cylinder one each, with a thread for each pixel (`js/workloads/picture.js`, [U78](../design/open_questions.md#u78-your-own-picture)).

- **Whose it is, is always said.** A built-in program has its bare name. One of the reader's own has "(yours)" after it in the top bar, and the Program view says what it was made from. The page writes the bracket; it is no part of the name.
- **Built-in programs never change.** The first change to one makes a copy, and that is what one changes: "Ripples 2". Going back to the old text before anything else has run takes the copy away again, so nobody collects programs by accident.
- **A program from a link is a guest** ([U79](../design/open_questions.md#u79-a-kernel-in-a-link)). It has "(from a link)" after its name, opens frozen at its first picture or at the moment that the link names, and runs on when the reader presses "Full speed". It touches nothing that they have. The page doesn't keep it, but "Keep it as mine" does, and so does the first change to it. As long as the page is open, it stands first in the dialog.
- **A name comes by itself,** and can be changed at any time, up to 40 characters. A program that was given a name stays, also when nothing in it is changed.
- **The bare address always opens the built-in cube.** While a program of one's own runs, the address names it (`?run=ripples&mine=…`), so a refresh keeps it. In another browser that address opens the built-in program and says why.
- **The page says only what is true of a changed program.** The trail of a pixel names a triangle or a corner only if the pixel's thread really read it, and "Running now" doesn't say that a changed cube is a cube.
- **`time` is the picture's number** in the programs with one kernel. So picture 33 is always the same, in a link too.

### The timeline

Decided on 2026-12-17 ([U11](../design/open_questions.md#u11-the-timeline)). It answers **"When did the GPU work, and what held it up the rest of the time?"**

- **One row for each core.** It is bright where one of the core's warps runs. If none does, it has the color of the warp that is closest to running. Where a column stands for many cycles, the bright part grows from the bottom.
- One number for the whole picture: "Cores work 52% of the time".
- The selected thread has a white outline, from its start to its result.
- "Close-up" opens single cycles: the selected core on top, its warps below.
- **A picture that takes too many cycles to be recorded whole** ([U70](../design/open_questions.md#u70-pictures-too-long-to-be-recorded-whole)): the timeline begins with the recording. It says "Recorded from cycle 488,320" where it otherwise says how much the cores work, and Home goes there. Pixels from before are done, and the way back names their threads, but "Watch this thread" is off for them. In a comparison both timelines begin at 0, and the chip says so until its recording begins.
- **A program that stops with an error** ([U71](../design/open_questions.md#u71-when-a-program-stops-with-an-error)) leaves the picture frozen in the cycle in which it happened. The status line says what happened, in bold; the timeline says "Stopped by an error"; the core shows the thread, its instruction and its registers.
- Built in v0.0.3: the close-up is a row of the player under the timeline, around the moment, at every size. On a phone it takes its room from the stage rather than lying over it, which keeps the stage's controls where they are (U5). Selecting a cycle in it, or the arrow keys, moves there.

### Lessons

Decided on 2026-12-17 ([U12](../design/open_questions.md#u12-lessons-steps-tasks-guesses-and-comparisons)). Two lessons can be tried in the mockups.

- **A step is one card:** lesson and progress, title, two or three sentences, and one box with what to do. When it is done, the box turns gray, gets a check mark, and says what happened, with the real numbers.
- **Next waits** until the step is done. **"Do it for me"** does the task for the learner, on the same machine, and the control it uses lights up for a moment, so that one sees where it was done ([U41](../design/open_questions.md#u41-what-show-me-promises)).
- **Opening a step begins it anew,** by Back, by Next or by its number ([U37](../design/open_questions.md#u37-what-starts-over-a-step-a-lesson-or-neither)). A step that was done keeps its check mark, and Next stays open there. **"Repeat step"** begins the one that has just been done again. **"Restart lesson"** goes to its first step and forgets its check marks and guesses.
- **Five kinds of steps:**
  - **Task:** asks for one thing. The page looks at the machine, so every way to do it counts.
  - **Guess:** asks what will happen, before the run. Any guess counts. Until the run is over, nothing on the page gives the answer away, and the timeline has marks for 1×, 2×, 3× and 4×. The guess stays marked beside the result. Then the card says "Right!" or "Not this time", and all answers stay in their places: the right one is light with a check mark, the learner's says "your guess", with a cross if it was wrong ([U40](../design/open_questions.md#u40-how-a-guess-turns-out)). It uses no red or green. The first guess is the one that the lesson's end counts, together with the answers of "Check yourself".
  - **Comparison:** two GPUs, the same work, the same cycle.
  - **Check yourself:** two or three questions, one at a time, before the end of a lesson whose idea is hard to grasp at once ([U72](../design/open_questions.md#u72-the-lessons-as-a-teacher-sees-them)). Each has three answers. Once one is pressed, the card says whether it was right, marks the right one, and says why; the first answer stays. Next leads to the next question, and to the next step after the last. There is no "Do it for me": there is nothing to operate, and any answer goes on.
  - **End:** what the learner found out, in three sentences, and the question that the next lesson answers.
- **Three places for three kinds of buttons** ([U38](../design/open_questions.md#u38-where-a-lessons-buttons-are), [U69](../design/open_questions.md#u69-where-one-is-in-a-lesson-and-where-next-is)):
  - *The lesson, at the top:* its name, and at the right end "Restart lesson" and "Leave", which goes to the list of lessons. The dock's tab says "Lesson 1" while it is open.
  - *This step, in the card:* one button, never two: "Do it for me" while there is something to do, none while it only has to be watched ([U42](../design/open_questions.md#u42-what-do-it-for-me-is-for-while-something-runs)), or "Back to this step's picture" when the learner has gone on to another one. When it is done, a quiet "Repeat step" stands beside "Done.", away from where "Do it for me" was.
  - *The way through it, at the bottom:* the steps as numbers in circles, then Back and Next, joined. A step that was done can be pressed, and so can the next one. It keeps its number, and gets a small check mark. The step's title begins with its number too.
- **Next is always in the dock's bottom right corner,** in every step and at every size. On a lesson's last page it leads to the next lesson.
- **The steps' row always stays in sight.** The lesson's row scrolls away, whole and never by half, where a dock is very low, as on a phone, or the card is too long.
- **The controls stay free.** Only what runs on which GPU belongs to the lesson, and is grayed.
- **A lesson leaves nothing behind** ([U67](../design/open_questions.md#u67-what-a-lesson-leaves-behind)), also of a program that was changed in it. Leaving it brings back the reader's own program, GPU, speed, folding and core pane. The stage stays as it is only if the step ran just what the reader had chosen. "A simple processor" is a name that only lessons use.
- **The control to use is filled with amber,** and no other is (the timeline, which isn't a button, gets an outline, and its line a handle with an arrow to each side), but not when finding something is the task. Where the task is to drag the line, it begins away from the end, so that it can be seen and has somewhere to go.
- **References can be read during a step.** A dot on the Lessons tab shows that it is waiting.
- **The list of lessons begins with why to learn this,** in three sentences ([U62](../design/open_questions.md#u62-why-to-learn-this-in-the-lessons-tab)).

As built in v0.0.4, where the design left something open:

- **The lessons** were built anew in v0.0.6; see below. Every step but the first ones of lesson 0 begins from the same picture, the first of the turn, on the GPU it names, whatever was on the stage before.
- **A lesson opens at its first step,** from the list as well as from the end of the lesson before. Going on where one left off is the button in Get started.
- **A guess is for what can't be seen yet.** What the learner can find by looking is a task, with nothing held back. "Which pixel does thread 300 make?" was first built as a guess, and left the learner with a question and a stage that didn't answer (found by the owner, 2026-12-20).
- **When a step is done, playing stops,** so that the stage shows what the card says. The numbers on the card are kept as they were at that moment.
- **While a guess is open,** everything that could answer it waits: the player, the timeline, and selecting on the picture. The status line says so. A comparison's scale is set by the longest answer, not by the result, and the clock shows no total.
- **Another picture:** if the learner lets the GPU run on during a step, the card says so, and has a button that brings the step's picture back.
- **Leaving** brings back the reader's own program, GPU and settings ([U67](../design/open_questions.md#u67-what-a-lesson-leaves-behind)). If the step ran just that, the stage stays as it is, except that a comparison ends.
- **In a comparison of memory channels** the marks are 1/8, 1/2 and 1×. The Big GPU with 4 channels stands against its usual 32, which is the machine's limit. Eight times the channels save about 4% of the cycles, because all cores read the same triangles in the same order.
- **Inside the chip and a core,** the small picture shows the pixels the selected core makes brightly and the others darker, in lessons and outside them.
- **Focus:** a new step gives it to the step's title, so that a screen reader reads on from there. After that it stays in the card: when the button that had it goes away, the next one to press takes it (K6).
- **What is kept** in the browser: which steps are done, the guesses, and where the learner was.

As built in v0.0.6 ([U32 to U36](../design/open_questions.md#u32-the-lessons-as-a-whole)), for students who know a simple processor but no GPU:

- **Nine lessons around one question,** why a GPU is so fast: 0, "A simple processor against a GPU"; 1, "Inside a simple processor"; 2, "Many threads at once"; 3, "Keep the cores busy"; 4, "How a GPU draws a cube"; 5, "A neuron draws a line"; 6, "A neural network learns"; 7, "Build your own GPU"; and, since v1.1.0, 8, "Change the program". They have 48 steps in all, and 11 questions to check oneself, in lessons 2, 3, 5 and 6.
- **The "simple processor" is our GPU with one core, one warp and one lane,** and never called a CPU. (In the code it is the `worker`.) With one lane, the core view calls its rows "Thread 744", not "Warp 1", and the code view speaks of the program, not of a warp.
- **Each step has one new word at most,** in bold where it is explained.
- **A word can be pressed where it first comes up in a step,** wherever that is: in the text, the task, the result, a question or the lesson's last page. It has a thin dotted line. Its meaning opens right under the paragraph that it stands in, and a second press closes it. "Pixel" and "register", which most readers know, can be pressed once in all lessons, where they first come up. A test checks that no mark comes late or is missing ([U72](../design/open_questions.md#u72-the-lessons-as-a-teacher-sees-them)).
- **Each step says why it comes now.** Its text begins with what the step before left open: "That was one pixel of 1,440", "The memory won't come any nearer".
- **No step has more than 50 words before its task,** 45 before the sentences that lead over from the last step came in. A guess, or something to turn, comes in each lesson's first half. Lesson 0 is the exception: three short steps show the controls before the race. Tests check all of this.
- **Programs open unfolded,** so that they are seen to be programs ([U64](../design/open_questions.md#u64-a-program-that-is-recognized-as-one)). Only lesson 1, step 2, begins with all parts folded: it plays a loop that is longer than the panel.
- **A step can bring its own controls,** under its task: three sliders for a neuron, four rows with − and + for the parts of a GPU, or four arrows that go from pixel to pixel, with what was found there beside them. On a phone, a pixel of the picture is too small to press the one next to it. In a low dock, what the GPU costs and "Draw the cube" stay in sight. They stay in place while the card above them changes, and keep the focus.
- **A neuron set by hand** runs on the GPU at full speed. While a slider moves, the page always runs the newest setting, and leaves out those in between that it has no time for.
- **A GPU of one's own** has a budget and prices, which the lesson says are ours. "Draw the cube" can't be pressed while the design costs too much. Each run stands beside the Standard GPU, with the goals marked on its timeline. The design and the best result are kept when the step is opened again; "Repeat step" puts back the design it began with.
- **A program to change** ([E23](../design/open_questions.md#e23-a-lesson-on-changing-a-program)): in lesson 8 the stage is the Program view, and the learner writes there, beside the card. Each step has a program of its own, called "~lesson" and a number inside the page. It begins as the built-in one, or with the text that the step gives it; the page says that nothing of it is kept, and no address, link or list names it. While a guess is open, the text can be read but not changed. Steps are checked by the picture and the text that runs, so any way of getting there counts. The numbers and remarks that the card names are the same in every language, and tests check that each is in the program once.
- **Progress from v0.0.5** can't be carried over, since the steps are others: the lessons start anew.

### References

What one looks up, on one page ([U63](../design/open_questions.md#u63-what-references-holds-and-how-it-looks), `js/ui/refs.js`), in this order:

- **A row of links at the top** goes to each part. It is one stop for the Tab key; the arrows move through it, and Enter goes to the part, whose title then has the focus.
- **This GPU:** the GPU that runs, drawn with its own cores, warps, lanes and channels, and a table of its settings with what each part does. Green is a warp that runs and blue is memory, as in the views. It is drawn anew when one chooses another GPU.
- **Words** in three groups: the work, the machine, the neural network.
- **Instructions:** all that a program can say, one line each (`js/ui/help.js`). The Program view shows the same texts for the line of the cursor.
- **A program:** adding two lists, as a loop for a processor and as a kernel, and the cycles that it takes.
- **A real GPU:** a photo of one ([U61](../design/open_questions.md#u61-a-picture-of-a-real-gpu)), and a table with what is simpler here. A long text is behind "More about this".
- **Colors and shapes,** painted by the code that paints the views.
- **Questions** about the screen and the network open one by one.
- **Keys** as key caps, for each part of the page.
- **Read more:** other pages about GPUs, each with what it is good for. They open in a tab of their own.
