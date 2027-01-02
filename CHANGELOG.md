# Changelog

## 1.1.0 (not released yet)

- A link can open one step of a lesson, such as `#lesson=wait/4`, also for somebody who hasn't done the steps before it. Share in a lesson offers the lesson or this step.
- You can change the GPU's programs. The new view Program, inside the core, shows a kernel as text. Mistakes are marked while you type, and the panel explains the instruction you are at. Run lets the GPU draw with your kernel, and shows how many cycles that takes beside the original. Copy and Paste take it to a code editor of your own and back.
- What you change is a program of your own. It gets a name, which you can change, and stays in your browser; you can have several, and delete them. The built-in programs always stay as they are, and the lessons use them.
- A new lesson, "Change the program": change a number and see another picture, correct a mistake, find out what one more instruction costs, and then make the program your own. Like every lesson it leaves nothing behind.
- Share puts your program into the link, whole, with its comments and its name. Who opens the link sees it frozen at its first picture, or at the moment you chose, can run it, and can keep it. It can't touch their own programs, nor anything outside the simulated GPU.
- Three more programs, each with one short kernel that colors each pixel and can move with the time: Ripples, A ball, and Cylinder, which finds with a ray for each pixel where the cylinder is.
- A color that you make too bright in a program stays at its brightest. Before, it spilled into the next color, and orange could become green. For this the cube's triangles take 10 cycles more on the Standard GPU, so a link to a moment from v1.0.0 shows it about 10 cycles earlier in the work.
- Choosing a program and choosing a GPU are two dialogs now, with a button each. Every program has its picture there, and a press runs it.
- The program in the core view shows its labels, so one can see where a branch goes. Instructions, numbers and names have colors there and in the Program view.
- References has a list of all instructions.

## 1.0.0 (2026-12-31)

The first public release.

- It is no longer a preview, and search engines may list the page. A link to it that is shared shows a title, a description and a picture.
- The program in the core view is one list, and looks like one in a code editor: its instructions stand in parts, each under a green comment that says what it is for, and the parts can be folded away. It replaces the switch between "Instructions" and "Plain words", which early testers didn't recognize as a program. Lesson 1 now begins with the instructions, and "Next instruction" moves a line with every press, unfolding the part that it comes to. No comment is cut off: one that is too long for its line stands above it, in gray, while those over the parts are green.
- Leaving a lesson brings back your own program, GPU and settings. Before, the lesson's GPU stayed, also in the address and after a refresh.
- A GPU whose settings you changed can be reset at once, in the dialog that chooses it.
- Lessons are easier to find one's way in: the lesson's name is at the top, the steps keep their numbers when they are done, and Next is always in the bottom right corner, also from one lesson to the next. "Repeat step" no longer comes where "Do it for me" was.
- The lessons went through a review as a teacher would do it, for use in class and alone. Each step now says why it comes after the one before. A word can be pressed for its meaning where it first comes up, also in tasks, results and on last pages, and the meanings give the names that textbooks use: SIMT, latency, gradient descent, mini-batch. Four lessons end with two or three questions to check yourself. In "Back in time", the line on the timeline has a handle and begins where it can be seen; from pixel to pixel one goes with arrows, too.
- On a GPU so slow that a picture takes too many cycles to record them all, the frozen picture is right, and says from which cycle on it can be looked at.
- When a program stops with an error, the page says what happened, in which line and thread, and shows that cycle. The slowest GPUs that the dialog can make now draw the network's picture to the end.
- If the simulator can't start or go on, for want of a file or of memory, it says so and what to do. Before, "Starting the GPU…" could stay forever, or all buttons gray.
- A GPU with one core is spoken of as one, in every language.
- An address that names a GPU that doesn't exist opens the page with the Standard GPU. Some such names stopped it before.

## 0.1.0 (2026-12-25)

It is ready for everyone.

