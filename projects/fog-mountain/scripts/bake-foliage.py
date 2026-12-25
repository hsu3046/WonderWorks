# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
# Photograph the firs, pines, grass and heather of the glen into one atlas.
# blender -b --python scripts/bake-foliage.py -- <folder of Poly Haven glTF models> <output folder>
import math, os, random, sys
from mathutils import Vector

sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared/bake'))
from cards import blade, bring, mesh, pack, reset, tree

# name: (x, y, width, height) in the atlas, measured from the top left
TILES = {
    'fir': (0, 0, 512, 1024), 'fir2': (512, 0, 512, 1024), 'bough': (1024, 0, 1024, 512), 'bough2': (1024, 512, 1024, 512),
    'pine': (0, 1024, 512, 512), 'pine2': (512, 1024, 512, 512), 'pine3': (1024, 1024, 512, 512), 'grass': (1536, 1024, 512, 512),
    'grass2': (0, 1536, 512, 512), 'grass3': (512, 1536, 512, 512), 'heather': (1024, 1536, 512, 512), 'heather2': (1536, 1536, 512, 512),
}
# centre and width of the picture. The feet of the low plants stand just above its bottom edge.
LOW = ((0, 0, .47), 1.0)
FIXED = {'bough': ((.5, 0, 0), 1.06), 'bough2': ((.5, 0, 0), 1.06), 'grass': LOW, 'grass2': LOW, 'grass3': LOW, 'heather': ((0, 0, .40), .86), 'heather2': ((0, 0, .40), .86)}


def twig(verts, faces, cols, base, along, up, length, colour, rng, gap=.0065, needle=.03):
    """A straight shoot with needles on both sides and above."""
    side = along.cross(up).normalized()
    blade(verts, faces, cols, base, along, side, up, length, .0035, 0, (.07, .045, .028), folds=2)
    for i in range(int(length / gap)):
        t = i * gap / length
        p, shade = base + along * (length * t), rng.uniform(.75, 1.2) * (.8 + .5 * t)
        for s in (-1, 1):
            way = (along * .75 + side * s * rng.uniform(.6, .95) + up * rng.uniform(-.1, .45)).normalized()
            blade(verts, faces, cols, p, way, along.cross(way).normalized().cross(way).normalized(), up, needle * rng.uniform(.8, 1.15) * (1 - .35 * t), .0024, .1, tuple(c * shade for c in colour), folds=2)


def bough(seed):
    """A branch of a fir seen from above. It grows towards +x from the trunk."""
    reset()
    rng = random.Random(seed)
    verts, faces, cols = [], [], []
    up, green = Vector((0, 0, 1)), (.040, .066, .030)
    twig(verts, faces, cols, Vector((0, 0, 0)), Vector((1, 0, 0)), up, .98, green, rng)
    for i in range(34):
        t = .06 + .9 * (i + rng.uniform(-.3, .3)) / 34
        for s in (-1, 1):
            a = s * rng.uniform(.72, 1.0) * (1.05 - .35 * t)
            along = Vector((math.cos(a), math.sin(a), rng.uniform(-.12, .05))).normalized()
            long, p = (.30 * math.sin(math.pi * min(1, .16 + t * .86)) ** .8 + .03) * rng.uniform(.75, 1.1), Vector((t, 0, 0))
            twig(verts, faces, cols, p, along, up, long, green, rng)
            for k in range(int(long / .05)):
                b = a + (1 if k % 2 else -1) * rng.uniform(.6, .85)
                twig(verts, faces, cols, p + along * (.03 + k * .05), Vector((math.cos(b), math.sin(b), -.05)).normalized(), up, (long - k * .05) * rng.uniform(.32, .5), green, rng, .009)
    return [mesh('bough', verts, faces, cols)], (0, 0, 1)


