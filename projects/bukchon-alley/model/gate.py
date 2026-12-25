"""House behind the stone gate: rusticated piers, plank doors, tiled walls and the eaves above."""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
from kit import *
from roof import *
from street import ground

STONE = paint('cec7be', 'granite')
IRON = paint('1d1c1c')
WHITE_WASH = paint('d6d2c6', 'plaster')
MAROON = paint('643b3a', 'glaze')
GROUT = paint('b9b2a6', 'concrete')
GATE = facing((-14.67, 5.76), (-11.50, 5.55))


def pier(x0, x1, depth, floor, courses, cap, side_seed):
    """Base block, pitch-faced courses with drafted margins, and a plain cap stone."""
    m = .018
    box(x0+m, x1-m, m, depth, floor-.25, courses[0], 'granite', STONE, bevel=.006, step=.2)
    # Mortar shows in the open joints. Its vertices must lie in the open too, or the baked light finds them buried.
    o = rng.uniform(0, 4, 2)
    for z in (*courses, cap[0]):
        box(x0+.013, x1-.013, .013, depth, z-.0068, z+.0068, 'concrete', paint('8c867b', 'concrete'), bevel=.001, step=.06, uv0=o+z)
    for k, (z0, z1) in enumerate(zip(courses, courses[1:])):
        z0, z1 = z0+.007, z1-.007
        c = STONE*rng.normal(1, .035)
        w, d = x1-x0, depth
        for f in (dict(x=x0, y=0, angle=0), dict(x=x1, y=0, angle=np.pi/2), dict(x=x0, y=depth, angle=-np.pi/2)):
            length = w if f['angle'] == 0 else d
            with at(**f):
                hewn(0, length, z0, z1, .012, 'granite', c, margin=.046, bulge=.027, step=.0125, seed=side_seed+k*3+int(f['angle']*2))
        # Four numbers nobody needs: they keep everything built later exactly where it was baked.
        rng.uniform(size=4)
    box(x0-.004, x1+.004, -.004, depth, cap[0]+.004, cap[1], 'granite', STONE*1.02, bevel=.008, step=.15)


def doors(x0, x1, y, z0, z1):
    n = 16
    w = (x1-x0)/n

    def age(p, nrm, c):
        """Orange boards bleach to grey where rain splashes, in uneven tongues."""
        h = (p[:, 2]-z0)/(z1-z0)
        streak = fbm(np.stack([p[:, 0]*9, p[:, 1]*9, p[:, 2]*.9], 1), 1, 4, 3)
        k = np.clip((.30-h+streak*.17)/.20, 0, 1)[:, None]
        grey = paint('75695b', 'plank')
        dark = 1-.32*np.clip(streak*1.6-.15, 0, 1)[:, None]
        return c*(1-k)*dark+grey*k*(.92+.2*streak[:, None])*(.75+.5*c.mean(1, keepdims=True)/c.mean())

    with recolour(age):
        for i in range(n):
            a = x0+i*w
            c = paint('8c6046', 'plank')*rng.normal(1, .10)*np.array([1, rng.normal(1, .03), rng.normal(1, .06)])
            y1 = y+rng.normal(0, .0025)
            # The two leaves meet with a slightly proud lap.
            box(a+.0022, a+w-.0022, y1-(.012 if i in (7,) else 0), y1+.05, z0+.012, z1-.004, 'plank', c, step=.10, bevel=.004, grain=2, aux=.30)
    rows = [z0+f*(z1-z0) for f in (.275, .465, .650, .835)]
    pts = np.array([(x0+(i+f)*w, y-.001, z) for z in rows for i in range(n) for f in (.27, .73)])
    pts[:, 2] += rng.normal(0, .003, len(pts))
    studs(pts, (0, -1, 0), .0125, col=IRON*1.4, height=.95)
    mid = (x0+x1)/2
    # Ring pulls on flower plates.
    for s in (-1, 1):
        cx, cz = mid+s*.068, z0+.545*(z1-z0)
        t = np.linspace(0, 2*np.pi, 48, endpoint=False)
        r = .056*(1+.13*np.cos(8*t))
        with at(cx, y-.013, cz):
            plate(np.stack([r*np.cos(t), r*np.sin(t)], 1), .006, 'plain', IRON, step=.1, aux=-.2)
            studs([[0, -.006, .012]], (0, -1, 0), .017, col=IRON*1.3)
            q = np.linspace(-.1, 2*np.pi+.1, 26)
            tube(np.stack([.034*np.sin(q), np.full(26, -.026)-.008*np.cos(q), -.022+.034*np.cos(q)], 1), .0052, 'plain', IRON*1.6, 7, aux=-.35)
            studs([[.043*np.cos(a), -.006, .043*np.sin(a)] for a in np.arange(8)*np.pi/4], (0, -1, 0), .005, col=IRON*1.7, sides=6)
    # The large cloud-shaped plate that covers the meeting stiles near the sill.
    t = np.linspace(0, np.pi, 60)
    r = .20*(1+.10*np.abs(np.sin(4.5*t))**.6)
    lobe = np.stack([mid+.02+r*np.cos(t)*1.18, z0+.05+r*np.sin(t)*(.98+.16*np.cos(6*(t-np.pi/2)))], 1)
    with at(0, y-.013, 0):
        plate(lobe, .006, 'plain', IRON*.9, aux=-.15)
    with at(mid+.02, y-.019, z0+.05):
        for a, b in ((.145, .10), (.075, .055)):
            q = np.linspace(.25, np.pi-.25, 24)
            tube(np.stack([a*np.cos(q)*1.2, np.zeros(24), .015+a*np.sin(q)], 1), .006, 'plain', IRON*1.5, 6)
        studs([[a*np.cos(q)*1.15, 0, .02+a*np.sin(q)] for a in (.17, .115) for q in np.linspace(.3, np.pi-.3, 7)], (0, -1, 0), .007, col=IRON*1.8, sides=6)
    # Strap hinges at the piers.
    for s, x in ((1, x0), (-1, x1)):
        for z in (z0+.10, z1-.30):
            with at(x, y-.002, z):
                h = np.array([(0, -.028), (.17, -.028), (.20, -.045), (.235, 0), (.20, .045), (.17, .028), (0, .028)])*[s, 1]
                plate(h if s > 0 else h[::-1], .005, 'plain', IRON, aux=-.1)
                studs([[s*v, -.005, 0] for v in (.03, .09, .15)], (0, -1, 0), .008, col=IRON*1.8, sides=6)
    # Keypad lock, its conduit and the alarm firm's red sticker with invented lettering.
    lx = x0+1.40-.0
    box(lx, lx+.115, y-.030, y, z0+1.02, z0+1.195, 'plain', paint('8d8c88'), bevel=.008, aux=-.35, step=0)
    box(lx+.018, lx+.082, y-.034, y-.028, z0+1.045, z0+1.17, 'plain', paint('141416'), bevel=.004, aux=-.5, step=0)
    box(lx+.040, lx+.062, y-.022, y, z0+1.195, z0+1.43, 'plain', paint('5d584f'), bevel=.004, step=0)
    signs.append(('alarm', (x0+1.565, y-.004, z0+1.36), (.145, .215)))
    # A pebble wedged against the leaves.
    rock((mid-.07, y-.10, z0+.03), (.075, .055, .042), 'granite', STONE*.9, 77, 9)


