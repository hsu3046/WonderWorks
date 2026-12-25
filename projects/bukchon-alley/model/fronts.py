"""Houses along the streets that lead away: generated pictures on real walls, with windows that sink in and boxes that stand out."""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
from kit import *
from openings import BANDS, CUT, OPENINGS, UNIT
from roof import LIME, ridge
from street import ground

IRON = paint('2b2c2e')
STEEL = paint('b9bbb8')
SINK = dict(glass=.11, door=.17, out=-.36)
# A window lights up sooner or later; the step travels in `aux`, where the page reads it as polish as well.
turns = np.random.default_rng(1733)


def front(name, a, b, z, h, crop=(0, 1, 0, 1), flip=False, tint=(1, 1, 1), step=1., deep=1., skirt=.8, still=False):
    """One picture on the wall from a to b, which faces right of travel. crop: left, right, top, bottom of the sheet."""
    a, b = np.array(a, float), np.array(b, float)
    w = float(np.linalg.norm(b-a))
    x0, x1, y0, y1 = crop
    y1 = min(y1, CUT) if name.startswith('front') else y1
    cut = CUT if name.startswith('front') else 1.
    tint = np.asarray(tint, float)

    def uv(x, up):
        s = np.asarray(x)/w
        s = 1-s if flip else s
        y = y1+(y0-y1)*(np.asarray(up)-z)/h
        return np.stack([np.clip(x0+(x1-x0)*s, .001, .999), np.clip(1-y/cut, .001, .999)], -1)

    def patch(p, normal, at_uv, aux=0.):
        """A quad with its own picture coordinates, split for the baked light."""
        p, t = np.asarray(p, float), np.asarray(at_uv, float)
        m = max(2, int(np.ceil(np.linalg.norm(p[1]-p[0])/step))+1)
        n = max(2, int(np.ceil(np.linalg.norm(p[3]-p[0])/step))+1)
        i, j = np.meshgrid(np.linspace(0, 1, m), np.linspace(0, 1, n), indexing='ij')
        mix = lambda q: (q[0]*(1-i[..., None])+q[1]*i[..., None])*(1-j[..., None])+(q[3]*(1-i[..., None])+q[2]*i[..., None])*j[..., None]
        emit(mix(p), np.broadcast_to(np.asarray(normal, float), (m, n, 3)), mix(t).reshape(-1, 2), name, tint, grid_index(m, n), aux)

    holes = []
    for l, t, r, d, what in OPENINGS[name]:
        l, r, t, d = l/UNIT, r/UNIT, t/UNIT, d/UNIT
        if still or l < x0-.002 or r > x1+.002 or t < y0-.002 or d > y1+.002:
            continue
        l, r = (l-x0)/(x1-x0)*w, (r-x0)/(x1-x0)*w
        if flip:
            l, r = w-r, w-l
        lo, hi = z+h*(y1-d)/(y1-y0), z+h*(y1-t)/(y1-y0)
        holes.append((max(l, .03), min(r, w-.03), max(lo, z+.02), min(hi, z+h-.03), what))
    with at(**facing(a, b)):
        with at(axes=np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]])):
            parts = state['chunk'].parts
            k = len(parts)
            outline = [(0, z), (w, z), (w, z+h), (0, z+h)]
            polygon(outline, name, tint, step=step, holes=[[(l, lo), (r, lo), (r, hi), (l, hi)] for l, r, lo, hi, _ in holes], aux=.1)
            for i in range(k, len(parts)):
                p, n, t, m, c, x, tri = parts[i]
                parts[i] = (p, n, uv(t[:, 0], t[:, 1]), m, c, x, tri)
        for l, r, lo, hi, what in holes:
            y = SINK[what]*deep
            gloss = -.70-.30*turns.uniform() if what != 'door' else .3
            corner = lambda q: uv(*q)
            patch([(l, y, lo), (r, y, lo), (r, y, hi), (l, y, hi)], (0, -1, 0), [corner(q) for q in ((l, lo), (r, lo), (r, hi), (l, hi))], gloss if what == 'glass' else .3)
            # The sides of a recess carry on the wall beside it, those of a box its own edge.
            e, o = (.02, .02+abs(y)) if what != 'out' else (-.02-abs(y), -.02)
            for q, normal, t in ((((l, 0, lo), (l, y, lo), (l, y, hi), (l, 0, hi)), (1, 0, 0), ((l-e, lo), (l-o, lo), (l-o, hi), (l-e, hi))),
                                 (((r, 0, lo), (r, y, lo), (r, y, hi), (r, 0, hi)), (-1, 0, 0), ((r+e, lo), (r+o, lo), (r+o, hi), (r+e, hi))),
                                 (((l, 0, lo), (r, 0, lo), (r, y, lo), (l, y, lo)), (0, 0, 1), ((l, lo-e), (r, lo-e), (r, lo-o), (l, lo-o))),
                                 (((l, 0, hi), (r, 0, hi), (r, y, hi), (l, y, hi)), (0, 0, -1), ((l, hi+e), (r, hi+e), (r, hi+o), (l, hi+o)))):
                patch(q, np.asarray(normal)*np.sign(y), [corner(v) for v in t], .3)
            if what == 'glass' and hi-lo > .5:
                # A sill of its own throws the first line of shade.
                box(l-.05, r+.05, -.07, .02, lo-.06, lo, 'concrete', paint('9d9a92', 'concrete'), step=0, bevel=.008)
        if skirt:
            box(0, w, -.02, .25, z-skirt, z+.02, 'concrete', paint('85837c', 'concrete'), step=1.2, bevel=.01)
    return w


