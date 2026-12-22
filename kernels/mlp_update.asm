; MLP training, step 2: one thread per parameter. Adds up its gradient over the batch,
; then moves the parameter against it. No thread writes what another one reads.
; The host's table gives, per parameter, where in a record its input and its error are.
.args weights, table, records, batch, rate
;@ 1
        GET   r1, %index
        LDC   r2, c[table]
        ADD   r3, r1, r1
        ADD   r2, r2, r3
        LD    r3, [r2+0]
        LD    r4, [r2+1]
        LDC   r5, c[records]
        ADD   r3, r3, r5          ; input, in sample 0's record
        ADD   r4, r4, r5          ; error, in sample 0's record
;@ 2
        LDC   r6, c[batch]
        MOV   r7, r0
;@ 3
sample:
        LD    r8, [r3+0]
        LD    r9, [r4+0]
        FMAD  r7, r8, r9, r7
;@ 4
        ADDI  r3, r3, 40
        ADDI  r4, r4, 40
        ADDI  r6, r6, -1
        BNZ   r6, sample
;@ 5
        LDC   r5, c[rate]         ; learning rate / batch size
        FMUL  r7, r7, r5
        LDC   r2, c[weights]
        ADD   r2, r2, r1
        LD    r8, [r2+0]
        FSUB  r8, r8, r7
        ST    r8, [r2+0]
        EXIT
