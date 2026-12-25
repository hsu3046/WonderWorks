"""The public hanok at the bend: tiled gatehouse, plank doors, patterned fire walls and its planting bed."""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
from kit import *
from roof import *
from gate import IRON, STONE, signs
from street import ground

# Local x runs north along the front and local y points back into the house.
# The line was triangulated from two photographs; the door opening is x=.07…1.33.
ORIGIN, ALONG = np.array([-26.377, 4.204]), np.array([-.168, .986])
TIMBER = paint('684a42', 'wood')
DARK = paint('46322c', 'wood')
WHITE = paint('e4e1d8', 'plaster')


def frame():
    return dict(x=ORIGIN[0], y=ORIGIN[1], angle=float(np.arctan2(ALONG[1], ALONG[0])))


def fire_wall(x0, x1, z0, z1, y, brick='393d40', stone='a8a59e', joint=WHITE, seed=0, bw=.20, courses=6, rows=(.31, .19, .20, .21)):
    """화방벽: thin dark bricks over squared granite, all framed by broad raised lime joints."""
    r = np.random.default_rng(seed)
    h, c = z1-z0, .055
    # Chamfered shoulders.
    outline = [(x0, z0), (x1, z0), (x1, z1-c), (x1-c, z1), (x0+c, z1), (x0, z1-c)]
    with at(0, y+.12, 0):
        plate(outline, .12, 'plaster', joint, step=.09)
    top, zb = z1-.075, z0+h*.555
    pitch = (top-zb)/courses
    p, half, tint = [], [], []
    for k in range(courses):
        x = x0+.045-(bw/2 if k % 2 else 0)
        while x < x1-.05:
            u, v = max(x, x0+.045)+.012, min(x+bw, x1-.045)-.012
            if v-u > .03:
                p.append(((u+v)/2, y+.001, zb+(k+.5)*pitch)), half.append(((v-u)/2, .004, pitch*.29))
                tint.append(paint(brick)*r.normal(1, .16))
            x += bw
    boxes(np.array(p), np.array(half), 'plain', np.array(tint), bevel=.0025, skip='+y', aux=.2)
    z = z0+.02
    p, half, tint = [], [], []
    for f in rows:
        t = (zb-.02-z0-.02)*f/sum(rows)
        x = x0+.04-r.uniform(0, .08)
        while x < x1-.06:
            w = t*r.uniform(1.0, 1.4)
            u, v = max(x, x0+.04)+.013, min(x+w, x1-.04)-.013
            if x1-.04-v < .07:
                v = x1-.053
            if v-u > .03:
                p.append(((u+v)/2, y+.001, z+t/2)), half.append(((v-u)/2, .005, t/2-.013))
                tint.append(paint(stone, 'granite')*r.normal(1, .09))
            x = v+.013
        z += t
    boxes(np.array(p), np.array(half), 'granite', np.array(tint), bevel=.003, skip='+y', aux=.3)


def flower(x, y, z, r, petals=8, tint=None, ring=True):
    t = np.linspace(0, 2*np.pi, petals*8, endpoint=False)
    q = r*(1-.13*np.abs(np.sin(petals*t/2)))
    tint = IRON*1.2 if tint is None else tint
    with at(x, y, z):
        plate(np.stack([q*np.cos(t), q*np.sin(t)], 1), .005, 'plain', tint, step=.2, aux=-.1)