def band(name, k, x0=0., x1=1.):
    """The crop for one of the three walls on a sheet of walls."""
    t, d = BANDS[name][k]
    return x0, x1, t/UNIT, d/UNIT


def plain(a, b, z, h, mat, col, step=1.4):
    a, b = np.array(a, float), np.array(b, float)
    with at(**facing(a, b)), at(axes=np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]])):
        w = float(np.linalg.norm(b-a))
        polygon([(0, z), (w, z), (w, z+h), (0, z+h)], mat, col, step=step, uv0=(a[0] % 7, 0))


def deck(corners, z, seed, near=True):
    """What Seoul keeps on flat roofs: green waterproof paint, a stair hut, a water tank, coolers, racks and rails."""
    r = np.random.default_rng(seed)
    q = np.asarray(corners, float)
    c = q.mean(0)
    inner = c+(q-c)*(1-.22/np.linalg.norm(q-c, axis=1, keepdims=True))
    green = [paint('4c7a5c', 'concrete'), paint('7d7f79', 'concrete'), paint('5b7f63', 'concrete')][seed % 3]
    with at(**facing(q[0], q[1])):
        polygon((inner-q[0])@state['frames'][-1][1][:2, :2].T, 'concrete', green, z=z-.55, step=1.6)
    for a, b in zip(q, np.roll(q, -1, 0)):
        with at(**facing(a, b)):
            w = float(np.linalg.norm(b-a))
            box(-.08, w+.08, -.08, .20, z-.04, z+.07, 'concrete', paint('a19e95', 'concrete'), step=1.4, bevel=.015)
            quad((w, .20, z-.6), (0, .20, z-.6), (0, .20, z), (w, .20, z), 'concrete', paint('8a887f', 'concrete'), step=1.4)
            if near and (seed+int(a[0])) % 2:
                xs = np.arange(.05, w, 1.15)
                rods(np.c_[xs, xs*0+.06, xs*0+z], np.c_[xs, xs*0+.06, xs*0+z+.85], .017, .017, 'plain', IRON*1.4, 5)
                for up in (.45, .85):
                    rods([(0, .06, z+up)], [(w, .06, z+up)], .017, .017, 'plain', IRON*1.4, 5)
    with at(c[0], c[1], z-.55, facing(q[0], q[1])['angle']):
        x, y = r.uniform(-1.6, -.4), r.uniform(-.6, 1.2)
        wall = paint(['b9b2a0', 'a9553f', 'c8c5ba'][seed % 3], 'plaster')
        box(x-1.2, x+1.2, y-1.1, y+1.1, 0, 2.35, 'plaster', wall, step=1.2, bevel=.02)
        box(x-1.35, x+1.35, y-1.25, y+1.25, 2.35, 2.5, 'concrete', paint('a19e95', 'concrete'), step=1.4, bevel=.02)
        box(x-.4, x+.4, y-1.13, y-1.09, 0, 1.95, 'plain', paint('71787a'), step=0, bevel=.004)
        x, y = r.uniform(1.4, 2.4), r.uniform(-1.2, 1.4)
        tank = paint(['2f6f9c', 'c9a63c', '3b7aa0'][seed % 3])
        for dx in (-.45, .45):
            box(x+dx-.06, x+dx+.06, y-.5, y+.5, 0, .5, 'plain', IRON, step=0)
        lathe([(.0, .5), (.60, .5), (.64, .9), (.66, 1.0), (.64, 1.1), (.63, 1.5), (.52, 1.7), (.16, 1.8), (.0, 1.8)], 'plain', tank, 18 if near else 9, (x, y, 0), aux=-.1)
        if not near:
            return
        from far import fan_unit
        for k in range(1+seed % 2):
            fan_unit(x-2.6+k*1.05, y-2.0, .1, .82, .62, 1)
        x = r.uniform(-2.8, -2.)
        rods([(x, -1.5, 0), (x, .6, 0)], [(x, -1.5, 2.1), (x, .6, 2.1)], .02, .02, 'plain', STEEL, 5)
        rods([(x, -1.5, 2.05), (x, -1.5, 1.8)], [(x, .6, 2.05), (x, .6, 1.8)], .008, .008, 'plain', STEEL, 4)
        rods([(x+4, 1.8, 0)], [(x+4, 1.8, 3.6)], .016, .012, 'plain', STEEL, 5)
        rods([(x+3.6, 1.8, 3.3+.12*k) for k in range(3)], [(x+4.4, 1.8, 3.3+.12*k) for k in range(3)], .006, .006, 'plain', STEEL, 3)