class Signs(list):
    """Lettered plates. Each one is given as (name, centre, (width, height)) in the local x–z plane and kept as four world corners."""

    def append(self, item):
        name, p, (w, h) = item
        q = np.asarray(p, float)+np.array([(-w/2, 0, -h/2), (w/2, 0, -h/2), (w/2, 0, h/2), (-w/2, 0, h/2)])
        for o, axes in reversed(state['frames']):
            q = o+q@axes
        super().append(dict(name=name, size=(w, h), corners=q))


signs = Signs()


def lantern(x, y, z, s=1.):
    """Black cast lantern on a wall bracket."""
    c = paint('151516')
    kw = dict(aux=-.25)
    with at(x, y, z):
        box(-.035*s, .035*s, .10*s, .125*s, -.10*s, .12*s, 'plain', c, bevel=.006, step=0, **kw)
        tube(curve([(0, .11*s, .03*s), (0, .06*s, .10*s), (0, 0, .175*s)], .02), .009*s, 'plain', c, 7, **kw)
        six = np.arange(7)*np.pi/3+np.pi/6
        def ring(r, h): return np.stack([r*np.cos(six), r*np.sin(six), np.full(7, h)], 1)*s
        def skin(r0, h0, r1, h1, tint=c, mat='plain', aux=-.25):
            a, b = ring(r0, h0), ring(r1, h1)
            for i in range(6):
                quad(a[i], a[i+1], b[i+1], b[i], mat, tint, step=1, aux=aux)
        prof = [(.012, -.20), (.028, -.185), (.018, -.17), (.060, -.150), (.066, -.135), (.082, .085), (.112, .093), (.108, .105), (.066, .150), (.030, .19), (.016, .205), (.010, .245)]
        for (r0, h0), (r1, h1) in zip(prof, prof[1:]):
            glass = h0 == -.135
            skin(r0, h0, r1, h1, paint('8f9692') if glass else c, aux=-.75 if glass else -.25)
        lo, hi = ring(.067, -.135), ring(.083, .085)
        rods(lo[:6], hi[:6], .006*s, .006*s, 'plain', c, 6, aux=-.2)
        for f in (.25, .5, .75):
            q = lo*(1-f)+hi*f
            rods(q[:6], q[1:], .0028*s, .0028*s, 'plain', c, 5)
        for i in range(6):
            for g in (.33, .66):
                rods([lo[i]*(1-g)+lo[i+1]*g], [hi[i]*(1-g)+hi[i+1]*g], .0028*s, .0028*s, 'plain', c, 5)


