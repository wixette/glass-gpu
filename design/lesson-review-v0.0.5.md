# Review of the lessons in v0.0.5

A review of lessons 0 to 5 as they were released on 2026-12-22, asked for by the owner after early testers found the learning curve not smooth. What to do about it is proposed as U32 to U36 in [open_questions.md](open_questions.md#u32-the-lessons-as-a-whole).

**The reader it assumes:** a first or second-year student who knows how a simple computer works: a processor takes one instruction after the other, has registers and a clock, and reads from memory. Perhaps a loop in some language, and a little assembly. Nothing about GPUs, graphics or neural networks.

**How it was done:** every step's text was read in order with the numbers it shows, next to the page as it looks at that step, asking each time: what do I know by now, what is new, and why should I care? The agent did this, not a student. It can find gaps in the order of ideas; whether the result works, only students can tell.

## What works

- Every step asks for something, and says what happened with real numbers.
- The five guesses, above all the two comparisons in lesson 3.
- Lesson 0 and the way from a pixel back to its thread.
- The network learning, which is good to look at before one understands it.

## What makes the curve steep

1. **The lessons never start from what the student knows.** The word "CPU" isn't in any of them, and neither is "loop" or "register". So the first question a student has, "why not simply a loop over all pixels?", is neither asked nor answered, and there is nothing to measure a GPU against.
2. **A thousand threads come before one.** Lesson 1 begins with 1,440 threads, and no lesson follows one thread from its first instruction to its pixel. That is against our own principle P7: "One thread before a thousand".
3. **Lesson 1 has a cliff in its fourth step.** Until then there are pictures. Then the core opens with four warps, eight columns of numbers, fourteen registers and a program in assembly, all at once. Reading in plain words is possible, but no lesson says so.
4. **Three ideas come as one.** Cores, lanes and warps are what makes a GPU fast. The student meets them within two steps, as facts. Why each is there is said for warps only, two lessons later, and how much each helps is never shown.
5. **Too many new words at once, and some without a meaning.** The end of lesson 0 has four in two sentences: core, memory, thread as a square, instruction. "Lane" is used once, in a sentence that takes it as known. "Queue" and "memory channel" come together. In lesson 4, neuron, input, weight and FMAD share one step. References explains the words, but no lesson leads there. P7 allows one per step, and no test checks it.
6. **Lesson 4 takes the neural network as known.** It opens with one that has already learned, and never says what it is, or what a neuron has to do with the picture. How it came to be is told only in lesson 5, whose hardest idea, following the error back, is half a sentence.
7. **Lesson 3 ends on its hardest step.** "Everyone wants the same" needs to know how addresses are spread over channels, which nobody has said.

## What makes it less fun than it could be

8. **Half of the tasks are waiting.** Of 21 tasks, 11 are done by pressing one named button and watching. The first guess comes in the thirteenth step.
9. **There is nothing to win or to make.** The student looks at our GPU and our network, and never decides anything about them. The settings exist, but the lessons only use them for the student.
10. **There is no thread through the lessons.** Each ends with a summary, and none with a question that the next one answers.

## What was measured for the proposal

All with the cube's first picture and the real machine. **Our GPU can be cut down to one core, one warp and one lane.** It then does one thing after the other, like the simplest processor. Building it up again gives the lessons their thread:

| The machine | Cycles | Times as fast as before |
|---|---|---|
| One worker | 1,456,352 | |
| 4 cores | 365,688 | 4.0 |
| and 8 lanes in each | 49,082 | 7.5 |
| and 4 warps in each: the Standard GPU | 16,585 | 3.0 |
| **Together** | | **88** |

When the GPU has finished the cube, the one worker has done 10 of the 1,440 pixels.

**A neuron can be set by hand,** with the network's own kernels: two weights and a shift make one straight border. No straight line gets more than 59 of the 64 points right, and the trained network gets all 64. Of all settings of the three knobs, 4% reach 54.

**A GPU can be built on a budget.** With made-up prices and 250 points to spend, 152 designs were tried: 40 draw the cube in fewer than 30,000 cycles, 5 in fewer than 20,000, and 2 in fewer than 18,000. Money for memory channels is almost always wasted, which is what "Everyone wants the same" says.

The screens are in [experiments/lessons-redesign](../experiments/lessons-redesign/).