def block(corners, z, h, sheets, mat='brick', col=paint('7d4a3e', 'brick'), seed=0, step=1., near=True):
    """A house on a counter-clockwise outline. sheets: for each side a picture's name, a dict for front(), or None."""
    q = [np.asarray(c, float) for c in corners]
    for a, b, s in zip(q, q[1:]+q[:1], sheets):
        if s is None:
            plain(a, b, z-.8, h+.8, mat, col, 1.4 if near else 3.)
        else:
            more = dict(name=s) if isinstance(s, str) else dict(s)
            front(more.pop('name'), a, b, z, h, step=more.pop('step', step), **more)
    deck(q, z+h, seed, near)


def tile_slope(a, b, z, run, slope=.42, over=.75, tint=paint('484b4f', 'clay'), sag=.09, pitch=.30, lift=.16, near=True):
    """One slope of a tiled roof over the eave line a to b, seen from its right: rows of round tiles with lime at their ends."""
    a, b = np.array(a, float), np.array(b, float)
    with at(**facing(a, b)):
        w = float(np.linalg.norm(b-a))
        L0, L1 = -.45, w+.45
        n = max(4, round((L1-L0)/pitch))
        across = np.linspace(0, n, n*(6 if near else 4)+1)
        t = np.linspace(0, 1, 7 if near else 4)
        y = -over+(run+over)*t
        x = L0+(L1-L0)*across/n
        phase = across % 1
        d = np.abs(phase-np.round(phase))
        # Round covers stand on shallow pans.
        bump = np.where(d < .27, np.sqrt(np.maximum(1-(d/.27)**2, 0))*.075, 0)-.02*np.sin(np.pi*phase)
        end = np.exp(-(np.minimum(x-L0, L1-x)/1.6)**2)
        bed = lambda x_, e, y_: z+(y_+over)*slope-over*slope+sag*((2*(y_+over)/(run+over)-1)**2-1)*1.2+lift*e*np.exp(-((y_+over)/1.4)**2)
        X, Yy = np.meshgrid(x, y, indexing='ij')
        Z = bed(X, end[:, None], Yy)+bump[:, None]
        old = 1+.16*fbm(np.stack([X, Yy, X*0+a[0]], -1).reshape(-1, 3), 1.4, 3, 5)
        sheet(np.stack([X, Yy, Z], -1), 'clay', tint*old[:, None], aux=.1)
        # Lime plugs under the eave, the board behind them, rafters and a dark ceiling.
        xs = L0+(L1-L0)*np.arange(n+1)/n
        e = np.exp(-(np.minimum(xs-L0, L1-xs)/1.6)**2)
        zz = bed(xs, e, -over)
        rods(np.c_[xs, xs*0-over-.012, zz+.012], np.c_[xs, xs*0-over+.10, zz+.012+.04], .078, .078, 'clay', tint, 14 if near else 5, 'a', ('plaster', LIME))
        edge = np.stack([x, x*0-over+.05, bed(x, end, -over)-.05], 1)[::3]
        beam(edge[:-1], edge[1:], .05, .09, 'wood', paint('3a2a20', 'wood'))
        if not near:
            return
        k = max(3, round(w/.42))
        xr = np.linspace(.1, w-.1, k)
        rods(np.c_[xr, xr*0-over+.16, xr*0+z-(over-.16)*slope-.13], np.c_[xr, xr*0+.25, xr*0+z+.25*slope-.13], .05, .05, 'wood', paint('46342a', 'wood'), 6, 'a', ('plaster', LIME*.9))
        quad((w+.4, .2, z-.02), (-.4, .2, z-.02), (-.4, -over+.05, z-over*slope-.05), (w+.4, -over+.05, z-over*slope-.05), 'wood', paint('3a2a20', 'wood'), step=1.)


