; Your own picture: one thread per pixel.
.args width, height, image, time
;; Which pixel is mine? Divide my number by the picture’s width:
;; x is what is left over, y is the result.
        GET   r1, %index
        LDC   r2, c[width]
        REM   r3, r1, r2          ; pixel x
        DIV   r4, r1, r2          ; pixel y
;; How far am I from the middle of the picture?
        LI    r5, -24
        ADD   r5, r3, r5
        LI    r6, -15
        ADD   r6, r4, r6
        I2F   r5, r5
        I2F   r6, r6
        FMUL  r7, r5, r5
        FMAD  r7, r6, r6, r7      ; the distance, squared
        LI    r8, 0.01
        FADD  r7, r7, r8          ; never 0
        RSQRT r8, r7
        FMUL  r7, r7, r8          ; the distance
;; Waves go out from the middle: take the sine of the distance,
;; less the time.
        LDC   r8, c[time]
        I2F   r8, r8
        LI    r9, -0.2            ; how fast
        LI    r10, 0.7            ; how close together
        FMUL  r8, r8, r9
        FMAD  r8, r7, r10, r8
        SIN   r8, r8
;; Make a brightness of it, from 30 to 230.
        LI    r9, 100.0
        LI    r10, 130.0
        FMAD  r8, r8, r9, r10
        F2I   r8, r8
;; Put red, green and blue into one number, and write it into
;; the picture.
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