def leaves():
    """Two plank doors with flower nails, hinge straps and a round lock plate."""
    x0, x1, z0, z1, y = .05, 1.345, 1.222, 3.255, .15
    mid = (x0+x1)/2

    def age(p, n, c):
        h = (p[:, 2]-z0)/(z1-z0)
        g = fbm(np.stack([p[:, 0]*11, p[:, 1]*11, p[:, 2]*1.1], 1), 1, 4, 21)
        k = np.clip((.58-h+g*.30)/.62, 0, 1)[:, None]
        # Rain has washed the stain off the lower half in long streaks.
        pale = paint('97755f', 'plank')*(.92+.35*g[:, None])
        foot = 1-.35*np.clip((.10-h)/.10, 0, 1)[:, None]
        return (c*(1-k)+pale*(c.mean(1, keepdims=True)/paint('6c493b', 'plank').mean())*k)*(1+.30*g[:, None])*foot

    with recolour(age):
        for s, (a, b) in enumerate(((x0, mid-.002), (mid+.002, x1))):
            cuts = np.linspace(a, b, 3 if s else 3)
            cuts[1] += .06*(1 if s else -1)
            for u, v in zip(cuts, cuts[1:]):
                box(u+.0015, v-.0015, y, y+.045, z0, z1, 'plank', paint('5d4035', 'plank')*rng.normal(1, .09), step=.07, bevel=.003, grain=2, aux=.27)
    # Flower nails in rows.
    rows = [(1.63, .115), (2.33, .115), (2.95, .115)]
    pts = [(x, y-.001, z) for z, g in rows for x in np.arange(x0+.09, x1-.04, g) if not (z == 2.33 and abs(x-mid) < .17)]
    pts += [(mid+s*.19, y-.001, z) for s in (-1, 1) for z in (2.16, 2.47)]
    for p in pts:
        flower(*p, .023, 6, IRON*3.2)
    studs(np.array(pts)-[0, .004, 0], (0, -1, 0), .010, col=IRON*4.5, sides=6)
    # Lock plate split between the leaves, with two rings.
    t = np.linspace(-np.pi/2, np.pi/2, 40)
    for s in (-1, 1):
        q = .165*(1+.06*np.sin(18*t))
        o = np.stack([mid+s*(.003+q*np.cos(t)), 2.31+q*np.sin(t)], 1)
        with at(0, y-.001, 0):
            plate(o if s > 0 else o[::-1], .006, 'plain', IRON*np.array([2.7, 3., 3.3]), step=.08, aux=.1)
        a = np.linspace(-.1, 2*np.pi-.1, 24)
        with at(mid+s*.075, y-.022, 2.315):
            tube(np.stack([.045*np.sin(a), -.006*np.cos(a), -.045*np.cos(a)-.02], 1), .0065, 'plain', IRON*2, 7, aux=-.3)
            studs([[0, .012, .03]], (0, -1, 0), .018, col=IRON*1.8)
        studs([[mid+s*(.02+.135*np.cos(k)), y-.006, 2.31+.135*np.sin(k)] for k in np.linspace(-1.35, 1.35, 9)], (0, -1, 0), .007, col=IRON*5, sides=6)
        # Half plates at head and foot of the meeting stiles.
        for z, u in ((z1-.012, -1), (z0+.012, 1)):
            q = .115*(1+.09*np.sin(9*t))
            v = np.linspace(0, np.pi/2, 20)
            rr = .13*(1+.10*np.sin(9*v))
            o = np.concatenate([[(mid+s*.003, z)], np.stack([mid+s*(.003+rr*np.cos(v)), z+u*rr*np.sin(v)], 1)])
            with at(0, y-.001, 0):
                plate(o if s*u > 0 else o[::-1], .005, 'plain', IRON, step=.1)
    # Iron straps by the lower hinges.
    for s, x in ((1, x0), (-1, x1)):
        o = np.array([(0, -.038), (.13, -.038), (.165, 0), (.13, .038), (0, .038)])*[s, 1]+[x, 1.63]
        with at(0, y-.002, 0):
            plate(o if s > 0 else o[::-1], .006, 'plain', IRON, step=.1)
    signs.append(('notice', (mid+.18, y-.004, 2.63), (.19, .29)))
    box(mid+.02, mid+.065, y-.05, y-.002, 2.44, 2.59, 'plain', paint('a02420'), bevel=.012, step=0, aux=-.3)


def lattice(x0, x1, z0, z1, y, n=11):
    """세살창: close vertical bars tied by three groups of rails."""
    c = paint('3b231a', 'wood')
    box(x0, x1, y+.05, y+.06, z0, z1, 'plaster', paint('6d6660', 'plaster'), step=.2, bevel=.001)
    bar = paint('a59e98', 'wood')
    for a, b, u, v in ((x0, x0+.028, z0, z1), (x1-.028, x1, z0, z1), (x0, x1, z0, z0+.028), (x0, x1, z1-.028, z1)):
        box(a, b, y, y+.05, u, v, 'wood', c, bevel=.004, step=.3)
    xs = np.linspace(x0+.028, x1-.028, n+2)[1:-1]
    boxes([(x, y+.028, (z0+z1)/2) for x in xs], (.0055, .011, (z1-z0)/2-.02), 'wood', bar, bevel=.002, grain=2)
    zs = [z0+f*(z1-z0) for f in (.13, .17, .21, .46, .50, .54, .79, .83, .87)]
    boxes([((x0+x1)/2, y+.026, z) for z in zs], ((x1-x0)/2-.02, .009, .0045), 'wood', bar*.9, bevel=.0015)


