; MLP training, step 1: one thread per sample. Forward pass, then backward pass.
; Writes one record of 40 words per sample. Values: 0: the constant 1 (the bias's input),
; 1-2: inputs, 3-10: layer 1, 11-18: layer 2, 19-20: outputs.
; Errors: 21-28: layer 1, 29-36: layer 2, 37-38: outputs.
.args weights, samples, records
;@ 1
        GET   r1, %index
        LDC   r2, c[records]
        LI    r3, 40
        MUL   r3, r1, r3
        ADD   r20, r2, r3         ; our record
        LDC   r2, c[samples]
        LI    r3, 4
        MUL   r3, r1, r3
        ADD   r21, r2, r3         ; x, y, target 0, target 1
;@ 2
        LI    r4, 1.0
        ST    r4, [r20+0]
        LD    r4, [r21+0]
        ST    r4, [r20+1]
        LD    r4, [r21+1]
        ST    r4, [r20+2]
; Forward: the same loop for all three layers
;@ 3
        LDC   r5, c[weights]
        ADDI  r6, r20, 1          ; this layer's inputs
        ADDI  r7, r20, 3          ; this layer's neurons
        LI    r8, 2               ; number of inputs
        LI    r9, 8               ; number of neurons
        LI    r10, 3              ; layers left
forward:
        MOV   r11, r9
;@ 4
neuron:
        LD    r12, [r5+0]         ; bias
        ADDI  r5, r5, 1
        MOV   r13, r8
        MOV   r14, r6
input:
        LD    r15, [r5+0]
        LD    r16, [r14+0]
        FMAD  r12, r15, r16, r12
        ADDI  r5, r5, 1
        ADDI  r14, r14, 1
        ADDI  r13, r13, -1
        BNZ   r13, input
;@ 5
        LI    r15, 1
        SEQ   r15, r10, r15       ; no ReLU on the last layer
        FMAX  r16, r12, r0
        SEL   r12, r15, r12, r16
        ST    r12, [r7+0]
        ADDI  r7, r7, 1
        ADDI  r11, r11, -1
        BNZ   r11, neuron
;@ 6
        ADD   r6, r6, r8          ; this layer's neurons are the next one's inputs
        LI    r8, 8
        ADDI  r10, r10, -1
        LI    r15, 1
        SEQ   r15, r10, r15
        LI    r16, 2
        SEL   r9, r15, r16, r9    ; the last layer has 2
        BNZ   r10, forward
; Backward, outputs: error = output - target
;@ 7
        LD    r4, [r20+19]
        LD    r5, [r21+2]
        FSUB  r4, r4, r5
        ST    r4, [r20+37]
        LD    r4, [r20+20]
        LD    r5, [r21+3]
        FSUB  r4, r4, r5
        ST    r4, [r20+38]
; Backward, layer 2, then layer 1: error of neuron i =
; (its value > 0) * the sum over the next layer's neurons j of weight[j][i] * error[j]
;@ 8
        LDC   r5, c[weights]
        ADDI  r5, r5, 97          ; layer 3's weights, after neuron 0's bias
        ADDI  r6, r20, 37         ; the next layer's errors
        ADDI  r7, r20, 29         ; this layer's errors
        LI    r9, 2               ; neurons in the next layer
        LI    r10, 2
;@ 9
backward:
        LI    r11, 8
error:
        MOV   r12, r0
        MOV   r13, r5
        MOV   r14, r6
        MOV   r17, r9
sum:
        LD    r15, [r13+0]
        LD    r16, [r14+0]
        FMAD  r12, r15, r16, r12
        ADDI  r13, r13, 9         ; the same input of the next neuron
        ADDI  r14, r14, 1
        ADDI  r17, r17, -1
        BNZ   r17, sum
        LD    r15, [r7-18]        ; the neuron's value
        FSLT  r15, r0, r15
        SEL   r12, r15, r12, r0
        ST    r12, [r7+0]
        ADDI  r5, r5, 1
        ADDI  r7, r7, 1
        ADDI  r11, r11, -1
        BNZ   r11, error
;@ 10
        LDC   r5, c[weights]
        ADDI  r5, r5, 25          ; layer 2's weights
        ADDI  r6, r20, 29
        ADDI  r7, r20, 21
        LI    r9, 8
        ADDI  r10, r10, -1
        BNZ   r10, backward
        EXIT
