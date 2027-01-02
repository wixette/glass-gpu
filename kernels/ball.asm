; A ball that goes around: one thread per pixel.
.args width, height, image, time
;@ 1
        GET   r1, %index
        LDC   r2, c[width]
        REM   r3, r1, r2          ; pixel x
        DIV   r4, r1, r2          ; pixel y
        I2F   r3, r3
        I2F   r4, r4
;@ 2
        LDC   r5, c[time]
        I2F   r5, r5
        LI    r6, 0.125           ; how fast
        FMUL  r5, r5, r6
        COS   r6, r5
        SIN   r7, r5
        LI    r8, 12.0
        LI    r9, 24.0
        FMAD  r6, r6, r8, r9      ; its x
        LI    r8, 7.0
        LI    r9, 15.0
        FMAD  r7, r7, r8, r9      ; its y
;@ 3
        FSUB  r3, r3, r6
        FSUB  r4, r4, r7
        FMUL  r5, r3, r3
        FMAD  r5, r4, r4, r5      ; the distance, squared
;@ 4
        LI    r10, 0x1820
        LI    r6, 36.0
        FSLT  r7, r5, r6
        BZ    r7, write
;@ 5
        LI    r8, -5.0
        LI    r9, 250.0
        FMAD  r8, r5, r8, r9
        LI    r9, 255.0           ; no less than 0, and the most that fits
        FMAX  r8, r8, r0
        FMIN  r8, r8, r9
        F2I   r8, r8
        LI    r9, 8
        SHL   r10, r8, r9         ; red
        LI    r9, 1
        SHR   r8, r8, r9
        OR    r10, r10, r8        ; green
        LI    r9, 8
        SHL   r10, r10, r9
;@ 6
write:
        LDC   r2, c[image]
        ADD   r2, r2, r1
        ST    r10, [r2+0]
        EXIT
