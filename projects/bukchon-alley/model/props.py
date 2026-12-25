"""The utility pole with everything strapped to it, overhead wires, and a parked car with no plates."""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
from kit import *
from street import ground
from stone import yard
from far import hazard, IRON

POLE = np.array([-6.40, 1.75])
CONCRETE = paint('666b6a', 'concrete')


def strap(z, r, h=.022):
    lathe([(r, -h), (r+.006, -h), (r+.006, h), (r, h)], 'plain', paint('a9acae'), 24, (*POLE, z), aux=-.45)
    a = 2.45
    box_ = POLE+np.array([np.cos(a), np.sin(a)])*(r+.015)
    with at(*box_, z, a):
        box(-.012, .02, -.018, .018, -.016, .016, 'plain', paint('8f9294'), bevel=.003, step=0, aux=-.4)


def pole():
    x, y = POLE
    z0 = float(ground(x, y))
    zs = np.linspace(z0-.15, 8.9, 34)
    r = np.interp(zs, [0, 9], [.128, .098])
    n = 22
    a = np.linspace(0, 2*np.pi, n+1)
    q = np.stack([np.stack([x+r[i]*np.cos(a), y+r[i]*np.sin(a), np.full(n+1, zs[i])], 1) for i in range(len(zs))])

    def shade(p):
        # Rain stains run down; the foot is dark with splashes and scraps of old adhesive.
        v = 1+.34*fbm(p*[3, 3, .45], 2., 4, 4)
        return CONCRETE*(v*(1-.42*np.exp(-(p[:, 2]-z0)/.28)))[:, None]
    sheet(q, 'concrete', shade(q.reshape(-1, 3)), uv=np.stack(np.broadcast_arrays(zs[:, None], a[None]*.12), -1), closed=True, flip=True)
    hazard(x, y, z0, .1335, .40, .96)
    for z in (2.52, 2.90, 3.62, 4.5, 6.4):
        strap(z, float(np.interp(z, [0, 9], [.128, .098]))+.001)
    # White tape, wound carelessly.
    rr = np.random.default_rng(3)
    for z, k in ((1.02, 6), (1.10, 4), (1.22, 3), (1.58, 2)):
        for _ in range(k):
            t = np.linspace(0, 2*np.pi, 26)+rr.uniform(0, 6)
            s = rr.uniform(-.035, .035)
            tube(np.stack([x+.134*np.cos(t), y+.134*np.sin(t), z+rr.normal(0, .02)+s*np.cos(t)], 1), .0035, 'plain', paint('c9cdcf'), 4, aux=-.2)
    # Corrugated conduits rise beside it and end in grey hoods.
    for (dx, dy, top), k in (((.115, .150, 1.20), 0), ((.050, .190, 1.10), 1)):
        p = np.array([[x+dx*1.45, y+dy*1.42, z0-.05], [x+dx*1.30, y+dy*1.28, z0+.32], [x+dx*1.04, y+dy*1.04, top-.35], [x+dx, y+dy, top]])
        c = curve(p, .0042)
        m = np.arange(len(c))
        tube(c, .036+.0042*np.array([-1, .6, 1, .6])[m % 4], 'plain', paint('17191d'), 14, aux=-.22)
        hood = curve([(x+dx, y+dy, top-.01), (x+dx, y+dy, top+.07), (x+dx-.02, y+dy+.05, top+.115), (x+dx-.045, y+dy+.10, top+.06)], .02)
        tube(hood, np.linspace(.038, .047, len(hood)), 'plain', paint('7d8f9c'), 14, cap=True)
    # A thin black tube and two cables climb to the top.
    for ang, rad, ztop, w in ((2.05, .020, 5.2, .019), (1.80, .012, 8.2, .010), (2.30, .012, 7.4, .009)):
        zz = np.linspace(1.1 if ztop < 6 else 1.9, ztop, 22)
        rr_ = np.interp(zz, [0, 9], [.128, .098])+rad
        wave = ang+.05*np.sin(zz*2.1+rad*90)
        tube(np.stack([x+rr_*np.cos(wave), y+rr_*np.sin(wave), zz], 1), w, 'plain', paint('1d1e21'), 8)
    # Grey junction box on the lane side.
    with at(x, y, 0, np.arctan2(.62, -.79)-np.pi/2+.25):
        g = paint('a4a9ac')
        box(-.02, .16, .135, .235, 1.92, 2.21, 'plain', g, bevel=.010, step=0, aux=-.15)
        box(-.03, .17, .125, .245, 2.205, 2.22, 'plain', g*1.05, bevel=.005, step=0)
        box(.0, .14, .235, .240, 1.95, 2.18, 'plain', g*.94, bevel=.003, step=0)
        box(-.09, .03, .11, .14, 2.10, 2.14, 'plain', g*.8, bevel=.004, step=0)
        tube(curve([(.05, .18, 1.93), (.04, .19, 1.84), (-.04, .17, 1.78), (-.10, .10, 1.86), (-.12, .06, 2.1)], .02), .008, 'plain', IRON, 6)
        box(.03, .13, .125, .130, 1.70, 1.82, 'plain', paint('d6d8d9'), bevel=.002, step=0)
        box(.04, .12, .130, .132, 1.72, 1.755, 'plain', paint('5b5a92'), bevel=.001, step=0)
    no_parking()
    # Two weathered cabinets strapped high up, with loose cable around them.
    for ang, z, w, h, d in ((1.55, 4.50, .21, .29, .10), (3.6, 4.93, .13, .27, .09)):
        with at(x, y, z, ang-np.pi/2):
            g = paint('b3b5a8')
            box(-w/2, w/2, .125, .125+d, -h/2, h/2, 'plain', g, bevel=.012, step=0, aux=.1)
            box(-w/2+.02, w/2-.02, .125+d, .130+d, -h/2+.03, h/2-.03, 'plain', g*.93, bevel=.004, step=0, aux=.1)
            t = np.linspace(0, 2*np.pi, 22)
            tube(np.stack([.10+.05*np.cos(t), np.full(22, .16), -h/2-.10+.13*np.sin(t)], 1), .006, 'plain', IRON, 5)
    for ang, z0_, z1_, r_ in ((1.2, 4.95, 6.6, .034), (.85, 5.1, 6.4, .028)):
        zz = np.linspace(z0_, z1_, 9)
        rr_ = np.interp(zz, [0, 9], [.128, .098])+r_
        tube(np.stack([x+rr_*np.cos(ang), y+rr_*np.sin(ang), zz], 1), r_, 'plain', paint('a3a69f'), 10)
    # Top hardware.
    for z, L in ((8.55, .95), (7.75, .75)):
        with at(x, y, z, .55):
            box(-L, L, -.045, .045, -.045, .045, 'plain', paint('83878a'), bevel=.006, step=.4, aux=-.2)
            for s in (-.88, -.45, .45, .88):
                lathe([(.0, 0), (.035, 0), (.055, .03), (.03, .05), (.05, .08), (.025, .10), (.02, .13), (.0, .13)], 'plain', paint('b9b4a8'), 12, (L*s, 0, .045), aux=-.5)
            for s in (-1, 1):
                beam([(L*.75*s, 0, -.04)], [(.10*s, 0, -.48)], .03, .012, 'plain', paint('83878a'))
    for k in range(9):
        z, s = 4.2+k*.45, 1 if k % 2 else -1
        rods([(x, y, z)], [(x+.24*s*.8, y+.24*s*.6, z)], .010, .010, 'plain', paint('7d8184'), 6, 'b')


