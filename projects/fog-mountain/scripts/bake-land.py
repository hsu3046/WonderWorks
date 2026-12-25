# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
# Shape a glen by hand, cut gullies down its slopes, and write the heights that the work reads.
# blender -b --python scripts/bake-land.py -- <output folder>
import sys
import numpy as np

CELLS, CELL, WEST, NORTH = 1024, 2.0, -1024.0, -1600.0
out = sys.argv[-1]


def ease(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def noise(x, z, seed):
    """Smooth gradient noise, about -.7 to .7."""
    table = np.random.default_rng(seed).uniform(0, 2 * np.pi, (256, 256)).astype(np.float32)
    i, j = np.floor(x).astype(int), np.floor(z).astype(int)
    u, v = (x - i).astype(np.float32), (z - j).astype(np.float32)
    def corner(a, b):
        t = table[(i + a) & 255, (j + b) & 255]
        return np.cos(t) * (u - a) + np.sin(t) * (v - b)
    fade = lambda t: t * t * t * (t * (t * 6 - 15) + 10)
    p, q = fade(u), fade(v)
    return (corner(0, 0) * (1 - p) + corner(1, 0) * p) * (1 - q) + (corner(0, 1) * (1 - p) + corner(1, 1) * p) * q


def rough(x, z, seed, octaves, ridged=False):
    total, size = 0, 1.0
    for k in range(octaves):
        n = noise(x * 2 ** k + 17.3 * k, z * 2 ** k - 9.1 * k, seed + k)
        total = total + size * ((.34 - np.abs(n)) * 1.6 if ridged else n)
        size *= .5
    return total


def shape(cells):
    step = CELLS * CELL / cells
    x, z = np.meshgrid(WEST + (np.arange(cells) + .5) * step, NORTH + (np.arange(cells) + .5) * step)
    x, z = x.astype(np.float32), z.astype(np.float32)
    # Bend the coordinates a little, or every slope would follow a ruler.
    wx = x + 60 * noise(x / 330, z / 330, 1) + 16 * noise(x / 90, z / 90, 2)
    wz = z + 60 * noise(x / 330 + 40, z / 330, 3) + 16 * noise(x / 90 + 40, z / 90, 4)
    # The glen comes from the far right, turns and leaves on the near left.
    line = np.interp(wz, [-1600, -1100, -700, -420, -230, -100, 20, 200, 450], [520, 330, 175, 72, -22, -105, -205, -325, -470])
    lean = np.interp(wz, [-1600, -1100, -700, -420, -230, -100, 20, 200, 450], [.35, .35, .38, .45, .55, .65, .7, .65, .6])
    d = (wx - line) * np.sqrt(1 - lean * lean * .6)
    floor = np.interp(z, [-1600, -900, -300, 0, 450], [46, 26, 9, 0, -14])
    left, right = np.maximum(-d - 62, 0), np.maximum(d - 58, 0)
    side = 46 * ease(0, 150, left) + 150 * ease(60, 640, left) + 210 * ease(420, 980, left)
    side = side + 40 * ease(0, 120, right) + 130 * ease(90, 560, right) + 240 * ease(380, 900, right)
    h = floor + side
    bump = lambda cx, cz, rx, rz, turn, tall, p=1.0: tall * np.exp(-(((wx - cx) * np.cos(turn) + (wz - cz) * np.sin(turn)) ** 2 / rx ** 2 + (-(wx - cx) * np.sin(turn) + (wz - cz) * np.cos(turn)) ** 2 / rz ** 2) ** p)
    h = h + bump(-14, -112, 40, 21, .5, 19)          # a knoll in the fog
    h = h + bump(205, -250, 165, 44, -.42, 44, 1.2)  # the spur with the pines
    h = h + bump(120, -238, 40, 30, -.4, 12)
    h = h + bump(-92, -216, 78, 40, .30, 25, 1.4)    # a shelf with a few round pines
    h = h + bump(-330, -480, 180, 90, .5, 46)
    h = h + bump(150, 190, 190, 120, .2, 85)         # the shoulder behind the visitor
    h = h + bump(-60, 330, 210, 120, .2, 90)
    wild = ease(20, 150, h - floor)
    h = h + wild * (62 * rough(x / 420, z / 420, 20, 5, True) + 20 * rough(x / 150, z / 150, 30, 4))
    h = h + (5.5 * rough(x / 62, z / 62, 40, 4) + 2.6 * rough(x / 26, z / 26, 50, 3, True)) * (.12 + .88 * wild)
    # The near hill, where the visitor stands: a shoulder that breaks off in front and on the left.
    here = ease(210, 95, np.hypot(x - 45, z - 14))
    front, flank = -.45 * (x - 30) - .893 * (z - 1), -.95 * (x - 12) - .31 * (z - 20)
    past = np.logaddexp(front / 5, flank / 5) * 5 + 7 * noise(x / 31, z / 31, 11) + 3 * noise(x / 13, z / 13, 12)
    top = 50 + .13 * (x - 20) + .09 * (z - 17) - .98 * np.log1p(np.exp(np.clip(past / 4, -30, 30))) * 4
    top = top + 1.5 * noise(x / 17, z / 17, 13) + .8 * noise(x / 8, z / 8, 14)
    low = 5 + .34 * (h - 13) + 2.2 * rough(x / 26, z / 26, 50, 3, True)
    h = h * (1 - here) + np.logaddexp(low / 4, top / 4) * 4 * here
    # Mountains close the view on every side.
    edge = np.maximum(np.maximum(np.abs(x) - 640, 0) / 384, np.maximum(-z - 1180, 0) / 420)
    h = h + 150 * ease(0, 1, edge) * (.7 + .8 * rough(x / 300, z / 300, 60, 4, True)) * (1 - .8 * ease(120, 20, np.abs(d)))
    return h.astype(np.float32)


def blur(a, r):
    for axis in (0, 1, 0, 1):
        p = np.cumsum(np.pad(a.astype(np.float64), [(r + 1, r) if k == axis else (0, 0) for k in (0, 1)], mode='edge'), axis)
        n = a.shape[axis]
        a = ((np.take(p, range(2 * r + 1, 2 * r + 1 + n), axis) - np.take(p, range(n), axis)) / (2 * r + 1)).astype(np.float32)
    return a


def gullies(h, x, z, wide, deep, seed):
    """Channels that run straight down whatever slope is there, wide ones first so that small ones branch from them."""
    gz, gx = np.gradient(blur(h, max(1, int(wide / CELL / 5))), CELL)
    steep = np.hypot(gx, gz)
    # Waves with their crests along the fall line: they vary only across it.
    over = np.pi * 2 * np.minimum(1, steep / .16) / np.maximum(steep, 1e-4)
    ax, az = -gz * over, gx * over
    u, v = x / wide, z / wide
    i, j = np.floor(u), np.floor(v)
    spots = np.random.default_rng(seed).uniform(-.42, .42, (2, 256, 256)).astype(np.float32)
    wave, weight = np.zeros_like(h), np.zeros_like(h)
    for a in range(-1, 3):
        for b in range(-1, 3):
            c, d = (i + a).astype(int) & 255, (j + b).astype(int) & 255
            dx, dz = u - i - a + spots[0][c, d], v - j - b + spots[1][c, d]
            w = np.exp(-2.2 * (dx * dx + dz * dz))
            wave += np.cos(dx * ax + dz * az) * w
            weight += w
    wave /= weight
    return wave * deep * wide * np.minimum(steep, .9) ** .8 * ease(.05, .3, steep), wave


def visible(h, cell):
    """How much of the sky each place can see."""
    total = np.zeros_like(h)
    for k in range(16):
        a = 2 * np.pi * (k + .5) / 16
        high = np.zeros_like(h)
        for far in (1, 2, 4, 7, 12, 20, 34, 56):
            dx, dz = int(round(np.cos(a) * far)), int(round(np.sin(a) * far))
            p = np.pad(h, 60, mode='edge')[60 + dz:60 + dz + h.shape[0], 60 + dx:60 + dx + h.shape[1]]
            high = np.maximum(high, (p - h) / (np.hypot(dx, dz) * cell))
        total += 1 - high / np.sqrt(1 + high * high)
    return total / 16


h = shape(CELLS)
x, z = np.meshgrid(WEST + (np.arange(CELLS) + .5) * CELL, NORTH + (np.arange(CELLS) + .5) * CELL)
x, z = x.astype(np.float32), z.astype(np.float32)
wet = np.zeros_like(h)
for k, (wide, deep) in enumerate([(150, .13), (76, .13), (38, .12), (19, .10), (10, .07)]):
    cut, wave = gullies(h, x, z, wide, deep, 90 + k)
    h = h + cut * (1 - .85 * ease(110, 60, np.hypot(x - 45, z - 14)))
    wet += np.maximum(0, -wave) * .5
# Loose ground slides until it rests at its own angle.
for i in range(24):
    for m in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        over = np.maximum(0, h - np.roll(h, (-m[0], -m[1]), (0, 1)) - 1.5 * CELL) * .14
        over[[0, -1]] = over[:, [0, -1]] = 0
        h = h - over + np.roll(over, m, (0, 1))

numbers = np.round(np.clip(h, -60, 760) * 32).astype(np.int32)
print('height', float(h.min()), float(h.max()))
# Each number is the difference from its left neighbour, and each row starts from the row above.
row = np.diff(numbers, axis=1, prepend=0)
row[1:, 0] = np.diff(numbers[:, 0])
assert np.abs(row).max() < 32768
row.astype('<i2').tofile(f'{out}/land.bin')
sky = visible(h, CELL)
gz, gx = np.gradient(h, CELL)
wetness = np.clip(wet, 0, 1)
print('sky', float(sky.min()), float(sky.mean()), 'wet', float(np.percentile(wetness, 50)), float(np.percentile(wetness, 98)))
info = np.stack([sky, wetness, np.clip(np.hypot(gx, gz) / 2, 0, 1)], -1)
(np.clip(info, 0, 1) * 255).astype(np.uint8).tofile(f'{out}/_info.rgb')
