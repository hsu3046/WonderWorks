# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
"""Draws what the things behind the gate are made of: grey pictures that repeat without a seam, one above the other in one tall picture.

    blender -b --factory-startup --python tools/surfaces.py -- out.pgm

Middle grey leaves a colour as it is, darker and lighter change it. The order is the one of SURFACES in backstage.py.
"""
import sys
import numpy as np

N = 512
rng = np.random.default_rng(5)
v, u = np.meshgrid(np.arange(N) / N, np.arange(N) / N, indexing='ij')   # v runs up in the room
TAU = np.pi * 2
fx, fy = np.meshgrid(np.fft.fftfreq(N) * N, np.fft.fftfreq(N) * N)


def cloud(across, up, seed, slope=0.):
    """Soft noise without a seam: about `across` lumps from side to side and `up` from bottom to top."""
    r = np.random.default_rng(seed); wave = np.fft.fft2(r.normal(size=(N, N))) * np.exp(-((fx / across) ** 2 + (fy / up) ** 2) / 2)
    if slope: wave = wave / (1 + np.hypot(fx / across, fy / up) * 4) ** slope
    a = np.fft.ifft2(wave).real; return a / a.std()


def step(x, a, b):
    x = np.clip((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x)


def spots(many, seed, low, high):
    """How far every point is from the nearest of some spots, in parts of that spot's size."""
    r = np.random.default_rng(seed); best = np.full((N, N), 9.)
    for x, y, size, turn in zip(r.random(many), r.random(many), r.uniform(low, high, many), r.uniform(.6, 1.7, many)):
        dx, dy = (u - x + .5) % 1 - .5, (v - y + .5) % 1 - .5; best = np.minimum(best, np.hypot(dx * turn, dy / turn) / size)
    return best


def scratches(many, seed, long=.12, wide=.0012):
    r = np.random.default_rng(seed); g = np.zeros((N, N))
    for x, y, a, l, k in zip(r.random(many), r.random(many), r.random(many) * np.pi, r.uniform(.2, 1, many) * long, r.uniform(.3, 1, many)):
        dx, dy = (u - x + .5) % 1 - .5, (v - y + .5) % 1 - .5; along, off = dx * np.cos(a) + dy * np.sin(a), -dx * np.sin(a) + dy * np.cos(a) + 1.5 * (dx * np.cos(a) + dy * np.sin(a)) ** 2
        g = np.maximum(g, k * np.exp(-(off / wide) ** 2) * step(l - abs(along), 0, l * .4))
    return g


def wood(turns, rough, seed, knots, size):
    """The growth rings of a trunk that has been cut open; `u` runs along the grain here."""
    deep = cloud(1.6, 5, seed) * .5 + cloud(4, 14, seed + 1) * .12; k = spots(knots, seed + 2, size * .7, size) if knots else np.full((N, N), 9.)
    deep = deep + 1.1 * np.exp(-(k * .55) ** 2); ring = np.sin(TAU * turns * deep)
    g = .53 + .06 * ring * (.6 + .4 * cloud(3, 6, seed + 3).clip(-1, 1)) - .05 * step(ring, .75, 1) + rough * cloud(9, 170, seed + 4) + .02 * cloud(2, 3, seed + 5)
    return g - .27 * np.exp(-(k * 1.5) ** 4) - .1 * np.exp(-((k - .95) / .22) ** 2)


def threads(n, m, a, b):
    """Cloth: `a` threads across and `b` up, each going over `n` and under `m`, a step further in every row."""
    x, y = u * a, v * b; i, j = np.floor(x).astype(int), np.floor(y).astype(int); over = (i + j) % (n + m) < n
    round_ = np.where(over, np.cos((x % 1 - .5) * np.pi), np.cos((y % 1 - .5) * np.pi)); return over, round_


def pictures():
    yield .5 + .012 * cloud(6, 6, 1) + .01 * cloud(60, 60, 2) - .05 * scratches(14, 3)                                             # plain
    yield wood(5, .02, 10, 5, .028).T + .008 * cloud(200, 200, 14)                                                                 # ply, its grain upright
    yield wood(2.2, .035, 20, 4, .045)                                                                                             # lumber
    yield .5 + .022 * cloud(3, 3, 30) + .028 * cloud(110, 80, 31) + .012 * cloud(3, 40, 32) - .16 * scratches(26, 33, .07, .0016) - .1 * np.exp(-(spots(9, 34, .01, .03) * 1.4) ** 4) + .09 * np.exp(-(spots(5, 35, .02, .05)) ** 6)   # wall
    yield .5 + .05 * cloud(150, 26, 40) + .03 * cloud(8, 4, 41)                                                                    # velvet
    over, r = threads(2, 2, 64, 64); yield .36 + .17 * r + .06 * over + .05 * cloud(40, 40, 50) + .1 * (cloud(60, 60, 51) > 2.3) - .08 * (cloud(60, 60, 52) > 2.3)   # tweed
    x, y = u * 14 % 1, v * 20; lean = np.where(x < .5, x * 2, 2 - x * 2); yield .28 + .34 * np.abs(np.sin(np.pi * (y - lean * .9))) ** .6 * (1 - .75 * np.abs(np.abs(x * 2 % 1 - .5) * 2) ** 5) + .03 * cloud(50, 50, 60)    # knit
    over, r = threads(2, 2, 64, 64); a, b = u * 2 % 1, v * 2 % 1; band = lambda q: ((q < .42) & (np.floor(q * 64) % 4 < 2)) | ((q > .66) & (q < .70)) | ((q > .76) & (q < .80)); dark = np.where(over, band(a), band(b)); yield .5 + .1 * r - .33 * dark + .02 * cloud(40, 40, 70)   # check
    a, b = cloud(46, 46, 80), cloud(46, 46, 81); yield .53 - .15 * np.exp(-(np.minimum(np.abs(a), np.abs(b)) / .22) ** 2) + .03 * cloud(5, 5, 82) + .02 * cloud(120, 120, 83)                       # leather
    yield .5 + .035 * cloud(3, 5, 90) + .012 * cloud(180, 14, 91)                                                                  # satin
    over, r = threads(1, 1, 64, 64); yield .37 + .17 * r + .035 * cloud(60, 60, 100) + .03 * cloud(200, 6, 101) + .03 * cloud(6, 200, 102)     # canvas
    yield .47 + .05 * cloud(170, 170, 110) + .02 * cloud(5, 5, 111) + .3 * scratches(22, 112, .1, .0013) + .18 * np.exp(-(spots(7, 113, .004, .01)) ** 4)       # case
    x, y = np.floor(u * 32).astype(int), np.floor(v * 32).astype(int); over = (x + y) % 4 < 2; dark = np.where(over, x % 8 < 4, y % 8 < 4); r = threads(2, 2, 32, 32)[1]; yield .55 + .08 * r - .4 * dark + .02 * cloud(40, 40, 120)     # tooth
    yield .5 + .035 * cloud(3, 3, 130) + .03 * cloud(190, 190, 131) + .1 * (cloud(150, 150, 132) > 2.6) + .16 * scratches(60, 133, .1, .0011) - .14 * scratches(34, 134, .16, .0018) - .12 * np.exp(-(spots(8, 135, .012, .03)) ** 4) - .2 * np.exp(-((u - .5) / .0016) ** 2)       # floor


rows = [np.clip(g, 0, 1)[::-1] for g in pictures()]
picture = (np.concatenate(rows) * 255 + .5).astype(np.uint8)
with open(sys.argv[sys.argv.index('--') + 1], 'wb') as f: f.write(b'P5\n%d %d\n255\n' % (N, len(picture)) + picture.tobytes())
print('surfaces', len(rows), [round(float(g.mean()), 3) for g in rows])
