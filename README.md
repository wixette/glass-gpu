<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="images/logo-text.svg">
    <img src="images/logo-text-one-color.svg" alt="Glass GPU" height="84">
  </picture>
</p>

# Glass GPU

[![Tests](https://github.com/wixette/glass-gpu/actions/workflows/test.yml/badge.svg)](https://github.com/wixette/glass-gpu/actions/workflows/test.yml)

Glass GPU is a GPU simulator for learning, in your browser. Look inside a
small GPU while it draws a turning cube or trains a neural network, and
follow the work down to every thread and every clock cycle.

**[▶ Try it online](https://wixette.github.io/glass-gpu/)** -
nothing to install, on a desktop or a phone, in ten languages.

![The simulator: a laptop in 3D with a cube turning on its screen and the GPU's four cores at work under a window in its palm rest; beside it, Get started](./screenshots/page.jpg)

## What you can do

<table>
<tr>
<td width="50%"><b>Start at a laptop</b><br>Turn it, then go in: through the screen to the picture, or down onto the chip.<br><img src="./screenshots/laptop.jpg" alt="The laptop in 3D: a gold and purple cube on its screen, and the chip with four lit cores in its palm rest"></td>
<td width="50%"><b>Stop time, and ask any pixel who made it</b><br>Its thread, the triangle it saw, and that triangle's three corners.<br><img src="./screenshots/picture.jpg" alt="The frozen picture of the cube with one pixel selected; beside it the threads that made the pixel, its triangle and the three corners"></td>
</tr>
<tr>
<td><b>Watch the chip at work</b><br>Every core, every thread, and the way to memory, one cycle at a time.<br><img src="./screenshots/chip.jpg" alt="The chip: four cores with 32 threads each, some running and some waiting, and requests on their way to four memory channels"></td>
<td><b>Follow a thread's numbers</b><br>Eight threads run the same instruction, each with numbers of its own.<br><img src="./screenshots/core.jpg" alt="A core: four warps of eight threads, the multiply-and-add that one of them runs with its numbers, the registers of thread 598, and the program"></td>
</tr>
<tr>
<td><b>See a neural network learn</b><br>The same GPU trains it, step by step, and paints what it knows.<br><img src="./screenshots/network.jpg" alt="The neural network after 321 steps of training: the picture divided into pink and green, the network drawn beside it, and the curve of its falling error"></td>
<td><b>Find out why a GPU is so fast</b><br>Nine lessons in which you guess, try and measure.<br><img src="./screenshots/lesson.jpg" alt="The first lesson: a GPU has drawn the whole cube while a simple processor with the same clock has made 10 of 1,440 pixels"></td>
</tr>
</table>

## Try it in a minute

1. Open the simulator, [online](https://wixette.github.io/glass-gpu/)
   or [on your own computer](#run-it-locally).
2. Press **Freeze**. The cube stops, and the timeline shows what each
   core did to draw this one picture, in about 15,000 cycles.
3. Open **Picture**, and select a pixel of the cube. Beside it you see
   which threads made it.
4. Press **Watch this thread**. You are inside the core, in the cycle in
   which the thread writes its color. **Previous instruction** shows how it
   got there.

Then open **Lessons**. The first one takes five minutes and is a race: a
GPU against a simple processor with the same clock.

## The GPU inside

Glass GPU simulates a small GPU of its own design, cycle by cycle: many
threads run one program, and groups of them share each instruction, as on
real GPUs. You can change its size, and the same programs still give the
same results.

![The GPU: the CPU's side launches kernels; the dispatcher gives blocks of threads to four cores, each with a scheduler, four warps of eight threads and queues of requests; every core reaches each of four memory channels, which lead to global memory. A table lists the settings of the three presets.](./docs/images/gpu.svg)

| | |
|---|---|
| **Cores** | 1 to 8. Each issues one instruction per cycle, for a whole warp |
| **Warps** | 1 to 8 in each core, of 1 to 32 threads: up to 2,048 threads at once |
| **Instructions** | 37, of 32 bits, for integers, floats, memory and branches |
| **Registers** | 32 of 32 bits for each thread |
| **Memory** | 65,536 words of 32 bits, behind 1 to 32 channels, with requests that wait and are shared by the threads of a warp |
| **Branches** | Threads of a warp may go different ways, and meet again |
| **Time** | Most results after 4 cycles, hard ones after 16, and memory after 24 or more |

Its programs are written in assembly. This one adds two lists of numbers.
Every thread runs it, and `%index` tells each one which number is its own:

```asm
.args a, b, sum
        GET   r1, %index          ; which number is mine?
        LDC   r2, c[a]
        ADD   r2, r2, r1
        LD    r2, [r2+0]          ; A's number
        LDC   r3, c[b]
        ADD   r3, r3, r1
        LD    r3, [r3+0]          ; B's number
        FADD  r2, r2, r3
        LDC   r4, c[sum]
        ADD   r4, r4, r1
        ST    r2, [r4+0]
        EXIT
```

For 256 numbers, that takes 183 cycles on the Standard GPU, and 19,968
with a single thread at a time.

- **[The GPU](docs/gpu-architecture.md):** its parts, the inside of a core,
  the way to memory, and what happens in every cycle, with diagrams.
- **[The instruction set](docs/isa.md):** every instruction down to its
  bits, how threads part and meet again, and kernels to read.

## The guide

Everything in more detail, for when you want it:
[the five views](#the-five-views) ·
[time](#going-through-time) ·
[what runs](#what-runs-and-on-which-gpu) ·
[the lessons](#the-lessons) ·
[links](#share-a-moment) ·
[how real it is](#how-real-is-it) ·
[for developers](#for-developers).

### The five views

The buttons **Laptop**, **Picture**, **Chip**, **Core** and **Program** go
from the outside to the inside. The browser's Back and Forward go through them too.

| View | What it shows |
|---|---|
| **Laptop** | The GPU's own picture on the screen, and its cores under a window in the palm rest. Drag to turn it, use the wheel or two fingers to zoom. Select the screen or the chip to go there |
| **Picture** | All 48 × 30 pixels. Select one to see its thread, and the threads whose results it used |
| **Chip** | All cores, with a small square for each thread, and the requests on their way to memory and back. Select a core to see which pixels it makes |
| **Core** | The threads of one core, the instruction that runs now with its numbers, the registers of the selected thread, and the program, with comments that fold as in a code editor |
| **Program** | The program as text, to change and run. Mistakes are marked as you type, and the panel says what each instruction does. Copy and Paste take it to your own editor and back. Your changes stay in your browser, and the lessons keep the original programs. [Lesson 8](#the-lessons) shows how to begin |

A thread's color says what it does in this cycle:

| Color | The thread |
|---|---|
| Bright green | runs an instruction |
| Dark green | waits for a result that is still being computed |
| Blue | waits for memory |
| Outlined | could go on, but it isn't its turn |
| Violet ring with a dot | could go on, but its core's queue to memory is full |

### Going through time

There are two ways to see the GPU at work, and they are easily mixed up:

| | Full speed | Play |
|---|---|---|
| **What you see** | The GPU as it runs. It draws one picture after the other, so the cube turns | One picture, being drawn again, cycle by cycle |
| **How fast** | Many pictures a second | 30, 300 or 3,000 cycles a second. At 3,000, one picture of the cube takes about five seconds |
| **It is like** | A live broadcast | A replay in slow motion |

**Freeze** leads from the first to the second. The page begins at full
speed, and there Freeze is all you need from the strip below the main view:

![The strip while the GPU runs: the Freeze button is lit, all other controls are gray, and the timeline says "Freeze the picture to see what each core does in every cycle".](./screenshots/player-running.jpg)

Press it, and the GPU stops at the picture on the screen. Everything that
happened in this picture is there now, every instruction of every thread,
and you can go through it as you like:

![The same strip, frozen, with numbers on its parts: 1 Full speed, 2 Play, 3 one cycle back and forward, 4 the speed, 5 the timeline with a row for each core, 6 Close-up and the rows it opens, one for the core and one for each of its four warps.](./screenshots/player-frozen.jpg)

1. **Full speed** lets the GPU run on, and leaves the frozen picture.
2. **Play** draws the frozen picture again, slowly, from where you are to
   its end.
3. **−1** and **+1** go a single cycle back and forward.
4. **The speed** is that of Play. At 30 cycles a second you can follow
   single instructions. It doesn't change full speed.
5. **The timeline** is the whole picture from its first cycle to its last,
   with a row for each core. Its colors say what the core did. The amber
   line is where you are: drag it to go anywhere. **Corners**, **Triangles**
   and **Pixels** are the programs that made the picture, one after the
   other. Select a name to go to where that program begins.
6. **Close-up** opens the rows below the timeline. They show a small piece
   of it, the one in the white frame, so large that each square is one
   cycle. On top is the core, and below it are its warps, the groups of
   threads that it switches between.

In this close-up, the amber frame marks cycle 6,593. Warp 3 runs an
instruction, warp 1 waits for memory, warp 2 waits for a result, and warp 4
could go on but it isn't its turn. So the core is busy, though two of its
warps are waiting. That is one of the main ideas of a GPU.

All of it works with the keyboard as well; the keys are listed under
**References**.

### What runs, and on which GPU

Two buttons at the top, beside the name, choose the program and the GPU:

<img src="./screenshots/pick.jpg" width="480" alt="The dialog 'Choose a program': Turning cube, Neural network, Ripples, A ball and Cylinder, each with its picture and how many kernels it has; below, the place for programs of your own, kept in this browser.">

**The turning cube** is drawn by three small programs, called kernels: one
finds where the cube's 8 corners are, one makes its 12 triangles ready,
and one colors the 1,440 pixels, with a thread for each.

**The neural network** learns to tell pink points from green ones. In each
step, one kernel finds its errors, one moves its 114 weights a little,
one asks the network about every pixel, and one turns the answers into
colors. The machine is the same, and so are its instructions. Only the
programs differ.

**Ripples, A ball and Cylinder** have one kernel each, with a thread for
each pixel. They are short, and good to begin with when you want to
change something.

**Your own programs** begin with any of these: open the view **Program**,
change a number, press Run, and see what the GPU makes of it. The built-in
program stays as it is. Yours gets a name, which you can change, and stays
in your browser.

<img src="./screenshots/setup.jpg" width="480" alt="The dialog 'Choose a GPU': Tiny, Standard or Big, each with its cores, lanes, warps and memory channels; and five settings to change one by one: cores, lanes per core, warps per core, memory channels and memory delay.">

**The settings** change one part of the GPU at a time, so you can see what
that part is good for, and **Reset** takes the changes back. Above the
timeline, the page says how many cycles a picture takes. A few things to try
with the cube on the Standard GPU:

- 8 cores instead of 4: about half the cycles.
- 1 warp per core instead of 4: about three times the cycles, since the
  core has nothing else to do while it waits.
- 32 memory channels instead of 4: hardly any difference. Why?
  [Lesson 7](#the-lessons) has the answer.

What each part is, and how it works, is in [the GPU](docs/gpu-architecture.md).

### The lessons

**Why learn how a GPU works?** Most of us learn how a computer works from
the CPU: a few fast cores, each going through its program one step after the
other. A GPU is built the other way round. None of its threads is fast, but
thousands of them are at work at once, and while some wait, others go on. So
it asks for another way of thinking: what is fast on a CPU can be slow on a
GPU, and the other way round.

This matters far beyond graphics. Much of today's AI is trained and run on
GPUs, because a neural network is what a GPU is good at: the same small sum,
done a great many times. Who knows what happens inside can tell why a
program is fast or slow, and what makes it better.

The lessons begin with what you may know already, a processor that does one
thing after the other, and need no knowledge of GPUs. In each step you try
something on the GPU, or guess first and then see how it is. Underlined
words can be pressed for their meaning, and four of the lessons end with a
few questions to check yourself.

| Lesson | What it is for | Minutes |
|---|---|---|
| 0. A simple processor against a GPU | See how large the difference is, in a race with the same program and the same clock. You also learn to stop the GPU and go through time | 5 |
| 1. Inside a simple processor | Start from what you know: registers, a program, one instruction after the other. And find out what a thread is | 6 |
| 2. Many threads at once | Two ways to do more at the same time, cores and lanes, and how they differ | 9 |
| 3. Keep the cores busy | Why memory is slow, and how a core uses the time while it waits. Now you can explain the race | 10 |
| 4. How a GPU draws a cube | How a picture is made in stages, from corners to triangles to pixels, each with threads of its own | 7 |
| 5. A neuron draws a line | What a neuron computes, by setting one yourself, and why this work suits a GPU | 9 |
| 6. A neural network learns | What happens in a training step, and why networks learn from many examples at once | 10 |
| 7. Build your own GPU | Put it all together: every part has its price, and you decide what is worth it | 10 |
| 8. Change the program | Until here you changed the GPU, now what it does: change a real program, line by line, find a mistake, and see what one more instruction costs | 10 |

You can leave a lesson at any time: your own program and GPU come back, and
the page keeps your place in your own browser. It sends nothing about you
anywhere.

### Share a moment

**Share** makes a link to the open lesson, or to the very moment that is
frozen: the picture, the cycle, the view and the thread. For example,
[thread 598 while it finds out whether its pixel lies in a triangle](https://wixette.github.io/glass-gpu/?run=cube&gpu=standard#view=core&picture=33&cycle=6593&thread=598).
Since the simulated GPU does the same thing every time, whoever opens the
link sees exactly what you see. A program that you changed goes with the
link, which is longer then, and whoever opens it can run it and keep it. No
server is involved, and such a program can do nothing outside the simulated
GPU.

After the first visit, the page also works without a network, and it can
be installed like an app.

### How real is it?

Nothing on the page is a film. A GPU with 37 instructions is simulated
cycle by cycle, it runs the programs you see, and every color and number
comes out of it.

It is a small GPU, made to be understood, and not a copy of a real one.
It works on the same ideas: many threads that share one instruction, cores
that go on with other threads while some wait for memory, and memory
channels that everyone shares. It is simpler where the details would hide
these ideas. It has no caches, for example, no circuits built only for
drawing triangles, and its memory answers sooner. **References**, beside
the lessons, says where it differs and what a real GPU does, and so does
[the description of the GPU](docs/gpu-architecture.md#8-where-it-is-simpler-than-a-real-gpu).

## For developers

### Run it locally

Serve the folder over HTTP and open it. With no web server installed,
Python has one built in:

```
python3 -m http.server 8000
```

Then open <http://localhost:8000/>. There is nothing to build: the page is
plain JavaScript modules, which the browser loads as they are.

### Change something

[How to develop](docs/development.md) has the rest: the checks to run and
when, the tools that try the page in a real browser, how the pictures and
diagrams are made, and how versions and branches work. For a new language,
see [translating](docs/translating.md).

### What is where

| Folder | What it holds |
|---|---|
| [js/](js/), [kernels/](kernels/), [css/](css/) | The simulator: the GPU in `js/gpu/`, what runs it in `js/run/`, the cube and the network in `js/workloads/` with their programs in `kernels/`, the laptop in `js/scene/`, the lessons in `js/teach/`, the page in `js/ui/`, and its texts in `js/l10n/` |
| [vendor/](vendor/) | three.js, the font and the icons, copied from npm |
| [tests/](tests/), [tools/](tools/) | The checks, and the tools, which also take the [pictures](screenshots/) on this page |
| [docs/](docs/) | What is true now: the [GPU](docs/gpu-architecture.md), its [instruction set](docs/isa.md), [how the app is built](docs/app-architecture.md), the [UI design](docs/ui-design.md), [translating](docs/translating.md) and [how to develop](docs/development.md) |
| [design/](design/) | How we got there: the [questions and decisions](design/open_questions.md), the [thinking behind the instruction set](design/isa-rationale.md), and the [plan to v1.0.0](design/mvp-plan.md) |
| [experiments/](experiments/) | Throwaway code that tested a design decision. Not the simulator |

[CHANGELOG.md](CHANGELOG.md) says what is new in each version.

## References

Real GPUs, and other ways to look inside one:

- [GPU Glossary](https://modal.com/gpu-glossary) - short explanations of the words, from cores to CUDA
- [NVIDIA's PTX instruction set](https://docs.nvidia.com/cuda/parallel-thread-execution/index.html) - what programs for real GPUs are translated into
- [AMD's RDNA3 instruction set](https://docs.amd.com/v/u/en-US/rdna3-shader-instruction-set-architecture-feb-2023_0) - the instructions of a real GPU, as its maker describes them
- [Accel-Sim](https://accel-sim.github.io) - a simulator of NVIDIA's GPUs, for research
- [tiny-gpu](https://github.com/adam-maj/tiny-gpu) - a minimal GPU as a hardware design, to learn from
- [GPU Puzzles](https://github.com/srush/GPU-Puzzles) - small exercises in thinking with many threads
- [LLM Visualization](https://bbycroft.net/llm) - a walk through a large language model, in 3D

## License

Code is under [Apache-2.0](LICENSES/Apache-2.0.txt), and everything else
(documents, lessons, images) under
[CC BY-SA 4.0](LICENSES/CC-BY-SA-4.0.txt). The photo of a real GPU in the
References tab is by Fritzchens Fritz ([CC0](LICENSES/CC0-1.0.txt)).
[REUSE.toml](REUSE.toml) has the details.

The laptop is drawn with [three.js](https://threejs.org) (MIT). The font is
[Roboto Flex](https://github.com/googlefonts/roboto-flex) (OFL 1.1), and the
icons are Google's
[Material Symbols](https://github.com/google/material-design-icons)
(Apache-2.0).
