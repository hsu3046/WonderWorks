"""Marks on the lane: newer tarmac, yellow lines, cracks, cement dust and stains, as distance fields.

python3 model/ground_map.py <out dir>     writes ground-a.png (patch, yellow, crack) and ground-b.png (cement, stain, white)
Cement up to .8 is dust; above that it is a solid gutter.
"""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from textures import png

N, X0, Y0, SPAN = 2048, -28., -18., 36.      # shared with src/surface.ts
RANGE = .08                                 # metres between a mark's edge and full black or white
XX, YY = np.meshgrid(X0+(np.arange(N)+.5)/N*SPAN, Y0+(np.arange(N)+.5)/N*SPAN)


def window(points, pad):
    """Index box around some points; every mark only touches its neighbourhood."""
    p = np.asarray(points, float)
    i0, j0 = np.floor((p.min(0)-pad-[X0, Y0])/SPAN*N).astype(int)
    i1, j1 = np.ceil((p.max(0)+pad-[X0, Y0])/SPAN*N).astype(int)
    return slice(max(j0, 0), min(j1, N)), slice(max(i0, 0), min(i1, N))


def line_distance(p, box):
    x, y = XX[box], YY[box]
    d = np.full(x.shape, 9.)
    for a, b in zip(p[:-1], p[1:]):
        e = b-a
        t = np.clip(((x-a[0])*e[0]+(y-a[1])*e[1])/max(e@e, 1e-9), 0, 1)
        d = np.minimum(d, np.hypot(x-a[0]-t*e[0], y-a[1]-t*e[1]))
    return d


def inside(p, box):
    x, y = XX[box], YY[box]
    c = np.zeros(x.shape, bool)
    for a, b in zip(p, np.roll(p, -1, 0)):
        c ^= ((a[1] > y) != (b[1] > y)) & (x < (b[0]-a[0])*(y-a[1])/(b[1]-a[1]+1e-12)+a[0])
    return c


def add(field, value, box):
    field[box] = np.maximum(field[box], np.clip(value, 0, 1))


def stripe(field, points, width):
    """A painted line with square ends."""
    p = np.asarray(points, float)
    box = window(p, .4)
    d = width/2-line_distance(p, box)
    for a, b in ((p[0], p[1]), (p[-1], p[-2])):
        e = (b-a)/np.linalg.norm(b-a)
        d = np.minimum(d, (XX[box]-a[0])*e[0]+(YY[box]-a[1])*e[1]+.5*(np.hypot(XX[box]-a[0], YY[box]-a[1]) > width*1.2)*9)
    add(field, .5+d/(2*RANGE), box)


def area(field, points):
    p = np.asarray(points, float)
    box = window(p, .4)
    d = line_distance(np.r_[p, p[:1]], box)
    add(field, .5+np.where(inside(p, box), d, -d)/(2*RANGE), box)


def crack(field, points, seed, rough=.10, width=1., depth=5):
    """Fractal midpoint displacement turns a traced line into a crack."""
    r = np.random.default_rng(seed)
    p = np.asarray(points, float)
    for k in range(depth):
        e = np.diff(p, axis=0)
        L = np.linalg.norm(e, axis=1, keepdims=True)
        m = (p[:-1]+p[1:])/2+np.stack([-e[:, 1], e[:, 0]], 1)*r.normal(0, rough, (len(e), 1))
        if L.max() < .05:
            break
        q = np.empty((len(p)+len(m), 2))
        q[::2], q[1::2] = p, m
        p = q
    box = window(p, .3)
    add(field, width*(1-line_distance(p, box)/RANGE), box)
    return p