def tile_wall(path, z0, z1, tw, th, joint, colour, stagger=False, seed=0, depth=.007):
    """Glazed tiles set one by one on a path of (x, y) points; the face looks right of travel."""
    p = np.asarray(path, float)
    d = np.linalg.norm(np.diff(p, axis=0), axis=1)
    run = np.r_[0, np.cumsum(d)]
    rows = int(round((z1-z0)/th))
    th = (z1-z0)/rows
    n = int(round(run[-1]/tw))
    tw = run[-1]/n
    column = [((i+.5)*tw, tw) for i in range(n)]
    if len(p) > 4 and not stagger:
        # Half-width tiles turn the rounded corner.
        a, b = run[1], run[-2]
        n0, n1, n2 = (max(1, int(round(v))) for v in (a/tw, (b-a)/tw*2, (run[-1]-b)/tw))
        edge = np.concatenate([np.linspace(0, a, n0+1), np.linspace(a, b, n1+1)[1:], np.linspace(b, run[-1], n2+1)[1:]])
        column = [((u+v)/2, v-u) for u, v in zip(edge, edge[1:])]
    f = lambda s: np.stack([np.interp(s, run, p[:, 0]), np.interp(s, run, p[:, 1])], -1)
    # Mortar bed.
    s = np.linspace(0, run[-1], max(2, int(run[-1]/.12)))
    z = np.linspace(z0, z1, max(2, int((z1-z0)/.12)))
    q = f(s)
    bed = np.empty((len(s), len(z), 3))
    bed[..., :2], bed[..., 2] = q[:, None], z
    sheet(bed-np.r_[0, 0, 0], 'concrete', GROUT*.45)
    sc, zc, wide = [], [], []
    for r in range(rows):
        if stagger and r % 2:
            c = np.arange(n+1)*tw
            w = np.full(n+1, tw)
            w[0] = w[-1] = tw/2
            c[0], c[-1] = tw/4, run[-1]-tw/4
        else:
            c, w = np.array(column).T
        sc.append(c), zc.append(np.full(len(c), z0+(r+.5)*th)), wide.append(w)
    sc, zc, wide = map(np.concatenate, (sc, zc, wide))
    k = len(sc)
    a, b = f(sc-.01), f(sc+.01)
    t = b-a
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    nrm = np.stack([t[:, 1], -t[:, 0]], 1)
    along = np.c_[t, np.zeros(k)]
    out = np.c_[nrm, np.zeros(k)]
    up = np.broadcast_to([0, 0, 1.], (k, 3))
    # Joints are strips of their own, so that every corner of them lies in the open.
    def strips(s0, s1, za, zb):
        A, B = f(s0), f(s1)
        t2 = f((s0+s1)/2+.01)-f((s0+s1)/2-.01)
        o3 = np.stack([t2[:, 1], -t2[:, 0]], 1)/np.linalg.norm(t2, axis=1, keepdims=True)
        A, B = A+o3*.0012, B+o3*.0012
        q = np.stack([np.c_[A, za], np.c_[B, za], np.c_[B, zb], np.c_[A, zb]], 1).reshape(-1, 3)
        m = len(s0)
        uv = np.stack([np.stack([s0, za], 1), np.stack([s1, za], 1), np.stack([s1, zb], 1), np.stack([s0, zb], 1)], 1).reshape(-1, 2)
        tone = np.repeat(GROUT*(1+.16*rng.normal(0, 1, (m, 1))), 4, 0)
        emit(q, np.repeat(np.c_[o3, np.zeros(m)], 4, 0), uv, 'concrete', tone, (np.array([[0, 1, 2], [0, 2, 3]])[None]+np.arange(m)[:, None, None]*4).reshape(-1, 3), .4)
    w2 = joint/2
    strips(sc+wide/2-w2, sc+wide/2+w2, zc-th/2, zc+th/2)
    # Along the courses the joint follows the tiles, so that it bends with them at the corner.
    strips(sc-wide/2, sc+wide/2, zc-th/2-w2, zc-th/2+w2)
    # Hand-set tiles never lie perfectly flat; the gloss shows it.
    lean = rng.normal(0, .006, (k, 2))
    up2 = up+out*lean[:, :1]
    al2 = along+out*lean[:, 1:]
    al2 /= np.linalg.norm(al2, axis=1, keepdims=True)
    o2 = np.cross(al2, up2)
    axes = np.stack([al2, -o2, np.cross(o2, al2)*1.], 1)
    centre = np.c_[f(sc), zc]+out*(depth/2-.001)
    tint = vary(colour, .13, k)*np.stack([rng.normal(1, .04, k), np.ones(k), np.ones(k)], 1)
    odd = rng.random(k) < .06
    tint[odd] *= 1.35
    half = np.stack([wide/2-joint/2, np.full(k, depth/2), np.full(k, th/2-joint/2)], 1)
    boxes(centre, half, 'glaze', tint, axes=axes, bevel=.0028, skip='+y', aux=rng.normal(-.52, .04, k))


