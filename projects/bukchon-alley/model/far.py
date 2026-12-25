"""Neighbours at middle distance: the dark brick house and the crossing to the south."""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
from kit import *
from street import ground
from gate import signs
from hanok import lights
from union import brick, window

IRON = paint('24262a')
CREAM = paint('b7a886', 'plaster')


def fan_unit(x, y, z, w=.95, h=1.35, fans=2):
    """An outdoor cooling unit without a maker's badge."""
    c = paint('c9c8c0')
    box(x, x+w, y, y+.36, z, z+h, 'plain', c, bevel=.012, step=.5)
    for i in range(fans):
        zz = z+h*(i+.5)/fans
        r = min(w*.36, h/fans*.42)
        with at(x+w*.42, y-.004, zz, axes=np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]])):
            lathe([(r*1.06, 0), (r*1.04, .012), (r, .012), (r*.98, -.03), (.0, -.03)], 'plain', c*.45, 22)
            t = np.linspace(0, 2*np.pi, 14, endpoint=False)
            rods(np.stack([.04*np.cos(t), .04*np.sin(t), 0*t+.008], 1), np.stack([r*np.cos(t), r*np.sin(t), 0*t+.008], 1), .004, .004, 'plain', c*.8, 3, '')
            for q in (.35, .7):
                a = np.linspace(0, 2*np.pi, 21)
                tube(np.stack([r*q*np.cos(a), r*q*np.sin(a), 0*a+.010], 1), .004, 'plain', c*.8, 3)