def post(x, y, z0, z1, w=.17, tint=TIMBER, d=None):
    with recolour(lambda p, n, c: c*(1+.3*fbm(np.stack([p[:, 0]*12, p[:, 1]*12, p[:, 2]*1.2], 1), 1, 3, 4)[:, None])):
        box(x-w/2, x+w/2, y, y+(d or w), z0, z1, 'wood', tint, bevel=.008, step=.2, grain=2)


def front():
    y = 0.
    zt = 3.62
    # Posts, head beam and rails.
    for x, w in ((-.08, .23), (1.58, .24), (2.88, .14), (-2.12, .17)):
        post(x, y, 1.18 if x > -1 else 1.0, zt, w, DARK if x < 0 else TIMBER*.8)
    # A split, weathered stud carries the workshop plaque.
    post(1.40, y+.02, 1.25, 3.215, .115, paint('6d472c', 'wood'), .16)
    box(-3.3, 3.2, y+.0, y+.17, 3.44, 3.66, 'wood', TIMBER*.75, bevel=.01, step=.25)
    box(-.05, 1.50, y+.03, y+.17, 3.255, 3.45, 'wood', TIMBER*.72, bevel=.008, step=.2)
    # Ceiling lamp box over the door.
    c = paint('5a3a26', 'wood')
    box(.72, .94, y-.10, y+.02, 3.44, 3.62, 'wood', c, bevel=.004, step=0)
    for i in range(3):
        for k in range(3):
            box(.735+i*.064, .789+i*.064, y-.104, y-.098, 3.455+k*.05, 3.496+k*.05, 'plaster', paint('b79b78', 'plaster'), bevel=.002, step=0)
    # Granite sill, steps and post feet.
    box(-.05, 1.46, y-.10, y+.25, .98, 1.228, 'granite', STONE*.86, bevel=.012, step=.15)
    box(-.36, -.02, y-.10, y+.16, 1.05, 1.36, 'granite', STONE*.80, bevel=.03, step=.12)
    box(1.42, 1.72, y-.13, y+.16, 1.02, 1.40, 'granite', STONE*.86, bevel=.035, step=.12)
    quad((0, y+.23, 1.2), (1.4, y+.23, 1.2), (1.4, y+.23, 3.3), (0, y+.23, 3.3), 'plain', IRON*.3, step=.5)
    leaves()
    # Right bay: lattice windows over the fire wall.
    box(1.70, 2.82, y+.06, y+.12, 2.55, 3.46, 'wood', paint('4a2119', 'wood'), step=.2)
    lattice(1.77, 2.12, 2.75, 3.34, y+.02)
    lattice(2.20, 2.55, 2.75, 3.34, y+.02)
    box(1.69, 2.82, y-.02, y+.12, 2.47, 2.72, 'wood', TIMBER*.72, bevel=.006, step=.2)
    fire_wall(1.71, 2.80, 1.40, 2.46, y-.05, seed=3)
    box(1.70, 2.81, y-.07, y+.1, 1.10, 1.40, 'concrete', paint('b5b3ab', 'concrete'), step=.12, bevel=.01)
    # Left bay: lime panel over the wider fire wall.
    box(-2.05, -.19, y+.05, y+.12, 2.66, 3.46, 'plaster', WHITE, step=.15)
    box(-2.05, -.19, y+.00, y+.14, 2.51, 2.66, 'wood', DARK, bevel=.006, step=.2)
    box(-1.92, -.55, y+.01, y+.06, 3.23, 3.45, 'wood', paint('6b3c22', 'wood'), bevel=.004, step=.2)
    fire_wall(-2.03, -.20, 1.40, 2.48, y-.04, seed=8)
    box(-2.05, -.19, y-.06, y+.1, .95, 1.40, 'concrete', paint('a8a59c', 'concrete'), step=.14, bevel=.01)
    # Return wall that carries on north under its own coping.
    with at(2.95, .30, 0, .06):
        fire_wall(0, 2.6, 1.66, 2.66, 0, seed=14, bw=.17)
        box(-.02, 2.65, -.02, .1, .85, 1.66, 'concrete', paint('b5b3ab', 'concrete'), step=.2, bevel=.01)
        coping(2.7, .06, 2.68, .24, CLAY, .22, back=False)
        # Neighbour's white wall and window behind it.
        box(-.2, 3, 1.2, 1.3, 2.0, 3.7, 'plaster', WHITE*1.02, step=.4)
        box(.75, .95, 1.16, 1.22, 2.0, 3.7, 'wood', TIMBER*.8, step=.4)
        lattice(1.0, 1.6, 2.9, 3.45, 1.14, 15)
    # Fittings: plaque, gas meter, wall lamp, box and cable.
    signs.append(('craft', (1.402, y+.014, 2.82), (.095, .47)))
    signs.append(('no1912', (-.37, y+.045, 2.74), (.235, .235)))
    box(1.49, 1.69, y-.14, y-.01, 2.55, 2.82, 'plain', paint('cfccb8'), bevel=.02, step=0)
    box(1.53, 1.65, y-.148, y-.135, 2.67, 2.775, 'plain', paint('b4bd9f'), bevel=.004, step=0, aux=-.4)
    box(1.56, 1.62, y-.06, y-.01, 2.40, 2.55, 'plain', IRON*2, bevel=.004, step=0)
    lamp(2.79, y-.09, 3.21)
    box(2.66, 2.74, y-.05, y-.0, 2.55, 2.76, 'plain', paint('3b3d3d'), bevel=.01, step=0)
    tube(curve([(1.60, y-.10, 2.56), (1.80, y-.08, 2.50), (2.2, y-.08, 2.455), (2.55, y-.08, 2.50), (2.70, y-.05, 2.58)], .05), .006, 'plain', IRON*.8, 6)
    rods([[2.86, y-.13, 1.35]], [[2.86, y-.13, 3.62]], .036, .036, 'plain', paint('2b2c2b'), 14, aux=-.2)
    for z in (1.7, 2.75):
        rods([[2.86, y-.13, z]], [[2.86, y-.13, z+.03]], .043, .043, 'plain', paint('2b2c2b'), 14, 'ab')
    side_gate()