def grain(seed, lo, hi):
    """Noise with features between lo and hi metres, spread evenly around zero."""
    k = np.fft.fftfreq(N, SPAN/N)
    w = np.hypot(k[:, None], k[None, :N//2+1])
    band = np.exp(-(w*lo)**2)*(1-np.exp(-(w*hi)**2))/np.maximum(w, 1/SPAN)**.9
    v = np.fft.irfft2(np.fft.rfft2(np.random.default_rng(seed).normal(size=(N, N)))*band, s=(N, N))
    return (v/v.std()).astype('f4')


def blot(field, x, y, rx, ry, angle, amount):
    box = window([(x-max(rx, ry)*2.6, y-max(rx, ry)*2.6), (x+max(rx, ry)*2.6, y+max(rx, ry)*2.6)], 0)
    u, v = XX[box]-x, YY[box]-y
    c, s = np.cos(angle), np.sin(angle)
    d = ((u*c+v*s)/rx)**2+((-u*s+v*c)/ry)**2
    field[box] = 1-(1-field[box])*(1-amount*np.exp(-d))


# Traced on the ground plane from rectified photographs. P() takes pixels of a 1.2 cm grid whose origin is (−15, 9).
P = lambda *q: [(-15+x*.012, 9-y*.012) for x, y in q]

YELLOW = [
    P((351, 812), (357, 1003)), P((356, 1047), (357, 1062)), [(-10.86, -6.24), (-10.54, -8.61)], [(-10.43, -10.44), (-10.06, -12.04)],
    P((622, 694), (618, 738)), P((612, 815), (613, 963)), [(-7.80, -5.41), (-7.95, -7.81)], [(-7.95, -10.0), (-7.73, -13.9)],
    P((237, 301), (302, 303), (410, 317), (520, 329), (606, 331), (640, 316), (650, 294), (645, 268)),
    [(-15.78, 2.99), (-15.0, 2.90), (-13.66, 2.78), (-13.2, 1.92)],
    [(-4.74, 7.89), (-4.60, 6.6), (-4.37, 5.58), (-4.16, 4.85)],
    [(-23.19, 6.83), (-22.53, 6.41), (-20.20, 6.13)], [(-17.28, 5.70), (-16.95, 5.70)], [(-16.37, 5.63), (-15.08, 5.50)],
    [(-22.39, 2.70), (-19.11, 3.01)], [(-26.02, 3.42), (-25.56, 4.35), (-25.48, 4.95), (-25.66, 5.92)],
]
PATCH = [
    P((655, 225), (720, 222), (721, 300), (770, 300), (800, 325), (835, 360), (880, 395), (925, 430), (960, 462), (990, 495), (1050, 500), (1160, 498), (1200, 520), (1200, 598), (1120, 600),
      (1060, 565), (990, 550), (985, 520), (905, 512), (880, 500), (850, 470), (815, 435), (780, 395), (750, 375), (735, 352), (663, 350)),
    P((349, 1003), (386, 990), (386, 1050), (349, 1047)),
    [(-11.10, -3.9), (-10.36, -3.9), (-10.42, -5.4), (-10.62, -6.9), (-10.86, -6.9), (-11.05, -5.2)],
]
CRACKS = [
    (P((285, 505), (310, 530), (388, 548), (498, 598)), 1.), (P((148, 630), (200, 655), (250, 685), (262, 740), (330, 800)), 1.), (P((342, 545), (346, 640), (337, 720), (335, 805)), .9),
    (P((250, 690), (262, 640), (280, 590), (292, 545), (289, 508)), .8), (P((150, 540), (215, 520), (289, 508)), .7), (P((388, 548), (470, 520), (560, 505), (690, 540)), .55),
    (P((575, 780), (560, 700), (540, 640), (498, 598)), .7), (P((560, 700), (480, 730), (400, 770), (375, 830), (392, 960)), .65), (P((480, 730), (500, 830), (480, 1000), (500, 1083)), .5),
    (P((960, 515), (975, 560), (992, 605)), 1.), (P((735, 180), (790, 210), (850, 300), (905, 380)), .6), (P((770, 300), (800, 240), (790, 210)), .5),
    ([(-9.4, -4.2), (-9.1, -6.5), (-9.5, -8.9), (-9.2, -11.9)], .6), ([(-10.2, -11.95), (-9.2, -12.02), (-7.6, -11.9)], 1.), ([(-9.1, -6.5), (-8.3, -6.9), (-7.9, -7.8)], .5),
    ([(-15.5, 4.7), (-18.1, 4.2), (-20.4, 4.6), (-24.0, 4.3), (-26.5, 4.9)], .55), ([(-18.1, 4.2), (-18.6, 3.3), (-19.9, 3.1)], .6), ([(-20.4, 4.6), (-20.9, 5.6)], .5),
    ([(-12.9, 5.0), (-14.1, 4.4), (-15.5, 4.7)], .45), ([(-6.2, 8.2), (-5.7, 10.5), (-5.9, 13.2), (-5.4, 16.)], .6), ([(-5.7, 10.5), (-4.6, 10.9)], .5),
    ([(-3.2, 2.2), (-1.2, 1.7), (1.4, 1.9), (4.5, 1.5)], .6),
]
GUTTERS = [[(-22.2, 6.65), (-18.0, 6.18), (-14.72, 5.82)], [(-11.45, 5.61), (-7.5, 5.57)], [(-6.93, 6.05), (-6.75, 9.45)]]
WHITE = [P((783, 76), (789, 76)), P((786, 76), (786, 94)), P((782, 110), (795, 110)), P((788, 98), (788, 112)), P((755, 141), (770, 141)), P((763, 130), (763, 141))]


def main(out):
    patch, yellow, cracks, cement, stain, white = (np.zeros((N, N), 'f4') for _ in range(6))
    for q in YELLOW:
        stripe(yellow, q, .155)
    for q in PATCH:
        area(patch, q)
    for q in WHITE:
        stripe(white, q, .035)
    r = np.random.default_rng(7)
    for k, (q, w) in enumerate(CRACKS):
        p = crack(cracks, q, 40+k, width=w)
        # Side cracks give up after a hand's width or two.
        for _ in range(int(len(p)/11)):
            i = r.integers(1, len(p)-1)
            a = r.uniform(0, 2*np.pi)
            L = r.uniform(.12, .55)
            crack(cracks, [p[i], p[i]+L*np.array([np.cos(a), np.sin(a)])], int(r.integers(1 << 30)), .14, w*.62)
    # Pale cement dust under the shop's porch, along the foot of its wall and around the grate.
    for x, y, rx, ry, a, k in ((-4.55, 2.35, 1.25, .62, -.35, .95), (-3.35, 1.95, .95, .50, -.1, .95), (-5.5, 2.8, .75, .42, -.6, .55), (-2.3, 1.9, .9, .4, 0, .75), (-3.6, 1.15, 1.2, .35, -.1, .8),
                               (-7.15, .95, .16, .7, .05, .9), (-7.2, -.4, .30, .75, .02, .85), (-7.75, .15, .30, .42, .2, .75), (-7.35, -2.0, .22, 1.3, 0, .55), (-7.6, -4.2, .22, 1.2, 0, .55),
                               (-7.7, -7.0, .25, 1.6, 0, .5), (-11.6, 5.55, 1.4, .12, 0, .45), (-14.6, 5.45, .8, .12, 0, .4), (-25.6, 6.6, .9, .35, -.2, .5), (-9.0, -13.4, 1.6, 1.5, 0, .75), (-5.3, 8.7, .45, .9, 0, .25)):
        blot(cement, x, y, rx, ry, a, k)
    # A strip of raw cement runs along the foot of the shop's wall.
    strip = np.zeros_like(cement)
    stripe(strip, [(-7.13, 1.35), (-7.22, -.6), (-7.42, -2.6), (-7.62, -4.6)], .50)
    cement[:] = np.maximum(cement, np.clip((strip-.3)*1.6, 0, 1)*.70)
    # Trodden dust breaks up into crusts, scrapes and splashes.
    n = .8*grain(21, .09, .9)+.2*grain(22, .02, .10)
    cement[:] = np.where(cement > .04, np.clip((cement-.36+.17*n)*1.05+.14, 0, .80)*np.clip(cement*3, 0, 1), 0)
    # Concrete gutters at the foot of the tiled walls, cast in bays about a metre long.
    gutter = np.zeros_like(cement)
    for path in GUTTERS:
        stripe(gutter, path, .37)
        p = np.asarray(path, float)
        for a, b in zip(p, p[1:]):
            e = (b-a)/np.linalg.norm(b-a)
            # The joint against the tarmac opens and fills with dirt.
            for side in (-.185, .185):
                crack(cracks, [a+side*np.array([-e[1], e[0]]), b+side*np.array([-e[1], e[0]])], int(a[0]*-100), .012, .92, 6)
            for t in np.arange(.55, np.linalg.norm(b-a), 1.12):
                m = a+e*t
                crack(cracks, [m+.17*np.array([-e[1], e[0]]), m-.17*np.array([-e[1], e[0]])], int(t*1000), .02, .95)
    # Mortar beds the sill of the stone gate.
    area(gutter, [(-14.351, 6.040), (-11.757, 5.868), (-11.737, 6.167), (-14.331, 6.339)])
    cement[:] = np.where(gutter > .5, 1, np.minimum(cement, .8))
    # Damp dirt gathers along walls and kerbs; oil sits where cars stand.
    for path, w, k in ((P((640, 660), (640, 1083)), .16, .8), ([(-7.32, -4.), (-7.75, -10.), (-7.5, -14.)], .18, .75), (P((135, 625), (225, 770), (330, 830), (336, 1083)), .15, .85),
                       ([(-11.2, -4.), (-10.9, -7.), (-10.3, -12.)], .16, .8), ([(-13.1, 2.05), (-13.75, 2.72), (-17.3, 2.95), (-24.6, 2.2)], .16, .7), ([(-26.5, 6.95), (-20., 5.95), (-14.6, 5.62), (-9.6, 5.35), (-7.3, 5.9), (-7.0, 9.), (-6.6, 16.)], .27, .80),
                       ([(-5.5, 15.05), (-4.1, 10.15), (-4.5, 6.98), (-3.93, 5.61), (-3.6, 4.01), (-3.12, 3.02), (-1.1, 3.05), (5., 3.0)], .11, .85)):
        p = np.asarray(path, float)
        box = window(p, w*3.2)
        stain[box] = np.maximum(stain[box], k*np.exp(-(line_distance(p, box)/w)**2))
    for x, y, rx, ry, a, k in ((-9.6, -1.6, .35, .5, .3, .35), (-8.9, 1.5, .5, .3, .8, .3), (-11.8, 3.7, .7, .35, .1, .30), (-17.6, 4.5, .8, .4, .1, .35), (-22.6, 4.6, .9, .5, .2, .3), (-5.9, 6.9, .4, .6, 0, .3), (-9.4, -7.4, .4, .9, 0, .4)):
        blot(stain, x, y, rx, ry, a, k)
    # Years of water and tyres leave the whole lane uneven.
    stain[:] = np.clip(stain+.20*np.clip(grain(23, .25, 3.)*.6+.1, 0, 1.6)+.10*np.clip(grain(24, .04, .5), 0, 2), 0, 1)
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    png(out/'ground-a.png', np.stack([patch, yellow, cracks], -1)*255)
    png(out/'ground-b.png', np.stack([cement, stain, white], -1)*255)


if __name__ == '__main__':
    main(sys.argv[1])