def dark_house():
    """Two storeys of purple-black brick behind the hanok shop, whitewashed towards the lane."""
    nw, ne, se, sw = np.array([-7.27, -8.20]), np.array([3.3, -7.7]), np.array([3.5, -14.2]), np.array([-7.42, -14.4])
    black = paint('4d454a', 'brick')
    white = paint('cfcfca', 'brick')
    w = float(np.linalg.norm(nw-ne))
    s = lambda x: w-(x-nw[0])*w/(ne[0]-nw[0])     # local position of a bearing on the north face
    x0, x1 = s(-4.60), s(-6.0)
    brick(ne, nw, -.4, 5.30, [(x0, x1, 4.38, 5.08)], col=black, step=.5)
    with at(**facing(ne, nw)):
        window(x0, x1, 4.38, 5.08, -.02, bars_x=((x0+x1)/2,), frame=.06, depth=.09, col=paint('dadbd8'), kind='frost')
        box(-.05, w+.02, -.03, .2, 5.30, 5.62, 'plaster', CREAM, step=.35, bevel=.004)
        box(-.08, w+.06, -.09, .22, 5.62, 5.96, 'concrete', paint('a19f98', 'concrete'), step=.35, bevel=.012)
        # Pink downpipe with its hopper, pale conduits.
        c = paint('9b6a66')
        beam([(s(-6.42), -.08, 5.36)], [(s(-6.42), -.08, 1.2)], .07, .07, 'plain', c)
        box(s(-6.42)-.09, s(-6.42)+.09, -.17, -.0, 5.36, 5.54, 'plain', c, step=0, bevel=.01)
        for q in ([(s(-7.05), -.10, 5.98), (s(-7.05), -.12, 5.5), (s(-7.0), -.05, 4.6), (s(-7.02), -.05, 2.2)], [(s(-2.7), -.05, 6.3), (s(-2.72), -.14, 6.1), (s(-2.75), -.06, 5.4), (s(-2.78), -.05, 3.4)], [(s(-3.5), -.05, 5.95), (s(-3.52), -.05, 3.3)]):
            tube(curve(q, .15), .016, 'plain', paint('d6d5cc'), 6)
    brick(nw, sw, -.4, 5.32, [(1.8, 2.5, 4.05, 5.05)], col=white, step=.5)
    with at(**facing(nw, sw)):
        L = float(np.linalg.norm(sw-nw))
        window(1.8, 2.5, 4.05, 5.05, .0, frame=.05, depth=.07, kind='dark')
        box(-.05, L, -.03, .2, 5.30, 5.62, 'plaster', CREAM, step=.35, bevel=.004)
        box(-.08, L+.05, -.09, .22, 5.62, 5.96, 'concrete', paint('a19f98', 'concrete'), step=.35, bevel=.012)
        box(.8, 4.4, -.42, .0, 2.95, 3.05, 'plaster', white*.9, step=.4)
    brick(sw, se, -.4, 5.9, col=black, step=1.)
    brick(se, ne, -.4, 5.9, col=black, step=1.)
    polygon([nw, sw, se, ne], 'concrete', (.7, .7, .7), z=5.70, step=1.)
    # Railings, a pergola frame, a green-glazed stair, coolers and a yellowish flue on the roof.
    for a, b in ((ne, nw), (nw, sw)):
        with at(**facing(a, b)):
            m = float(np.linalg.norm(b-a))
            k = int(m/1.35)+1
            xs = np.linspace(.03, m-.03, k)
            rods(np.c_[xs, xs*0+.05, xs*0+5.95], np.c_[xs, xs*0+.05, xs*0+7.02], .022, .022, 'plain', IRON, 6)
            for zz, r in ((7.02, .024), (6.8, .008), (6.62, .008), (6.44, .008), (6.26, .008)):
                rods([(0, .05, zz)], [(m, .05, zz)], r, r, 'plain', IRON, 5)
    with at(**facing(ne, nw)):
        fan_unit(s(-2.95)-0, 1.0, 5.74, 1.12, 1.85)
        fan_unit(s(-4.35), 1.0, 5.74, .95, .82, 1)
        for x in (s(-3.3), s(-5.4)):
            for y in (.8, 2.6):
                rods([(x, y, 5.7)], [(x, y, 8.25)], .03, .03, 'plain', IRON, 5)
        for zz in (8.05, 8.25):
            for y in (.8, 2.6):
                rods([(s(-3.3), y, zz)], [(s(-5.4), y, zz)], .026, .026, 'plain', IRON, 5)
        for x in (s(-3.3), s(-5.4)):
            rods([(x, .8, 8.25)], [(x, 2.6, 8.25)], .026, .026, 'plain', IRON, 5)
        c = paint('8fa79c')
        box(s(-5.2), s(-7.1), 1.4, 1.46, 5.75, 6.95, 'plain', c, step=.5, aux=-.6)
        panel((s(-5.2), 1.1, 6.98), (s(-7.15), 1.1, 6.86), (s(-7.15), 4.2, 7.2), (s(-5.2), 4.2, 7.3), 'plain', c*1.05, step=.6, aux=-.5)
        x = s(-2.2)
        box(x-.27, x+.27, .7, 1.24, 5.7, 7.95, 'plaster', paint('c9bb93', 'plaster'), step=.4, bevel=.01)
        box(x-.40, x+.40, .57, 1.37, 7.95, 8.10, 'plaster', paint('c9bb93', 'plaster'), step=0, bevel=.02)
        box(x-.30, x+.30, .67, 1.27, 8.10, 8.22, 'plaster', paint('b3a684', 'plaster'), step=0, bevel=.02)
        for k in range(16):
            box(s(-1.6)-.0, s(-.6), 1.6, 1.64, 6.0+k*.12, 6.07+k*.12, 'plain', IRON*1.6, step=0, bevel=.003)
        for y0 in (.0, .35):
            tube(curve([(s(-2.5), .55+y0, 5.76), (s(-3.3), .4+y0, 5.80), (s(-4.2), .5+y0, 5.77)], .2), .035, 'plain', paint('cfc6a8'), 6)


