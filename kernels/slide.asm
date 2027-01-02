; Your own picture: one thread per pixel.
.args width, height, image, time
;@ 1
        GET   r1, %index
        LDC   r2, c[width]
        REM   r3, r1, r2          ; pixel x
        DIV   r4, r1, r2          ; pixel y
;@ 2
        LDC   r5, c[time]
        LI    r6, 5
        MUL   r7, r3, r6
        ADD   r7, r7, r5
        LI    r6, 255
        AND   r7, r7, r6          ; start over after 255
;@ 3
        LI    r6, 8
        MUL   r8, r4, r6
        LI    r9, 96
;@ 4
        SHL   r7, r7, r6
        OR    r7, r7, r8
        SHL   r7, r7, r6
        OR    r7, r7, r9
        LDC   r2, c[image]
        ADD   r2, r2, r1
        ST    r7, [r2+0]
        EXIT
