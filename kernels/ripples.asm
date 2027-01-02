; Ripples that go out from the middle: one thread per pixel.
.args width, height, image, time
;@ 1
        GET   r1, %index
        LDC   r2, c[width]
        REM   r3, r1, r2          ; pixel x
        DIV   r4, r1, r2          ; pixel y
;@ 2
        ADDI  r5, r3, -24
        ADDI  r6, r4, -15
        I2F   r5, r5
        I2F   r6, r6
        FMUL  r7, r5, r5
        FMAD  r7, r6, r6, r7      ; the distance, squared
        LI    r8, 0.0078125
        FADD  r7, r7, r8          ; never 0
        RSQRT r8, r7
        FMUL  r7, r7, r8          ; the distance
;@ 3
        LDC   r8, c[time]
        I2F   r8, r8
        LI    r9, -0.25           ; how fast
        LI    r10, 0.75           ; how close together
        FMUL  r8, r8, r9
        FMAD  r8, r7, r10, r8
        SIN   r8, r8
;@ 4
        LI    r9, 100.0
        LI    r10, 130.0
        FMAD  r8, r8, r9, r10
        LI    r9, 255.0           ; no less than 0, and the most that fits
        FMAX  r8, r8, r0
        FMIN  r8, r8, r9
        F2I   r8, r8
;@ 5
        LI    r9, 8
        LI    r11, 40             ; red
        SHL   r10, r11, r9
        OR    r10, r10, r8        ; green
        SHL   r10, r10, r9
        LI    r11, 200            ; blue
        OR    r10, r10, r11
        LDC   r2, c[image]
        ADD   r2, r2, r1
        ST    r10, [r2+0]
        EXIT