def no_parking():
    """A round regulation sign, seen almost edge-on from the lane."""
    n = np.array([.50, .866, 0])
    u = np.array([-n[1], n[0], 0])
    c = np.array([POLE[0]+.10, POLE[1]+.17, 2.67])
    axes = np.array([u, [0, 0, 1.], n])
    white, blue, red = paint('d5d7d8'), paint('29409a'), paint('b32a33')
    with at(*c, axes=axes):
        lathe([(.0, -.004), (.325, -.004), (.328, .0), (.325, .002), (.0, .002)], 'plain', white*.62, 40)
        for r0, r1, col, z in ((0, .245, blue, .0040), (.245, .315, red, .0038)):
            a = np.linspace(0, 2*np.pi, 41)
            q = np.stack([np.stack([r*np.cos(a), r*np.sin(a), 0*a+z], 1) for r in (max(r0, .001), r1)], 1)
            sheet(q, 'plain', col, flip=True, aux=-.35)
        with at(0, 0, 0, -np.pi/4):
            box(-.255, .255, -.032, .032, .0042, .0050, 'plain', red, bevel=.0005, step=0, aux=-.35)
        box(-.05, .05, -.36, .36, -.030, -.008, 'plain', paint('8f9396'), bevel=.003, step=0, aux=-.3)


