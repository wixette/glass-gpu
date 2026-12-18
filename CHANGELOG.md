# Changelog

## 0.0.3 (not yet released)

You can go inside.

- The corners and the triangles appear on the picture as the GPU computes them: a dot for each corner when its thread stores it, a thin outline for each triangle when its thread writes it, dashed if it faces away. Then the pixels fill in.
- Each workload describes what its memory holds, as plain data (`js/workloads/regions.js`). The picture, its shapes and the trail are drawn from that description, so they no longer know the cube.
- The stages' names on the timeline go to where each begins, and so do the keys 1, 2 and 3.
- References: where triangles become pixels on a real GPU, and how the corners and triangles look.
- The chip view: blocks of threads waiting for a core, every lane of every warp, the instruction each core runs, the wires, and each memory channel's queue and its tube as long as the memory's delay. Going in freezes the picture. On the Big GPU, one channel is swamped while the others are idle.
- Choosing the GPU: the button in the top bar opens a dialog with the three GPUs, and three settings that change one thing each: warps per core, memory channels and the memory delay. The choice is kept in the address (`?gpu=big&warps=1`). The same picture goes on, frozen at the same cycle if it was, so the two GPUs can be compared by eye.
- The lines between the picture's pixels look the same on the laptop and on the picture view, and are as sharp everywhere. The laptop's screen shows the corners and triangles too.
- The kernels in plain words: a switch in the code panel, "Instructions | Plain words", shows each kernel as a few numbered sentences, with where each warp is.
- The code panel: selecting a line, or a sentence, marks it, and "Earlier" and "Later" go to the cycles in which the selected warp runs it. It can be reached and used by keyboard, scrolls, and is read by screen readers.
- References lists the keys, and Get started points to the chip and the core.
- Keys follow focus, by seven rules written down in the UI design: the same key does the same thing in every part, and Home and End work in the chip and the close-up too. The letter keys of the core view are gone: "Next instruction" is a button.
- "More" opens the close-up under the timeline: single cycles around the moment, the selected core on top and its warps below, so the core can be seen going on while its warps take turns.
- The core view: the core's warps, and the selected warp's instruction written as a sum in columns, with each lane's own numbers. A number that isn't there yet sits on the color of what it waits for; a line says why the warp waits. Below are all registers of the selected thread, and beside them the code, with where each warp is. "Next instruction" and selecting a line of code move in time. "Watch this thread" in the trail opens it.

## 0.0.2 (2026-12-18)

The cube turns in the browser, and can be frozen.

- The page, as the UI design has it: the top bar with its menu, the rail, the stage, the player with its timeline, the dock and the status line. It fits a small laptop, a small window, a tablet and a phone. The laptop is flat for now; the chip and the core are grayed until v0.0.3.
- The GPU runs in a Worker, and the page shows each picture it draws: about 20 a second.
- Freezing runs the picture again and records every cycle, in about 25 ms. The timeline then shows what each core did, and the player plays the frame again at 30, 300 or 3,000 cycles a second, or a cycle at a time.
- "Who made this pixel?": every pixel leads to its thread, its triangle and the triangle's three corners, each with its core and the cycle its result was written.
- References: words, colors and shapes, and where this GPU is simpler than a real one. Its order is the same every time; a real GPU's isn't.
- Every text is in a language file. A made-up language with long words, in the menu, keeps the layouts honest until the other nine languages come.
- From now on, `main` is published on GitHub Pages as a preview that search engines leave out.

## 0.0.1 (2026-12-18)

The machine runs, without a page.

- The GPU, cycle by cycle: cores, warps, divergence, memory channels, coalescing; three presets, and knobs between them.
- The instruction set, with an assembler that reports every mistake with its line, and warns about registers that may be read before they are written.
- Two demos: a turning cube, drawn by three kernels, and a small neural network that learns to tell two kinds of points apart.
- Any frame can be run again, recorded, and looked at in any cycle; from a pixel, the recording leads back to the triangle and the corners it came from.
