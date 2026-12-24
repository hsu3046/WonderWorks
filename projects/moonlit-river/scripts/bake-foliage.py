# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
# Photograph leaf clusters into one atlas. The forest is built from these cards.
# blender -b --python scripts/bake-foliage.py -- <folder of Poly Haven glTF models> <output folder>
import math, os, random, sys
from mathutils import Vector

sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared/bake'))
from cards import blade, mesh, pack, reset, tree

# name: (x, y, width, height) in the atlas, measured from the top left
TILES = {
    'palm': (0, 0, 1024, 512), 'treefern': (1024, 0, 1024, 512),
    'broad': (0, 512, 512, 512), 'broad2': (512, 512, 512, 512), 'fine': (1024, 512, 512, 512), 'fine2': (1536, 512, 512, 512),
    'spiky': (0, 1024, 512, 512), 'spiky2': (512, 1024, 512, 512), 'anthurium': (1024, 1024, 512, 512), 'calathea': (1536, 1024, 512, 512),
    'fern': (0, 1536, 512, 512), 'fine3': (512, 1536, 512, 512), 'vine': (1024, 1536, 512, 512), 'reed': (1536, 1536, 512, 512),
}


def frond(kind, seed):
    """A palm or tree-fern frond lying along +x, seen from above."""
    reset()
    rng = random.Random(seed)
    verts, faces, cols = [], [], []
    up = Vector((0, 0, 1))
    pairs = 52 if kind == 'palm' else 34
    spine = lambda t: Vector((-1 + 2 * t, .05 * math.sin(t * 2.4), .1 * math.sin(t * 2.2) - .22 * t * t))
    for i in range(24):
        a, b = spine(i / 24), spine((i + 1) / 24)
        w = .011 * (1 - .8 * i / 24)
        k = len(verts)
        verts += [a + Vector((0, -w, .01)), a + Vector((0, w, .01)), b + Vector((0, w, .01)), b + Vector((0, -w, .01))]
        cols += [(.10, .09, .03)] * 4
        faces.append((k, k + 1, k + 2, k + 3))
    for i in range(pairs):
        t = .1 + .9 * i / (pairs - 1)
        base = spine(t)
        for s in (-1, 1):
            green = rng.uniform(.75, 1.2)
            if kind == 'palm':
                length = .46 * (math.sin(math.pi * (.14 + .82 * t)) ** .7) * rng.uniform(.88, 1.08)
                angle = math.radians(66 - 42 * t + rng.uniform(-6, 6))
                along = Vector((math.cos(angle), s * math.sin(angle), rng.uniform(-.1, .2))).normalized()
                side = along.cross(up).normalized()
                blade(verts, faces, cols, base, along, side, up, length, .0125, rng.uniform(.05, .4), (.045 * green, .10 * green, .022 * green))
            else:
                length = .4 * (math.sin(math.pi * (.12 + .86 * t)) ** .8) * rng.uniform(.93, 1.05)
                angle = math.radians(78 - 22 * t)
                along = Vector((math.cos(angle), s * math.sin(angle), rng.uniform(-.05, .08))).normalized()
                side = along.cross(up).normalized()
                count = max(5, int(26 * length / .4))
                for j in range(count):
                    u = (j + .5) / count
                    p = base + along * (length * u) - up * (.12 * length * u * u)
                    size = .036 * (1 - u) ** .6 + .005
                    for q in (-1, 1):
                        d = (side * q + along * .35).normalized()
                        blade(verts, faces, cols, p, d, d.cross(up).normalized(), up, size, .0062 * (1 - .5 * u), .25, (.05 * green, .115 * green, .024 * green), folds=2)
    return [mesh(kind, verts, faces, cols)]