def lamp(x, y, z):
    """Small square wall lamp that stays lit at dusk."""
    c = paint('2b2520')
    box(x-.085, x+.085, y-.085, y+.085, z+.13, z+.15, 'plain', c, bevel=.004, step=0)
    box(x-.080, x+.080, y-.080, y+.080, z-.12, z-.105, 'plain', c, bevel=.004, step=0)
    boxes([(x+a*.072, y+b*.072, z+.012) for a in (-1, 1) for b in (-1, 1)], (.007, .007, .12), 'plain', c, bevel=.002)
    boxes([(x, y+b*.074, z+.012) for b in (-1, 1)]+[(x, y+b*.074, z+.012) for b in (-1, 1)], (.07, .004, .004), 'plain', c, bevel=.001)
    box(x-.062, x+.062, y-.062, y+.062, z-.10, z+.125, 'plaster', paint('f3e7c8', 'plaster'), bevel=.004, step=0, aux=2+3.2)
    lights.append(dict(p=(x, y-.12, z), w=8., c=(1, .80, .52), r=.06, frame=list(state['frames'])))


lights = []


def side_gate():
    """Plank gate between the hanok and the restaurant, warmed by the lamps next door."""
    with recolour(lambda p, n, c: c*(1+.35*fbm(np.stack([p[:, 0]*9, p[:, 1]*9, p[:, 2]*.8], 1), 1, 4, 41)[:, None])):
        for i in range(6):
            x = -3.10+i*.135
            box(x+.002, x+.133, .10, .135, .72, 2.86+.0*i, 'plank', paint('6b4426', 'plank')*rng.normal(1, .1), step=.15, bevel=.003, grain=2)
    for z in (1.1, 2.5):
        box(-3.14, -2.26, .07, .11, z, z+.09, 'wood', DARK, bevel=.004, step=.3)
    post(-3.22, .05, .55, 3.5, .15, DARK)
    # Eaves rafters over the gate and the pale panel beyond.
    box(-3.1, -2.4, .9, 1.0, 1.0, 3.35, 'plaster', WHITE*.8, step=.3)


