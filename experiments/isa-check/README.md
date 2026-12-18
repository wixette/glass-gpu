# Checking the instruction set

A throwaway prototype that tests [docs/isa.md](../../docs/isa.md) before any real code depends on it. `js/gpu/` replaces it when the engine is written.

```
node experiments/isa-check/check.mjs
```

| File | What it is |
|---|---|
| `isa.mjs` | The instruction table, an assembler, a disassembler, and an interpreter that runs 32-bit words, warp by warp, lowest PC first. No timing, trace or barriers |
| `kernels/*.asm` | The MVP's six kernels: three for the cube, three for the MLP (inference, and the two steps of training) |
| `check.mjs` | Each instruction against results written by hand, the specification's tables against the code, and each kernel's output against plain JavaScript, bit for bit |

The kernels are a first version, written to test the instruction set. The ones that ship will be worked over for readability.
