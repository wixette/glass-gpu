; A cylinder that turns over: one thread per pixel, and a ray for each.
.args width, height, image, time
;@ 1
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
;@ 2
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
;@ 3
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
;@ 4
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
;@ 5
        FMUL  r18, r18, r7
        FSUB  r18, r18, r17
        LI    r19, 30.0
        FMUL  r18, r18, r19
        LI    r20, 0.0            ; red, from 0.0 to 1.0
        LI    r21, 1.0            ; green
        LI    r22, 1.0            ; blue
        BRA   paint
;@ 6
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
        FSUB  r19, r0, r18
        FMAX  r18, r18, r19       ; how much it faces me
        LI    r20, 1.0            ; red, from 0.0 to 1.0
        LI    r21, 1.0            ; green
        LI    r22, 0.0            ; blue
;@ 7
paint:
        FMUL  r20, r20, r18
        FMUL  r21, r21, r18
        FMUL  r22, r22, r18
        LI    r19, 255.0          ; the most that fits
        FMIN  r20, r20, r19
        FMIN  r21, r21, r19
        FMIN  r22, r22, r19
        F2I   r20, r20
        F2I   r21, r21
        F2I   r22, r22
        LI    r19, 8
        SHL   r20, r20, r19       ; pack them as 0xRRGGBB
        OR    r20, r20, r21
        SHL   r20, r20, r19
        OR    r20, r20, r22
;@ 8
write:
        LDC   r2, c[image]
        ADD   r2, r2, r1
        ST    r20, [r2+0]
        EXIT
