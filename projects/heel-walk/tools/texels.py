# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
# For the tools that repair a baked picture: where on the body each of its texels lies.
import numpy as np

def texels(body, S):
    """Place, direction and triangle of each texel of a picture S wide, whether anything lies there, and the points of the body. Row 0 is the bottom, as uv is."""
    me = body.data; me.calc_loop_triangles()
    co = np.array([body.matrix_world @ v.co for v in me.vertices]); uv = np.empty(len(me.loops) * 2, np.float32)
    me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2) * S - .5
    P, N, inside, OF = np.zeros((S, S, 3)), np.zeros((S, S, 3)), np.zeros((S, S), bool), np.full((S, S), -1)
    for number, t in enumerate(me.loop_triangles):
        a, b, c = uv[list(t.loops)]; q = co[list(t.vertices)]
        x0, y0 = np.floor(np.minimum(np.minimum(a, b), c)).astype(int); x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int)
        d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-9: continue
        X, Y = np.meshgrid(np.arange(max(0, x0), min(S, x1 + 1)), np.arange(max(0, y0), min(S, y1 + 1)))
        v = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / d; w = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / d
        k = (v > -.02) & (w > -.02) & (v + w < 1.02)
        X, Y, v, w = X[k], Y[k], v[k, None], w[k, None]
        P[Y, X] = q[0] * (1 - v - w) + q[1] * v + q[2] * w
        N[Y, X] = t.normal; inside[Y, X] = True; OF[Y, X] = number
    print('texels on the body', inside.sum()); return P, N, inside, OF, co

def around(f, reach):
    """The sum over the texels around each one."""
    total = np.zeros(f.shape)
    for a in range(-reach, reach + 1):
        for b in range(-reach, reach + 1): total += np.roll(f, (a, b), (0, 1))
    return total

def bleed(C, inside, rounds=10):
    """Colours run on past the edges of the charts."""
    C, filled = C.copy(), inside.copy()
    for _ in range(rounds):
        total, count = np.zeros_like(C), np.zeros(inside.shape)
        for ax, d in ((0, 1), (0, -1), (1, 1), (1, -1)):
            f = np.roll(filled, d, ax); total += np.roll(C, d, ax) * f[..., None]; count += f
        grow = ~filled & (count > 0); C[grow] = total[grow] / count[grow][:, None]; filled |= grow
    return C