def hanging(seed):
    """Vines and aerial roots that hang from the bank."""
    reset()
    rng = random.Random(seed)
    verts, faces, cols = [], [], []
    for _ in range(26):
        x, y, z = rng.uniform(-.85, .85), rng.uniform(-.1, .1), 1.0
        length, sway = rng.uniform(.6, 1.9), rng.uniform(-.12, .12)
        steps = int(length / .045)
        for i in range(steps):
            t = i / steps
            p = Vector((x + sway * math.sin(t * 3 + x * 9), y, z - length * t))
            w = .004
            k = len(verts)
            verts += [p + Vector((-w, 0, 0)), p + Vector((w, 0, 0)), p + Vector((w, 0, -.05)), p + Vector((-w, 0, -.05))]
            cols += [(.05, .045, .02)] * 4
            faces.append((k, k + 1, k + 2, k + 3))
            if rng.random() < .78:
                a = rng.uniform(0, 2 * math.pi)
                along = Vector((math.cos(a), math.sin(a) * .5, rng.uniform(-.8, -.1))).normalized()
                side = along.cross(Vector((0, -1, 0))).normalized()
                g = rng.uniform(.6, 1.25)
                blade(verts, faces, cols, p, along, side, Vector((0, -1, 0)), rng.uniform(.05, .105) * (1 - .4 * t), .022, .2, (.05 * g, .105 * g, .02 * g), folds=3, fold=.15)
    return [mesh('vine', verts, faces, cols)]


def reeds(seed):
    reset()
    rng = random.Random(seed)
    verts, faces, cols = [], [], []
    for _ in range(120):
        a, r = rng.uniform(0, 2 * math.pi), rng.uniform(0, .16)
        base = Vector((r * math.cos(a), r * math.sin(a), -.95))
        lean = Vector((math.cos(a), math.sin(a), 0)) * rng.uniform(.05, .75) + Vector((rng.uniform(-.2, .2), 0, 1))
        along = lean.normalized()
        side = along.cross(Vector((rng.uniform(-.4, .4), -1, 0))).normalized()
        g = rng.uniform(.6, 1.2)
        blade(verts, faces, cols, base, along, side, side.cross(along).normalized(), rng.uniform(.9, 1.95), .012, rng.uniform(.05, .45), (.075 * g, .105 * g, .03 * g), folds=8, fold=.3)
    return [mesh('reed', verts, faces, cols)]


JOBS = {
    'palm': lambda: (frond('palm', 3), (0, 0, 1)),
    'treefern': lambda: (frond('treefern', 5), (0, 0, 1)),
    'broad': lambda: tree('pachira_aquatica_01', ['leaves_d'], (0, -1, .35)),
    'broad2': lambda: tree('pachira_aquatica_01', ['leaves_c'], (.5, -1, .6)),
    'fine': lambda: tree('island_tree_02', ['island'], (0, -1, .3), ((-1.1, -.6, 1.9), .8, 1)),
    'fine2': lambda: tree('island_tree_02', ['island'], (.3, -1, .5), ((.9, -.9, 2.1), .85, 2)),
    'fine3': lambda: tree('island_tree_02', ['island'], (-.4, -.6, 1), ((0, .2, 2.6), .9, 3)),
    'spiky': lambda: tree('shrub_02', ['shrub_02_a']),
    'spiky2': lambda: tree('shrub_02', ['shrub_02_c'], (0, -1, .7)),
    'anthurium': lambda: tree('anthurium_botany_01', ['anthurium_botany_01_a'], (0, -1, .9)),
    'calathea': lambda: tree('calathea_orbifolia_01', ['calathea_orbifolia_01_a'], (0, -1, .9)),
    'fern': lambda: tree('fern_02', ['fern'], (0, -.35, 1)),
    'vine': lambda: (hanging(8), (0, -1, 0)),
    'reed': lambda: (reeds(4), (0, -1, 0)),
}
FIXED = {'palm': (Vector((0, 0, 0)), 2.04), 'treefern': (Vector((0, 0, 0)), 2.04), 'vine': (Vector((0, 0, 0)), 2.0)}

pack(TILES, JOBS, FIXED)