def sag(a, b, drop, n=22):
    a, b = np.array(a, float), np.array(b, float)
    t = np.linspace(0, 1, n)[:, None]
    p = a*(1-t)+b*t
    p[:, 2] -= (4*drop*t*(1-t))[:, 0]
    return p


spans = []     # (points, radius); the page draws these itself so that thin lines never flicker


def wires():
    """Spans that leave the pole for each neighbour. They carry no bake; they are lines against the sky."""
    r = np.random.default_rng(17)
    top = np.array([*POLE, 0])
    c = paint('17181b')
    P = lambda x, y, z: top+np.array([x, y, z])
    routes = []
    south, north = np.array([-9.75, -22.8, 0]), np.array([-6.35, 17.4, 0])
    for k in range(3):
        o = -.8+k*.8
        routes.append((P(o*.85, o*.52, 8.70), south+[o, .1, 6.9-.0], .55, .005))
        routes.append((P(o*.85, o*.52, 8.70), north+[o, 0, 8.9], .40, .006))
    for k in range(3):
        routes.append((P(-.6+k*.5, -.3+k*.3, 7.88), south+[-.3+k*.3, 0, 6.2], .75+.1*k, .006))
        routes.append((P(-.6+k*.5, -.3+k*.3, 7.88), north+[-.3+k*.3, 0, 8.0], .55, .009))
    # A thick twisted bundle, and the fan that climbs east over the hanok.
    for k in range(3):
        a = k*2.1
        routes.append((P(.10+.02*np.cos(a), .02*np.sin(a), 6.42), south+[.02*np.cos(a), .02*np.sin(a), 5.1], .9, .013))
    for k in range(6):
        routes.append((P(.12, .03*k, 7.2-.10*k), (18.6, 3.4-.12*k, 8.9-.14*k), .45+.05*k, .007))
    routes += [(P(.1, .1, 6.45), (-1.7, 4.9, 6.9), .25, .008), (P(-.1, .1, 6.4), (-8.6, 7.6, 4.4), .30, .008), (P(.1, -.1, 6.38), (-3.4, -.9, 3.4), .25, .007),
              (P(0, -.1, 6.3), (-6.6, -8.3, 6.0), .40, .009)]
    # The bundle that dives to the eaves of the house at the corner, and the fan at its end.
    knot = np.array([-6.66, 4.64, 4.60])
    for k, (w, o) in enumerate(((.0085, 0), (.007, .016), (.004, -.05), (.004, .07), (.0035, .10))):
        routes.append((P(0, .1, 4.60+1.73+o*.6), knot+[0, 0, o*.25], .10, w))
    for k, (ex, ey) in enumerate(((-7.26, 5.27), (-7.22, 5.23), (-7.18, 5.19), (-7.15, 5.13), (-7.08, 5.10), (-7.06, 5.05), (-7.02, 5.02))):
        routes.append((knot+[0, 0, .004*k], (ex, ey, 3.74), .03, (.003, .008, .005, .004, .004, .006, .003)[k]))
    routes.append((P(-.1, .1, 5.33), knot, .22, .005))
    for a, b, d, w in routes:
        q = sag(a, b, d*r.uniform(.85, 1.15), max(10, int(np.linalg.norm(np.array(b)-np.array(a))/1.4)))
        spans.append((q, w))
        tube(q, w, 'plain', c, 4)
    # Coils and splice boxes hanging near the pole.
    for (x, y, z), rad in (((-6.62, 2.05, 6.15), .20), ((-6.20, 1.45, 5.95), .17)):
        t = np.linspace(0, 6*np.pi, 60)
        tube(np.stack([x+rad*np.cos(t), y+.03*np.sin(t*.5), z+rad*np.sin(t)*1.2], 1), .008, 'plain', c, 4)
    line = sag(P(.10, 0, 6.42), south+[0, 0, 5.1], .9, 60)
    for k in (4, 11):
        rods([line[k]-[0, 0, .05]], [line[k+1]-[0, 0, .05]], .055, .055, 'plain', c*1.4, 10, 'ab')