def rough_wall():
    """Whitewashed rough brick between the shop and the dark house."""
    r = np.random.default_rng(21)
    white = paint('d4d3cd', 'plaster')
    a, b = np.array([-7.36, -8.0]), np.array([-7.72, -11.6])
    z0, z1 = float(ground(*a)), float(ground(*b))
    with at(**facing(a, b)):
        L = float(np.linalg.norm(b-a))
        rows, h = 21, .092
        for j in range(rows):
            n = int(L/.215)
            xs = (np.arange(n)+.5+(.5 if j % 2 else 0)*.9)*L/n
            xs = xs[xs < L-.05]
            k = len(xs)
            base = z0+(z1-z0)*xs/L
            c = np.c_[xs, r.normal(0, .010, k), base+(j+.5)*h+r.normal(0, .003, k)]
            t = white*np.where(r.uniform(size=(k, 1)) < .06, .55, r.normal(1, .05, (k, 1)))
            boxes(c, (L/n/2-.004, .075, h/2-.003), 'plaster', t, bevel=.014, skip='+y')
        box(-.02, L, .02, .2, min(z0, z1)-.2, z1+rows*h-.03, 'plaster', white*.8, step=.4)
        box(-.06, L+.06, -.12, .24, z1+rows*h-.02, z1+rows*h+.05, 'plaster', white*.96, step=.2, bevel=.02)
        # Stump of a pillar at the shop end, with old meters and cables.
        box(-.30, .06, -.10, .3, z0-.1, 2.55, 'plaster', white*.92, step=.2, bevel=.02)
        for i, (x, zz) in enumerate(((-.20, 2.0), (-.02, 1.72))):
            box(x-.07, x+.09, -.17, -.10, zz, zz+.22, 'plain', paint('8d9092'), bevel=.01, step=0)
        for k in range(5):
            q = [(-.25+k*.05, -.12, 2.5), (-.22+k*.05, -.20-.02*k, 2.1-.1*k), (-.28+k*.06, -.13, 1.6), (-.24+k*.02, -.12, .6)]
            tube(curve(q, .12), .009, 'plain', IRON, 5)


