// C21: a kernel whose lanes load 16 words each, 4 at a time, in several patterns. `node experiments/coalescing/patterns.mjs`
import { assemble } from '../isa-check/isa.mjs'; const M = await import('./engine.js');
const k = assemble(`.args data, out, stride
        GET   r1, %index
        LDC   r2, c[stride]
        MUL   r3, r1, r2
        LI    r4, 1023
        AND   r3, r3, r4
        LDC   r5, c[data]
        ADD   r3, r3, r5
        LI    r6, 16
loop:   LD    r8, [r3+0]
        LD    r10, [r3+1024]
        LD    r11, [r3+2048]
        LD    r12, [r3+3072]
        ADD   r7, r7, r8
        ADD   r7, r7, r10
        ADD   r7, r7, r11
        ADD   r7, r7, r12
        ADDI  r3, r3, 4096
        ADDI  r6, r6, -4
        BNZ   r6, loop
        LDC   r9, c[out]
        ADD   r9, r9, r1
        ST    r7, [r9+0]
        EXIT`, 'stride'), prog = M.decodeProgram(k.words), rows = [];
for (const p of ['Standard', 'Big']) for (const stride of [0, 1, 3, 8, 37]) { const row = { preset: p, 'thread i reads word': stride === 0 ? 'one word for all' : `i × ${stride}` };
  for (const merge of ['none', 'word', 8]) { const c = { ...M.PRESETS[p], channels: p === 'Big' ? 32 : 4, merge, qcap: p === 'Big' ? 32 : 16 }, e = M.createEngine(c); e.begin(prog, Int32Array.of(0, 32768, stride), 1024, c.blocksize); if (!e.run(2e6)) throw new Error('limit'); row[`merge ${merge}`] = `${e.cycle} cycles, ${e.totals[4]} requests`; }
  rows.push(row); }
console.table(rows);