def roof():
    r = Roof(5.85, 2.24, 3.79, slope=(.75, .12), lift=(.40, .05), reach=(1.9, .8), flare=.07, hips='l', tilt=-.012, pitch=.262, tint=paint('69737b', 'clay'), end='lime', radius=.078, skew=.58)
    with at(-2.66, -.42):
        for side in ('front', 'left', 'back'):
            r.tiles(side)
            r.eave(side, depth=1.2, tint=TIMBER*.7)
        for side in ('front', 'left'):
            r.rafters(side, spacing=.30, out=.14, into=.95, size=.050, drop=.14, fan=.8, tint=TIMBER*.9, cap=paint('6b4a35', 'plaster'))
        r.corner(0, 0, .08, .95, (.13, .17), .23, tint=TIMBER*.8, cap=paint('6b4a35', 'plaster'))
        r.verge('r', tint=TIMBER*.75, board=.20)
        s = np.linspace(.75, r.w-.02, 40)
        g = r.on('front', s, np.full(40, -.045))[0]
        g[:, 2] = np.linspace(3.712, 3.572, 40)
        gutter(g, .06, paint('41474a'))
        for x in (0,):
            q = r.hip_line(x, 0, .30)
            ridge(q, 4, .115, .075, r.tint, skirt=.12)
            finial(q[0], q[0]-q[2], .27, r.tint*.5)
            rock(q[0]+[0, 0, .02]+(q[0]-q[1])*.1, (.16, .15, .10), 'plaster', LIME, 5, 9)
        q = r.ridge_line(-.05, .14, inset=.28)
        ridge(q, 6, .13, .08, r.tint, skirt=.14)
        for e, k in ((0, 2), (-1, -3)):
            finial(q[e]+[0, 0, .08], q[e]-q[k], .36, r.tint*.45, lean=.42, width=.20)
            rock(q[e]+[0, 0, .02], (.17, .17, .13), 'plaster', LIME, 6+e, 9)
    # Main wing behind, turned to the north.
    r = Roof(6.0, 4.4, 3.95, slope=(.46, .10), lift=.15, reach=.9, flare=.08, hips='lr', pitch=.27, tint=paint('69737b', 'clay'))
    with at(3.35, 1.2, 0, .42):
        r.tiles('front')
        r.tiles('left')
        r.eave('front', depth=1.0, tint=TIMBER*.7)
        r.rafters('front', spacing=.3, out=.16, into=1.0, size=.05, drop=.14, tint=TIMBER*.9, cap=paint('6b4a35', 'plaster'))
        q = r.hip_line(0, 0, .42)
        ridge(q, 4, .115, .075, r.tint, skirt=.12)
        finial(q[0], q[0]-q[2], .27, r.tint*.5)
        q = r.ridge_line(.05, .20)
        ridge(q, 6, .13, .08, r.tint, skirt=.14)
        finial(q[0]+[0, 0, .08], q[0]-q[2], .34, r.tint*.45, lean=.5, width=.20)
        box(.8, 5.2, 1.0, 1.1, 1.5, 4.1, 'plaster', WHITE*.9, step=.4)


def worn_step(x0, x1, y0, y1, z0, z1, mat, tint, seed):
    """A hand-laid step: the top sags where people tread, the nose is chipped, the face bellies."""
    n, m = int((x1-x0)/.035)+1, 13
    u = np.linspace(0, 1, n)
    # Profile runs up the face, over the nose and back along the tread.
    prof = np.array([(0, 0), (-.004, .3), (-.006, .55), (-.004, .80), (.003, .94), (.018, .992), (.055, 1), (.09, 1.), (.14, 1.), (.3, 1), (.55, 1), (.8, 1), (1, 1)])
    y = np.where(prof[:, 0] < .1, y0+prof[:, 0], y0+prof[:, 0]*(y1-y0))
    p = np.stack(np.broadcast_arrays(x0+(x1-x0)*u[:, None], y[None], z0+(z1-z0)*prof[None, :, 1]), -1).copy()
    q = p.reshape(-1, 3)
    chip = fbm(q, 5, 4, seed).reshape(n, m)
    nose = np.exp(-((np.arange(m)-5)/2.2)**2)
    p[..., 2] += (-.024*np.clip(chip+.1, 0, 1)*nose-.016*np.sin(np.pi*u)[:, None]*(prof[:, 1] > .9)+.010*chip*(prof[:, 1] > .5))
    p[..., 1] += .030*np.clip(chip, 0, 1)*nose+.012*chip*(prof[:, 0] < .1)
    c = np.asarray(tint)*(1+.30*chip.reshape(-1, 1)+.16*fbm(q, 19, 3, seed+5)[:, None])
    c *= (1-.35*np.clip((.35-prof[:, 1])/.35, 0, 1))[None].repeat(n, 0).reshape(-1, 1)
    sheet(p, mat, c, flip=False)
    for x, flip in ((x0, False), (x1, True)):
        k = 0 if x == x0 else -1
        e = p[k]
        sheet(np.stack([e, np.c_[np.full(m, x), np.full(m, y1), e[:, 2]*0+z0]], 0), mat, np.asarray(tint)*.8, flip=flip)


