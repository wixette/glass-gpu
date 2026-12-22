; Vertex transform: one thread per corner of the cube.
; Turns the corner about Y, then about X, moves it away from the eye, and projects it.
; Writes 6 words (of 8) per corner: screen x, screen y, 1/z, and the turned x, y, z.
.args corners, out, angle_y, angle_x, distance, scale, center_x, center_y
;@ 1
        GET   r1, %index
        LI    r2, 3
        MUL   r2, r1, r2          ; corners are 3 words each
        LDC   r3, c[corners]
        ADD   r2, r2, r3
        LD    r4, [r2+0]          ; x
        LD    r5, [r2+1]          ; y
        LD    r6, [r2+2]          ; z
;@ 2
        LDC   r7, c[angle_y]
        SIN   r8, r7
        COS   r9, r7
        FMUL  r10, r4, r9
        FMAD  r10, r6, r8, r10    ; x' = x cos + z sin
        FMUL  r11, r4, r8
        FMUL  r12, r6, r9
        FSUB  r11, r12, r11       ; z' = z cos - x sin
;@ 3
        LDC   r7, c[angle_x]
        SIN   r8, r7
        COS   r9, r7
        FMUL  r12, r5, r9
        FMUL  r13, r11, r8
        FSUB  r12, r12, r13       ; y' = y cos - z' sin
        FMUL  r13, r5, r8
        FMAD  r13, r11, r9, r13   ; z'' = y sin + z' cos
;@ 4
        LDC   r14, c[distance]
        FADD  r13, r13, r14
        RCP   r15, r13            ; 1/z, larger is nearer
;@ 5
        LDC   r16, c[scale]
        LDC   r17, c[center_x]
        LDC   r21, c[center_y]
        FMUL  r18, r15, r16
        FMAD  r19, r10, r18, r17  ; screen x
        FMUL  r20, r12, r18
        FSUB  r20, r21, r20       ; screen y, downwards
;@ 6
        LI    r2, 3
        SHL   r2, r1, r2          ; output records are 8 words
        LDC   r3, c[out]
        ADD   r2, r2, r3
        ST    r19, [r2+0]
        ST    r20, [r2+1]
        ST    r15, [r2+2]
        ST    r10, [r2+3]
        ST    r12, [r2+4]
        ST    r13, [r2+5]
        EXIT
