; MLP inference: one thread per point of the plane. The network is 2-8-8-2. Each writes one
; number: above 0 for the second kind of point, below 0 for the first.
; Weights, per layer and per neuron: the bias, then one weight per input.
; Each thread keeps the neuron values of the layer it is computing in 8 words of its own.
.args weights, work, width, map, start_x, start_y, step
;@ 1
        GET   r1, %index
        LDC   r2, c[width]
        REM   r3, r1, r2
        DIV   r4, r1, r2
        I2F   r3, r3
        I2F   r4, r4
        LDC   r5, c[step]
        LDC   r6, c[start_x]
        FMAD  r3, r3, r5, r6      ; input 0
        LDC   r6, c[start_y]
        FMAD  r4, r4, r5, r6      ; input 1
;@ 2
        LDC   r7, c[weights]
        LI    r2, 3
        SHL   r8, r1, r2
        LDC   r2, c[work]
        ADD   r8, r8, r2          ; our 8 words
; Layer 1: 8 neurons, 2 inputs
        MOV   r9, r8
        LI    r10, 8
;@ 3
layer1:
        LD    r11, [r7+0]         ; bias
        LD    r12, [r7+1]
        FMAD  r11, r12, r3, r11
        LD    r12, [r7+2]
        FMAD  r11, r12, r4, r11
        FMAX  r11, r11, r0        ; ReLU
        ST    r11, [r9+0]
        ADDI  r7, r7, 3
        ADDI  r9, r9, 1
        ADDI  r10, r10, -1
        BNZ   r10, layer1
;@ 4
        LD    r16, [r8+0]
        LD    r17, [r8+1]
        LD    r18, [r8+2]
        LD    r19, [r8+3]
        LD    r20, [r8+4]
        LD    r21, [r8+5]
        LD    r22, [r8+6]
        LD    r23, [r8+7]
; Layers 2 and 3: 8 inputs
        MOV   r9, r8
        LI    r10, 8
;@ 5
layer2:
        LD    r11, [r7+0]
        LD    r12, [r7+1]
        FMAD  r11, r12, r16, r11
        LD    r12, [r7+2]
        FMAD  r11, r12, r17, r11
        LD    r12, [r7+3]
        FMAD  r11, r12, r18, r11
        LD    r12, [r7+4]
        FMAD  r11, r12, r19, r11
        LD    r12, [r7+5]
        FMAD  r11, r12, r20, r11
        LD    r12, [r7+6]
        FMAD  r11, r12, r21, r11
        LD    r12, [r7+7]
        FMAD  r11, r12, r22, r11
        LD    r12, [r7+8]
        FMAD  r11, r12, r23, r11
        FMAX  r11, r11, r0
        ST    r11, [r9+0]
        ADDI  r7, r7, 9
        ADDI  r9, r9, 1
        ADDI  r10, r10, -1
        BNZ   r10, layer2
;@ 6
        LD    r16, [r8+0]
        LD    r17, [r8+1]
        LD    r18, [r8+2]
        LD    r19, [r8+3]
        LD    r20, [r8+4]
        LD    r21, [r8+5]
        LD    r22, [r8+6]
        LD    r23, [r8+7]
        MOV   r14, r0
        LI    r10, 2
;@ 7
layer3:
        MOV   r13, r14            ; keep the previous neuron's value
        LD    r14, [r7+0]
        LD    r12, [r7+1]
        FMAD  r14, r12, r16, r14
        LD    r12, [r7+2]
        FMAD  r14, r12, r17, r14
        LD    r12, [r7+3]
        FMAD  r14, r12, r18, r14
        LD    r12, [r7+4]
        FMAD  r14, r12, r19, r14
        LD    r12, [r7+5]
        FMAD  r14, r12, r20, r14
        LD    r12, [r7+6]
        FMAD  r14, r12, r21, r14
        LD    r12, [r7+7]
        FMAD  r14, r12, r22, r14
        LD    r12, [r7+8]
        FMAD  r14, r12, r23, r14
        ADDI  r7, r7, 9
        ADDI  r10, r10, -1
        BNZ   r10, layer3
;@ 8
        FSUB  r14, r14, r13       ; score: class 1 minus class 0
        LDC   r2, c[map]
        ADD   r2, r2, r1
        ST    r14, [r2+0]
        EXIT