def plinth(path, z0, z1, seed=0, courses=3, mat='granite', tint=paint('c3b8a6', 'granite')):
    """Pitch-faced ashlar of uneven lengths along a path; the face looks right of travel."""
    p = np.asarray(path, float)
    run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    f = lambda s: np.array([np.interp(s, run, p[:, 0]), np.interp(s, run, p[:, 1])])
    r = np.random.default_rng(seed)
    h = np.linspace(z0, z1, courses+1)
    x = 0.
    while x < run[-1]-.05:
        tall = r.random() < .25
        w = min(r.uniform(.24, .50), run[-1]-x)
        if len(p) > 4:
            # Short stones around the bend, long ones along the straights.
            if run[1]-.02 < x < run[-2]-.02:
                w = .16
            elif x < run[1] and x+w > run[1]-.2:
                w = run[1]-x
        if run[-1]-x-w < .2:
            w = run[-1]-x
        spans = [(h[0], h[-1])] if tall else list(zip(h, h[1:]))
        for j, (a, b) in enumerate(spans):
            cut = [0, 1] if tall or w < .45 or r.random() < .55 else [0, r.uniform(.35, .65), 1]
            for u, v in zip(cut, cut[1:]):
                s0, s1 = x+w*u, x+w*v
                A, B = f(s0), f(s1)
                with at(**facing(A, B)):
                    L = np.linalg.norm(B-A)
                    hewn(.004, L-.004, a+.004, b-.004, .006, mat, tint*r.normal(1, .05), margin=.013, bulge=.022, step=.0165, seed=int(r.integers(9999)))
        x += w
    s = np.linspace(0, run[-1], max(2, int(run[-1]/.25)))
    q = offset(np.stack([f(v) for v in s]), -.022)
    bed = np.stack([np.c_[q, np.full(len(s), v)] for v in np.linspace(z0-.3, z1, 5)], 1)
    sheet(bed, 'concrete', GROUT*.75)


def band(path, z0, z1, out, tint=STONE*1.05, piece=1.1):
    """Dressed string course."""
    p = np.asarray(path, float)
    run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    f = lambda s: np.array([np.interp(s, run, p[:, 0]), np.interp(s, run, p[:, 1])])
    x = 0.
    while x < run[-1]-1e-3:
        bend = len(p) > 4 and run[1]-.02 < x < run[-2]-.02
        w = min(.165 if bend else piece*rng.uniform(.85, 1.15), run[-1]-x)
        if len(p) > 4 and x < run[1]-.02 < x+w+.25:
            w = run[1]-x
        A, B = f(x), f(x+w)
        with at(**facing(A, B)):
            box(.0015, np.linalg.norm(B-A)-.0015, -out, .06, z0, z1, 'granite', tint*rng.normal(1, .03), bevel=.006, step=.16)
        x += w


def round_corner(a, corner, b, r, n=9):
    """Polyline a→b with the corner rounded by radius r."""
    a, c, b = (np.array(v, float) for v in (a, corner, b))
    u, v = (a-c)/np.linalg.norm(a-c), (b-c)/np.linalg.norm(b-c)
    half = np.arccos(np.clip(u@v, -1, 1))/2
    t = r/np.tan(half)
    o = c+(u+v)/np.linalg.norm(u+v)*r/np.sin(half)
    p, q = c+u*t-o, c+v*t-o
    ang = np.arctan2(p[0]*q[1]-p[1]*q[0], p@q)
    k = np.linspace(0, ang, n)
    arc = o+np.stack([np.cos(k)*p[0]-np.sin(k)*p[1], np.sin(k)*p[0]+np.cos(k)*p[1]], 1)
    return np.concatenate([[a], arc, [b]])


