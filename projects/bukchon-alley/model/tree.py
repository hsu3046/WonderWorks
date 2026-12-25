"""The old juniper over the wall, the pollarded tree at the bend, and small evergreens.

The juniper's limbs and the outline of its crown were measured from matched photographs. The crown is
grown inside those outlines, then joined to the limbs by twigs. Leaves are textured cards that never
enter Cycles: their light comes from a density grid here, and a sparse set of cards shades the rest.
"""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
from kit import *
from hanok import lights

BARK = paint('7c5c42', 'bark')
cards = []          # (points 4×3, normal 4×3, uv 4×2, tint 4×3) grouped in arrays
clumps = []         # (centre, radius)
grove = [0]         # number of the grove being planted; each is lit on its own
shade = []          # quads that only cast shade while baking

EYES = [
    # Eye, frame of the photograph, outline of the crown: bearings from north and elevations in degrees.
    ((-9.88, 3.94, 2.07),
     [(153, 47), (167.7, 52.8), (189.1, 56.7), (213.7, 56.2), (234.2, 51.6), (248.1, 45.4), (246.4, 30.5), (244.7, 10.1), (243.1, -12.3), (155.8, -3.5), (155.1, 11.7), (154.4, 25.8), (153.4, 42.6)],
     [(179.5, 55.5), (181.1, 53), (179.1, 49), (181.2, 46), (186.3, 45.8), (188.2, 42.2), (189.1, 39.7), (184.4, 36.4), (182.9, 33.3), (183.8, 30.4), (186.3, 28.3), (181.4, 25.9), (182.8, 23), (187.3, 24.9),
      (191.3, 28.1), (194.3, 26.7), (197.2, 22.7), (205, 21.4), (213.2, 21.9), (214, 15.4), (223.5, 13.9), (225, 22.2), (231, 20.5), (232.5, 22.5), (240.3, 21.2), (245.5, 20.3), (246.1, 27.8), (248.1, 45.4), (234.6, 51.5), (214.9, 56.1), (190.9, 56.8)]),
    ((-9.74, 4.14, 2.05),
     [(218.8, 50.1), (233.3, 57), (256.6, 62), (285.3, 62), (308.4, 56.9), (322.9, 50), (319.1, 35.4), (315.7, 15.4), (312.7, -6.4), (228.8, -6.3), (226.9, 8.2), (224.8, 22.7), (222.5, 35.5), (220.1, 45.9)],
     [(218.8, 50.1), (225.2, 53.7), (233.6, 57.1), (244.3, 60.1), (257.4, 62.1), (272.1, 62.7), (286.6, 61.8), (283.9, 58.3), (277.9, 54.3), (272.3, 51.4), (277.6, 47.8), (276.7, 42.4), (273.4, 40.9), (275.9, 36.4), (274.5, 31.6), (269.6, 26.6), (264.9, 21.7),
      (260.7, 23.1), (261.1, 28.4), (253, 28.5), (248.5, 29.8), (243.5, 27.9), (234.8, 23.9), (225.4, 18.6), (224.2, 26.4), (222.9, 33.5), (220.2, 45.3)]),
    ((-9.94, 3.10, 2.11),
     [(270.2, 47), (284.8, 52.8), (306, 56.6), (330.4, 56.1), (350.8, 51.6), (364.7, 45.4), (362.8, 30.6), (361, 10.4), (273.3, -3), (272.5, 12), (271.8, 26), (270.6, 42.7)],
     [(270.2, 47), (276.6, 50), (284.6, 52.8), (294.3, 55.1), (305.5, 56.6), (317.7, 57), (329.7, 56.2), (340.7, 54.4), (338.9, 53.4), (333, 53), (330.3, 49.6), (320.3, 46.9), (310.4, 47.5), (309.2, 50.9), (300.7, 51.7), (296.2, 48.9), (295.2, 44.5),
      (290.1, 42.1), (293.3, 37.1), (291.5, 30.3), (285.2, 24.7), (279.5, 22.1), (274.6, 22), (271.9, 24.2), (271.5, 31), (270.6, 42.4)]),
]
# (points, radius at the start, radius at the end, lobes)
LIMBS = [
    ([(-14.96, 1.62, 1.30), (-14.92, 1.56, 1.85), (-14.86, 1.42, 2.75), (-14.79, 1.37, 3.80), (-14.71, 1.35, 4.55), (-14.56, 1.20, 5.40), (-14.42, 1.02, 5.95)], .34, .27, 11),
    ([(-14.47, 1.05, 5.75), (-14.24, .74, 6.45), (-14.10, .45, 7.2), (-13.98, .15, 7.95), (-13.80, -.10, 8.7), (-13.6, -.35, 9.6), (-13.5, -.4, 10.6)], .23, .07, 8),
    ([(-14.62, 1.22, 5.50), (-14.50, 1.62, 5.90), (-14.49, 2.12, 6.22), (-14.40, 2.20, 6.74), (-14.29, 2.06, 7.05), (-14.25, 2.35, 8.2), (-14.28, 2.72, 9.05), (-14.2, 3.1, 9.7), (-14.1, 3.6, 10.6)], .17, .05, 7),
    ([(-14.50, 1.55, 5.86), (-14.11, 1.60, 5.95), (-13.45, 1.44, 6.13), (-12.92, 1.15, 6.15), (-12.31, .82, 6.13), (-11.72, .50, 6.24), (-11.32, .26, 6.82), (-10.85, .05, 7.07)], .15, .045, 7),
    ([(-14.74, 1.32, 4.20), (-14.45, 1.22, 4.34), (-14.0, 1.0, 4.29), (-13.42, .66, 4.23), (-12.9, .35, 4.2), (-12.33, .1, 3.99), (-11.87, -.1, 3.86), (-11.38, -.26, 3.85), (-10.92, -.4, 4.0), (-10.74, -.43, 4.45), (-10.82, -.46, 4.9)], .15, .04, 7),
    ([(-14.56, 1.05, 5.45), (-14.04, .66, 5.40), (-13.44, .28, 5.17), (-12.77, -.15, 5.05), (-11.96, -.56, 4.87), (-11.22, -.83, 4.93), (-10.92, -.95, 5.25)], .11, .035, 6),
    ([(-14.26, .72, 6.35), (-14.1, .2, 6.55), (-13.94, -.42, 6.6), (-13.5, -1.2, 6.9), (-13.2, -1.9, 7.4)], .09, .03, 6),
    ([(-14.74, 1.45, 4.42), (-14.95, 1.75, 4.55), (-15.31, 2.2, 4.81), (-15.7, 2.82, 5.23), (-16.0, 3.35, 5.5)], .09, .03, 6),
    ([(-14.70, 1.42, 4.80), (-14.70, 1.62, 5.0), (-14.64, 1.9, 5.29), (-14.66, 2.44, 5.47), (-14.62, 3.04, 5.15), (-14.62, 3.66, 4.85)], .12, .04, 6),
    ([(-14.33, 2.1, 7.1), (-14.81, 2.59, 7.47), (-15.28, 3.33, 7.67), (-15.6, 4.2, 8.1)], .08, .03, 6),
    ([(-14.36, 2.15, 6.9), (-13.7, 2.7, 7.2), (-13.0, 3.5, 7.6), (-12.4, 4.4, 8.2), (-12.0, 5.2, 8.7)], .10, .03, 6),
    ([(-14.05, .30, 7.6), (-14.8, -.1, 8.1), (-15.6, .1, 8.6), (-16.4, .5, 9.2)], .10, .03, 6),
    ([(-14.5, 1.6, 5.9), (-15.2, 1.6, 6.6), (-16.1, 1.7, 7.1), (-17.0, 2.0, 7.5)], .10, .03, 6),
    ([(-14.0, .2, 7.9), (-13.2, .4, 8.4), (-12.3, .8, 8.7), (-11.4, 1.5, 9.1)], .09, .03, 6),
]
CENTRE, REACH = np.array([-13.9, 1.9, 7.5]), np.array([5.6, 5.8, 4.3])
LAMPS = [((-14.02, .78, 1.62), 860.), ((-14.22, 2.36, 1.62), 580.), ((-15.6, .9, 1.62), 460.)]
SODIUM = np.array([1., .44, .10])
# The heads lean away from the stone façade behind the tree and have a hood.
LEAN, HOOD = np.array([.21, .42, .88])/np.linalg.norm([.21, .42, .88]), 124.
# They are set for the tree alone; what spills past the crown is one patch under the gate's eave.
LIT = ('juniper', 'stone-yard')