def footing():
    """Steps, boulders and the raised bed with its stone edging."""
    r = np.random.default_rng(6)
    z = .60
    # Two rough steps: sandstone above, patched cement below.
    def chip(p, n, c):
        return c*(1+.25*fbm(p, 6, 4, 11)[:, None])
    with recolour(chip):
        rng_tint = paint('93705c', 'rubble')
        worn_step(-.04, 1.50, -.43, -.08, .90, 1.160, 'concrete', paint('927567', 'concrete'), 21)
        worn_step(.06, 1.62, -.80, -.36, .62, 1.045, 'concrete', paint('b9b3a8', 'concrete'), 22)
    for i in range(4):
        box(.22+i*.085, .295+i*.085, -.808, -.79, .905, .962, 'brick', paint('8d7466', 'brick')*r.normal(1, .1), bevel=.008, step=0)
    # Boulders under the north bay and the return wall.
    # A warm lamp on the neighbour's porch catches the bare tree and this end of the wall.
    lights.append(dict(p=(-2.75, -1.55, 2.35), w=20., c=(1, .50, .16), r=.08, frame=list(state['frames'])))
    x = 1.72
    for i, w in enumerate((.36, .52, .40, .58, .46, .55, .5)):
        rock((x+w/2, -.16-.02*(i % 2)+(.10*(x-2.8) if x > 2.8 else 0), .88+.02*(i % 3)), (w*.54, .36, .34), 'rubble', paint('918b80', 'rubble')*r.normal(1, .07), 30+i, 15, boxy=.72, angle=r.normal(0, .06))
        x += w*.93
    box(1.75, 5.4, -.05, .3, .45, 1.17, 'plaster', WHITE*.85, step=.2)
    # Raised bed: soil, a double row of field stones, pebbles and dry leaves.
    def top(px, py):
        q = np.stack([px*2.3, py*2.3, np.zeros_like(px)], -1)
        return 1.0+.05*fbm(q, 1, 4, 3)-.10*np.clip((-py-.55)/.6, 0, 1)
    bed = [(-2.55, .0), (-2.55, -.75), (-2.1, -1.12), (-1.2, -1.22), (-.45, -1.05), (-.10, -.72), (-.08, 0)]
    polygon(np.array(bed), 'soil', (1, 1, 1), step=.09, height=top)
    for row, (inset, zz, size) in enumerate(((.0, .66, .165), (.07, .83, .150), (.13, .97, .125))):
        q = curve(np.array([(a, b, 0) for a, b in bed[1:-1]]), .05)[:, :2]
        run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
        s = .0
        k = 0
        while s < run[-1]:
            w = size*r.uniform(.75, 1.35)
            c = np.array([np.interp(s+w, run, q[:, 0]), np.interp(s+w, run, q[:, 1])])
            v = np.array([np.interp(s+w+.05, run, q[:, 0]), np.interp(s+w+.05, run, q[:, 1])])-c
            c[1] += inset
            rock((c[0], c[1], zz+r.normal(0, .02)), (w*1.02, size*r.uniform(.72, 1.0), size*r.uniform(.68, .95)), 'rubble',
                 paint('7f786d', 'rubble')*r.normal(1, .18), 100+row*50+k, 9, angle=np.arctan2(v[1], v[0])+r.normal(0, .35), boxy=.52)
            s += w*1.62
            k += 1
    from stone import litter
    q = np.stack([r.uniform(-2.5, -.05, 900), r.uniform(-1.15, .0, 900)], 1)
    q = q[inside(q, np.array(bed))]
    litter(q, top(q[:, 0], q[:, 1])[:, None]+.008, r, '7a4d2c')
    for i in range(46):
        a, b = r.uniform(-2.4, -.2), r.uniform(-.95, -.15)
        s = r.uniform(.018, .05)
        rock((a, b, float(top(np.array(a), np.array(b)))+s*.3), (s, s*.8, s*.6), 'rubble', paint('77706a', 'rubble')*r.normal(1, .2), 300+i, 5, angle=r.uniform(0, 6))


def build():
    with chunk('hanok'), at(**frame()):
        front()
        footing()
    with chunk('hanok-roof'), at(**frame()):
        roof()