def pad(seed, flat):
    """Scots pine foliage: tufts of long needles on the tips of upturned shoots."""
    reset()
    rng = random.Random(seed)
    verts, faces, cols = [], [], []
    for _ in range(105):
        a, r = rng.uniform(0, 6.28), rng.random() ** .5
        tip = Vector((math.cos(a) * r * .52, math.sin(a) * r * .4, (1 - r * r) ** .5 * flat * rng.uniform(.55, 1.05) + rng.uniform(-.05, .05)))
        way = (tip + Vector((0, 0, .35))).normalized()
        side = way.cross(Vector((.3, .2, 1))).normalized()
        blade(verts, faces, cols, tip - way * .16, way, side, side.cross(way), .17, .006, 0, (.13, .075, .045), folds=2)
        shade = rng.uniform(.7, 1.25) * (.65 + .5 * max(0, tip.z / flat))
        for _ in range(52):
            b, lean = rng.uniform(0, 6.28), rng.uniform(.25, 1.25)
            out = (way + (side * math.cos(b) + side.cross(way) * math.sin(b)) * lean).normalized()
            across = out.cross(way).normalized()
            blade(verts, faces, cols, tip - way * rng.uniform(0, .09), out, across, out.cross(across), rng.uniform(.06, .10), .0030, .15, tuple(c * shade for c in (.044, .068, .036)), folds=2)
    return [mesh('pad', verts, faces, cols)], (0, -1, .45)


def sward(seed, tall, straw, wide=.34, blades=430):
    """A tuft of moor grass: hundreds of thin blades that arch away from its heart."""
    reset()
    rng = random.Random(seed)
    verts, faces, cols = [], [], []
    for i in range(blades):
        a, r = rng.uniform(0, 6.28), rng.random() ** .7 * wide
        base = Vector((r * math.cos(a), r * math.sin(a) * .5, 0))
        out = Vector((math.cos(a), math.sin(a), 0))
        lean = (out * (r / wide * .7 + rng.uniform(-.25, .45)) + Vector((rng.uniform(-.2, .2), rng.uniform(-.2, .2), 1))).normalized()
        side = lean.cross(Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), .1))).normalized()
        length = tall * rng.uniform(.45, 1.1) * (1 - .35 * r / wide)
        dry = rng.random() < straw
        colour = (.215, .170, .088) if dry else (.066, .076, .026)
        shade = rng.uniform(.6, 1.3)
        blade(verts, faces, cols, base, lean, side, side.cross(lean), length, .0036, rng.uniform(.1, .75), tuple(c * shade for c in colour), folds=6, fold=.2)
    return [mesh('sward', verts, faces, cols)], (0, -1, .2)


def heather(seed, bloom):
    """Woody sprigs packed with scale-like leaves, some of them still in flower."""
    reset()
    rng = random.Random(seed)
    verts, faces, cols = [], [], []
    for _ in range(150):
        a, r = rng.uniform(0, 6.28), rng.random() ** .6 * .3
        base = Vector((r * math.cos(a), r * math.sin(a) * .5, 0))
        lean = Vector((math.cos(a) * r * 1.6 + rng.uniform(-.25, .25), math.sin(a) * r, 1)).normalized()
        tall, shade = rng.uniform(.16, .34) * (1.15 - r * 1.4), rng.uniform(.65, 1.25)
        flower = rng.random() < bloom
        steps = int(tall / .0085)
        for i in range(steps):
            t = i / steps
            p = base + lean * (tall * t)
            for _ in range(2):
                b = rng.uniform(0, 6.28)
                along = (Vector((math.cos(b), math.sin(b), 0)) + lean * .7).normalized()
                side = along.cross(lean).normalized()
                if flower and t > .55:
                    colour = (.15 * shade, .055 * shade, .10 * shade)
                else:
                    colour = (.060 * shade, .052 * shade, .026 * shade) if rng.random() < .55 else (.045 * shade, .062 * shade, .024 * shade)
                blade(verts, faces, cols, p, along, side, lean, .018, .0036, .1, colour, folds=2)
    return [mesh('heather', verts, faces, cols)], (0, -1, .3)


JOBS = {
    'fir': lambda: tree('fir_sapling_medium', ['medium_a_'], (0, -1, .1)),
    'fir2': lambda: tree('fir_sapling_medium', ['medium_b_'], (0, -1, .1)),
    'bough': lambda: bough(21),
    'bough2': lambda: bough(22),
    'pine': lambda: pad(31, .42),
    'pine2': lambda: pad(32, .34),
    'pine3': lambda: pad(33, .5),
    'grass': lambda: sward(41, .62, .28),
    'grass2': lambda: sward(42, .74, .86),
    'grass3': lambda: sward(43, .40, .45, .42, 520),
    'heather': lambda: heather(4, .12),
    'heather2': lambda: heather(5, .5),
}
pack(TILES, JOBS, FIXED)
