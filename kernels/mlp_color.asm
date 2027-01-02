; Coloring the network's map: one thread per pixel. This is no part of the network. It
; makes its answers visible: the hue says which kind of point the network sees there, the
; brightness how strongly it leans that way.
.args map, image, hues, gain
;@ 1
        GET   r1, %index
        LDC   r2, c[map]
        ADD   r2, r2, r1
        LD    r3, [r2+0]          ; the answer: above 0 for the second kind
;@ 2
        FSLT  r4, r0, r3          ; 1 for the second kind, 0 for the first
;@ 3
        FSUB  r5, r0, r3
        FMAX  r5, r5, r3          ; how far from 0
        LDC   r6, c[gain]
        FMUL  r5, r5, r6
        LI    r6, 1.0
        FMIN  r5, r5, r6          ; at most 1
;@ 4
        LI    r6, 0.8
        LI    r7, 0.2
        FMAD  r5, r5, r6, r7      ; the shade, as on the cube: never quite dark
;@ 5
        LI    r6, 3
        MUL   r6, r4, r6
        LDC   r2, c[hues]
        ADD   r2, r2, r6          ; the kind's red, green and blue
        LD    r7, [r2+0]
        LD    r8, [r2+1]
        LD    r9, [r2+2]
;@ 6
        FMUL  r7, r7, r5
        FMUL  r8, r8, r5
        FMUL  r9, r9, r5
        LI    r6, 255.0           ; the most that fits
        FMIN  r7, r7, r6
        FMIN  r8, r8, r6
        FMIN  r9, r9, r6
        F2I   r7, r7
        F2I   r8, r8
        F2I   r9, r9
;@ 7
        LI    r6, 8
        SHL   r7, r7, r6          ; pack them as 0xRRGGBB
        OR    r7, r7, r8
        SHL   r7, r7, r6
        OR    r7, r7, r9
;@ 8
        LDC   r2, c[image]
        ADD   r2, r2, r1
        ST    r7, [r2+0]
        EXIT