def limb(points, r0, r1, lobes=7, seed=0, twist=1.5, step=.07, flare=0., col=BARK, sides=None, ease=.8, rough=1.):
    """A limb wound from ropes of fibrous bark."""
    p = curve(np.asarray(points, float), step)
    run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    t = run/run[-1]
    p = p+np.stack([noise3(np.c_[run*2.1, run*0, run*0], 1, seed+k) for k in range(3)], 1)*(.03*np.sin(np.pi*np.clip(t*1.4, 0, 1)))[:, None]
    r = (r0+(r1-r0)*t**ease)*(1+.10*noise3(np.c_[run*3, run*0, run*0], 1, seed+9))+flare*np.exp(-run/.22)
    n = sides or int(np.clip(r0*380, 16, 128))
    d = np.gradient(p, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    u = np.cross(d[0], [.3, .2, 1.] if abs(d[0][2]) < .9 else [1., .1, 0])
    a = np.linspace(0, 2*np.pi, n+1)
    rows, dark = [], []
    for i in range(len(p)):
        u = u-d[i]*(u@d[i])
        u /= np.linalg.norm(u)
        v = np.cross(d[i], u)
        w = a+twist*run[i]
        ring = np.stack([np.cos(w), np.sin(w), np.full(n+1, run[i]*.55)], 1)
        warp = .50*noise3(ring, 1.6, seed+3)
        rope = np.abs(np.sin(lobes*.5*(w+warp)))**.6
        fine = np.abs(np.sin(lobes*1.4*(w+warp*1.5)+1.3))
        k = 1+rough*(.30*(rope-.75)+.12*(fine-.6))
        rows.append(p[i]+(np.cos(a)[:, None]*u+np.sin(a)[:, None]*v)*(r[i]*k)[:, None])
        dark.append(.10+.74*rope**1.5+.34*fine)
    q = np.array(rows)
    uv = np.stack([np.broadcast_to(run[:, None], (len(p), n+1)), (a[None]+twist*run[:, None])*r0], -1)
    c = np.asarray(col)*np.array(dark)[..., None]*(1+.12*noise3(q.reshape(-1, 3), 5, seed))[:].reshape(len(p), n+1)[..., None]
    sheet(q, 'bark', c.reshape(-1, 3), uv=uv, closed=True, flip=True, aux=.3)
    return p, r


def within(q, loop):
    return inside(q, np.asarray(loop, float))


def crown(r, wood):
    """Clump centres that agree with every photograph."""
    q = r.uniform(-1, 1, (64000, 3))
    rad = np.linalg.norm(q, axis=1)
    q, rad = q[rad < 1], rad[rad < 1]
    p = CENTRE+q*REACH
    ok = r.uniform(0, 1, len(p)) < np.clip((rad-.35)/.40, .03, 1)
    ok &= p[:, 2] > 3.3
    # Open pockets keep the sky visible between boughs.
    ok &= fbm(p, .42, 2, 77) > -.42
    for eye, frame, outline in EYES:
        d = p-np.array(eye)
        s = np.stack([np.degrees(np.arctan2(d[:, 0], d[:, 1])) % 360, np.degrees(np.arctan2(d[:, 2], np.hypot(d[:, 0], d[:, 1])))], 1)
        far = np.linalg.norm(d, axis=1)
        ok &= far > 4.4
        room = np.degrees(.34/far)
        for turn in (0, 360):
            t = s+(turn, 0)
            fits = within(t, outline)
            for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                fits &= within(t+np.stack([a*room/np.cos(np.radians(s[:, 1])), b*room], 1), outline)
            ok &= ~within(t, frame) | fits
        # Seen from the lane, the boughs stand clear in front of the leaves.
        w = wood-np.array(eye)
        reach = np.linalg.norm(w, axis=1)
        w = w/reach[:, None]
        for i in np.flatnonzero(ok):
            turn = np.arccos(np.clip(w@d[i]/far[i], -1, 1))
            ok[i] = not np.any((turn < .46/far[i]) & (far[i] < reach+.25))
    # Keep clear of the stone building, the restaurant and the hanok roofs.
    c, j = np.array([-12.46, -3.32]), np.array([-17.37, -.96])
    e = (j-c)/np.linalg.norm(j-c)
    side = (p[:, :2]-c)@np.array([-e[1], e[0]])
    ok &= ~((side > -.45) & (p[:, 2] < 10.8)) if (np.array([-14.9, 1.6])-c)@np.array([-e[1], e[0]]) < 0 else ~((side < .45) & (p[:, 2] < 10.8))
    ok &= ~((p[:, 0] < -18.3) & (p[:, 2] < 8.0))
    ok &= ~((p[:, 1] > 5.4) & (p[:, 2] < 6.3))
    p = p[ok]
    keep = np.zeros((0, 3))
    for x in p:
        gap = .52+.12*np.clip((x[2]-6)/4, 0, 1)
        if not len(keep) or np.min(np.linalg.norm(keep-x, axis=1)) > gap:
            keep = np.vstack([keep, x])
    return keep


def spray(c, radius, n, size, r, up=.35, out=None, tint=(1, 1, 1), spread=1.):
    """A cloud of small tufts; the cards of each stand out from its middle like the plumes of a juniper."""
    each = 10
    k = max(1, round(n/each))
    n = k*each
    D = r.normal(size=(k, 3))
    D[:, 2] = D[:, 2]*.85+up*.6
    if out is not None:
        D += np.asarray(out)*.55
    D /= np.linalg.norm(D, axis=1, keepdims=True)
    t = np.repeat(np.arange(k), each)
    small = radius*min(1, 1.1/k**(1/3))
    d = r.normal(size=(n, 3))+D[t]*.85+np.array([0, 0, up*.5])
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    root = c+D[t]*radius*r.uniform(.25, .88, (k, 1))[t]+d*small*r.uniform(0, .5, (n, 1))
    v = d+np.array([0, 0, up*.8])+r.normal(0, .26*spread, (n, 3))
    v /= np.linalg.norm(v, axis=1, keepdims=True)
    side = np.cross(v, r.normal(size=(n, 3)))
    side /= np.linalg.norm(side, axis=1, keepdims=True)
    h = size*r.uniform(.75, 1.25, (n, 1))
    w = h*.46
    q = np.stack([root-side*w, root+side*w, root+side*w+v*h, root-side*w+v*h], 1)
    m = d*.55+D[t]*.5+np.array([0, 0, .25])
    m = np.repeat((m/np.linalg.norm(m, axis=1, keepdims=True))[:, None], 4, 1)
    cell = r.integers(0, 4, n)
    base = np.array([(0, 0), (1, 0), (1, 1), (0, 1)], float)
    base = np.where(r.uniform(size=(n, 1, 1)) < .5, base*[1, 1], [1, 0]+base*[-1, 1])
    uv = (base*.98+.01+np.stack([cell % 2, cell//2], 1)[:, None])*.5
    old = (r.uniform(size=k) < .04)[t]
    c = np.asarray(tint)*r.normal(1, .10, (k, 1))[t]*r.normal(1, .06, (n, 1))*np.where(old[:, None], [1.5, 1.02, .60], [1, 1, 1])
    # Tips are lighter than the shaded inner end.
    c = np.stack([c*.45, c*.45, c*1.12, c*1.12], 1)
    cards.append((q, m, uv, np.clip(c, .1, 2.2), grove[0]))
    clumps.append((np.asarray(c.mean() and root.mean(0)), radius))


def twigs(nodes, skeleton, thick):
    """Join each clump to the nearest wood that is already there; wood thickens with what it carries."""
    nodes = np.asarray(nodes)
    k = len(nodes)
    wood, width = skeleton
    left, parent, anchor = set(range(k)), np.full(k, -1), np.zeros((k, 3))
    best = np.linalg.norm(nodes[:, None]-wood[None], axis=2)
    near = best.argmin(1)
    cost = best.min(1)
    source = np.full(k, -1)
    order = []
    while left:
        i = min(left, key=lambda j: cost[j])
        left.discard(i)
        order.append(i)
        parent[i] = source[i]
        anchor[i] = wood[near[i]] if source[i] < 0 else nodes[source[i]]
        d = np.linalg.norm(nodes-nodes[i], axis=1)
        # Growing outward is cheaper than doubling back.
        away = np.linalg.norm(nodes-CENTRE, axis=1) < np.linalg.norm(nodes[i]-CENTRE)-.2
        d = d*1.12+away*.8
        better = d < cost
        cost = np.where(better, d, cost)
        source = np.where(better, i, source)
    load = np.ones(k)
    for i in reversed(order):
        if parent[i] >= 0:
            load[parent[i]] += load[i]
    r = np.random.default_rng(5)
    for i in order:
        a, b = anchor[i], nodes[i]
        w0, w1 = thick*min(load[i], 14)**.45, thick*.55*min(load[i], 14)**.40
        n = np.linalg.norm(b-a)
        # Old twigs change their mind more than once on the way out.
        q = curve([a, a*.67+b*.33+r.normal(0, .11, 3)*n+np.array([0, 0, -.07*n]), a*.30+b*.70+r.normal(0, .11, 3)*n, b], .13)
        sides = 6 if w0 > .02 else 4
        tube(q, np.linspace(w0, w1, len(q)), 'bark', BARK*r.uniform(.6, .95), sides, aux=.3)


def juniper():
    r = np.random.default_rng(41)
    wood = []
    for k, (points, r0, r1, lobes) in enumerate(LIMBS):
        p, w = limb(points, r0, r1, lobes, seed=10+k, flare=.16 if k == 0 else .02, step=.055 if k == 0 else .075, twist=.42 if k == 0 else .6, rough=1.35 if k == 0 else 1.25)
        wood.append(p[len(p)//4:] if k else p[len(p)//2:])
    for a, b, n in ((-14.95, 1.62, 5),):
        for i in range(n):
            t = i/n*2*np.pi+.4
            limb([(a+np.cos(t)*.20, b+np.sin(t)*.20, 1.72), (a+np.cos(t)*.42, b+np.sin(t)*.42, 1.50), (a+np.cos(t)*.75, b+np.sin(t)*.75, 1.42)], .10, .03, 5, seed=60+i, step=.06)
    c = crown(r, np.concatenate(wood))
    green = np.array([.90, 1.0, .88])
    for x in c:
        o = (x-CENTRE)/REACH
        size = r.uniform(.40, .56)
        spray(x, size, 70, .255, r, out=o*1.3, tint=green*r.normal(1, .08)*(1+.10*np.clip(o[2], -1, 1)))
    # Small tufts that hang from the long low bough.
    for x in ((-12.45, .05, 3.62), (-12.1, .10, 3.50), (-11.75, -.05, 3.55), (-12.9, .3, 3.86), (-10.75, -.5, 4.9), (-10.95, -.55, 4.55), (-10.6, -.35, 4.62)):
        spray(np.array(x), .20, 42, .17, r, up=-.1, tint=green)
        c = np.vstack([c, x])
    twigs(c, (np.concatenate(wood[1:]), None), .0145)
    for p, w in LAMPS:
        lights.append(dict(p=p, w=w, c=tuple(SODIUM), r=.07, aim=LEAN, cone=HOOD, only=LIT))
        lathe([(.0, .0), (.07, .0), (.085, .10), (.07, .11), (.0, .10)], 'plain', paint('222426'), 14, (p[0], p[1], p[2]-.14))
        lathe([(.0, .0), (.062, .0)], 'plain', tuple(SODIUM*2), 14, (p[0], p[1], p[2]-.028), aux=2+30)
    p, q = np.array([-14.05, 1.2, 1.7]), np.array([-15.15, 5.58, 3.84])
    lights.append(dict(p=p, w=900., c=tuple(SODIUM), r=.05, aim=(q-p)/np.linalg.norm(q-p), cone=13.))
    return len(c)


def pollard():
    """The bare tree by the hanok door: knuckled stems and a broom of last summer's shoots."""
    r = np.random.default_rng(8)
    grey = paint('4f433c', 'bark')
    # Measured along sight lines from the lane, then drawn in to stand clear of the eaves.
    eye, k = np.array([-18.93, 5.58, 2.26]), .865
    with at(*(eye*(1-k)), axes=np.eye(3)*k):
        _pollard(r, grey)


def _pollard(r, grey):
    stems = [
        ([(-26.23, 2.96, .95), (-26.25, 3.04, 1.65), (-26.28, 3.14, 2.02), (-26.38, 3.45, 2.4), (-26.45, 3.74, 2.98), (-26.49, 3.91, 3.34), (-26.5, 3.96, 3.73)], .10, .045),
        ([(-26.25, 3.02, 1.5), (-26.2, 2.96, 2.13), (-26.1, 2.99, 2.55), (-26.05, 3.06, 3.16), (-26.0, 3.04, 3.63), (-26.0, 3.07, 4.18)], .075, .03),
        ([(-26.26, 3.09, 1.80), (-26.4, 3.16, 2.55), (-26.55, 3.37, 3.09), (-26.7, 3.66, 3.53), (-26.75, 3.87, 3.97)], .060, .028),
        ([(-26.16, 3.0, 2.7), (-25.95, 3.3, 3.2), (-25.8, 3.5, 3.7), (-25.75, 3.56, 4.2)], .045, .022),
        ([(-26.22, 2.95, 1.7), (-26.3, 2.6, 2.3), (-26.35, 2.35, 3.0), (-26.3, 2.25, 3.7)], .060, .028),
        ([(-26.33, 2.45, 2.7), (-26.6, 2.1, 3.2), (-26.7, 1.95, 3.8)], .040, .020)]
    heads = []
    for k, (p, a, b) in enumerate(stems):
        q, w = limb(p, a, b, 4, seed=80+k, twist=.3, step=.07, col=grey, rough=.6, sides=22, flare=.05 if k == 0 else 0)
        for t in (.55, .78, 1.):
            i = int((len(q)-1)*t)
            rock(q[i], (w[i]*1.7, w[i]*1.7, w[i]*1.5), 'bark', grey*.8, 90+k*3+int(t*9), 5, squash=1., boxy=0.)
            heads += [(q[i], 22 if t == 1 else 12)]
    # Whips leave the knuckle at an angle, bend upwards within a hand's breadth and thin towards the tip.
    ends, tint = [], paint('66544a', 'bark')

    def whip(p0, lean, h, thick, droop=0., n=7):
        t = np.linspace(0, 1, n)[:, None]
        side = np.r_[lean, 0]*h
        sway = np.cumsum(np.r_[np.zeros((1, 3)), r.normal(0, .016, (n-1, 3))*[1, 1, .3]], 0)*h
        p = p0+side*(1.5*t-.62*t**2)+np.array([0, 0, h])*((1-droop)*t+droop*(1.7*t**2-.7*t))+sway
        tube(p, np.linspace(thick, thick*.28, n), 'bark', tint*r.normal(1, .2), 3)
        ends.append(p[-1])
        return p

    for c, n in heads:
        for _ in range(n):
            tall = r.uniform() < .14
            low = not tall and r.uniform() < .24
            h = r.uniform(1.7, 3.1) if tall else r.uniform(.45, 1.7)
            lean = r.normal(0, .10 if tall else .85 if low else .30, 2)
            p = whip(c+r.normal(0, .025, 3), lean, h*(.55 if low else 1), .0056 if tall else .0046, .55 if low else .12)
            for _ in range(r.integers(1, 4)):
                k = r.integers(2, 6)
                whip(p[k], lean*.4+r.normal(0, .45, 2), r.uniform(.12, .42), .0024, .2, 4)
    # A few leaves that never fell.
    q = np.array(ends)[r.integers(0, len(ends), 26)]
    for x in q:
        t = r.uniform(0, 6.28)
        u, v = np.array([np.cos(t), np.sin(t), 0])*.03, np.array([0, 0, -.045])
        emit(np.array([x-u, x+v*.6-u*1.2, x+v*1.7, x+v*.6+u*1.2]), np.tile([np.sin(t), -np.cos(t), .2], (4, 1)), np.zeros(2), 'plain', paint('8a5a34'), [[0, 1, 2], [0, 2, 3]], .5, both=True)
    # The stump beside the step, with its own brush of twigs.
    q, w = limb([(-26.47, 3.8, 1.02), (-26.47, 3.81, 1.56), (-26.47, 3.79, 1.98), (-26.46, 3.77, 2.25), (-26.41, 3.56, 2.42)], .05, .025, 4, seed=99, twist=.4, col=grey*.7, rough=.7, sides=9)
    limb([(-26.47, 3.82, 1.33), (-26.51, 3.98, 1.71), (-26.55, 4.2, 1.94), (-26.58, 4.37, 2.25)], .028, .014, 4, seed=98, twist=.4, col=grey*.7, rough=.7, sides=8)
    for _ in range(70):
        e = r.uniform(.25, 1.2)
        turn = r.uniform(0, 6.28)
        whip(np.array([-26.47, 3.80, 1.10])+r.normal(0, .035, 3), np.array([np.cos(turn), np.sin(turn)])/np.tan(e)*.75, r.uniform(.35, .95)*np.sin(e), .0034, .3, 5)


def bare(x, y, z, h, seed=0, tint='5a4f48', depth=4):
    """A leafless tree in somebody's yard."""
    r = np.random.default_rng(seed)
    grey = paint(tint, 'bark')
    trunk, _ = limb([(x, y, z), (x+.05*h, y, z+.22*h), (x-.02*h, y+.03*h, z+.42*h), (x-.05*h, y+.04*h, z+.62*h)], .022*h, .008*h, 5, seed=seed, step=.25, col=grey)
    a, b, w = [], [], []

    def grow(p, d, n, size):
        for _ in range(3):
            q = p+d*size
            a.append(p), b.append(q), w.append(size*.016)
            p, d = q, d+r.normal(0, .24, 3)+[0, 0, .07]
            d /= np.linalg.norm(d)
            if n:
                e = d+r.normal(0, .62, 3)
                grow(p, e/np.linalg.norm(e), n-1, size*.70)
    for t in np.linspace(.35, 1, 9):
        d = r.normal(size=3)*[1, 1, .4]+[0, 0, .8]
        grow(trunk[int((len(trunk)-1)*t)], d/np.linalg.norm(d), depth if t > .6 else min(depth, 3), h*.082)
    w = np.array(w)
    rods(np.array(a), np.array(b), w, w*.75, 'bark', grey*.8, 4 if depth > 3 else 3, '')
    return np.array(b)


def evergreens():
    """Clipped bushes by the drive and the little pine over the gate wall."""
    from stone import bushes
    r = np.random.default_rng(12)
    for x, y, z, a, b in bushes:
        for k in range(15):
            d = r.normal(size=3)
            d /= np.linalg.norm(d)
            spray(np.array([x, y, z])+d*[a, a, b]*.62, .17, 42, .16, r, up=.6, tint=(.80, 1.05, .85))


def light_leaves(cards):
    """Sky and lamp light on the cards of one grove, marched through a grid of leaf density."""
    q = np.concatenate([c[0] for c in cards]).reshape(-1, 3)
    n = np.concatenate([c[1] for c in cards]).reshape(-1, 3)
    c = np.concatenate([c[0] for c in cards]).mean(1)
    lo, cell = q.min(0)-.5, .16
    size = np.ceil((q.max(0)+.5-lo)/cell).astype(int)
    grid = np.zeros(size)
    e = np.concatenate([v[0] for v in cards])
    area = np.linalg.norm(np.cross(e[:, 1]-e[:, 0], e[:, 3]-e[:, 0]), axis=1)
    np.add.at(grid, tuple(((c-lo)/cell).astype(int).T), area)
    for axis in range(3):
        grid = (np.roll(grid, 1, axis)+2*grid+np.roll(grid, -1, axis))/4
    grid *= .19/cell**3        # leaf area per volume, already times the mean projection

    def through(p, d, reach, steps):
        t = (np.arange(steps)+.5)/steps*reach
        depth = np.zeros(len(p))
        for s in t:
            i = ((p+d*s-lo)/cell).astype(int)
            ok = np.all((i >= 0) & (i < size), axis=1)
            depth[ok] += grid[tuple(i[ok].T)]
        return np.exp(-depth*np.asarray(reach).mean()/steps*.95)
    p = q+n*.10
    sky, total = np.zeros(len(q)), np.zeros(len(q))
    k = 40
    for i in range(k):
        z = (i+.5)/k
        a = i*2.399963
        d = np.array([np.sqrt(1-z*z)*np.cos(a), np.sqrt(1-z*z)*np.sin(a), z])
        w = .45+.55*np.clip(n@d*.5+.5, 0, 1)
        sky += w*through(p, d, 3.6, 16)
        total += w
    # The ground and walls return about a fifth of the sky from below.
    sky = sky/total*(.80+.20*np.clip(n[:, 2], 0, 1))+.07*np.clip(.5-.5*n[:, 2], 0, 1)
    lamp = np.zeros((len(q), 3))
    for pos, watts in LAMPS:
        d = np.array(pos)-p
        s = np.linalg.norm(d, axis=1)
        d /= s[:, None]
        depth = np.zeros(len(p))
        steps = 34
        for j in range(steps):
            x = p+d*(s*(j+.5)/steps)[:, None]
            i = ((x-lo)/cell).astype(int)
            ok = np.all((i >= 0) & (i < size), axis=1)
            depth[ok] += grid[tuple(i[ok].T)]
        t = np.exp(-depth*s/steps*.72)
        wrap = .30+.70*np.clip(np.einsum('ij,ij->i', n, d)*.5+.5, 0, 1)
        up = np.clip((-d@LEAN-np.cos(np.radians(HOOD/2)))*4, 0, 1)
        lamp += (watts/(4*np.pi)*2*wrap*t*up/np.maximum(s, .6)**2/np.pi)[:, None]*SODIUM
    return sky, lamp


def leaves():
    """Everything the page needs to draw the cards."""
    cards.sort(key=lambda c: c[4])
    q, n, uv, tint = (np.concatenate([c[i] for c in cards]).reshape(-1, w) for i, w in ((0, 3), (1, 3), (2, 2), (3, 3)))
    sky, lamp = (np.concatenate(v) for v in zip(*(light_leaves([c for c in cards if c[4] == k]) for k in sorted({c[4] for c in cards}))))
    return dict(p=q, n=n, uv=uv, tint=tint, sky=sky, lamp=lamp)


def shades():
    """A sparse stand-in for the crown: about as much shade as the cut-out cards."""
    q = np.concatenate([c[0] for c in cards])
    r = np.random.default_rng(3)
    mid = q.mean(1, keepdims=True)
    return mid+(q-mid)*np.sqrt(.27) if len(q) else q


def build():
    with chunk('juniper'):
        juniper()
    with chunk('pollard'):
        pollard()
        # Yards behind the hanok at the bend.
        bare(-33.6, 3.2, .8, 7.2, 21)
        bare(-34.4, 8.6, .8, 6.6, 22)
        bare(-24.6, 17.8, 1.0, 6.8, 23)
    evergreens()
