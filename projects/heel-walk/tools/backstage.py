# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
"""Builds the room behind the gate: rails with clothes, dressing tables, cases and the bare timber at the back of the wall.

    blender -b --factory-startup --python tools/backstage.py -- OUT_FOLDER [samples]

Its lamps never move, so Cycles works out once how much light reaches every point, and that is kept in the colour of the point. What a
surface is made of comes from a small picture that repeats: the fourth number of the colour says which one. All of it is made here, from
numbers. Places are given as in the page: x across the runway, y up, z along it, with the gate at z = -4.4.
"""
import bpy, json, math, os, sys
import numpy as np

out, samples = sys.argv[sys.argv.index('--') + 1], int((sys.argv[sys.argv.index('--') + 2:] or ['96'])[0])
os.makedirs(out, exist_ok=True)
rng = np.random.default_rng(11)
BEGIN, DEEP, SIDE, HIGH, OPEN, GATE, REACH, PANEL = -4.4, -9.1, 8.4, 3.5, .82, 2.7, .6, 1.9
TAU = math.tau
# The pictures, and how many metres each one covers across and up.
SURFACES = {'plain': (1.1, 1.1), 'ply': (1.22, 1.22), 'lumber': (1.4, .3), 'wall': (1.7, 1.7), 'velvet': (.5, .5), 'tweed': (.2, .2), 'knit': (.15, .15), 'check': (.2, .2),
            'leather': (.36, .36), 'satin': (.7, .7), 'canvas': (.16, .16), 'case': (.7, .7), 'tooth': (.12, .12), 'floor': (2.4, 2.4)}
LAYER = {name: i for i, name in enumerate(SURFACES)}


def rgb(hexa):
    c = np.array([(hexa >> s & 255) / 255 for s in (16, 8, 0)])
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def ease(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


class Kit:
    """Collects points, faces and what they are made of."""

    def __init__(self):
        self.parts = []

    def add(self, v, f, uv, tint, of, place=None):
        v, tint = np.asarray(v, float).reshape(-1, 3), np.asarray(tint, float)
        if tint.ndim == 1:
            tint = np.repeat(tint[None], len(v), 0)
        uv = np.asarray(uv, float).reshape(-1, 2) / (SURFACES[of] if of in SURFACES else (1, 1))
        uv = uv - np.floor(uv.min(0))
        self.parts.append(dict(v=v, f=np.asarray(f, int).reshape(-1, 3), uv=uv, tint=tint, of=of, place=place))


kit = Kit()


def turned(v, turn=0., at=(0, 0, 0), tip=0.):
    """Tips about x, turns about the upright and moves."""
    v = np.asarray(v, float).reshape(-1, 3)
    c, s = math.cos(tip), math.sin(tip)
    v = np.stack([v[:, 0], v[:, 1] * c - v[:, 2] * s, v[:, 1] * s + v[:, 2] * c], 1)
    c, s = math.cos(turn), math.sin(turn)
    return np.stack([v[:, 0] * c + v[:, 2] * s, v[:, 1], -v[:, 0] * s + v[:, 2] * c], 1) + np.asarray(at)


def net(rows, cols, flip=False):
    """Faces for points that lie in rows and columns."""
    a = (np.arange(rows - 1)[:, None] * cols + np.arange(cols - 1)[None]).ravel()
    f = np.concatenate([np.stack([a, a + cols, a + 1], 1), np.stack([a + 1, a + cols, a + cols + 1], 1)])
    return f[:, ::-1] if flip else f


def sheet(p, uv, tint, of, flip=False, place=None, move=None):
    """A surface through a grid of points."""
    p = np.asarray(p, float)
    v = p.reshape(-1, 3) if move is None else turned(p, *move)
    kit.add(v, net(p.shape[0], p.shape[1], flip), uv, tint, of, place)


def box(w, h, d, at, tint, of='plain', turn=0., tip=0., step=.35, place=None, along=None, shift=None):
    """A box. The grain runs along its longest side."""
    size, tint = np.array([w, h, d]), np.asarray(tint, float)
    along = int(np.argmax(size)) if along is None else along
    shift = rng.random(2) * 3 if shift is None else shift
    vs, fs, uvs, n = [], [], [], 0
    for axis in range(3):
        b, c = (axis + 1) % 3, (axis + 2) % 3
        nb, nc = max(1, math.ceil(size[b] / step)) + 1, max(1, math.ceil(size[c] / step)) + 1
        gb, gc = np.meshgrid(np.linspace(-.5, .5, nb) * size[b], np.linspace(-.5, .5, nc) * size[c], indexing='ij')
        for s in (-1, 1):
            p = np.zeros((nb, nc, 3)); p[..., axis] = s * size[axis] / 2; p[..., b] = gb; p[..., c] = gc
            g = (gc, gb) if along == c else (gb, gc)
            vs.append(p.reshape(-1, 3)); fs.append(net(nb, nc, s > 0) + n); uvs.append(np.stack(g, -1).reshape(-1, 2) + shift); n += nb * nc
    kit.add(turned(np.concatenate(vs), turn, at, tip), np.concatenate(fs), np.concatenate(uvs), tint, of, place)


def tube(points, radius, tint, of='plain', sides=8, place=None, close=False, move=None, flat=1., steps=None):
    """A round bar through points. `radius` is one number or one for every point."""
    p = np.asarray(points, float)
    if steps:
        t, u = np.linspace(0, 1, len(p)), np.linspace(0, 1, steps); radius = np.interp(u, t, radius) if np.ndim(radius) else radius
        p = smooth_line(p, steps)
    r = np.broadcast_to(np.asarray(radius, float), (len(p),))
    way = np.gradient(p, axis=0); way /= np.linalg.norm(way, axis=1)[:, None] + 1e-12
    side = np.cross(way[0], [0, 1, 0]) if abs(way[0][1]) < .9 else np.cross(way[0], [0, 0, 1]); side /= np.linalg.norm(side)
    ring, long = [], np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    a = np.linspace(0, TAU, sides + 1)
    for i in range(len(p)):
        side = side - way[i] * side.dot(way[i]); side /= np.linalg.norm(side); up = np.cross(way[i], side)
        ring.append(p[i] + r[i] * (np.cos(a)[:, None] * side + np.sin(a)[:, None] * up * flat))
    g = np.array(ring); uv = np.stack(np.broadcast_arrays(long[:, None], a[None] * float(r.mean())), -1)
    sheet(g, uv, tint, of, True, place, move)
    if close:
        for i in (0, -1):
            v = np.concatenate([[p[i]], g[i]]); f = [[0, k + 1, k + 2] if i == 0 else [0, k + 2, k + 1] for k in range(sides)]
            kit.add(v if move is None else turned(v, *move), f, (v - p[i])[:, [0, 2]], tint, of, place)


def smooth_line(p, steps):
    p, t = np.asarray(p, float), np.linspace(0, len(p) - 1, steps)
    i = np.minimum(t.astype(int), len(p) - 2); u = (t - i)[:, None]; q = np.concatenate([[2 * p[0] - p[1]], p, [2 * p[-1] - p[-2]]])
    a, b, c, d = q[i], q[i + 1], q[i + 2], q[i + 3]
    return .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u ** 2 + (3 * b - a - 3 * c + d) * u ** 3)


def lathe(profile, at, tint, of='plain', sides=20, scale=(1, 1), place=None, turn=0.):
    """A turned shape. The profile runs from the top down: radius, height."""
    q = np.asarray(profile, float); a = np.linspace(0, TAU, sides + 1)
    g = np.stack([q[:, :1] * np.cos(a) * scale[0], np.repeat(q[:, 1:], sides + 1, 1), q[:, :1] * np.sin(a) * scale[1]], -1)
    long = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))])
    sheet(g, np.stack(np.broadcast_arrays(a[None] * q[:, 0].max(), long[:, None]), -1), tint, of, False, place, (turn, at))


