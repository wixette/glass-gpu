# Experiments

Throwaway code that tested a design decision. **The simulator is not here**: it will be in `js/`, written new.

| Folder | What it answered |
|---|---|
| [isa-check](isa-check/) | Does the instruction set fit our kernels, and is it specified exactly? |
| [perf-test](perf-test/) | Is plain JavaScript fast enough for the engine, or do we need WebAssembly? |
| [coalescing](coalescing/) | Should a warp's lanes share memory requests? |
| [ui-layouts](ui-layouts/) | Where do the views go on the screen? Open `index.html`; `record.mjs` writes the frame it replays (`data.js`). |
| [ui-pages](ui-pages/) | Does the chosen layout hold every page, with the laptop, on four screen sizes and with long words? And how do threads, warps and their states look? What do the picture, chip and core views and the timeline show? How do lessons work? Same two files to start from. |
| [ui-picture-window](ui-picture-window/) | Should the small live picture be a button of the rail, or a part of its own? `rail.png`: the rail in the same seven moments, as it is (above) and as proposed (below). `sizes.png`: the proposal in six windows. |
| [ui-screen-shape](ui-screen-shape/) | Should the cube's picture stay square, or fill the laptop's screen? `laptops.png`: the laptop as it is, with a window on a desktop, and with three pictures of the screen's shape. |
| [ui-dock-width](ui-dock-width/) | How does the dock use its width when it is below the machine? Each picture has four: as it is and in the middle (above), as wide as the dock and in two columns (below). |
| [ui-neural-network](ui-neural-network/) | How does the neural network look on the page? The real page, with the network's kernels running: `running.png` with the error over the steps, `frozen-green.png` and `frozen-orange.png` with two pairs of colors, `frozen-grid.png` with the weights as grids. |
| [lessons-redesign](lessons-redesign/) | Can the lessons begin with what a student knows? The real page and machine, with draft texts: `race.png`, one worker against the GPU; `one-worker.png` and `eight-lanes.png`, the same program in one lane and in eight; `by-hand.png`, a neuron set by hand; `build.png`, a GPU on a budget (its controls are only drawn). |
| [ui-lesson-controls](ui-lesson-controls/) | How does one get through a lesson, back, and start over, and see how a guess turned out? `dock-below.png`: a guess in a wide dock, as it is (left) and as proposed (right). `laptop.png`: a wrong guess as it is, then as proposed: wrong, right, and a step opened again. `phone.png`: the proposal on a phone. `prototype.patch` makes it from commit 612f7b7 (`git apply`); its tests aren't adapted. |
| [own-picture](own-picture/) | What does "Your own picture" begin with, and where is it found (U78)? Three example kernels, run on the real engine by `run.mjs`: how long they are and how many cycles they take. `examples.png` has their text and pictures; `program.png`, `dialog.png` and `dialog-phone.png` are drawings on the real page. |
| [ui-editor](ui-editor/) | Where does the kernel editor go? Drawings on the real page; nothing in them works yet. `over-the-stage.png`: in place of the core view, with the picture that the changed program really draws; `in-place.png`: in the code panel; `phone.png`. And for U77, how the core's instructions and the text in the Program view differ: `core.png`, `program.png`, `colors.png` with three ways to color a line, and `c-later.png` with a kernel in CUDA C, as v1.3 will have it. |
| [laptop-3d](laptop-3d/) | Can the laptop be turned by hand and look like one, without a library? Serve the repository and open `index.html`: drag, scroll, double-click. `laptops.png`: as it is, in our own WebGL from two sides, and the same model in three.js. |
| [logo](logo/) | What should the logo be? `candidates.png`: four icons with the drawn lettering, in small sizes, in one color, in the top bar, on the laptop's lid and on the chip, and two letterings. `panes.png`: simpler versions of icon B, pixel by pixel. Serve the repository and open `index.html` or `panes.html`; `marks.js` and `panes.js` draw them. |