def crossing():
    """Where the lane meets the next street: a steel kiosk, a curved stone façade, a lamp and wires."""
    g = lambda x, y: float(ground(x, y))
    # Kiosk with a lit notice of its own.
    z = g(-8.1, -17)+.02
    steel = paint('59636a', 'zinc')
    with at(-9.38, -16.9, z, .03):
        w, d, h = 2.5, 1.7, 2.12
        # Its front faces the lane, to the north.
        box(0, w, -d, 0, 0, h, 'zinc', steel, step=.4, bevel=.02)
        for k in range(14):
            box(-.01, w+.01, .0, .02, .12+k*.14, .20+k*.14, 'zinc', steel*1.1, step=.6, bevel=.006)
        box(-.06, w+.06, -d-.06, .07, h, h+.10, 'zinc', steel*.85, step=.5, bevel=.02)
        for k in range(14):
            box(-.01, w+.01, -d-.02, -d, .12+k*.14, .20+k*.14, 'zinc', steel*1.1, step=.6, bevel=.006)
            for x in (-.02, w):
                box(x, x+.02, -d, 0, .12+k*.14, .20+k*.14, 'zinc', steel*1.1, step=.6, bevel=.006)
        # The shopkeeper's door at the back, a vent and a meter.
        box(.42, 1.24, -d-.055, -d-.02, .06, 1.98, 'zinc', steel*.82, step=.4, bevel=.008)
        box(.38, 1.28, -d-.045, -d-.02, 1.98, 2.04, 'plain', IRON*2, step=0, bevel=.005)
        box(1.13, 1.17, -d-.10, -d-.055, .95, 1.10, 'plain', IRON*3, step=0, bevel=.006, aux=-.4)
        box(1.62, 2.10, -d-.05, -d-.02, 1.42, 1.80, 'plain', IRON*2.4, step=0, bevel=.006)
        for k in range(7):
            box(1.65, 2.07, -d-.065, -d-.05, 1.45+k*.047, 1.475+k*.047, 'plain', IRON*4, step=0, bevel=.003)
        box(2.16, 2.36, -d-.14, -d-.02, .95, 1.28, 'plain', paint('b7b6ae'), step=0, bevel=.012)
        for x in (.35, w-.35):
            box(x-.10, x+.10, .02, .05, .02, .1, 'plain', IRON, step=0)
    with at(**facing((-9.38+2.5, -16.86), (-9.38, -16.86))):
        box(.38, 2.02, -.07, -.03, z+1.05, z+1.92, 'plain', paint('e9ecef'), step=0, bevel=.01)
        signs.append(('booth', (1.2, -.074, z+1.485), (1.56, .80)))
        lights.append(dict(p=(1.2, -.5, z+1.4), w=16., c=(.9, .88, 1.), r=.3, frame=list(state['frames'])))
    stone, glass = paint('b3aea2', 'granite'), paint('3d424c')
    # Drum of pale stone with tall dark windows that hold the last of the sunset.
    cx, cy, r = -7.2, -31.6, 3.1
    for k in range(18):
        a0, a1 = np.pi*2*k/18, np.pi*2*(k+1)/18
        p0, p1 = np.array([cx+r*np.cos(a0), cy+r*np.sin(a0)]), np.array([cx+r*np.cos(a1), cy+r*np.sin(a1)])
        with at(**facing(p1, p0)):
            m = float(np.linalg.norm(p1-p0))
            pier = k % 3 == 0
            box(0, m, 0, .3, -.5, 2.7, 'granite', stone, step=.6)
            if pier:
                box(.05, m-.05, -.22, .3, 2.7, 10.1, 'granite', stone, step=.6, bevel=.03)
            else:
                box(0, m, .05, .1, 3.0, 9.4, 'plain', glass, step=1.2, bevel=.002, aux=-.85)
                box(0, m, .0, .12, 5.2, 5.32, 'plain', IRON, step=0)
                box(-.03, .03, -.02, .1, 3., 9.4, 'plain', IRON, step=1)
                box(0, m, .0, .3, 9.4, 10.1, 'granite', stone, step=.6)
                if k in (4, 5):
                    box(.15, m-.15, .02, .045, 5.6, 6.5, 'plain', (1.7, .85, .75), step=0, aux=2+.6)
    for r1, z0, z1 in ((r+.45, 10.1, 10.55), (r+.62, 10.55, 10.8), (r+.3, 2.7, 3.0)):
        lathe([(r1, z0), (r1, z1), (.0, z1+.02)], 'granite', stone*1.04, 36, (cx, cy, 0))
        lathe([(.0, z0), (r1, z0)], 'granite', stone*.8, 36, (cx, cy, 0))
    # The slab behind it: old stone fronts on both sides of the drum.
    from fronts import deck, front, plain
    a, b = np.array([9.0, -34.2]), np.array([-24., -33.2])
    along = lambda v: a+(b-a)*v/33.
    plain(a, b, -1., 1.3, 'granite', stone*.9)
    for x0, x1, crop, turned in ((0, 9.9, (0, 1, 0, 1), False), (9.9, 13.6, (.62, 1, 0, 1), True), (18.8, 22.7, (0, .40, 0, 1), False), (22.7, 33., (0, 1, 0, 1), True)):
        front('front-stone', along(x0), along(x1), .2, 12., crop, flip=turned, step=.9)
    plain(along(13.4), along(19.), .2, 12., 'granite', stone*.9)
    side = np.array([-.03, -1.])*9
    plain(b, b+side, -1., 13.2, 'concrete', stone*.8, 2.)
    plain(a+side, a, -1., 13.2, 'concrete', stone*.8, 2.)
    deck([a, b, b+side, a+side], 12.2, 4)
    # Low retaining wall of field stone.
    with at(**facing((4., -27.4), (-22., -26.6))):
        slabs_ = [(x, z) for x in np.arange(.4, 25.6, .8) for z in (0, 1)]
        boxes([(x+(.4 if zz else 0), .1, -.2+zz*.55) for x, zz in slabs_], (.385, .16, .265), 'granite', np.abs(vary(stone*.8, .1, len(slabs_))), bevel=.03)
    # Street lamp with an opal globe, a leaning pole, bare branches in front.
    x, y = -9.42, -23.6
    zz = g(x, y)
    tube([(x, y, zz), (x, y, zz+3.4)], np.linspace(.07, .05, 2), 'plain', IRON*1.4, 10)
    lathe([(.0, -.2), (.14, -.16), (.20, 0), (.14, .16), (.0, .2)], 'plain', (1.7, 1.55, 1.25), 16, (x, y, zz+3.62), aux=2+6)
    lights.append(dict(p=(x, y, zz+3.62), w=60., c=(1, .82, .58), r=.2))
    pole = paint('8e8d88', 'concrete')
    tube([(-10.55, -22.3, g(-10.5, -22)-.3), (-10.0, -22.6, 4.2), (-9.72, -22.8, 6.9)], [.17, .15, .13], 'concrete', pole, 14)
    hazard(-10.55, -22.3, g(-10.5, -22.), .185, .6, 1.5, lean=(.115, -.06))
    r_ = np.random.default_rng(31)
    from tree import limb
    grey = paint('4f4742', 'bark')
    root = np.array([-7.7, -23.2, g(-7.7, -23.2)-.1])
    trunk, _ = limb([root, root+[.2, 0, 1.5], root+[-.1, .1, 2.8], root+[-.6, .2, 4.0]], .15, .07, 5, seed=70, step=.2, col=grey)
    a, b, w = [], [], []

    def grow(p, d, n, size):
        for _ in range(3):
            q = p+d*size
            a.append(p), b.append(q), w.append(size*.018)
            p = q
            d = d+r_.normal(0, .28, 3)+[0, 0, .05]
            d /= np.linalg.norm(d)
            if n:
                e = d+r_.normal(0, .75, 3)
                grow(p, e/np.linalg.norm(e), n-1, size*.68)
    for t in (.45, .6, .75, .9, 1.):
        for _ in range(2):
            d = r_.normal(size=3)*[1, .6, .5]+[0, 0, .5]
            grow(trunk[int((len(trunk)-1)*t)], d/np.linalg.norm(d), 3, .62)
    w = np.array(w)
    rods(np.array(a), np.array(b), w, w*.75, 'bark', grey*.8, 4, '')


