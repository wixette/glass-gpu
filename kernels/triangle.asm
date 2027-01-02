; Triangle setup: one thread per triangle.
; Drops triangles facing away, computes the flat shade, and prepares the three inside
; tests and the depth as planes a*x + b*y + c, so that a pixel needs only multiply-adds.
; Record (14 words of 16): visible, color, 3 edge planes, the 1/z plane.
.args indices, corners, out, colors, cull, light_x, light_y, light_z
;@ 1
        GET   r1, %index
        LI    r2, 3
        MUL   r3, r1, r2
        LDC   r4, c[indices]
        ADD   r3, r3, r4
        LDC   r5, c[corners]
        LD    r6, [r3+0]          ; addresses of the three transformed corners
        SHL   r6, r6, r2
        ADD   r6, r6, r5
        LD    r7, [r3+1]
        SHL   r7, r7, r2
        ADD   r7, r7, r5
        LD    r8, [r3+2]
        SHL   r8, r8, r2
        ADD   r8, r8, r5
        LI    r2, 4
        SHL   r9, r1, r2
        LDC   r4, c[out]
        ADD   r9, r9, r4          ; our record
;@ 2
; The face normal: (p1 - p0) x (p2 - p0)
        LD    r10, [r6+3]
        LD    r11, [r6+4]
        LD    r12, [r6+5]
        LD    r13, [r7+3]
        LD    r14, [r7+4]
        LD    r15, [r7+5]
        LD    r16, [r8+3]
        LD    r17, [r8+4]
        LD    r18, [r8+5]
        FSUB  r13, r13, r10
        FSUB  r14, r14, r11
        FSUB  r15, r15, r12
        FSUB  r16, r16, r10
        FSUB  r17, r17, r11
        FSUB  r18, r18, r12
        FMUL  r19, r14, r18
        FMUL  r20, r15, r17
        FSUB  r19, r19, r20       ; nx
        FMUL  r20, r15, r16
        FMUL  r21, r13, r18
        FSUB  r20, r20, r21       ; ny
        FMUL  r21, r13, r17
        FMUL  r22, r14, r16
        FSUB  r21, r21, r22       ; nz
;@ 3
; Facing away? The eye is at the origin.
        FMUL  r22, r19, r10
        FMAD  r22, r20, r11, r22
        FMAD  r22, r21, r12, r22
        FSLE  r22, r0, r22        ; 1 if normal . p0 >= 0
        LDC   r23, c[cull]
        AND   r22, r22, r23
        BZ    r22, visible
        ST    r0, [r9+0]
        EXIT
;@ 4
visible:
; Flat shade: 0.2 + 0.8 * max(0, normal . light)
        FMUL  r22, r19, r19
        FMAD  r22, r20, r20, r22
        FMAD  r22, r21, r21, r22
        RSQRT r22, r22            ; 1 / length of the normal
        LDC   r23, c[light_x]
        FMUL  r24, r19, r23
        LDC   r23, c[light_y]
        FMAD  r24, r20, r23, r24
        LDC   r23, c[light_z]
        FMAD  r24, r21, r23, r24
        FMUL  r24, r24, r22
        FMAX  r24, r24, r0
        LI    r22, 0.8
        LI    r23, 0.2
        FMAD  r24, r24, r22, r23
;@ 5
; Shade the face's color (two triangles per face) and pack it into one word
        LDC   r4, c[colors]
        LI    r2, 2
        DIV   r5, r1, r2
        LI    r2, 3
        MUL   r5, r5, r2
        ADD   r4, r4, r5
        LD    r10, [r4+0]
        LD    r11, [r4+1]
        LD    r12, [r4+2]
        FMUL  r10, r10, r24
        FMUL  r11, r11, r24
        FMUL  r12, r12, r24
        LI    r2, 255.0           ; the most that fits
        FMIN  r10, r10, r2
        FMIN  r11, r11, r2
        FMIN  r12, r12, r2
        F2I   r10, r10
        F2I   r11, r11
        F2I   r12, r12
        LI    r2, 8
        SHL   r10, r10, r2
        OR    r10, r10, r11
        SHL   r10, r10, r2
        OR    r10, r10, r12
        LI    r2, 1
        ST    r2, [r9+0]
        ST    r10, [r9+1]
;@ 6
; Screen positions and 1/z of the corners
        LD    r10, [r6+0]         ; x0 y0 1/z0
        LD    r11, [r6+1]
        LD    r12, [r6+2]
        LD    r13, [r7+0]         ; x1 y1 1/z1
        LD    r14, [r7+1]
        LD    r15, [r7+2]
        LD    r16, [r8+0]         ; x2 y2 1/z2
        LD    r17, [r8+1]
        LD    r18, [r8+2]
;@ 7
; 1 / (twice the area), so that the three weights add up to 1 inside
        FSUB  r19, r13, r10
        FSUB  r20, r17, r11
        FMUL  r19, r19, r20
        FSUB  r20, r14, r11
        FSUB  r21, r16, r10
        FMUL  r20, r20, r21
        FSUB  r19, r19, r20
        RCP   r19, r19
; Weight of corner 0: the edge from 1 to 2
        FSUB  r20, r14, r17
        FMUL  r20, r20, r19       ; a = (y1 - y2) / area
        FSUB  r21, r16, r13
        FMUL  r21, r21, r19       ; b = (x2 - x1) / area
        FMUL  r22, r20, r13
        FMAD  r22, r21, r14, r22
        FSUB  r22, r0, r22        ; c
        ST    r20, [r9+2]
        ST    r21, [r9+3]
        ST    r22, [r9+4]
        FMUL  r23, r20, r12       ; start the 1/z plane
        FMUL  r24, r21, r12
        FMUL  r25, r22, r12
; Weight of corner 1: the edge from 2 to 0
        FSUB  r20, r17, r11
        FMUL  r20, r20, r19
        FSUB  r21, r10, r16
        FMUL  r21, r21, r19
        FMUL  r22, r20, r16
        FMAD  r22, r21, r17, r22
        FSUB  r22, r0, r22
        ST    r20, [r9+5]
        ST    r21, [r9+6]
        ST    r22, [r9+7]
        FMAD  r23, r20, r15, r23
        FMAD  r24, r21, r15, r24
        FMAD  r25, r22, r15, r25
; Weight of corner 2: the edge from 0 to 1
        FSUB  r20, r11, r14
        FMUL  r20, r20, r19
        FSUB  r21, r13, r10
        FMUL  r21, r21, r19
        FMUL  r22, r20, r10
        FMAD  r22, r21, r11, r22
        FSUB  r22, r0, r22
        ST    r20, [r9+8]
        ST    r21, [r9+9]
        ST    r22, [r9+10]
        FMAD  r23, r20, r18, r23
        FMAD  r24, r21, r18, r24
        FMAD  r25, r22, r18, r25
;@ 8
        ST    r23, [r9+11]
        ST    r24, [r9+12]
        ST    r25, [r9+13]
        EXIT
