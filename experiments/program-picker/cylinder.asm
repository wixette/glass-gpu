; A cylinder that turns over: one thread per pixel, and a ray for each.
.args width, height, image, time
;; Which pixel is mine? Count from the middle of the picture.
        GET   r1, %index
        LDC   r2, c[width]
        REM   r3, r1, r2
        DIV   r4, r1, r2
        I2F   r3, r3
        I2F   r4, r4
        LI    r2, -23.5
        FADD  r3, r3, r2          ; x
        LI    r2, -14.5
        FADD  r4, r4, r2          ; y
;; Where does the cylinder's axis point now?
        LDC   r5, c[time]
        I2F   r5, r5
        LI    r6, 0.0625          ; how fast
        FMUL  r5, r5, r6
        COS   r6, r5              ; across the picture
        SIN   r7, r5              ; away from me
        LI    r8, 0.625
        LI    r9, 0.78125
        FMUL  r8, r3, r8
        FMAD  r8, r4, r9, r8
        FMUL  r8, r8, r6          ; my place along the axis
;; My ray goes straight into the picture. Does it meet the cylinder?
        FMUL  r10, r3, r3
        FMAD  r10, r4, r4, r10    ; x² + y²
        LI    r11, 64.0           ; the radius, squared
        FSUB  r12, r10, r11
        LI    r13, -1.0
        FMUL  r14, r8, r8
        FMAD  r12, r14, r13, r12
        LI    r15, 1.0
        FMUL  r16, r7, r7
        FMAD  r16, r16, r13, r15
        FMUL  r17, r8, r7
        FMUL  r18, r17, r17
        FMUL  r19, r16, r12
        FSUB  r18, r18, r19
        LI    r20, 0x1820         ; the background
        FSLT  r19, r18, r0
        BNZ   r19, write          ; it misses
;; How far does it go, and where along the axis does it arrive?
        RSQRT r19, r18
        FMUL  r19, r19, r18
        FSUB  r17, r17, r19
        RCP   r16, r16
        FMUL  r17, r17, r16       ; z
        FMAD  r18, r17, r7, r8    ; along the axis
        FMUL  r19, r18, r18
        LI    r21, 121.0          ; half the length, squared
        FSLT  r19, r19, r21
        BZ    r19, end
;; The round side: brightest where it faces me.
        FMUL  r18, r18, r7
        FSUB  r18, r18, r17
        LI    r19, 30.0
        FMUL  r18, r18, r19
        F2I   r18, r18
        LI    r19, 0x0101         ; green and blue
        MUL   r20, r18, r19
        BRA   write
;; Past the end: is it on the flat end, or beside it?
end:
        LI    r19, 11.0
        LI    r21, -11.0
        FSLT  r18, r0, r18
        SEL   r19, r18, r19, r21
        FSUB  r19, r19, r8
        RCP   r21, r7
        FMUL  r17, r19, r21       ; z
        FMAD  r18, r17, r17, r10
        LI    r19, 185.0          ; radius² + half the length²
        FSLT  r18, r18, r19
        BZ    r18, write
        LI    r18, 240.0
        FMUL  r18, r18, r7
        F2I   r18, r18
        SLT   r21, r18, r0
        SUB   r19, r0, r18
        SEL   r18, r21, r19, r18  ; how much it faces me
        LI    r19, 0x0100
        MUL   r20, r18, r19
        LI    r19, 0x10000
        MUL   r18, r18, r19
        ADD   r20, r20, r18       ; red and green
;; Write the color.
write:
        LDC   r2, c[image]
        ADD   r2, r2, r1
        ST    r20, [r2+0]
        EXIT