def tiled(a, b, depth, z, slope=.42, over=.75, back=True, gable=paint('cfccc2', 'plaster'), tint=paint('484b4f', 'clay'), near=True):
    """A gabled hanok roof whose front eave runs from a to b."""
    a, b = np.array(a, float), np.array(b, float)
    u = (b-a)/np.linalg.norm(b-a)
    inward = np.array([-u[1], u[0]])
    run = depth/2
    tile_slope(a, b, z, run, slope, over, tint, near=near)
    c, d = b+inward*depth, a+inward*depth
    if back:
        tile_slope(c, d, z, run, slope, over, tint, near=False)
    top = z+run*slope
    m0, m1 = a+inward*run-u*.55, b+inward*run+u*.55
    n = max(4, int(np.linalg.norm(m1-m0)/.5))
    t = np.linspace(0, 1, n+1)[:, None]
    line = np.c_[m0+(m1-m0)*t, top+.10+.14*(2*t[:, 0]-1)**4]
    ridge(line, 4 if near else 2, .13, .085, tint, skirt=.16)
    for p, q, s in ((a, d, -1), (b, c, 1)):
        k = p+(q-p)*.5
        n_ = np.array([*(u*s), 0])
        emit([np.r_[p, z-.05], np.r_[q, z-.05], np.r_[k, top-.05]], np.tile(n_, (3, 1)), [(0, 0), (depth, 0), (depth/2, run*slope)], 'plaster', gable, [[0, 1, 2]], both=True)
        # Barge boards.
        o = np.r_[u*s*.42, 0]
        for e in (p, q):
            out = (e-k)/np.linalg.norm(e-k)
            beam([np.r_[e+out*over, z-over*slope-.05]+o], [np.r_[k, top+.02]+o], .05, .22, 'wood', paint('4a3529', 'wood'))
        rods([np.r_[p, z-.12]-[0, 0, .1]], [np.r_[q, z-.12]-[0, 0, .1]], .08, .08, 'wood', paint('4a3529', 'wood'), 8)


def hanok(a, b, depth, z, k, h=2.85, x0=0., x1=1., flip=False, sides=True, **roof):
    """A house wall on the street with one of the pictured walls and a tiled roof above it."""
    front('walls-hanok', a, b, z, h, band('walls-hanok', k, x0, x1), flip, step=.8)
    a, b = np.array(a, float), np.array(b, float)
    u = (b-a)/np.linalg.norm(b-a)
    n = np.array([-u[1], u[0]])
    if sides:
        front('walls-hanok', b, b+n*depth, z, h, band('walls-hanok', 0, 0, min(1., depth/9)), step=1.4)
        front('walls-hanok', a+n*depth, a, z, h, band('walls-hanok', 0, 0, min(1., depth/9)), step=1.4)
        plain(b+n*depth, a+n*depth, z-.8, h+.8, 'plaster', paint('c9c5ba', 'plaster'))
    tiled(a, b, depth, z+h+.10, **roof)


