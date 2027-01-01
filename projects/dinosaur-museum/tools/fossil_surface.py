# SPDX-License-Identifier: GPL-3.0-only
"""Bake a repeatable bone relief tile with packed slopes (RG) and pigment (B).

Run with NumPy, SciPy and Pillow. One tile represents about 1.35 metres.
All operations wrap, including edges of pits and the ends of fractures.
"""
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from PIL import Image

size = 1024
rng = np.random.default_rng(154183)
grid = np.indices((size, size), dtype='f')


def blurred(a, width):
    return gaussian_filter(a, width, mode='wrap')


def noise(spacing):
    n = round(size / spacing)
    samples = rng.standard_normal((n, n), dtype='f')
    a = map_coordinates(samples, grid * (n / size), order=3, mode='grid-wrap')
    return (a - a.mean()) / a.std()


def clamp(a):
    return np.clip(a, 0., 1.)


def pits(count, radius):
    # Sparse cavities in patches of exposed porous bone.
    a = np.zeros((size, size), dtype='f')
    y, x = rng.integers(size, size=(2, count))
    np.maximum.at(a, (y, x), rng.uniform(.36, 1., count))
    return clamp(blurred(a, radius) * (2 * np.pi * radius**2))


def fissure(y, x, angle, length, width, depth=0):
    # Vary the course of an old fracture at two scales. Taper the offshoots.
    trend = angle
    for i in range(length):
        if i % 18 == 0:
            trend += rng.normal(0, .27)
        a = trend + rng.normal(0, .51)
        x += np.cos(a)
        y += np.sin(a)
        weight = min(1., (length-i) / (length * .34), .32 + i / 21)
        index = int(y) % size, int(x) % size
        cracks[index] = max(cracks[index], width * weight)
        if depth < 2 and rng.random() < .013 and i > 12:
            fissure(y, x, trend + rng.choice([-1, 1]) * rng.uniform(.5, 1.35),
                    int(length * rng.uniform(.12, .42)), width * .73, depth + 1)


cracks = np.zeros((size, size), dtype='f')
for _ in range(28):
    fissure(*rng.uniform(0, size, 2), rng.uniform(0, np.pi*2),
            rng.integers(70, 360), rng.uniform(.53, 1.25))
seam = clamp(blurred(cracks, .85)*2.65 + blurred(cracks, 2.7)*1.7)
rust = blurred(cracks, 6) * 5

# Areas of intact cortex alternate with porous, flaked surfaces.
cloud = noise(125)*.69 + noise(55)*.43 + noise(23)*.32 + noise(9)*.19
wear = clamp(.48 + .56*cloud + .27*noise(34) + .17*noise(5))
grit = noise(2.7)
fleck = noise(6.4)
fine = rng.standard_normal(cloud.shape, dtype='f')
void = clamp((.22 + wear) * (1.14*pits(34000, .92) + pits(5900, 1.77)
                             + pits(900, 3.45)) + .26*wear*clamp(grit - 1))
chips = clamp(.89*cloud + .32*fleck + .21*grit - .61)
stain = .51*noise(187) + .48*noise(66) + .32*noise(21) + .25*noise(8) + .17*grit
height = (1.14*noise(30) + .58*noise(11) + .23*fleck + .116*grit + .057*fine
          - 1.95*void - 2.15*seam - 1.17*chips)
# Cavity shading persists in mip levels even when the relief is subpixel.
pigment = (.693 + .074*stain + .024*fleck + .029*grit + .045*fine
           - .49*void - .61*seam - .14*rust - .11*chips - .028*wear
           + .043*(height - blurred(height, 3)))
slopes = [(np.roll(height, 1, axis) - np.roll(height, -1, axis)) * .5 for axis in (1, 0)]
packed = np.stack([.5 + .49*slopes[0], .5 + .49*slopes[1], pigment], axis=-1)
target = Path(__file__).resolve().parents[1] / 'public/terrain/fossil_surface.jpg'
Image.fromarray(np.rint(clamp(packed)*255).astype('uint8')).save(target, quality=94, subsampling=0)