def offset(path, d):
    """Shift a polyline to the right of travel."""
    p = np.asarray(path, float)
    t = np.gradient(p, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    return p+np.stack([t[:, 1], -t[:, 0]], 1)*d


RIGHT = round_corner((-11.56, 5.80), (-7.36, 5.76), (-7.12, 9.5), .42)
LEFT = np.array([(-22.9, 6.90), (-18.0, 6.36), (-14.62, 5.99)])


def build():
    with chunk('gate'), at(**GATE):
        z = .70
        right = [.87+k*.255 for k in range(9)]
        pier(2.80, 3.20, .42, z, right, (2.91, 3.13), 1)
        pier(.01, .43, .46, z, [.88+k*.2575 for k in range(9)], (2.94, 3.16), 40)
        box(.38, 2.82, .055, .42, 2.585, 2.865, 'granite', STONE*1.02, bevel=.006, step=.16)
        doors(.42, 2.80, .40, z, 2.58)
        # Reveal behind the leaves keeps daylight out of the cracks.
        quad((.40, .47, z-.1), (2.80, .47, z-.1), (2.80, .47, 2.65), (.40, .47, 2.65), 'plain', IRON*.4, step=.6)
        # Sill slabs, kerb in front.
        x = np.r_[.40, .40+np.cumsum([.42, .38, .41, .39, .40, .40])]
        for a, b in zip(x, x[1:]):
            box(a+.002, b-.002, .035, .46, z-.12, z+rng.normal(0, .002), 'granite', STONE*rng.normal(.98, .04), bevel=.004, step=.14)
        x = np.r_[-.02, -.02+np.cumsum([.86, .92, .74, .76])]
        for a, b in zip(x, x[1:]):
            box(a+.002, b-.002, -.105, .030, z-.16, z-.004+rng.normal(0, .002), 'granite', STONE*rng.normal(.95, .05), bevel=.012, step=.14)
        timber_front()
        lantern(1.62, -.02, 2.815, 1.0)
        for x0 in (2.86,):
            # Orange beacon on the pier cap.
            box(x0+.10, x0+.17, -.055, -.004, 2.93, 3.065, 'plain', paint('d9760f'), bevel=.012, step=0, aux=-.55)
            box(x0+.095, x0+.175, -.010, .0, 2.92, 3.075, 'plain', paint('8a5c20'), bevel=.004, step=0)
        # Rain pipe in the corner of the west pier.
        pipe = paint('242627')
        box(-.385, -.315, .135, .205, .80, 2.60, 'plain', pipe, step=.3, bevel=.008, aux=-.25)
        beam([(-.35, .17, .83)], [(-.35, .03, .70)], .07, .07, 'plain', pipe, bevel=.008, aux=-.25)
        box(-.425, -.275, .09, .23, 2.52, 2.71, 'plain', pipe, step=0, bevel=.014, aux=-.25)
        box(-.435, -.265, .08, .23, 2.695, 2.72, 'plain', pipe*1.3, step=0, bevel=.006, aux=-.25)
        for zz in (1.16, 1.86, 2.36):
            box(-.395, -.305, .125, .215, zz, zz+.028, 'plain', pipe*1.5, step=0, bevel=.003, aux=-.25)
        # Black floodlight under the west eave.
        box(-.02, .07, -.09, -.01, 2.98, 3.12, 'plain', IRON*.8, step=0, bevel=.01)
    with chunk('gate-roof'), at(**GATE):
        gate_roof()
    with chunk('walls'):
        walls()
    with chunk('house'):
        house()


def timber_front():
    c = paint('201815', 'wood')
    # Carved transom between the stone lintel and the first beam.
    x0, x1, z0, z1, y = .30, 2.90, 2.865, 3.085, .10
    box(x0, x1, y+.09, y+.11, z0, z1, 'plain', IRON*.25, step=.4)
    box(x0, x1, y, y+.10, z0, z0+.028, 'wood', c, bevel=.004)
    box(x0, x1, y, y+.10, z1-.028, z1, 'wood', c, bevel=.004)
    n = 9
    w = (x1-x0)/n
    for i in range(n):
        a = x0+i*w
        box(a-.016, a+.016, y-.004, y+.10, z0+.02, z1-.02, 'wood', c*1.05, bevel=.004)
        if i % 2:
            o = ellipse(a+w/2, (z0+z1)/2, w*.36, .058, 28)
            with at(0, y+.045, 0):
                plate([(a+.014, z0+.026), (a+w-.014, z0+.026), (a+w-.014, z1-.026), (a+.014, z1-.026)], .02, 'wood', c*1.1, holes=[o], step=.08)
        else:
            for f in np.linspace(.17, .83, 6):
                box(a+w*f-.007, a+w*f+.007, y+.03, y+.05, z0+.026, z1-.026, 'wood', c*1.1, bevel=.002)
            box(a+.014, a+w-.014, y+.026, y+.046, (z0+z1)/2-.007, (z0+z1)/2+.007, 'wood', c, bevel=.002)
    # Two stacked beams; the upper one carries small carved blocks.
    with recolour(lambda p, n, k: k*(1+.25*fbm(p*[3, 3, 14], 1, 3, 8)[:, None])):
        box(-.10, 3.36, .02, .22, 3.075, 3.255, 'wood', c, bevel=.010, step=.2)
        box(-.16, 3.42, .00, .24, 3.262, 3.44, 'wood', c*1.05, bevel=.014, step=.2)
    for x in np.arange(.06, 3.2, .36):
        box(x, x+.085, .004, .03, 3.135, 3.165, 'plain', IRON*.3, step=0, bevel=.001)
        box(x+.15, x+.23, -.045, .03, 3.30, 3.40, 'wood', c*1.15, bevel=.008, step=0)
    rods([(-.35, .12, 3.50)], [(3.62, .12, 3.50)], .085, .085, 'wood', c, 14, 'ab', ('plaster', CHALK*.8))


def gate_roof():
    r = Roof(3.86, 3.30, 3.545, slope=(.44, .10), lift=.30, reach=.80, flare=.07, hips='lr', pitch=.272, end='disc', tint=paint('4b4c4f', 'clay'))
    with at(-.26, -.44):
        for side in ('front', 'right', 'left'):
            r.tiles(side)
            r.eave(side, depth=1.25, drop=.05)
            r.rafters(side, spacing=.285, out=.07, into=.80, drop=.105, square=(.062, .066), fan=1.05)
            r.rafters(side, spacing=.285, out=.47, into=1.55, size=.053, drop=.20, fan=1.55)
        for x in (0, r.w):
            r.corner(x, 0, .03, 1.2, (.13, .15), .165, rise=.03)
            r.corner(x, 0, .36, 1.6, (.14, .19), .315, rise=.02)
            q = r.hip_line(x, 0, .20)
            ridge(q, 2, .10, .078, r.tint, skirt=.06)
            finial(q[0]+[0, 0, -.02], q[0]-q[2], .27, r.tint*.7, lean=.42, lime=False, width=.25)
        q = r.ridge_line(.05, .10)
        ridge(q, 5, .12, .08, r.tint)
        # Plate that closes the space above the beams.
    box(-.1, 3.3, .25, .30, 3.05, 4.2, 'plain', IRON*.35, step=.5)


def walls():
    path = RIGHT
    plinth(offset(path, .02), ground(-11, 5.7)-.02, 1.035, 5)
    band(offset(path, .0), 1.035, 1.145, .055)
    tile_wall(path, 1.147, 2.775, .1935, .0775, .0085, MAROON, seed=1)
    # Coping follows the wall and turns the corner in short lengths.
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
    grey = paint('8f8f88', 'clay')
    with at(**facing(path[0], path[1])):
        coping(np.linalg.norm(path[1]-path[0]), .10, 2.735, .27, grey, .207, start=.0, back=False, radius=.058, rise=.14)
    turn = path[1:-1]
    centre = np.array([turn[0][0], turn[0][1]+.42])
    a0, a1 = -np.pi/2, 0.
    wedge(centre, .42, a0, a1, 2.735, .207, grey)
    with at(**facing(path[-2], path[-1])):
        coping(np.linalg.norm(path[-1]-path[-2]), .10, 2.735, .27, grey, .207, back=False, radius=.058, rise=.14)
    # West wall: smaller glazed bricks in running bond.
    path = LEFT
    plinth(offset(path, .02), ground(-18, 6.2)-.06, 1.03, 9)
    band(path, 1.03, 1.135, .05)
    tile_wall(path, 1.137, 2.74, .1385, .0615, .008, paint('704548', 'glaze'), stagger=True, seed=2)
    for a, b in zip(path, path[1:]):
        with at(**facing(a, b)):
            coping(np.linalg.norm(b-a), .10, 2.70, .25, paint('70757a', 'clay'), .205, back=False, radius=.056, rise=.13)
    balustrade()
    services()


def wedge(centre, r, a0, a1, z, pitch, tint):
    """Coping around a rounded corner: tiles laid like a fan."""
    class Fan(Roof):
        def on(self, side, s, t, lift=0.):
            s, t = np.broadcast_arrays(np.asarray(s, float), np.asarray(t, float))
            a = a0+s/(r+.17)
            rad = r+.17-t
            out = np.stack([np.cos(a), np.sin(a), np.zeros_like(a)], -1)
            k = .14/.27
            p = np.stack([centre[0]+rad*np.cos(a), centre[1]+rad*np.sin(a), z+t*k], -1)
            n = out*k+[0, 0, 1.]
            n /= np.linalg.norm(n, axis=-1, keepdims=True)
            along = np.stack([-np.sin(a), np.cos(a), np.zeros_like(a)], -1)
            up = -out+[0, 0, k]
            up /= np.linalg.norm(up, axis=-1, keepdims=True)
            return p+n*np.asarray(lift)[..., None], n, along, up
        def limit(self, side, s):
            return np.full(np.shape(s), .27)
    f = Fan((a1-a0)*(r+.17), .54, z, hips='', pitch=pitch, tint=tint, radius=.058, course=.12)
    f.sides['front'] = (None, None, None, (a1-a0)*(r+.17))
    f.tiles('front')
    a = np.linspace(a0, a1, 4)
    ridge(np.stack([centre[0]+(r-.10)*np.cos(a), centre[1]+(r-.10)*np.sin(a), np.full(4, z+.14+.05)], 1), 2, .10, .085, tint, skirt=.07)
    t = np.linspace(a0, a1, 9)
    lo = np.stack([centre[0]+(r+.13)*np.cos(t), centre[1]+(r+.13)*np.sin(t), np.full(9, z-.015)], 1)
    hi = np.stack([centre[0]+(r-.02)*np.cos(t), centre[1]+(r-.02)*np.sin(t), np.full(9, z-.015)], 1)
    sheet(np.stack([lo, hi], 1), 'plaster', paint('a39f94', 'plaster'), flip=True)


def balustrade():
    """Old precast rail on the terrace above the west wall: slots between fins, under coats of flaking white paint."""
    def flake(p, n, c):
        f = fbm(p*[1, 1, .8], 7, 4, 71)+.4*fbm(p, 24, 2, 72)
        bare = np.clip((f-.10)*7, 0, 1)[:, None]
        return c*(1-bare)+paint('77736a', 'concrete')*bare
    c = paint('e6e5e0', 'concrete')
    a, b = np.array([-18.05, 6.66]), np.array([-14.74, 6.30])
    with recolour(flake), at(**facing(a, b)):
        L = float(np.linalg.norm(b-a))
        box(0, L, .0, .14, 2.70, 2.98, 'concrete', c*.9, bevel=.008, step=.06)
        box(0, L, -.015, .155, 3.36, 3.46, 'concrete', c, bevel=.010, step=.06)
        n = 22
        w = L/n
        for i in range(n+1):
            t = .034 if i % 3 else .058
            box(max(i*w-t, 0), min(i*w+t, L), .015, .125, 2.96, 3.38, 'concrete', c*rng.normal(1, .03), bevel=.006, step=.06)
        for i in range(n):
            if i % 3 == 1:
                # A keystone block closes the middle slot of each bay.
                box(i*w, (i+1)*w, .03, .11, 3.08, 3.26, 'concrete', c*.96, bevel=.006, step=.06)


def services():
    """Gas meter, brown riser, wall vent and drain covers on the west wall."""
    red = paint('4b2320')
    with at(**facing(LEFT[0], LEFT[1])):
        x = 2.34
        box(x-.06, x+.06, -.115, -.018, .72, 1.42, 'plain', paint('5a2a20'), bevel=.004, step=.3)
        tube([(x, -.07, 1.40), (x, -.07, 2.42), (x+.08, -.07, 2.48), (x+.34, -.07, 2.48)], .020, 'plain', red, 9, aux=-.2)
        tube([(x, -.07, 1.98), (x+.22, -.07, 1.98), (x+.22, -.07, 2.26)], .017, 'plain', red, 9, aux=-.2)
        box(x+.12, x+.36, -.20, -.03, 2.06, 2.36, 'plain', paint('9ea19e'), bevel=.03, step=0)
        box(x+.17, x+.31, -.212, -.195, 2.23, 2.31, 'plain', paint('d6d6cf'), bevel=.004, step=0, aux=-.3)
        lathe([(.0, .0), (.03, .0), (.03, .02), (0, .025)], 'plain', paint('b33b2b'), 12, (x, -.10, 1.75))
        box(3.66, 3.78, -.058, -.01, .70, 1.0, 'plain', IRON*1.5, bevel=.006, step=0)


def house():
    """Roofs of the same house that rise behind both walls."""
    grey = paint('4e5155', 'clay')
    # East wing with a boxed gutter running over the wall.
    r = Roof(4.02, 3.3, 3.25, slope=(.60, .15), lift=(.10, .26), reach=(.8, .95), flare=(.10, .41), hips='lr', pitch=.285, tint=grey, end='lime')
    with at(-11.42, 5.60, 0, -.105):
        for side in ('front', 'right', 'left'):
            r.tiles(side)
            r.eave(side, depth=1.1, drop=.05)
            r.rafters(side, spacing=.30, out=.10, into=.62, drop=.10, square=(.058, .06), fan=1.0)
            r.rafters(side, spacing=.30, out=.42, into=1.2, size=.055, drop=.19, fan=1.3, cap=paint('8c6a4c', 'plaster'))
        for x in (0, r.w):
            r.corner(x, 0, .03, 1.4, (.13, .16), .20)
        s = np.linspace(0, r.w-.02, 40)
        c = paint('353c3b')
        g = r.on('front', s, np.full(40, -.055))[0]
        g[:, 2] = np.minimum(g[:, 2], g[:, 2].min()+.24)-.005
        g[:, 1] -= .03
        gutter(g, .070, c)
        straps(g, .070, c*1.5)
        e = r.on('right', np.linspace(0, 3, 20), np.full(20, -.055))[0]
        e[:, 2] = np.minimum(e[:, 2], e[:, 2].min()+.24)-.005
        gutter(e, .070, c)
        straps(e, .070, c*1.5)
        crane(g[-1]+[0, 0, .05], (1, -1, 0), .12)
        for x in (0, r.w):
            q = r.hip_line(x, 0, .2)
            ridge(q, 3, .11, .08, grey, skirt=.16)
        q = r.ridge_line(.05, .12)
        ridge(q, 6, .13, .08, grey, skirt=.16)
        finial(q[0], q[0]-q[2], .32, grey*.6)
        finial(q[-1], q[-1]-q[-3], .32, grey*.6)
        # Wall plate and dark soffit wall below the eaves.
        box(.3, r.w-.85, .85, .95, 2.4, 3.75, 'wood', paint('3b2a22', 'wood'), step=.4)
        box(r.w-.95, r.w-.85, .85, 3, 2.4, 3.75, 'wood', paint('3b2a22', 'wood'), step=.4)
        # Conductor head and downpipe near the gate.
        c = paint('262928')
        box(1.02, 1.24, -.13, .06, 3.06, 3.20, 'plain', c, bevel=.02, step=0, aux=-.3)
        beam([(1.13, -.04, 3.12), (1.13, .06, 2.98)], [(1.13, .08, 2.96), (1.13, .70, 2.80)], .11, .09, 'plain', c, bevel=.012, aux=-.3)
    west_wing()


def west_wing():
    """The west wing: its ridge runs away from the lane and its brick gable stands right behind the red wall."""
    west = paint('5b6168', 'clay')
    # Ridge end, corner tile and eaves were triangulated from four photographs. Local x runs north, y west.
    r = Roof(5.6, 4.9, 3.60, slope=(.30, .03), lift=(.10, 0), reach=.7, flare=(.03), hips='', pitch=.262, tint=west, end='lime', radius=.072)
    with at(-17.72, 6.37, 0, np.radians(88.3)):
        for side in ('front', 'back'):
            r.tiles(side)
            r.eave(side, depth=1.0, drop=.05)
        r.rafters('front', spacing=.29, out=.10, into=1.0, size=.045, drop=.13, square=(.055, .06), fan=0)
        r.verge('l', board=.24, tint=paint('2a2320', 'wood'), inset=.06, layers=4)
        q = r.ridge_line(.05, .16, inset=.02)
        ridge(q, 6, .13, .08, west, skirt=.16)
        finial(q[0]+[0, 0, .02], q[0]-q[2], .34, west*.45, lean=.30, width=.24)
        for k, (a, b, c) in enumerate(((.10, -.06, .10), (.16, .16, -.02), (.12, -.30, -.04), (.20, .34, -.10))):
            rock(q[0]+[a, b, c], (.20, .22, .13), 'plaster', LIME, 40+k, 9, boxy=.5)
        # Boxed metal gutter that ends just past the gable.
        c = paint('23292a')
        box(-.10, r.w, -.17, -.02, 3.36, 3.53, 'plain', c, bevel=.012, step=.4, aux=-.25)
        box(-.12, r.w, -.19, -.0, 3.51, 3.545, 'plain', c*1.3, bevel=.008, step=.4, aux=-.25)
        # Gable: thin bricks above, a louvred window and a lime-washed corner post below.
        d, m, base = r.d, .60, 3.30
        with at(m, d, 0, -np.pi/2):
            u, v = .75, d-.72
            skin = paint('a88f82', 'brick')
            plate([(u, base), (v, base), (v, 3.70), (d/2, 4.42), (u, 3.70)], .05, 'brick', skin, step=.2)
            box(u, v, .0, .10, 2.0, base, 'brick', skin*.95, step=.3)
            for z in np.arange(3.36, 4.36, .062):
                h = (v-u)/2*min(1, (4.42-z)/.72)-.03
                if h > .05:
                    box(d/2-h, d/2+h, -.055, -.048, z, z+.007, 'plain', paint('6b5a52'), step=.8, bevel=.001)
            box(u, v, -.07, .0, base-.10, base, 'wood', paint('6a584c', 'wood'), step=.4, bevel=.006)
            box(v-.16, v+.02, -.075, .1, 2.0, 3.62, 'plaster', paint('dedbd2', 'plaster'), step=.2, bevel=.008)
            box(v-1.35, v-.22, -.05, .0, 2.55, base-.12, 'plain', IRON*.5, step=.4)
            for z in np.arange(2.60, base-.14, .045):
                box(v-1.33, v-.24, -.075, -.05, z, z+.022, 'plain', paint('2b3532'), bevel=.003, step=.5)
            for x in (v-1.35, v-.80, v-.24):
                box(x-.02, x+.02, -.082, -.04, 2.55, base-.12, 'plain', paint('20282a'), bevel=.003, step=.5)
        box(m+.05, r.w, .72, .80, 2.0, 3.85, 'plaster', WHITE_WASH, step=.4)