- The laptop is a real model in 3D, with the GPU's own picture on its screen and its cores on the chip, which can be seen inside the case through a window in the right palm rest. Drag to turn it, use the wheel or two fingers to zoom, or the buttons and keys. It is drawn with three.js, like the models of the other simulators of the series.
- Selecting its screen or its chip goes there: into the screen until the picture is the picture view's, or down onto the chip. It takes less than a second, any press or key ends it, and it is left out if the system asks for less motion.
- While the GPU plays, a lane fades from one state to the next instead of jumping, so nothing flashes, at any speed. When it stands still, the colors are exact.
- One logo everywhere: a pane of glass over a chip, with the name in its own lettering. It is on the top bar, the browser tab, the laptop's lid and its GPU.
- Keys for the player, from anywhere in the machine: K plays or pauses, comma and period go a cycle back and on.
- Screen readers hear what the chip and the core show, after every step: each warp, the instruction, and the selected thread's numbers. The timeline is a slider for them. Buttons can be called by the words on them, and high contrast shows what is chosen.
- Share, in the top bar: a link to the open lesson, or to the very moment that is frozen, with its picture, cycle, view and thread, and with the page as you set it up: the dock, the speed, the close-up and the marked line.
- The browser keeps the dock's size, the speed, the close-up and "Plain words" for your next visit.
- A dock that covers the GPU says how to get back: "Show the GPU" beside its tabs. Any view's button brings the GPU back too, and only a press on the small bar of the dock's edge lifts it.
- Clearer English: titles, buttons, questions and answers say what they are about. "One worker" is now "the simple processor", and five lessons have a new title.
- Get started says the same whatever runs, and under "Running now" what the program does, with a button to choose another one.
- Ten languages, for the whole page and all lessons: English, Spanish, French, German, Italian, Brazilian Portuguese, Chinese (Simplified and Traditional), Japanese and Korean. The page starts in your browser's language if it is one of them; the list at the top, or `?lang=` in the address, chooses another.
- Every list to choose from (the languages, the speeds, the settings of a GPU) is drawn by the page and looks and works the same in every browser, right beside its button.
- On a phone, the warps of a GPU with many cores or warps stay inside their cores on the chip, and are as wide as the core.
- The browser's Back and Forward go through the four views: laptop, picture, chip and core. A refresh stays in the view.
- The registers of a thread that sits out an instruction show the numbers it holds, not 0. A number still on its way keeps its color until it is there.
- A link to the first lesson opens it with the GPU running, not with a dark screen.
- A link that asks for a workload this version doesn't have says so, instead of opening the cube without a word.
- The top bar shows what runs beside the name, and Share, the language and About as buttons. A narrow window folds them into a menu.
- A README that shows and says what one can do here. Its pictures, and more pictures and short clips for posts, in any of the ten languages, are taken from the page itself by one command each.
- Full speed and Play say what they do, in their tooltips. While Play runs, the line at the bottom says that this picture is being drawn again.
- The GPU has a description of its own, with diagrams: its parts, the inside of a core, the way to memory, and how long things take. The instruction set fits on one page, with kernels to read. The README has a short summary of both.
- References shows more and is easier to read: the GPU that runs as a drawing, the words in tables, a small program with the cycles it takes, a photo of a real GPU, questions that open, key caps, and links to other pages about GPUs. A row of links at its top goes to each part.
- The Lessons tab says first why it is worth knowing how a GPU works.
- After the first visit the page works without a network, all lessons too. With one, the newest release opens as before. It can be installed like an app.

## 0.0.6 (2026-12-22)

It begins where you are.

- Eight new lessons, for those who know a simple processor but no GPU. They begin with a race between a GPU and one worker with the same clock, and then find out, part by part, why the GPU is 88 times as fast.
- "One worker" is the same GPU with one core, one warp and one lane. Its core view looks like the processor of a textbook.
- One new word in a step at most. A word from an earlier step can be pressed for its meaning.
- Lesson 5, "A neuron draws a line": you turn a neuron's three knobs yourself, and the GPU draws what it says. In lesson 6 the GPU turns all 114 by itself.
- Lesson 7, "Build your own GPU": a budget, prices, and three goals to reach.
- A guess says how it turned out: "Right!" or "Not this time", with the right answer and yours marked among all of them.
- Going back to a step begins it anew, while Next stays open. "Restart lesson" and "Repeat step" say what they start over, in place of "Start over".
- The steps of a lesson are numbers that can be pressed, with Back and Next right beside them. The lesson's own buttons are apart from them, and the card has one button at a time.
- "Leave" goes to the list of lessons.
- "Show me" is now called "Do it for me", since that is what it does, and the control it uses lights up for a moment. While there is only something to watch, the button isn't there.
- Each lesson ends with the question that the next one answers.
- The number of cores and of lanes are settings in the GPU dialog too.
- What was kept of the lessons before starts anew, since the steps are others.
- While the GPU runs, the timeline's hint stands where there is room for it, and high speeds are written short on a phone.

## 0.0.5 (2026-12-22)

It learns.

