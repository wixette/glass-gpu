# UI review of v0.0.4

A review of the page as it was on 2026-12-22 (commit d7134fc), asked for by the owner after the first testers' remarks, and what was changed. The rules that came out of it are in [ui-design.md](../docs/ui-design.md); the choices, with what else was considered, are U20 to U23 in [open_questions.md](open_questions.md#u20-one-frame-and-the-same-three-places-at-every-level).

The owner left the design to the agent, then tried the result; what came of that is in U24 to U27 of the [open questions](open_questions.md). Everything here can still be changed.

## How it was looked at

The page was photographed at ten window sizes, from 390 × 664 to 1920 × 1000, running and frozen, at all four levels, with the setup dialog, the menu, the lessons and a comparison. Two sizes were not among the four the page had been tried at until then, and showed the worst faults: a phone on its side (844 × 390) and a small window (640 × 800).

## What was found

### Layout

1. **Every level had a layout of its own.** There were four rules of alignment for one stage: the laptop in the middle, the picture against the top with the trail beside it, the chip packed at the top, the core filling everything.
2. **"Who made this pixel?" stood on nothing.** It was centered vertically beside a picture that was aligned to the top, at a distance that depended on the picture's size. So it moved with every change of the window. This is the fault testers saw, and the first one is its cause.
3. **Half the stage was empty on a large screen,** since the chip didn't grow.
4. **A phone on its side lost the stage and the rail.** The player and the dock took all the height.
5. **At 640 × 800 the player covered the rail,** because nothing had a least height.
6. **Labels were cut** at 1200 px and below: "Shows th…" on the laptop.

### Finding and using things

7. **Opening a core needed a second click** on the selected core, and nothing said so. The design promised an arrow in the core's corner, which was never built.
8. **"More" didn't say more of what.** It opens the single cycles.
9. **The speed was missing in a narrow player,** though the design says that words go before controls do.
10. **Two buttons were filled with amber on the first screen,** Freeze and the first lesson. Once frozen, the loudest button was "Full speed", which leaves what the learner has just stopped to look at.
11. **Nothing on the canvases showed that it can be pressed:** no hand, no outline under the pointer.
12. **Tips as large as sentences** popped up over whole regions while the pointer rested on them.
13. **All controls were the same gray pill,** the ones used all the time and the ones used once.
14. **The trail was built anew with every redraw,** so it lost the keyboard's focus and its place. The tabs had no arrow keys. The dock could be opened fully by a tap but not by a key.

### Look

15. **Flat, neutral grays** with little difference between what lies deep and what lies on top.
16. **About ten sizes of type,** many a pixel apart, and distances without a common measure.

### What was good, and stays

The principles P1 to P9. The zoom through four levels, with the live picture always in the rail. One dock, one player, one status line. Shapes and colors of the states ("light is work"), which can be told apart with every kind of color blindness. Amber as "act here". Focus that never moves by itself. No layout that changes on its own.

## What was changed

| | Before | Now | Findings |
|---|---|---|---|
| Frame | Loose cards | One frame for the machine, one for the dock | 1, 15 |
| Stage | A layout for each level | A bar, a view, and a panel on the right edge, at all levels | 1, 2, 3 |
| The trail | Floating beside the picture | In the panel, its action at the foot | 2, 14 |
| Phone on its side | Unusable | A layout of its own | 4 |
| Least height | None | The sum of the parts | 5 |
| Opening a core | A second click | "Open core 2" in the bar; the second click still works | 7 |
| "More" | | "Close-up" | 8 |
| Speed | Not on narrow players | At every size | 9 |
| Amber fill | Freeze or Full speed, and the first lesson | The next step: Freeze, then Play; the way into the lessons has an amber edge | 10 |
| Pointer | Nothing | A hand and an outline; tips only on buttons | 11, 12 |
| Controls | One gray pill | A look for each kind, grouped by what they do | 13 |
| Keys | | Trail, rail, tabs and the dock's edge | 14 |
| Color | Neutral grays | Glass seen from its edge: green-blue darks in steps of depth | 15 |
| Type | Ten sizes | Five; wider titles | 16 |

## How it is kept

`tools/try-layout.mjs` measures the page in 30 windows, at every level, in English and with long words. It fails when a part moves between levels, when the panel leaves its edge, or when something is cut off. While it was written it found six sizes with faults that the photographs hadn't shown.

## Could go back to the other simulators

- The sweep through window sizes. It knows little of this page beyond the names of its parts.
- A color with a meaning for "the next step", filled once at a time.
- A least height that is the sum of the parts.
- Tips on buttons only.

## Not looked at

- Safari, and a real phone or tablet. Everything was tried in headless Chrome; in Firefox 162 the four levels were looked at, at five sizes.
- A screen reader. Names and keys were checked, but nobody has listened to the page.