def hazard(x, y, z, r, z0, z1, lean=(0, 0), turns=5):
    """Yellow and black stripes wound round a pole."""
    bands, n, m = 3, 36, 16
    # The columns of the mesh follow the stripes, so their edges stay sharp.
    a = np.linspace(0, 2*np.pi, n+1)
    h = np.linspace(z0, z1, m)
    b = a[None]-h[:, None]*4.4*2*np.pi/bands
    q = np.stack([x+lean[0]*h[:, None]+r*np.cos(b), y+lean[1]*h[:, None]+r*np.sin(b), np.broadcast_to(z+h[:, None], b.shape)], -1)
    d = np.stack([np.cos(b), np.sin(b), 0*b], -1)
    yellow, black = paint('857a45'), paint('2a292b')
    for j in range(n):
        p = q[:, j:j+2]
        worn = 1+.22*fbm(p.reshape(-1, 3), 9, 3, 5)
        emit(p, d[:, j:j+2], np.zeros(2), 'plain', (yellow if j % (n//bands) < n//bands//2 else black)*worn[:, None], grid_index(m, 2, True), .3)


def north_pole():
    """The pole that takes the wires up the hill, with a street lamp on its arm."""
    x, y = -6.35, 17.4
    z = float(ground(x, y))
    tube([(x, y, z-.2), (x, y, z+8.4)], [.15, .11], 'concrete', paint('96958f', 'concrete'), 14)
    beam([(x, y, z+5.2)], [(x+1.3, y-.1, z+5.6)], .05, .05, 'plain', IRON*1.6)
    box(x+1.1, x+1.65, y-.2, y, z+5.52, z+5.64, 'plain', IRON*1.6, step=0)
    box(x+1.15, x+1.6, y-.18, y-.02, z+5.50, z+5.52, 'plain', (1.8, 1.6, 1.2), step=0, aux=2+12)
    lights.append(dict(p=(x+1.38, y-.1, z+5.44), w=130., c=(1, .83, .60), r=.12, down=True))


def roof_pines():
    """Clipped pines on the stone building across the crossing."""
    from tree import spray
    r = np.random.default_rng(55)
    for x, y, h in ((-6.2, -34.5, 2.7), (-8.6, -35.2, 3.1), (-11.5, -35., 2.4), (-3.0, -35.4, 2.6)):
        tube(curve([(x, y, 12.5), (x+.2, y, 13.2), (x, y, 11.9+h)], .4), .08, 'bark', paint('6b5546', 'bark'), 6)
        for k in range(17):
            d = r.normal(size=3)*[1.05, .8, .30]
            spray(np.array([x, y, 11.9+h+.25*(k % 3)])+d, .50, 28, .42, r, up=.7, tint=(.55, .72, .70))


def build():
    with chunk('dark-house'):
        dark_house()
        rough_wall()
    with chunk('crossing'):
        crossing()
        roof_pines()
    with chunk('north-pole'):
        north_pole()
