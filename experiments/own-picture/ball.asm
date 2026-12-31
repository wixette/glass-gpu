; Your own picture: one thread per pixel.
.args width, height, image, time
;; Which pixel is mine? Divide my number by the picture’s width:
;; x is what is left over, y is the result.
        GET   r1, %index
        LDC   r2, c[width]
        REM   r3, r1, r2          ; pixel x
        DIV   r4, r1, r2          ; pixel y
        I2F   r3, r3
        I2F   r4, r4
;; Where is the ball now? It goes around the middle.
        LDC   r5, c[time]
        I2F   r5, r5
        LI    r6, 0.1             ; how fast
        FMUL  r5, r5, r6
        COS   r6, r5
        SIN   r7, r5
        LI    r8, 12.0
        LI    r9, 24.0
        FMAD  r6, r6, r8, r9      ; its x
        LI    r8, 7.0
        LI    r9, 15.0
        FMAD  r7, r7, r8, r9      ; its y
;; How far is my pixel from it?
        FSUB  r3, r3, r6
        FSUB  r4, r4, r7
        FMUL  r5, r3, r3
        FMAD  r5, r4, r4, r5      ; the distance, squared
;; Am I inside the ball? If not, I keep the dark background.
        LI    r10, 0x101820
        LI    r6, 36.0
        FSLT  r7, r5, r6
        BZ    r7, write
;; Inside: the closer to the middle, the brighter.
        LI    r8, -5.0
        LI    r9, 250.0
        FMAD  r8, r5, r8, r9
        F2I   r8, r8
        LI    r9, 8
        SHL   r10, r8, r9         ; red
        LI    r9, 1
        SHR   r8, r8, r9
        OR    r10, r10, r8        ; green
        LI    r9, 8
        SHL   r10, r10, r9
;; Write my color into the picture.
write:
        LDC   r2, c[image]
        ADD   r2, r2, r1
        ST    r10, [r2+0]
        EXIT