def garden(a, b, k, z=None, h=2.5, x0=0., x1=1., flip=False, cap=False, step=1., thick=.3):
    """A garden wall with the lane on its right; `cap` lays small tiles along the top."""
    a, b = np.array(a, float), np.array(b, float)
    z = float((ground(*a)+ground(*b))/2) if z is None else z
    w = front('walls-garden', a, b, z, h, band('walls-garden', k, x0, x1), flip, step=step)
    with at(**facing(a, b)):
        quad((w, thick, z-.5), (0, thick, z-.5), (0, thick, z+h), (w, thick, z+h), 'concrete', paint('8f8d85', 'concrete'), step=1.6)
        if cap:
            box(-.05, w+.05, -.13, thick+.13, z+h, z+h+.07, 'clay', paint('53575f', 'clay'), step=1., bevel=.03)
            xs = np.arange(.1, w, .24)
            for s, y0, y1 in ((1, -.17, thick/2), (-1, thick+.17, thick/2)):
                rods(np.c_[xs, xs*0+y0, xs*0+z+h+.06], np.c_[xs, xs*0+y1, xs*0+z+h+.22], .055, .055, 'clay', paint('4b4f55', 'clay'), 12, 'a', ('plaster', LIME))
            rods([(-.08, thick/2, z+h+.24)], [(w+.08, thick/2, z+h+.24)], .085, .085, 'clay', paint('4b4f55', 'clay'), 9, 'ab')
        else:
            box(-.04, w+.04, -.05, thick+.05, z+h, z+h+.09, 'concrete', paint('a09d94', 'concrete'), step=1.2, bevel=.012)


def balcony(a, b, x0, x1, z, out=.75):
    """A slab and a steel rail in front of a window of front()."""
    with at(**facing(a, b)):
        box(x0, x1, -out, 0, z-.16, z, 'concrete', paint('aaa79e', 'concrete'), step=.8, bevel=.012)
        green = paint('7f9a8c')
        for p, q in (((x0+.03, 0), (x0+.03, -out+.03)), ((x0+.03, -out+.03), (x1-.03, -out+.03)), ((x1-.03, -out+.03), (x1-.03, 0))):
            p, q = np.array(p), np.array(q)
            for up, r in ((.98, .024), (.12, .014)):
                rods([(*p, z+up)], [(*q, z+up)], r, r, 'plain', green, 6)
            k = max(2, int(np.linalg.norm(q-p)/.13))
            s = p+(q-p)*np.linspace(0, 1, k+1)[:, None]
            rods(np.c_[s, np.full(k+1, z)], np.c_[s, np.full(k+1, z+.98)], .009, .009, 'plain', green, 4)


def pots(a, b, xs, seed=0):
    """Flower pots at the foot of a wall, some with a plant left in them."""
    r = np.random.default_rng(seed)
    from tree import spray
    with at(**facing(a, b)):
        frame = list(state['frames'])
    for x in xs:
        s = r.uniform(.11, .19)
        p = np.array([x, -.28-r.uniform(0, .12), 0.])
        for o, axes in reversed(frame):
            p = o+p@axes
        p[2] = float(ground(p[0], p[1]))
        col = paint(['8a4a33', '4a4d50', 'a8a49a', '2f5f7a', '9a5b3d'][r.integers(0, 5)])
        lathe([(s*.72, 0), (s*.95, s*1.5), (s*1.06, s*1.5), (s*1.06, s*1.7), (s*.93, s*1.7), (s*.9, s*1.5), (.0, s*1.45)], 'plain', col, 14, tuple(p), aux=.3)
        if r.uniform() < .7:
            spray(p+[0, 0, s*1.7+s*.9], s*1.35, 40, .13, r, up=.9, tint=(.95, 1.25, .7))