def car():
    """A dark saloon by the canted glass: sculpted from side and plan curves, no badge, no plate."""
    nose, heading = np.array([-13.50, -2.03]), np.array([.989, -.148])
    centre = nose-heading*2.42
    paint_, dark, chrome = np.array([.010, .011, .014]), np.array([.006, .006, .007]), np.array([.62, .63, .65])
    zf, zr = float(yard(*(centre+heading*1.45))), float(yard(*(centre-heading*1.42)))
    pitch = np.arctan2(zf-zr, 2.87)
    f = np.array([heading[0]*np.cos(pitch), heading[1]*np.cos(pitch), np.sin(pitch)])
    left = np.array([-heading[1], heading[0], 0])
    up = np.cross(f, left)
    base = np.array([*centre, (zf+zr)/2])
    with at(*base, axes=np.array([f, left, up])):
        xs = np.unique(np.r_[np.linspace(-2.42, 2.42, 70), -2.40, -2.35, 2.35, 2.40])
        I = lambda x, k, v: np.interp(x, k, v)
        half = I(xs, [-2.42, -2.3, -2.0, -1.4, 0, 1.3, 1.9, 2.2, 2.36, 2.42], [.62, .78, .885, .925, .93, .925, .88, .80, .66, .50])
        belt = I(xs, [-2.42, -2.2, -1.4, 0, 1.0, 2.0, 2.42], [.93, 1.00, 1.00, .955, .90, .78, .64])
        deck = I(xs, [-2.42, -2.34, -2.1, -1.7, -1.0, 1.0, 1.5, 2.0, 2.3, 2.42], [.96, 1.05, 1.085, 1.09, 1.03, .985, .945, .855, .745, .66])
        sill = I(xs, [-2.42, -2.2, -1.8, 1.8, 2.2, 2.42], [.36, .26, .20, .19, .20, .27])
        prof = [(.86, 0, 0), (.93, 0, .02), (.985, 0, .10), (1.0, .30, .0), (.992, .55, 0), (.975, .80, 0), (1.0, .93, 0), (.985, .985, 0), (.95, 1.0, 0)]
        for s in (1, -1):
            rows = []
            for i, x in enumerate(xs):
                h = belt[i]-sill[i]
                ring = [(x, s*half[i]*a, sill[i]+h*t+e*h) for a, t, e in prof]
                for a in (.80, .60, .36, .15, 0):
                    ring.append((x, s*half[i]*a, belt[i]+(deck[i]-belt[i])*(1-a**2.4)))
                rows.append(ring)
            q = np.array(rows)
            side = np.zeros(q.shape[:2], bool)
            side[:, :7] = True
            for cx in (1.45, -1.42):
                d = q[..., [0, 2]]-np.array([cx, .345])
                R = np.linalg.norm(d, axis=-1)
                inner = side & (R < .392)
                low = inner & (d[..., 1] < 0)
                k = .392/np.maximum(R, 1e-6)
                q[..., 0] = np.where(low, cx+np.sign(d[..., 0])*.392, np.where(inner, cx+d[..., 0]*k, q[..., 0]))
                q[..., 2] = np.where(inner & ~low, .345+d[..., 1]*k, q[..., 2])
            sheet(q, 'plain', paint_, flip=s > 0, aux=-.97)
            # Character line and sill trim.
            line = np.stack([xs[6:-8], s*(half[6:-8]*.998+.002), sill[6:-8]+(belt[6:-8]-sill[6:-8])*.90], 1)
            tube(line, .004, 'plain', paint_*2, 5, aux=-.9)
            low = np.stack([np.linspace(-.98, 1.02, 20), np.full(20, s*.918), np.full(20, .235)], 1)
            tube(low, .010, 'plain', chrome, 6, aux=-.9)
            # Cabin: glass below, roof above.
            gx = np.linspace(-1.98, 1.02, 40)
            roofz = I(gx, [-1.98, -1.6, -1.1, -.6, -.1, .25, .6, 1.02], [1.08, 1.205, 1.345, 1.425, 1.45, 1.43, 1.29, .99])
            cb = I(gx, xs, belt)
            wb = I(gx, xs, half)*.955
            wr = I(gx, [-1.98, -1.2, 0, .5, 1.02], [.62, .60, .60, .585, .74])
            lean = np.clip((roofz-cb)/.47, 0, 1)
            edge = wb+(wr-wb)*lean
            cols = []
            for t in np.linspace(0, 1, 6):
                cols.append(np.stack([gx, s*(wb+(edge-wb)*t**1.25), cb-.004+(roofz-.045*lean-cb)*t], 1))
            sheet(np.stack(cols, 1), 'plain', np.array([.010, .011, .012]), flip=s > 0, aux=-1.)
            top = []
            for a in np.linspace(1, 0, 6):
                top.append(np.stack([gx, s*edge*a, roofz-.045*lean*(a**2.6)], 1))
            top = np.stack(top, 1)
            mid = (gx > -.95) & (gx < .30)
            body = np.where(mid[:, None, None], 1., 0.)
            sheet(top, 'plain', np.where(mid[:, None], 1.15, .9).repeat(6, 0).reshape(-1, 1)*paint_, flip=s > 0, aux=-.98)
            # Bright arc over the side windows, black pillars.
            sel = (gx > -1.90) & (gx < .98)
            arc = np.stack([gx, s*(edge+.004), roofz-.047*lean], 1)[sel]
            tube(arc, .0085, 'plain', chrome, 6, aux=-.92)
            sill_ = np.stack([gx, s*(wb+.004), cb+.004], 1)[sel]
            tube(sill_, .006, 'plain', chrome, 5, aux=-.92)
            for x0, x1 in ((-.28, -.36), (-1.28, -1.52)):
                a = np.array([x0, s*(I(x0, gx, wb)+.006), I(x0, gx, cb)])
                b = np.array([x1, s*(I(x1, gx, edge)+.006), I(x1, gx, roofz-.05*lean)])
                beam([a], [b], .010, .07, 'plain', dark, bevel=.002, aux=-.5)
            # Door seams and flush handles, mirror.
            for x in (.96, -.34, -1.22):
                zz = np.linspace(.27, I(x, xs, belt)-.01, 9)
                w = [I(z, sill[30]+(I(x, xs, belt)-sill[30])*np.array([p[1] for p in prof[2:]]), I(x, xs, half)*np.array([p[0] for p in prof[2:]])) for z in zz]
                tube(np.stack([np.full(9, x), s*(np.array(w)+.0006), zz], 1), .0028, 'plain', (.001, .001, .001), 4, aux=.8)
            for x in (.02, -.98):
                box(x-.11, x+.11, *sorted((s*.905, s*.932)), .795, .82, 'plain', paint_*1.6, bevel=.004, step=0, aux=-.9)
            with at(.80, s*.96, .985):
                rock((0, s*.07, .02), (.10, .12, .075), 'plain', paint_, 6, 9, squash=.8, boxy=.5, aux=-.95)
            # Wheels.
            for cx in (1.45, -1.42):
                with at(cx, s*.80, .345, axes=np.array([[1, 0, 0], [0, 0, 1.], [0, s*1., 0]])):
                    lathe([(.20, -.13), (.335, -.12), (.345, -.08), (.345, .08), (.335, .115), (.262, .118), (.258, .10), (.250, .02), (.0, .01)], 'plain', (.012, .012, .013), 36, aux=.45)
                    for k in range(10):
                        t = k*np.pi/5
                        p0, p1 = np.array([np.cos(t)*.05, np.sin(t)*.05, .088]), np.array([np.cos(t+.10)*.252, np.sin(t+.10)*.252, .104])
                        beam([p0], [p1], .030, .018, 'plain', paint('9da1a5'), bevel=.003, aux=-.7)
                    lathe([(.255, .100), (.262, .118), (.250, .120), (.244, .100)], 'plain', paint('a9adb0'), 36, aux=-.75)
                    lathe([(.0, .10), (.05, .098), (.058, .08)], 'plain', paint('8b8f93'), 18, aux=-.6)
                # Wheel well.
                t = np.linspace(0, np.pi, 13)
                well = np.stack([np.stack([cx+.392*np.cos(t), np.full(13, s*w), .345+.392*np.sin(t)], 1) for w in (.55, .905)], 1)
                sheet(well, 'plain', (.004, .004, .004), flip=s < 0, aux=.9)
                box(cx-.40, cx+.40, *sorted((s*.52, s*.56)), .15, .75, 'plain', (.004, .004, .004), step=0, bevel=.002, aux=.9)
            # Lamps: a thin line of light and dark lens blocks.
            q = [(2.385, s*.0, .69), (2.36, s*.35, .69), (2.26, s*.66, .695), (2.08, s*.80, .70)]
            tube(curve(q, .05), .010, 'plain', (1.2, 1.25, 1.3), 6, aux=-.8)
            with at(2.23, s*.66, .55, axes=np.array([[.80, s*.60, 0], [-s*.60, .80, 0], [0, 0, 1.]])):
                box(-.05, .04, -.13, .13, -.055, .055, 'plain', dark, bevel=.012, step=0, aux=-1.)
                for k in (-.07, .0, .07):
                    lathe([(.0, 0), (.022, 0)], 'plain', chrome, 10, (.0, k, .058), aux=-.9)
            q = [(-2.405, 0, .86), (-2.36, s*.45, .87), (-2.20, s*.76, .875), (-1.98, s*.87, .88)]
            tube(curve(q, .05), .016, 'plain', paint('5a0c10'), 6, aux=-.8)
        # Grille bars, lower intake, blank panel where a plate would sit.
        for k in range(6):
            z = .34+k*.052
            w = .56-.02*abs(k-3)
            y = np.linspace(-w, w, 13)
            tube(np.stack([2.425-.20*(np.abs(y)/.62)**2.2, y, np.full(13, z)], 1), .010, 'plain', paint('3b3e42'), 5, aux=-.85)
        box(2.36, 2.43, -.27, .27, .44, .55, 'plain', dark*2, bevel=.008, step=0, aux=-.3)
        quad((-2.2, -.85, .20), (2.2, -.85, .20), (2.2, .85, .20), (-2.2, .85, .20), 'plain', (.004, .004, .004), step=.8, aux=.9)
        # Windscreen wipers and the shadow gap at the bonnet edge.
        for s in (-1, 1):
            beam([(.98, s*.10, 1.005)], [(.80, s*.10+.42, 1.09)], .012, .012, 'plain', dark, bevel=.002)


def build():
    with chunk('pole'):
        pole()
    with chunk('wires'):
        wires()
    with chunk('car'):
        car()