def ball(r, at, tint, of='plain', sides=10, squash=(1, 1, 1), place=None, move=None):
    a, b = np.linspace(0, TAU, sides + 1), np.linspace(0, math.pi, sides // 2 + 1)
    g = r * np.stack([np.sin(b)[:, None] * np.cos(a) * squash[0], np.repeat(np.cos(b)[:, None], sides + 1, 1) * squash[1], np.sin(b)[:, None] * np.sin(a) * squash[2]], -1) + np.asarray(at)
    sheet(g, np.stack(np.broadcast_arrays(a[None] * r, b[:, None] * r), -1), tint, of, False, place, move)


CHROME, BLACK, RUBBER = rgb(0xc9ccd1), rgb(0x232226), rgb(0x1b1a1b)

# ------------------------------------------------------------------ the clothes


def garment(kind, colour, of, long, at, turn, seed, lining=None, trim=None, many=30, detail=True):
    """One piece on its hanger. In its own frame x goes from shoulder to shoulder, z to the front and y = 0 is the bar of the rail."""
    r = np.random.default_rng(seed); colour = np.asarray(colour); move = (turn, at)
    lining = colour * .35 if lining is None else np.asarray(lining); trim = colour * .8 if trim is None else np.asarray(trim)
    neck = -.115
    flare = {'coat': 1.12, 'jacket': 1.0, 'slip': 1.35, 'shirt': 1.0, 'knit': .98, 'bag': 1.02, 'skirt': 1.4, 'trousers': 1.0}[kind]
    if kind == 'skirt':
        rows = [(0, .17, .02), (.05, .175, .024), (.3, .21, .045), (1, .2 * flare, .075)]
    elif kind == 'trousers':
        rows = [(0, .18, .018), (.06, .185, .024), (.3, .175, .034), (1, .15, .04)]
    elif kind == 'slip':
        rows = [(0, .1, .018), (.05, .145, .03), (.16, .17, .04), (.36, .145, .038), (.55, .185, .05), (1, .175 * flare, .085)]
    else:
        wide = {'coat': .222, 'jacket': .215, 'shirt': .205, 'knit': .2, 'bag': .27}[kind]
        rows = [(0, .05, .035), (.022, .1, .04), (.075 / long, wide * .96, .046), (.16 / long, wide, .055), (.42 / long, wide * .93, .056), (.6 / long, wide * .97, .06), (1, wide * flare, .075)]
        rows = [q for i, q in enumerate(rows) if i == len(rows) - 1 or q[0] < .93]
    rows = np.array(rows); high = max(8, int(long / .078)); v = np.linspace(0, 1, high) ** 1.0
    v = np.unique(np.concatenate([[0, .012, .03], v, rows[1:4, 0]])); high = len(v)
    wide_at, deep_at = np.interp(v, rows[:, 0], rows[:, 1]), np.interp(v, rows[:, 0], rows[:, 2])
    top = neck if kind not in ('skirt', 'trousers') else neck - .02
    slope = 0 if kind in ('skirt', 'trousers', 'slip') else .055
    y = top - v * long - slope * ease(np.interp(wide_at, [.05, .2], [0, 1])) * (v < .2) - slope * (v >= .2)
    a = np.linspace(0, TAU, many + 1); s, c = np.sin(a), np.cos(a)
    power = .72 if kind != 'slip' else .85
    x = np.sign(s) * np.abs(s) ** power * wide_at[:, None]; z = np.sign(c) * np.abs(c) ** power * deep_at[:, None]
    # Folds that grow towards the hem, and soft hollows below the shoulders.
    count = {'slip': 9, 'skirt': 11, 'coat': 6, 'bag': 5}.get(kind, 5); amount = {'slip': .02, 'skirt': .024, 'coat': .016, 'bag': .02, 'knit': .006, 'trousers': .006}.get(kind, .009)
    phase, bent = r.random(4) * TAU, r.normal(0, .5, 3)
    grow = ease((v[:, None] - .1) / .9)
    fold = np.sin(count * a + phase[0] + bent[0] * v[:, None]) + .55 * np.sin((count * 2 - 1) * a + phase[1] - 1.6 * v[:, None] + bent[1]) + .3 * np.sin(3 * a + phase[2])
    dent = np.exp(-((v[:, None] - .24) / .1) ** 2) * np.sin(4 * a + phase[3]) * .006 + .0025 * np.sin(v[:, None] * long * 46 + 5 * s + phase[1]) * np.sin(v[:, None] * long * 21 + phase[2]) * (kind != 'bag')
    swell = 1 + (amount * grow * fold + dent) / (deep_at[:, None] + .02)
    z = z * swell; x = x * (1 + .3 * (swell - 1))
    y = np.repeat(y[:, None], many + 1, 1) + .008 * grow * np.sin(2 * a + phase[2])
    if kind == 'trousers':
        # The front and the back lie together between the legs.
        z *= 1 - .75 * ease((v[:, None] - .25) / .1) * np.exp(-(x / .022) ** 2)
    if kind in ('coat', 'jacket', 'shirt'):
        # The left front lies over the right one.
        z[:, 0] += .009; z[:, -1] -= .004; x[:, 0] -= .03; x[:, 1] -= .012; x[:, -1] += .02
    tint = np.repeat(colour[None], high * (many + 1), 0).reshape(high, many + 1, 3) * (1 + r.normal(0, .02))
    if kind in ('coat', 'jacket', 'shirt', 'skirt', 'trousers'):
        # Seams at the sides and down the back.
        for k in (many // 4, many // 2, many * 3 // 4):
            tint[:, k] *= .72
    if kind == 'bag':
        tint[:, 0] *= .25; tint[:, -1] *= .25
    round_ = np.stack(np.broadcast_arrays(a[None] / TAU * 2 * (wide_at.max() + deep_at.max()) * 1.05, -v[:, None] * long), -1) + r.random(2)
    sheet(np.stack([x, y, z], -1), round_, tint.reshape(-1, 3), of, False, None, move)

    front = lambda px, py: float(np.interp(-(py - top), v * long + slope * (v > .1), deep_at)) * max(.1, 1 - abs(px / float(np.interp(-(py - top), v * long + slope * (v > .1), wide_at))) ** 2.6) ** .6
    if kind in ('coat', 'jacket', 'shirt', 'knit'):
        # Sleeves hang a little away from the body and bend at the elbow.
        reach = .6 if kind != 'knit' else .56; sides = 10 if detail else 8; w0 = float(np.interp(.12, v * long, wide_at))
        for side in (-1, 1):
            u = np.linspace(0, 1, 10); bend = r.normal(.03, .02)
            line = np.stack([side * (w0 - .02 + .05 * ease(u * 2.2) + .012 * u), top - slope - .02 - u * reach, .008 + bend * ease((u - .35) / .6) + .006 * np.sin(u * 9 + seed)], 1)
            thick = np.interp(u, [0, .12, .5, 1], [.05, .062, .052, .043]) * (1 + .05 * np.sin(u * 31 + phase[0]) * np.exp(-((u - .5) / .22) ** 2))
            tube(line, thick, colour * .97, of, sides, None, False, move, .72)
            if detail:
                end = line[-2:].copy(); end[0] = line[-1] + (line[-2] - line[-1]) * 1.1
                tube(np.stack([line[-1] + [0, .055, 0], line[-1] + [0, .052, 0], line[-1] - [0, .004, 0]]), [thick[-1] * 1.01, thick[-1] * 1.09, thick[-1] * 1.09], trim, of, sides, None, False, move, .72)
                g = np.array([[[side * 0 + line[-1][0] + .9 * k * thick[-1] * math.cos(t), line[-1][1] - .001 + (1 - k) * .03, line[-1][2] + .65 * k * thick[-1] * math.sin(t)] for t in np.linspace(0, TAU, sides + 1)] for k in (1, .1)])
                sheet(g, np.zeros((2, sides + 1, 2)), lining * .5, 'plain', True, None, move)
    if kind in ('coat', 'jacket') and detail:
        # The opening with the lining and a label, the lapels over it, and a collar that stands round the neck.
        deep = .34 if kind == 'coat' else .3; t = np.linspace(0, 1, 9)
        inner = lambda s_: s_ * np.interp(t, [0, 1], [.056, .002]); ys = top - .035 - t * deep
        g = np.array([[[k * inner(1)[i], ys[i], front(0, ys[i]) + .003 - .012 * (1 - abs(k)) * (1 - t[i])] for k in np.linspace(-1, 1, 5)] for i in range(9)])
        sheet(g, g[..., :2], lining, 'satin', False, None, move)
        box(.045, .02, .002, (0, 0, 0), rgb(0xe8e2d4)); kit.parts[-1]['v'] = turned(kit.parts[-1]['v'] + [0, top - .075, front(0, top - .08) - .002], *move)
        for side in (-1, 1):
            outer = np.interp(t, [0, .2, .26, .34, .4, 1], [.075, .108, .094, .098, .125, .012])
            g = np.array([[[side * (inner(1)[i] * (1 - k) + outer[i] * k), ys[i] + .03 * k * (1 - t[i]) ** 2, front(side * outer[i], ys[i]) + .006 + .012 * math.sin(math.pi * (.15 + .75 * k)) + (.006 if side < 0 else 0)] for k in np.linspace(0, 1, 5)] for i in range(9)])
            shade = np.repeat(trim[None], 45, 0).reshape(9, 5, 3).copy(); shade[2:4, 3:] *= .6; shade[:, 0] *= .7
            sheet(g, g[..., :2] + r.random(2), shade.reshape(-1, 3), of, side < 0, None, move)
            # Pockets with a flap.
            py = top - .5 if kind == 'coat' else top - .44
            g = np.array([[[side * (.075 + .085 * k), py - .055 * h + .012 * k, front(side * (.075 + .085 * k), py) + .012 + .004 * h] for k in np.linspace(0, 1, 4)] for h in (0, .1, 1)])
            shade = np.repeat(trim[None], 12, 0); shade[:4] *= .5
            sheet(g, g[..., :2] + r.random(2), shade, of, side < 0, None, move)
        ring = np.linspace(-2.2, 2.2, 13)
        g = np.array([[[(.06 + .012 * h) * math.sin(q), top + .012 + .042 * h - .03 * (1 - math.cos(q * .5)) * 1.2, -(.045 + .012 * h) * math.cos(q) + .0] for q in ring] for h in (0, .55, 1, .8, .1)])
        sheet(g, np.stack([g[..., 0] + g[..., 2], g[..., 1]], -1), trim, of, True, None, move)
        for i in range(3 if kind == 'coat' else 2):
            by = top - .035 - deep - .03 - i * (.13 if kind == 'coat' else .1)
            for bx in ((-.02, .075) if seed % 2 else (.0,)):
                ball(.012, (bx, by, front(bx, by) + .016), trim * .3, 'plain', 6, (1, 1, .35), None, move)
        if kind == 'coat' and seed % 3 == 0:
            tie = np.interp(.52, v * long + slope, wide_at); g = np.array([[[math.sin(q) * (tie + .006) * (abs(math.sin(q)) ** (power - 1) if abs(math.sin(q)) > .01 else 1), top - .53 - h * .045, math.cos(q) * (.066 + .004)] for q in np.linspace(0, TAU, 25)] for h in (0, 1)])
            sheet(g, np.stack([np.repeat(np.linspace(0, .9, 25)[None], 2, 0), g[..., 1]], -1), trim * .85, of, False, None, move)
    if kind in ('shirt', 'knit') and detail:
        g = np.array([[[(.052 + .004 * h) * math.sin(q), top + .006 + (.04 if kind == 'shirt' else .025) * h - .02 * (1 + math.cos(q)) * .5, (.04 + .004 * h) * math.cos(q)] for q in np.linspace(0, TAU, 15)] for h in (0, 1, .7)])
        sheet(g, np.stack([np.repeat(np.linspace(0, .34, 15)[None], 3, 0), g[..., 1]], -1), trim, of, False, None, move)
        if kind == 'shirt':
            for i in range(6):
                by = top - .06 - i * .1; ball(.0055, (-.012, by, front(0, by) + .013), rgb(0xf0ece2), 'plain', 6, (1, 1, .5), None, move)
    # The hanger: a wooden bow with a hook, and clips or straps where the piece has no shoulders.
    if kind != 'bag':
        bow = np.array([[-.2, neck - .045, 0], [-.11, neck - .008, 0], [0, neck + .012, 0], [.11, neck - .008, 0], [.2, neck - .045, 0]])
        if kind in ('skirt', 'trousers'):
            bow = np.array([[-.17, neck + .01, 0], [0, neck + .012, 0], [.17, neck + .01, 0]])
            for side in (-1, 1):
                box(.022, .05, .03, turned([[side * .13, neck - .012, 0]], *move)[0], CHROME * .8, 'plain', turn)
        tube(bow, .0085 if kind != 'slip' else .007, rgb(0x9a6f45) if seed % 4 else BLACK, 'lumber', 8, None, True, move, 1.3, 11)
        if kind == 'slip':
            for side in (-1, 1):
                for face in (-1, 1):
                    tube([[side * .1, neck - .006, .006 * face], [side * .092, neck - .06, .02 * face], [side * .085, top - .012 * long - .005, .02 * face]], .0022, colour, of, 5, None, False, move)
    q = np.linspace(-.25 * math.pi, 1.0 * math.pi, 10)
    hook = np.concatenate([[[0, neck + .008, 0], [0, -.045, 0]], np.stack([.018 * np.cos(q) * 1., .003 + .018 * np.sin(q), np.zeros(10)], 1)])
    tube(np.stack([hook[:, 2], hook[:, 1], hook[:, 0]], 1) if False else hook, .0019, CHROME, 'metal', 5, None, False, move)
    # A paper card with the number of the look.
    if detail and seed % 3 != 1:
        cx, cy, tilt = r.normal(.02, .02), neck - .05, r.normal(0, .15)
        g = np.array([[[cx + (k - .5) * .055 + tilt * h * .08, cy - h * .085, .062 + .012 * h + .004 * k] for k in (0, 1)] for h in (0, 1)])
        sheet(g, np.zeros((2, 2, 2)), rgb(0xf2ede2), 'plain', False, None, move)
        for h in (.25, .5, .62, .74):
            l = .034 if h > .3 else .016
            g2 = np.array([[[cx + (k - .5) * l + tilt * hh * .08, cy - hh * .085, .0632 + .012 * hh] for k in (0, 1)] for hh in (h, h + (.1 if h < .3 else .035))])
            sheet(g2, np.zeros((2, 2, 2)), rgb(0x2a2523), 'plain', False, None, move)


def rail(x, z, wide, pieces, face=1, bar=1.72):
    """A rail on wheels. `pieces` hang from its nearer end on; their fronts look along `face`."""
    for s in (-1, 1):
        tube([[x + s * wide / 2, .1, z], [x + s * wide / 2, bar, z]], .0145, CHROME, 'metal', 10)
        tube([[x + s * wide / 2, .1, z - .25], [x + s * wide / 2, .1, z + .25]], .0145, CHROME, 'metal', 10, None, True)
        ball(.021, (x + s * wide / 2, bar, z), CHROME, 'metal', 10)
        for d in (-.23, .23):
            lathe([(.001, .064), (.012, .064), (.012, .05), (.001, .05)], (x + s * wide / 2, .02, z + d), CHROME, 'plain', 8)
            tube([[x + s * wide / 2 - .011, .031, z + d], [x + s * wide / 2 + .011, .031, z + d]], .03, RUBBER, 'plain', 14, None, True)
    tube([[x - wide / 2 - .03, bar, z], [x + wide / 2 + .03, bar, z]], .0145, CHROME, 'metal', 10, None, True)
    tube([[x - wide / 2, .13, z], [x + wide / 2, .13, z]], .01, CHROME, 'metal', 8)
    at = wide / 2 - .13
    for i, (kind, colour, of, long, gap, *more) in enumerate(pieces):
        seed = int(abs(x * 100)) + i * 7 + (3 if kind == 'coat' else 0)
        jitter = rng.normal(0, .05)
        garment(kind, rgb(colour), of, long, (x + face * at, bar, z + rng.normal(0, .008)), face * math.pi / 2 + jitter, seed, *(rgb(c) if c is not None else None for c in more), detail=i < 3 or i % 3 == 0, many=32 if i < 3 else 20)
        at -= gap


def pump(at, turn, colour, of='leather'):
    """A small high-heeled shoe: rows of points from the heel to the toe."""
    t = np.linspace(0, 1, 11); long = .235; colour = np.asarray(colour)
    base = np.interp(t, [0, .3, .62, .75, 1], [.088, .06, .012, .004, .006]); half = np.interp(t, [0, .12, .35, .68, .86, 1], [.02, .027, .023, .039, .028, .003])
    top = base + np.interp(t, [0, .08, .3, .55, .66, .8, 1], [.058, .056, .034, .024, .036, .026, .008])
    a = np.linspace(-.5 * math.pi, 1.5 * math.pi, 11); g = np.zeros((11, 11, 3))
    for i in range(11):
        s, c = np.sin(a), np.cos(a); y = np.where(s < 0, base[i], base[i] + (top[i] - base[i]) * np.abs(s) ** .8)
        if .06 < t[i] < .62: y = np.where(s > .8, base[i] + .006, y)
        g[i] = np.stack([np.sign(c) * np.abs(c) ** .7 * half[i], y, np.full(11, t[i] * long)], 1)
    shade = np.repeat(colour[None], 121, 0).reshape(11, 11, 3).copy()
    for i in range(11):
        if .06 < t[i] < .62: shade[i, np.sin(a) > .8] = rgb(0xb89a7c)
    sheet(g, np.stack(np.broadcast_arrays(t[:, None] * long, a[None] * .03), -1), shade.reshape(-1, 3), of, False, None, (turn, at))
    tube([[0, .09, .014], [0, .045, .008], [0, .0, .006]], [.013, .0055, .0045], colour, of, 8, None, False, (turn, at))


# ------------------------------------------------------------------ the room


def sandbag(move, tint):
    """Two pieces of canvas sewn together at the edge, with a loop to carry it."""
    k = np.linspace(-1, 1, 13); u, v = np.meshgrid(k, k)
    thick = .052 * np.sqrt(np.clip((1 - u ** 4) * (1 - v ** 4), 0, 1)) * (1 + .12 * np.sin(3 * u + 2 * v)); sag = -.014 * u ** 2
    for side in (-1, 1):
        g = np.stack([u * .19, sag + side * thick, v * .125], -1); sheet(g, g[..., [0, 2]], np.repeat(tint[None], 169, 0) * (1 - .35 * (np.abs(v.ravel()[:, None]) > .97)), 'canvas', side > 0, 'front', move)
    tube([[-.06, .045, 0], [-.05, .09, .01], [.05, .09, .01], [.06, .045, 0]], .008, tint * .6, 'canvas', 6, 'front', False, move, .4, 12)



wall_tint, ply_tint, stud_tint = rgb(0x9a938a), rgb(0xb99468), rgb(0xc7a274)
for s in (-1, 1):
    wide = SIDE - PANEL
    gx, gy = np.meshgrid(np.linspace(0, 1, 60 if s < 0 else 34), np.linspace(0, 1, 34 if s < 0 else 18))
    p = np.stack([s * (PANEL + gx * wide), gy * HIGH, np.full_like(gx, DEEP)], -1); tint = np.repeat(wall_tint[None], gx.size, 0) * (1 - .3 * ease((.35 - gy.ravel()) / .3))[:, None]
    sheet(p, p[..., :2], tint, 'wall', s < 0, 'rear')
    box(wide, .11, .016, (s * (PANEL + wide / 2), .055, DEEP + .008), rgb(0x2c2927), 'plain', place='rear')
    # A pipe for the wires, with boxes, and the wires that come down from it.
    tube([[s * (PANEL + .05), 2.62, DEEP + .03], [s * SIDE, 2.62, DEEP + .03]], .016, rgb(0xa9a7a2), 'plain', 8, 'rear')
    for x in (4.3, 5.8, 7.5):
        box(.1, .1, .06, (s * x, 2.62, DEEP + .035), rgb(0xb4b1ab), 'plain', place='rear'); tube([[s * x, 2.57, DEEP + .03], [s * x, 1.0, DEEP + .03]], .01, rgb(0xa9a7a2), 'plain', 6, 'rear')
        box(.08, .12, .035, (s * x, .98, DEEP + .02), rgb(0xd9d5cc), 'plain', place='rear')
    # A heavy curtain at the end of the passage.
    n = 220 if s < 0 else 100; u = np.linspace(0, 1, n); depth = BEGIN - DEEP; h = np.linspace(0, 1, 9)
    pleat = .055 * np.sin(u * depth * 27 + 1.3 * np.sin(u * 17)) + .03 * np.sin(u * depth * 11 + 2) + .012 * np.sin(u * depth * 61)
    g = np.array([[[s * (SIDE - .12 + pleat[i] * (.55 + .5 * (1 - k)) + .02 * math.sin(k * 5 + u[i] * 40) * (1 - k)), k * HIGH, DEEP + u[i] * depth] for i in range(n)] for k in h])
    fall = np.concatenate([[0], np.cumsum(np.hypot(np.diff(pleat), np.diff(u) * depth))])
    sheet(g, np.stack(np.broadcast_arrays(fall[None], h[:, None] * HIGH), -1), rgb(0x3a363d), 'velvet', s > 0, 'left' if s < 0 else 'right')

# The back of the front wall: boards, studs, rails and braces weighed down with sandbags, as such walls are built.
for s in (-1, 1):
    x = OPEN + .08
    while x < SIDE - .01:
        end = min(SIDE, x + 1.22)
        for low, high in ((0, 2.44), (2.44, HIGH)):
            nx, ny = (13, 22) if low == 0 else (13, 9)
            gx, gy = np.meshgrid(np.linspace(x + .002, end - .002, nx), np.linspace(low + .002, high - .002, ny)); p = np.stack([s * gx, gy, np.full_like(gx, BEGIN - .012)], -1)
            tint = ply_tint * (1 + rng.normal(0, .07)) * np.array([1, 1 + rng.normal(0, .02), 1 + rng.normal(0, .04)])
            sheet(p, p[..., :2] + rng.random(2) * 4, tint, 'ply', s > 0, 'front')
        x = end
    a, b = OPEN + .08, SIDE
    for y, h in ((.045, .09), (1.22, .045), (2.44, .09), (HIGH - .045, .09)):
        x = a
        while x < b - .05:
            e = min(b, x + 2.44); box(e - x - .004, h, .068, (s * (x + e) / 2, y, BEGIN - .048), stud_tint * (1 + rng.normal(0, .07)), 'lumber', place='front', step=.4); x = e
    for k in range(13):
        x = OPEN + .13 + k * .61
        if x < SIDE: box(.045, HIGH - .02, .09, (s * x, HIGH / 2, BEGIN - .058), stud_tint * (1 + rng.normal(0, .09)), 'lumber', place='front', step=.3)
    for x in ((1.25, 4.22, 7.14) if s < 0 else (2.05, 4.5, 7.55)):
        box(.045, 2.5, .07, (s * x, 1.12, BEGIN - .62), stud_tint * .92, 'lumber', tip=-.46, place='front', step=.2); box(.09, .045, 1.2, (s * x, .024, BEGIN - .62), stud_tint * .9, 'lumber', place='front', step=.2)
        for k in (0, 1):
            sandbag((rng.normal(.1, .25), (s * x + rng.normal(0, .015), .098 + .08 * k, BEGIN - 1.0 - .03 * k)), rgb(0x6b6552) if k else rgb(0x2f2e31))
    box(.07, GATE + .1, REACH, (s * (OPEN + .045), (GATE + .1) / 2, BEGIN - REACH / 2), ply_tint * .95, 'ply', place='front', step=.2, along=1)
    for h in (.4, 1.35, 2.3): box(.05, .05, REACH - .06, (s * (OPEN + .1), h, BEGIN - REACH / 2 - .03), stud_tint, 'lumber', place='front')
for y0, y1 in ((GATE, HIGH),):
    gx, gy = np.meshgrid(np.linspace(-OPEN - .08, OPEN + .08, 13), np.linspace(y0, y1, 7)); p = np.stack([gx, gy, np.full_like(gx, BEGIN - .012)], -1); sheet(p, p[..., :2], ply_tint, 'ply', True, 'front')
box(OPEN * 2 + .16, .07, REACH, (0, GATE + .045, BEGIN - REACH / 2), ply_tint * .95, 'ply', place='front', step=.2)
# Overhead: a fat air duct, two pipes with clamps, and wires.
u = np.linspace(-SIDE, SIDE, 60); ribs = .17 + .006 * (np.arange(60) % 4 == 0); tube(np.stack([u, np.full(60, 3.22), np.full(60, -5.15)], 1), ribs, rgb(0x7f8287), 'plain', 18)
for z in (-6.3, -7.7): tube([[-SIDE, 3.24, z], [SIDE, 3.24, z]], .024, rgb(0x55565a), 'plain', 8)
TUBES = [(x, 3.08, -7.7) for x in (-7.1, -5.1, -3.1, 3.1, 5.1, 7.1)] + [(x, 3.08, -6.3) for x in (-6.1, -4.1, 4.1)]
for x, y, z in TUBES:
    box(1.6, .05, .09, (x, y + .045, z), rgb(0xd2d3d4), 'plain')
    for d in (-.6, .6): tube([[x + d, y + .07, z], [x + d, 3.24, z]], .003, rgb(0x888888), 'plain', 5)
for k in range(5):
    z = -7.7 + .012 * (k - 2); tube([[-SIDE + 1 + 2.6 * j, 3.275 + (.02 if j % 2 else -.03 * (k % 3)), z] for j in range(6)], .006, RUBBER if k % 2 else rgb(0xb0622a), 'plain', 5, steps=40)

# ------------------------------------------------------------------ what stands in it

# The outfits of this very show hang on the rail beside the gate, and more of the same season on the next one.
rail(-3.05, -5.2, 2.1, [
    ('coat', 0x2c3a6e, 'tweed', 1.05, .1, 0x171c33), ('coat', 0x5e0f1a, 'leather', 1.0, .095, 0x2a0a0f), ('coat', 0xb9b6b0, 'check', 1.06, .1, 0x2a2a2c), ('coat', 0x1b45c0, 'tweed', 1.04, .09, 0x10296f), ('coat', 0xe9d7a0, 'satin', 1.06, .09, 0xb49b5e),
    ('coat', 0x5a2f9e, 'tweed', 1.02, .095, 0x2b1550), ('jacket', 0x5a6133, 'tweed', .62, .085, 0x2e301f), ('skirt', 0x5a6133, 'tweed', .8, .075), ('jacket', 0x232126, 'leather', .6, .085, 0x2a0f14), ('skirt', 0xc9c6c0, 'check', .8, .08),
    ('jacket', 0xa596c4, 'satin', .62, .08, 0x5e5378), ('slip', 0xa596c4, 'satin', 1.2, .08), ('knit', 0xe9e2d2, 'knit', .6, .085), ('knit', 0x29272b, 'knit', .6, .08), ('shirt', 0xf0ece4, 'canvas', .76, .07), ('bag', 0x2b2a2e, 'case', 1.22, .1), ('bag', 0xd9d6cf, 'satin', 1.22, .1)])
rail(-5.95, -5.2, 2.2, [
    ('coat', 0xc39a63, 'tweed', 1.12, .1, 0x6d4a28), ('slip', 0xc02c26, 'satin', 1.18, .075), ('jacket', 0xe8e1d3, 'tooth', .7, .085, 0xb9ac92), ('trousers', 0x2a2a30, 'tweed', 1.02, .065), ('slip', 0xd8c2ae, 'satin', 1.22, .075), ('coat', 0x26342f, 'tweed', 1.1, .095, 0x141c19),
    ('shirt', 0xb9cbd8, 'canvas', .78, .065), ('jacket', 0x7a4a32, 'leather', .64, .085, 0x2a1812), ('knit', 0x9b3b2d, 'knit', .62, .085), ('coat', 0x8f8b84, 'tooth', 1.08, .095, 0x3a3835), ('slip', 0x1c1b20, 'satin', 1.2, .07), ('trousers', 0xb8a88e, 'canvas', 1.0, .065),
    ('jacket', 0x343c55, 'tweed', .7, .085, 0x181c2a), ('skirt', 0xd0a63c, 'satin', .82, .08), ('coat', 0x4a3a34, 'tweed', 1.12, .1, 0x221a17), ('bag', 0xd9d6cf, 'satin', 1.24, .1), ('bag', 0x2b2a2e, 'case', 1.24, .1), ('coat', 0x9a9690, 'tweed', 1.1, .09, 0x44413d)])
rail(4.7, -8.55, 2.1, [('bag', 0xd9d6cf, 'satin', 1.24, .13), ('bag', 0x2b2a2e, 'case', 1.24, .13), ('coat', 0x6b665f, 'tweed', 1.1, .12), ('bag', 0xd9d6cf, 'satin', 1.24, .13), ('coat', 0x5e1b1f, 'tweed', 1.05, .12), ('bag', 0x2b2a2e, 'case', 1.24, .13), ('slip', 0xcfc6b6, 'satin', 1.2, .1), ('coat', 0x1d1c20, 'tweed', 1.12, .12)], -1)
colours = [0xa50f22, 0x17151a, 0xd9cba8, 0x1638bd, 0xd6a544, 0x0b5a60, 0xc4bfcc, 0x7c0f1c, 0x141416, 0xb9a78f]
for row, (x0, count) in enumerate(((-3.95, 9), (-6.95, 9))):
    for k in range(count):
        for d in (-.045, .045): pump((x0 + k * .215 + d, 0, -5.72 + rng.normal(0, .008)), math.pi + rng.normal(0, .06), rgb(colours[(k + row * 4) % 10]) * 1.2, 'leather' if (k + row) % 3 else 'satin')

# Dressing tables along the wall: a big mirror with bulbs, a table full of pots and brushes, and a folding chair.
STATIONS, TABLE = (-3.55, -5.05, -6.55), -8.82
glow, glass, bulbs = [], [], []
for n, x in enumerate(STATIONS):
    r = np.random.default_rng(50 + n)
    box(1.34, .035, .5, (x, .775, TABLE), rgb(0xe6dfd3), 'plain', place='rear', step=.12); box(1.28, .09, .44, (x, .712, TABLE), rgb(0x5b4a3c), 'lumber', place='rear', step=.2)
    for s in (-1, 1):
        for d in (-.19, .19): tube([[x + s * .61, 0, TABLE + d], [x + s * .61, .67, TABLE + d]], .015, rgb(0x2a2a2c), 'plain', 8, 'rear')
    # The frame, the glass and the bulbs in their sockets.
    w, h, y = 1.06, 1.08, 1.43
    for s in (-1, 1):
        box(.115, h, .055, (x + s * (w / 2 - .0575), y, DEEP + .05), rgb(0xbfb8ac), 'plain', place='rear', step=.09, along=1); box(w - .23, .115, .055, (x, y + s * (h / 2 - .0575), DEEP + .05), rgb(0xbfb8ac), 'plain', place='rear', step=.09)
    glass.append([x, y, DEEP + .055, w - .23, h - .23])
    for k in range(5):
        for s in (-1, 1): bulbs.append((x + s * (w / 2 - .0575), y - .43 + k * .215))
    for k in range(3): bulbs.append((x - .235 + k * .235, y + h / 2 - .0575))
    # On the table.
    spots = [(-.55, .04), (-.44, -.1), (-.33, .08), (-.2, -.12), (-.08, .03), (.08, -.1), (.2, .06), (.33, -.08), (.45, .07), (.55, -.1)]; r.shuffle(spots)
    for k, (dx, dz) in enumerate(spots):
        at = (x + dx, .7925, TABLE + dz); c = rgb([0xe8d9c8, 0x1f1d20, 0xc99a6b, 0xa3272b, 0x7f8f7a, 0xf3efe8, 0xb7a6c9, 0xd0a24a][int(r.integers(8))])
        kind = k % 5 if k < 9 else 4
        if kind == 0:
            lathe([(.001, .088), (.036, .09), (.033, .088), (.031, .01), (.036, .0), (.001, 0)][1:], at, c, 'plain', 14, place='rear')
            for b in range(7):
                q, lean = b / 7 * TAU, r.uniform(.008, .026); e = np.array(at) + [math.cos(q) * lean, .17 + r.uniform(-.02, .02), math.sin(q) * lean]; f = np.array(at) + [math.cos(q) * lean * .5, .02, math.sin(q) * lean * .5]
                tube([f, e], .0028, rgb(0x2b2320), 'plain', 5, 'rear'); tube([e, e + [0, .012, 0], e + [0, .032, 0], e + [0, .045, 0]], [.004, .007, .009, .001], rgb(0x7b5a45) * r.uniform(.6, 1.6), 'velvet', 7, 'rear')
        elif kind == 1:
            tall = r.uniform(.09, .15); lathe([(.001, tall + .03), (.011, tall + .03), (.011, tall + .004), (.009, tall), (.024, tall - .02), (.026, tall - .035), (.026, .003), (.001, 0)], at, c, 'plain', 14, place='rear')
        elif kind == 2:
            tall = r.uniform(.028, .045); lathe([(.001, tall), (.036, tall), (.038, tall - .004), (.038, tall * .55), (.034, tall * .53), (.034, .002), (.001, 0)], at, c, 'plain', 16, place='rear')
        elif kind == 3:
            t = r.normal(0, .3); box(.13, .012, .085, (at[0], at[1] + .006, at[2]), rgb(0x19181a), 'plain', t, place='rear')
            for i in range(4):
                for j in range(2): e = turned([[(i - 1.5) * .029, .0135, (j - .5) * .036]], t, at)[0]; box(.023, .003, .029, e, rgb([0xc58b72, 0x9c5a4e, 0xe3c0a5, 0x6e3b3a, 0xb0424a, 0xd9a78c, 0x7a5a50, 0xf0d9c6][i * 2 + j]), 'plain', t, place='rear')
        else:
            tall = r.uniform(.17, .21); lathe([(.001, tall), (.012, tall), (.013, tall - .02), (.024, tall - .032), (.025, .003), (.001, 0)], at, c, 'plain', 14, place='rear')
    # A paper cup and a dryer for the hair.
    cx = x + (-.6 if n % 2 else .28); lathe([(.001, .102), (.036, .102), (.037, .094), (.034, .092), (.026, 0), (.001, 0)], (cx, .7925, TABLE + .17), rgb([0xf2ece0, 0x8a5a3a, 0x2c4a44][n]), 'plain', 16, place='rear')
    if n != 1:
        t, at = .7 + n, (x - .12, .83, TABLE + .13)
        tube([[-.1, 0, 0], [-.095, 0, 0], [0, .004, 0], [.09, 0, 0], [.13, 0, 0]], [.028, .037, .04, .03, .021], rgb(0x26262a), 'plain', 14, 'rear', True, (t, at)); tube([[-.03, -.01, .02], [-.02, -.02, .1], [-.01, -.024, .17]], [.017, .016, .014], rgb(0x26262a), 'plain', 10, 'rear', True, (t, at))
    # A towel over the edge.
    e = x + (.42 if n != 1 else -.42); path = np.array([[0, .802, .12], [0, .8, .2], [0, .797, .252], [0, .77, .262], [0, .6, .262], [0, .5, .266]]); fold = np.linspace(-.085, .085, 9)
    g = np.array([[[e + k, q[1] + .004, TABLE + q[2] + .006 * math.sin(k * 60 + n) * (i / 5)] for k in fold] for i, q in enumerate(smooth_line(path, 14))]); sheet(g, np.stack([g[..., 0], g[..., 1] + g[..., 2]], -1), rgb([0xf1ece2, 0xb9c7c4, 0xd9b9a6][n]), 'canvas', False, 'rear')
    # The chair: crossed legs, arms, and canvas for seat and back. Its back is to the passage.
    t, at = r.normal(0, .3), (x + r.normal(0, .08), 0, TABLE + .66); wood = rgb(0x2a2320) if n % 2 else rgb(0x8a6038); cloth = rgb(0x26262b) if n != 1 else rgb(0x8f1f24); move = (t, at)
    for s in (-1, 1):
        for a0, b0 in (([-.24, .02, s * .19], [.24, .62, s * .19]), ([.24, .02, s * .19], [-.24, .62, s * .19])): tube([a0, b0], .0135, wood, 'lumber', 8, 'rear', True, move)
        tube([[s * .25, .6, .2], [s * .25, 1.17, .22]], .0145, wood, 'lumber', 8, 'rear', True, move); tube([[s * .25, .6, -.2], [s * .25, .85, -.2]], .0135, wood, 'lumber', 8, 'rear', True, move)
        tube([[s * .25, .87, -.24], [s * .25, .87, .24]], .019, wood, 'lumber', 8, 'rear', True, move, .6); tube([[s * .25, .02, -.24], [s * .25, .02, .24]], .0135, wood, 'lumber', 8, 'rear', True, move)
    k = np.linspace(-1, 1, 11); d = np.linspace(-1, 1, 7)
    for flip in (False, True):
        o = .003 if flip else -.003
        g = np.array([[[u * .235, .6 - .035 * (1 - u * u) + o, q * .2] for u in k] for q in d]); sheet(g, g[..., [0, 2]], cloth, 'canvas', not flip, 'rear', move)
        g = np.array([[[u * .25, 1.05 + q * .095, .222 + .03 * (1 - u * u) + o * 2] for u in k] for q in d]); sheet(g, g[..., :2], cloth, 'canvas', not flip, 'rear', move)
for bx, by in bulbs:
    lathe([(.024, 0), (.026, -.012), (.03, -.014)], (0, 0, 0), CHROME, 'plain', 8, place='rear'); q = kit.parts[-1]['v']; kit.parts[-1]['v'] = np.stack([q[:, 0] + bx, q[:, 2] + by, DEEP + .092 + q[:, 1]], 1); kit.parts[-1]['f'] = kit.parts[-1]['f'][:, ::-1]

# Cases on wheels with metal edges, ball corners, handles and latches.
def case(w, h, d, x, y, z, turn=0., colour=0x1f2126):
    at = np.array([x, y, z]); put = lambda q: turned([q], turn, at)[0]
    box(w, h, d, put([0, h / 2, 0]), rgb(colour), 'case', turn, step=.14)
    for a in (-1, 1):
        for b in (-1, 1):
            box(w + .008, .026, .026, put([0, h / 2 + a * (h / 2 - .008), b * (d / 2 - .008)]), rgb(0xb7b9bd), 'plain', turn, step=.2); box(.026, h + .008, .026, put([a * (w / 2 - .008), h / 2, b * (d / 2 - .008)]), rgb(0xb7b9bd), 'plain', turn, step=.2)
            box(.026, .026, d + .008, put([a * (w / 2 - .008), h / 2 + b * (h / 2 - .008), 0]), rgb(0xb7b9bd), 'plain', turn, step=.2)
            for c in (-1, 1): ball(.029, put([a * w / 2 * .985, h / 2 + b * h / 2 * .97, c * d / 2 * .975]), rgb(0xd0d2d6), 'plain', 8)
    for s in (-1, 1):
        box(w + .004, .02, .012, put([0, h * .72, s * d / 2]), rgb(0xa9abb0), 'plain', turn); box(.012, .02, d + .004, put([s * w / 2, h * .72, 0]), rgb(0xa9abb0), 'plain', turn)
        for dx in (-w * .3, w * .3): box(.1, .11, .008, put([dx, h * .7, s * (d / 2 + .003)]), rgb(0xc4c6ca), 'plain', turn); ball(.022, put([dx, h * .7, s * (d / 2 + .01)]), rgb(0x6c6e73), 'plain', 8, (1, 1, .4))
        box(.17, .1, .006, put([0, h * .42, s * (d / 2 + .002)]), rgb(0x3a3c40), 'plain', turn); tube([put([-.06, h * .43, s * (d / 2 + .02)]), put([.06, h * .43, s * (d / 2 + .02)])], .009, RUBBER, 'plain', 8, None, True)
        box(.008, .1, .17, put([s * (w / 2 + .002), h * .42, 0]), rgb(0x3a3c40), 'plain', turn); tube([put([s * (w / 2 + .02), h * .43, -.06]), put([s * (w / 2 + .02), h * .43, .06])], .009, RUBBER, 'plain', 8, None, True)
    # A strip of white tape with some writing.
    g = np.array([[put([-w * .14 + k * .2, h * .16 + j * .045, d / 2 + .004]) for k in (0, 1)] for j in (0, 1)]); sheet(g, np.zeros((2, 2, 2)), rgb(0xe9e4d6), 'canvas', False)
    if y > .05:
        return
    for a in (-1, 1):
        for b in (-1, 1): e = put([a * (w / 2 - .1), -.045, b * (d / 2 - .1)]); tube([e - [.014, 0, 0], e + [.014, 0, 0]], .045, RUBBER, 'plain', 16, None, True)
def wheels(w, h, d, x, y, z, turn=0., colour=0x1f2126):
    case(w, h, d, x, y + .0899, z, turn, colour)
    for a in (-1, 1):
        for b in (-1, 1): e = turned([[a * (w / 2 - .1), -.045, b * (d / 2 - .1)]], turn, (x, y + .0899, z))[0]; tube([e - [.014, 0, 0], e + [.014, 0, 0]], .045, RUBBER, 'plain', 16, None, True)
wheels(1.0, .62, .6, -7.72, 0, -5.12, .06); case(.72, .42, .5, -7.68, .712, -5.12, -.08, 0x2a2430); case(.42, .24, .36, -7.8, 1.134, -5.1, .2)
wheels(1.1, .62, .6, 3.3, 0, -5.02, -.04); case(.7, .45, .52, 3.22, .712, -5.02, .07); wheels(.9, .8, .6, 7.4, 0, -8.5, 0); wheels(1.1, .62, .6, 7.2, 0, -5.05, .1)

# A dress form with a length of cotton pinned to it, on a turned foot.
FORM = (-4.56, -5.62)
form = [(.001, 1.53), (.03, 1.53), (.047, 1.515), (.05, 1.47), (.053, 1.43), (.075, 1.4), (.15, 1.375), (.178, 1.34), (.18, 1.27), (.172, 1.18), (.142, 1.06), (.128, .99), (.14, .93), (.168, .84), (.18, .77), (.172, .7), (.12, .685), (.001, .685)]
for x, z, tint in ((*FORM, 0xd2c3a8), (2.25, -5.05, 0x2f2c30)):
    lathe(form, (x, 0, z), rgb(tint), 'canvas', 30, (1, .72), turn=.4 if x < 0 else 2.); tube([[x, .05, z], [x, .69, z]], .016, rgb(0x6a4a30), 'lumber', 10); lathe([(.001, 1.575), (.018, 1.57), (.024, 1.55), (.012, 1.53)], (x, 0, z), rgb(0x6a4a30), 'lumber', 12)
    for k in range(4): q = k / 4 * TAU + .5; tube([[x, .16, z], [x + .1 * math.cos(q), .1, z + .1 * math.sin(q)], [x + .2 * math.cos(q), .015, z + .2 * math.sin(q)]], [.018, .015, .011], rgb(0x6a4a30), 'lumber', 8, steps=8)
tall, round_ = np.array([q[1] for q in form[::-1]]), np.array([q[0] for q in form[::-1]])
def body(y): return np.where(y > .77, np.interp(y, tall, round_), .18 + .11 * (.77 - y))
a, h = np.linspace(-.4, math.pi * 2 + .1, 46), np.linspace(0, 1, 20); y = 1.31 - h[:, None] * .96 - .09 * np.sin(a)[None] * (1 - h[:, None])
r_ = body(y) + .012 + .028 * ease((1.02 - y) / .5) * (1 + np.sin(a * 8 + 1.2 * h[:, None])) + .01 * h[:, None] * (a / TAU)
sheet(np.stack([FORM[0] + r_ * np.sin(a + 1.2), y, FORM[1] + .74 * r_ * np.cos(a + 1.2)], -1), np.stack(np.broadcast_arrays(a[None] * .18, y), -1), rgb(0xf3eee2), 'canvas', False)
q = np.linspace(-.5, 3.6, 24); tube(np.stack([FORM[0] + .068 * np.cos(q), 1.43 - .02 * np.sin(q), FORM[1] + .058 * np.sin(q)], 1), .004, rgb(0xe8c33a), 'plain', 5, flat=2)

# The board with the order of the looks, a clock and a fire extinguisher on the wall.
box(1.02, 1.3, .03, (-2.46, 1.5, DEEP + .015), rgb(0x8b7355), 'canvas', place='rear', step=.12)
for s in (-1, 1): box(.03, 1.36, .045, (-2.46 + s * .525, 1.5, DEEP + .022), rgb(0x2a2523), 'lumber', place='rear'); box(1.08, .03, .045, (-2.46, 1.5 + s * .665, DEEP + .022), rgb(0x2a2523), 'lumber', place='rear')
def dial(r0, r1, z0, z1, tint):
    a = np.linspace(0, TAU, 33); g = np.array([[[-2.46 + r_ * math.sin(q), 2.88 + r_ * math.cos(q), DEEP + z_] for q in a] for r_, z_ in ((r0, z0), (r1, z1))]); sheet(g, np.zeros((2, 33, 2)), tint, 'plain', False, 'rear')
dial(.001, .15, .03, .03, rgb(0xf0ece2)); dial(.15, .17, .03, .045, rgb(0x1c1b1d)); dial(.17, .17, .045, 0, rgb(0x1c1b1d))
for k in range(12): q = k / 12 * TAU; box(.007, .022, .002, (0, 0, 0), rgb(0x1c1b1d), place='rear'); w_ = kit.parts[-1]['v']; kit.parts[-1]['v'] = np.stack([-2.46 + (w_[:, 1] + .128) * math.sin(q) + w_[:, 0] * math.cos(q), 2.88 + (w_[:, 1] + .128) * math.cos(q) - w_[:, 0] * math.sin(q), DEEP + .032 + w_[:, 2]], 1)
for q, l in ((TAU * .655, .075), (TAU * .86, .11)): tube([[-2.46, 2.88, DEEP + .035], [-2.46 + l * math.sin(q), 2.88 + l * math.cos(q), DEEP + .035]], .005, rgb(0x1c1b1d), 'plain', 5, 'rear')
lathe([(.001, .62), (.02, .62), (.022, .56), (.05, .54), (.072, .5), (.075, .46), (.075, .02), (.07, 0), (.001, 0)], (-7.75, .32, DEEP + .1), rgb(0xb01217), 'plain', 18, place='rear'); tube([[-7.75, .9, DEEP + .1], [-7.68, .88, DEEP + .14], [-7.66, .6, DEEP + .19], [-7.68, .45, DEEP + .18]], .011, RUBBER, 'plain', 7, 'rear', steps=14); box(.12, .02, .03, (-7.75, .95, DEEP + .12), RUBBER, 'plain', place='rear')
# A ladder, a steamer and a crate of water.
for s in (-1, 1):
    tube([[5.6 + s * .2, .01, -4.95], [5.6 + s * .13, 2.3, -4.62]], .02, rgb(0xb9bbbe), 'plain', 6)
for k in range(8): box(.36 - k * .016, .02, .06, (5.6, .28 + k * .26, -4.911 + k * .0375), rgb(0xb9bbbe), 'plain')
box(.3, .24, .3, (-2.0 + .32, .14, -4.98), rgb(0xd8d6d1), 'plain', .2); tube([[-1.62, .26, -4.98], [-1.62, 1.62, -4.98]], .011, CHROME, 'plain', 8); tube([[-1.72, .26, -4.98], [-1.86, .7, -4.9], [-1.8, 1.25, -4.88], [-1.62, 1.56, -4.94]], .013, rgb(0x3a3a3d), 'plain', 8, steps=24)
box(.13, .035, .06, (-1.6, 1.6, -4.92), rgb(0xe9e6e0), 'plain', .2)
# Wires on the floor along the wall, taped down, and tape that shows the way round the corner and out.
for k in range(3):
    u = np.linspace(-8, -1.05, 60); tube(np.stack([u, np.full(60, .007), -4.72 - .03 * k + .03 * np.sin(u * (1.7 + .3 * k) + k)], 1), .0065, RUBBER if k else rgb(0xc4621e), 'plain', 6)
for x in (-2.35, -5.2, -7.0): box(.08, .003, .26, (x, .014, -4.75), rgb(0x8a8d90), 'canvas', .1)
def tape(x0, z0, x1, z1, w=.05, tint=0xf1ede2):
    d = np.array([x1 - x0, z1 - z0]); l = np.linalg.norm(d); n = np.array([-d[1], d[0]]) / l * w / 2; k = np.linspace(0, 1, max(2, int(l / .15)))
    g = np.array([[[x0 + d[0] * t + s * n[0], .0022, z0 + d[1] * t + s * n[1]] for t in k] for s in (-1, 1)]); sheet(g, np.stack(np.broadcast_arrays(k[None] * l, np.array([[0], [w]])), -1), rgb(tint), 'canvas', False)
for k in range(7): tape(-7.3 + k * .95, -7.72, -6.8 + k * .95, -7.72)
for k in range(5): tape(-7.3 + k * .95, -6.12, -6.8 + k * .95, -6.12)
tape(-2.15, -6.92, -1.55, -6.92, .07, 0xe06a2c); tape(-1.75, -6.74, -1.53, -6.93, .07, 0xe06a2c); tape(-1.75, -7.1, -1.53, -6.91, .07, 0xe06a2c)
for s in (-1, 1): tape(-.1, -5.95 - .1 * s, .1, -5.95 + .1 * s, .045, 0xf1ede2)

# ------------------------------------------------------------------ the light

for block in (bpy.data.objects, bpy.data.meshes, bpy.data.lights): [block.remove(b) for b in list(block)]
scene = bpy.context.scene; scene.render.engine = 'CYCLES'; cycles = scene.cycles; cycles.samples = samples; cycles.use_denoising = False; cycles.max_bounces = 5; cycles.diffuse_bounces = 4; cycles.seed = 3
try:
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices(); [setattr(d, 'use', True) for d in p.devices]; cycles.device = 'GPU'
except Exception as problem: print('no graphics card:', problem)
world = bpy.data.worlds.new('dim'); scene.world = world; world.use_nodes = True; world.node_tree.nodes['Background'].inputs[0].default_value = (.5, .55, .7, 1); world.node_tree.nodes['Background'].inputs[1].default_value = .035
to_blender = lambda v: np.stack([v[..., 0], -v[..., 2], v[..., 1]], -1)
def lamp(kind, at, power, colour, look=None, **more):
    l = bpy.data.lights.new(kind, kind); l.energy = power; l.color = colour; [setattr(l, k, v) for k, v in more.items()]; o = bpy.data.objects.new(kind, l); scene.collection.objects.link(o); o.location = to_blender(np.array(at, float))
    if look is not None:
        from mathutils import Vector
        o.rotation_euler = Vector(to_blender(np.array(look, float))).to_track_quat('-Z', 'Y').to_euler()
COOL, WARM, GOLDEN = (.93, .97, 1), (1, .66, .38), (1, .85, .7)
for x, y, z in TUBES: lamp('AREA', (x, y - .01, z), 30, COOL, (0, -1, 0), shape='RECTANGLE', size=1.5, size_y=.06)
for bx, by in bulbs: lamp('POINT', (bx, by, DEEP + .135), .8, WARM, shadow_soft_size=.028)
lamp('AREA', (0, 1.75, DEEP + .02), 70, GOLDEN, (0, 0, 1), shape='RECTANGLE', size=3.7, size_y=3.4)
for s in (-1, 1): lamp('AREA', (s * (OPEN - .02), GATE / 2, BEGIN - REACH / 2), 16, GOLDEN, (-s, 0, -.8), shape='RECTANGLE', size=.12, size_y=GATE)

gx, gz = np.meshgrid(np.linspace(-SIDE, SIDE, 161), np.linspace(DEEP, BEGIN, 47)); kit.add(np.stack([gx, np.full_like(gx, .001), gz], -1), net(47, 161), np.stack([gx, gz], -1), rgb(0x4b4743), 'floor', 'floor')
groups = {'baked': [q for q in kit.parts if q['of'] != 'metal'], 'metal': [q for q in kit.parts if q['of'] == 'metal']}
PLACES = ['front', 'middle', 'rear', 'floor', 'left', 'right']
def place_of(q): return q['place'] or ('rear' if q['v'][:, 2].max() < -7.75 else 'middle')
sizes = {}
for q in kit.parts: sizes[q['of']] = sizes.get(q['of'], 0) + len(q['f'])
print('triangles', dict(sorted(sizes.items(), key=lambda e: -e[1])))
found = {}
for name, parts in groups.items():
    count = np.cumsum([0] + [len(q['v']) for q in parts]); v = np.concatenate([q['v'] for q in parts]); f = np.concatenate([q['f'] + count[i] for i, q in enumerate(parts)])
    # Leave out faces without a size: they have no side to be lit from.
    size = np.linalg.norm(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), axis=1); f = f[size > 1e-9]
    found[name] = dict(count=count, v=v, f=f, uv=np.concatenate([q['uv'] for q in parts]), tint=np.concatenate([q['tint'] for q in parts]), layer=np.concatenate([np.full(len(q['v']), LAYER.get(q['of'], 0)) for q in parts]), place=np.concatenate([np.full(len(q['v']), PLACES.index(place_of(q))) for q in parts]))
    mesh = bpy.data.meshes.new(name); mesh.vertices.add(len(v)); mesh.vertices.foreach_set('co', to_blender(v).ravel()); mesh.loops.add(len(f) * 3); mesh.loops.foreach_set('vertex_index', f.ravel()); mesh.polygons.add(len(f)); mesh.polygons.foreach_set('loop_start', np.arange(len(f)) * 3); mesh.update(calc_edges=True); mesh.validate()
    mesh.polygons.foreach_set('use_smooth', np.ones(len(mesh.polygons), bool)); mesh.update()
    print(name, len(v), 'points', len(f), 'faces', 'kept' if len(mesh.polygons) == len(f) else f'only {len(mesh.polygons)}')
    colour = mesh.color_attributes.new('tint', 'FLOAT_COLOR', 'POINT'); colour.data.foreach_set('color', np.concatenate([found[name]['tint'], np.ones((len(v), 1))], 1).ravel().astype(np.float32))
    lit = mesh.color_attributes.new('light', 'FLOAT_COLOR', 'POINT'); mesh.color_attributes.active_color = lit
    m = bpy.data.materials.new(name); m.use_nodes = True; tree = m.node_tree; bsdf = tree.nodes['Principled BSDF']; bsdf.inputs['Roughness'].default_value = 1; bsdf.inputs['Specular IOR Level'].default_value = 0
    a = tree.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'tint'; tree.links.new(a.outputs[0], bsdf.inputs['Base Color']); mesh.materials.append(m)
    o = bpy.data.objects.new(name, mesh); scene.collection.objects.link(o); found[name]['object'] = o
# The polished floor throws light back.
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, -(BEGIN + DEEP) / 2, -.004)); floor = bpy.context.object; floor.scale = (SIDE * 2, BEGIN - DEEP, 1); m = bpy.data.materials.new('floor'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.05, .046, .044, 1); m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .3; floor.data.materials.append(m)
scene.render.bake.target = 'VERTEX_COLORS'; scene.render.bake.use_pass_color = False; scene.render.bake.use_pass_direct = scene.render.bake.use_pass_indirect = True
def baked(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'})
    data = np.zeros(len(o.data.vertices) * 4, np.float32); o.data.color_attributes['light'].data.foreach_get('color', data); return data.reshape(-1, 4)[:, :3]
for name in found:
    # Light falls on one side of a face only. Bake both; the brighter side of each part is the one that is seen.
    q = found[name]; o = q['object']; light = baked(o); o.data.flip_normals(); behind = baked(o); turned_over = 0
    for i in range(len(q['count']) - 1):
        r = slice(q['count'][i], q['count'][i + 1])
        if behind[r].sum() > light[r].sum(): light[r] = behind[r]; own = (q['f'][:, 0] >= r.start) & (q['f'][:, 0] < r.stop); q['f'][own] = q['f'][own][:, ::-1]; turned_over += 1
    seen = light * q['tint']; print(name, 'light', np.percentile(light.mean(1), [5, 25, 50, 75, 95, 99.5]).round(3), 'dark points', round(float((light.mean(1) < 1e-4).mean()), 4), 'turned over', turned_over, 'of', len(q['count']) - 1)
    q['seen'], q['light'] = seen, light

# ------------------------------------------------------------------ the file for the page

import struct
MOST, BEND, RANGE = 1.6, 2.4, 32
views, accessors, meshes, blob = [], [], [], bytearray()
def store(a, kind, code, target):
    while len(blob) % 4: blob.append(0)
    views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': a.nbytes, 'target': target}); blob.extend(a.tobytes())
    e = {'bufferView': len(views) - 1, 'componentType': code, 'count': len(a), 'type': kind}
    if kind == 'VEC3' and code == 5126: e.update(min=a.min(0).tolist(), max=a.max(0).tolist())
    accessors.append(e); return len(accessors) - 1
def mesh_of(name, v, f, colour, uv=None, normal=None):
    own, f = np.unique(f, return_inverse=True); f = f.reshape(-1, 3); at = {'POSITION': store(v[own].astype('<f4'), 'VEC3', 5126, 34962), 'COLOR_0': store(np.clip(colour[own], 0, 1).astype('<f4'), 'VEC4', 5126, 34962)}
    if uv is not None: at['TEXCOORD_0'] = store((np.round(uv[own] * 512) / 512 / RANGE).astype('<f4'), 'VEC2', 5126, 34962); assert uv[own].max() < RANGE, uv[own].max()
    if normal is not None: at['NORMAL'] = store(normal[own].astype('<f4'), 'VEC3', 5126, 34962)
    meshes.append({'name': name, 'primitives': [{'attributes': at, 'indices': store(f.astype('<u4').ravel(), 'SCALAR', 5125, 34963)}]})
for name, q in found.items():
    colour = np.concatenate([(np.clip(q['seen'], 0, MOST) / MOST) ** (1 / BEND), q['layer'][:, None] / 255], 1); normal = None
    if name == 'metal':
        n = np.cross(q['v'][q['f'][:, 1]] - q['v'][q['f'][:, 0]], q['v'][q['f'][:, 2]] - q['v'][q['f'][:, 0]]); normal = np.zeros_like(q['v']); [np.add.at(normal, q['f'][:, k], n) for k in range(3)]; normal /= np.linalg.norm(normal, axis=1)[:, None] + 1e-12
    for i, place in enumerate(PLACES):
        f = q['f'][q['place'][q['f'][:, 0]] == i]; f = f[q['light'][f].max((1, 2)) > 6e-4]   # what no light reaches, nobody sees
        if len(f): mesh_of(place if name == 'baked' else f'{place}-{name}', q['v'], f, colour, None if normal is not None else q['uv'], normal); print(place, name, len(f), 'triangles')
# What shines, and the glass of the mirrors.
kit.parts = []
for bx, by in bulbs: ball(.0255, (bx, by, DEEP + .108), np.array([.62, .42, .25]), 'plain', 8)
shine = kit.parts; kit.parts = []
for x, y, z in TUBES: box(1.5, .04, .055, (x, y, z), np.array([.765, .8, .825]), step=9)
for name, parts in (('rear-glow', shine), ('middle-glow', kit.parts)):
    count = np.cumsum([0] + [len(q['v']) for q in parts]); v = np.concatenate([q['v'] for q in parts]); mesh_of(name, v, np.concatenate([q['f'] + count[i] for i, q in enumerate(parts)]), np.concatenate([np.concatenate([q['tint'] for q in parts]), np.ones((len(v), 1))], 1))
v, f = [], []
for x, y, z, w, h in glass: f += [[len(v), len(v) + 1, len(v) + 2], [len(v), len(v) + 2, len(v) + 3]]; v += [[x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z]]
mesh_of('glass', np.array(v), np.array(f), np.array([[a, b, 0, 1] for _ in glass for a, b in ((0, 0), (1, 0), (1, 1), (0, 1))], float))
while len(blob) % 4: blob.append(0)
text = json.dumps({'asset': {'version': '2.0', 'copyright': 'GPL-3.0-only, 2026 AIB Inc.'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(meshes)))}], 'nodes': [{'name': m['name'], 'mesh': i} for i, m in enumerate(meshes)], 'meshes': meshes, 'accessors': accessors, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
open(f'{out}/room.glb', 'wb').write(struct.pack('<4sIIII', b'glTF', 2, 28 + len(text) + len(blob), len(text), 0x4E4F534A) + text + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
bpy.ops.wm.save_as_mainfile(filepath=f'{out}/room.blend')
