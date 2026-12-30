; Raster and depth: one thread per pixel.
; Tries every triangle and keeps the color of the nearest one that covers the pixel.
.args triangles, count, width, image, background
;@ 1
        GET   r1, %index
        LDC   r2, c[width]
        REM   r3, r1, r2          ; pixel x
        DIV   r4, r1, r2          ; pixel y
;@ 2
        I2F   r3, r3
        I2F   r4, r4
        LI    r2, 0.5             ; sample at the pixel's center
        FADD  r3, r3, r2
        FADD  r4, r4, r2
;@ 3
        LDC   r5, c[triangles]
        LDC   r6, c[count]
        LDC   r7, c[background]
        MOV   r8, r0              ; best 1/z so far: infinitely far
;@ 4
next_triangle:
        LD    r9, [r5+0]
        BZ    r9, skip            ; facing away
;@ 5
        LD    r10, [r5+2]         ; weight of corner 0 = a*x + b*y + c
        LD    r11, [r5+3]
        LD    r12, [r5+4]
        FMAD  r12, r10, r3, r12
        FMAD  r12, r11, r4, r12
        FSLT  r13, r12, r0
        BNZ   r13, skip           ; outside this edge
        LD    r10, [r5+5]
        LD    r11, [r5+6]
        LD    r12, [r5+7]
        FMAD  r12, r10, r3, r12
        FMAD  r12, r11, r4, r12
        FSLT  r13, r12, r0
        BNZ   r13, skip
        LD    r10, [r5+8]
        LD    r11, [r5+9]
        LD    r12, [r5+10]
        FMAD  r12, r10, r3, r12
        FMAD  r12, r11, r4, r12
        FSLT  r13, r12, r0
        BNZ   r13, skip
;@ 6
        LD    r10, [r5+11]        ; inside: 1/z here
        LD    r11, [r5+12]
        LD    r12, [r5+13]
        FMAD  r12, r10, r3, r12
        FMAD  r12, r11, r4, r12
        LD    r14, [r5+1]
        FSLT  r13, r8, r12        ; nearer than the best so far?
        SEL   r7, r13, r14, r7
        SEL   r8, r13, r12, r8
;@ 7
skip:
        ADDI  r5, r5, 16
        ADDI  r6, r6, -1
        BNZ   r6, next_triangle
;@ 8
        LDC   r2, c[image]
        ADD   r2, r2, r1
        ST    r7, [r2+0]
        EXIT