- The neural network's answers become a picture by a small kernel of their own: a pixel's hue says which kind of point the network sees there, its brightness how strongly it leans that way. The network's kernels have nothing in them that isn't the network.
- The neural network runs on the page: choose it in the dialog for what runs, or in Get started. Every frame is a step of training and its picture, so one sees it learn; after 400 steps it begins again.
- The network is drawn beside its picture. A line is a weight, as wide as it is large, and its color is the side to which it pushes the selected pixel's answer. A neuron is a small picture of everything it says, which takes shape while it learns.
- While it learns, the player shows its error as a curve. The points it learns from lie on the picture, and in a frozen step each gets a circle that says how wrong the network is there.
- Lesson 4, "A neural network on a GPU": from a color to the thread that asked the network, to a single multiply and add.
- Lesson 5, "Learning, one step": the errors, the weights, and why networks learn from many points at once.
- The four kernels of the network can be read in plain words.
- References explains the network: what it does, how it is drawn, what the page adds, and where it is simpler than a real one.

## 0.0.4 (2026-12-22)

It teaches.

- Four lessons: "Look inside", "One thread per pixel", "Corners, triangles, pixels" and "Waiting for memory", 22 steps in all. Each step asks for one thing to do or to guess, sees when it is done, whichever way, and then says what happened, with the numbers of that run. "Show me" does it for you, "Start over" begins the step again.
- Get started offers the first lesson, or the step where you left off. What you have done is kept in the browser.
- Comparing two GPUs: side by side, the same picture at the same cycle, with two timelines on one scale. Your guess is marked on it, and nothing says how it ends until it has.
- The picture has numbers along its edges, so that a pixel's row and column can be read; those of the selected pixel are white.
- Inside the chip and a core, the small picture shows which pixels the selected core makes, and where the selected one is.
- The chip view fits the Big GPU into very little room: a warp becomes one bar, as long as the share of its lanes that take part.
- "Previous instruction" and "Next instruction" are two buttons in one strip above the core's numbers and its code, since they move both. They name the warp they follow, stay with it when other threads take its place, and are there on a narrow screen too, whichever half it shows.
- Amber now means "act here": one button at a time is filled with it, in a lesson the one the step asks for. What is chosen (the level, the tab, a switch) is light gray.
- References: registers, stages and memory channels, and how a real GPU's way to memory differs.

The page was reviewed and drawn anew ([what was found](design/ui-review-v0.0.4.md)):

- The rail, the stage and the player are one frame. Every level has the same three places in it: a bar with its name and its actions, the view, and a panel on the right edge. "Who made this pixel?" and the code are in that panel, and no longer move when the window changes.
- It fits every window from a small phone to a wide screen, and a phone held sideways.
- New colors: the green-blue of glass seen from its edge, in steps of depth. The colors of the GPU's states are the same. The frame is lit while the GPU runs.
- Once the picture is frozen, the amber button is Play, since that is the next thing to do; "Full speed" is a button like the others.
- "Open core 2" in the chip's bar opens the selected core. "More" is now called "Close-up". The speed can be chosen on a phone too.
- What the pointer is on is outlined, in the picture, the chip and a core.
- The arrow keys work in the rail, the trail and the tabs; Enter on the dock's edge opens the dock fully when it is below. A press beside a dialog closes it.
- The small live picture has a window of its own at the foot of the rail, like the map in a strategy game, with a line that says what it shows. The rail's four buttons are all of one kind, and no longer change when something is selected.
- The picture is as wide as a laptop's screen: 48 × 30 pixels instead of 32 × 32, and it fills the laptop's screen to its edges. The neural network's picture has the same size.
- References has a new part, "The GPU and the screen": where the picture is, why it has this size, and that a GPU doesn't always make one. Lesson 1 says how many pixels a real screen has.
- When the dock is wide, as it is below the machine, its texts are in two columns: a step's task is beside its text, and there is less to scroll. A press on the edge of a dock at the right makes it wide, and another puts it back.
- `tools/try-layout.mjs` checks the layout in 30 windows.

Mended:

- In a low window, the texts in the chip's cores lay over each other.
- The darker pixels of the small picture had a mesh over them.
- The icon in the top bar could be dragged, and the text of buttons, names and readings could be selected. Now only what is there to read can be.
- The arrow up in the picture's top row jumped to its first pixel, and the arrow down in the last row to its last.
- The buttons of the player moved when the clock's number got longer.
- Going into the chip or a core right after freezing showed an empty machine, since the picture was done. It now shows the moment the selected thread is at work.
- Opening a core whose selected thread had left, or hadn't come yet, showed no thread's registers. It now selects one that is there, and says so.

## 0.0.3 (2026-12-19)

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
- The core view: the core's warps, and the selected warp's instruction written as a sum in columns, with each lane's own numbers. A number that isn't there yet sits on the color of what it waits for; a line says why the warp waits. Below are all registers of the selected thread, and beside them the code, with where each warp is. "Next instruction" goes to the warp's next instruction. "Watch this thread" in the trail opens it.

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
