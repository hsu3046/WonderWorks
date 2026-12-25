"""The hanok shop at the fork: a gabled corner porch, a glazed wing on the blind alley and a patterned west wall."""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
from kit import *
from roof import *
from gate import signs
from hanok import lights, post, WHITE
from street import ground
from union import pane, window, brick, brick_box, FRAME

BROWN = paint('46332d', 'wood')
OLD = paint('4a3f38', 'wood')
TILE = paint('494f57', 'clay')
WEST = facing((-6.6, .2), (-6.69, -.8))


def patterned(x0, x1, z0, z1, y, depth=.12, seed=0, frame=True):
    """화방벽 of the shop: a framed band of red brick over a grid of squared field stone, capped by a sloping shoulder."""
    r = np.random.default_rng(seed)
    white = WHITE*.97
    box(x0, x1, y-depth, y, z0, z1, 'plaster', white, step=.12, bevel=.006, skip='+y')
    quad((x0, y-depth, z1), (x1, y-depth, z1), (x1, y, z1+.13), (x0, y, z1+.13), 'plaster', white*.96, step=.14)
    box(x0-.012, x0, y-depth+.004, y, z0, z1+.05, 'plaster', paint('3a332e', 'plaster'), step=.3, bevel=.001)
    f = y-depth
    zb = z0+(z1-z0)*.56
    boxes([((x0+x1)/2, f-.003, (zb+z1)/2-.005)], ((x1-x0)/2-.008, .005, (z1-zb)/2-.012), 'brick', paint('6a4543', 'brick'), bevel=.002, skip='+y')
    if frame:
        # Rounded white line around the brick field.
        a, b, u, v, c = x0+.055, x1-.055, zb+.045, z1-.055, .05
        t = np.linspace(0, np.pi/2, 6)
        loop = [(b-c+c*np.cos(q), f-.008, v-c+c*np.sin(q)) for q in t]+[(a+c-c*np.sin(q), f-.008, v-c+c*np.cos(q)) for q in t]
        loop += [(a+c-c*np.cos(q), f-.008, u+c-c*np.sin(q)) for q in t]+[(b-c+c*np.sin(q), f-.008, u+c-c*np.cos(q)) for q in t]
        tube(np.array(loop+loop[:1]), .011, 'plaster', white, 6)
        rows, h = 4, (v-u)/4
        for k in range(1, rows):
            box(a, b, f-.014, f-.004, u+k*h-.009, u+k*h+.009, 'plaster', white, step=.3, bevel=.003, skip='+y')
        c2 = [(x, f-.009, u+(k+.5)*h) for k in range(rows) for x in np.arange(a+(.10 if k % 2 else .20), b-.03, .20)]
        boxes(c2, (.009, .005, h/2), 'plaster', white, bevel=.003, skip='+y')
    # Small hand-set stones in a raised, uneven net of lime.
    rows, n = max(3, int(round((zb-z0)/.130))), max(3, int(round((x1-x0-.04)/.165)))
    h, w = (zb-z0-.02)/rows, (x1-x0-.04)/n
    quad((x0+.01, f-.002, z0), (x1-.01, f-.002, z0), (x1-.01, f-.002, zb), (x0+.01, f-.002, zb), 'rubble', paint('8a8277', 'rubble'), step=.14)
    p, half, tint = [], [], []
    for k in range(rows):
        for i in range(n):
            p.append((x0+.02+(i+.5)*w, f-.004, z0+.01+(k+.5)*h)), half.append((w/2-.014, .005, h/2-.014))
            tint.append(paint(['8d857a', '7d766c', '9b9286', '857b70'][r.integers(0, 4)], 'rubble')*r.normal(1, .10))
    boxes(np.array(p), np.array(half), 'rubble', np.array(tint), bevel=.004, skip='+y', aux=.3)
    lean = np.linspace(-.05, .05, rows)
    for k in range(rows+1):
        xs = np.linspace(x0+.01, x1-.01, max(4, int((x1-x0)/.25)))
        zs = z0+.01+k*h+.006*noise3(np.c_[xs*4, xs*0+k, xs*0], 1, seed)
        q = np.c_[xs, np.full(len(xs), f-.011), zs]
        beam(q[:-1], q[1:], .012, .026, 'plaster', white, bevel=.005)
    a, b = [], []
    for k in range(rows):
        for i in range(n+1):
            x = x0+.02+i*w+r.normal(0, .004)
            a.append((x+r.normal(0, .004), f-.011, z0+.01+k*h)), b.append((x+r.normal(0, .004), f-.011, z0+.01+(k+1)*h))
    beam(np.array(a), np.array(b), .012, .026, 'plaster', white, bevel=.005, up=(1, 0, 0))


def west_face():
    top = 2.30
    # Posts and rails.
    for x, w, c in ((-.80, .46, BROWN), (.13, .17, OLD), (1.65, .14, OLD), (3.02, .13, OLD), (3.85, .12, OLD)):
        zf = float(ground(-6.6-.09*x, .2-x))-.05
        if x < 0:
            box(-1.02, -.58, -.06, .34, zf, top, 'wood', c, bevel=.012, step=.2, grain=2)
        else:
            post(x, -.03, zf, top, w, c)
    box(-.6, 3.95, 0, .14, 2.14, 2.34, 'wood', OLD, bevel=.008, step=.25)
    for a, b in ((-.58, .05), (.21, 1.60), (1.70, 2.98)):
        box(a, b, .01, .12, 1.30, 1.44, 'wood', OLD, bevel=.006, step=.25)
    # Lime panels.
    z0 = -.12
    quad((-.6, .15, z0), (7.4, .15, z0), (7.4, .15, 2.45), (-.6, .15, 2.45), 'plaster', WHITE*.5, step=.4)
    quad((.20, .03, z0), (.36, .03, z0), (.36, .03, 1.44), (.20, .03, 1.44), 'plaster', WHITE*.96, step=.2)
    quad((.2, .05, 2.08), (3.8, .05, 2.08), (3.8, .05, 2.2), (.2, .05, 2.2), 'wood', OLD*.8, step=.3)
    quad((-.58, .03, z0), (.05, .03, z0), (.05, .03, 1.30), (-.58, .03, 1.30), 'plaster', WHITE, step=.12)
    quad((-.58, .03, 1.44), (.05, .03, 1.44), (.05, .03, 2.14), (-.58, .03, 2.14), 'plaster', WHITE, step=.12)
    quad((-.6, .04, 2.34), (7.4, .04, 2.34), (7.4, .04, 2.95), (-.6, .04, 2.95), 'plaster', WHITE*.93, step=.2)
    # Damp has eaten the foot of the wall.
    for k, (x, z, a, b) in enumerate(((-.35, .02, .22, .14), (-.12, -.02, .14, .10), (-.5, -.04, .1, .08))):
        with at(0, .026, 0):
            t = np.linspace(0, 2*np.pi, 22, endpoint=False)
            q = 1+.5*fbm(np.stack([np.cos(t), np.sin(t), t*0+k], 1), 1.8, 3, k)
            plate(np.stack([x+a*q*np.cos(t), z+b*q*np.sin(t)], 1), .002, 'concrete', paint('9c998f', 'concrete'))
    # Windows with a drawn mountain line.
    for a, b in ((.38, 1.30), (1.92, 2.92)):
        for u, v in ((.21, a), (b, 1.60)) if a < 1 else ((1.72, a), (b, 2.97)):
            if v-u > .02:
                quad((u, .03, 1.44), (v, .03, 1.44), (v, .03, 2.14), (u, .03, 2.14), 'plaster', WHITE, step=.15)
        window(a, b, 1.46, 2.10, -.01, frame=.05, depth=.13, col=paint('17191c'), kind='frost')
        for x in (a-.03, b+.03):
            post(x, -.015, 1.44, 2.14, .06, OLD, .1)
        signs.append(('hill', ((a+b)/2, .055, 1.80), (b-a-.12, .30)))
    patterned(.34, 3.78, -.10, 1.24, .02, seed=2)
    # White-ended beam heads.
    chalk = paint('d8d4c8', 'plaster')
    for x in (-.95, -.62, .13, 1.65, 3.02):
        box(x-.075, x+.075, -.30, .1, 2.08, 2.27, 'wood', OLD, bevel=.008, step=0)
        box(x-.072, x+.072, -.305, -.298, 2.083, 2.267, 'plaster', chalk, bevel=.004, step=0)
    signs.append(('road-a', (-.27, .022, 1.688), (.44, .165)))
    signs.append(('road-b', (-.27, .022, 1.514), (.44, .165)))
    # Brick pier, lit side door, second patterned wall and end pier.
    red = paint('5e443d', 'brick')
    brick_box(3.92, 4.50, -.02, .25, -.2, 2.3, red)
    door = paint('8a5426', 'plank')
    for a, b in ((4.60, 4.94), (4.95, 5.29)):
        box(a, b, .10, .145, .06, 2.02, 'plank', door, bevel=.004, step=.2, grain=2)
        studs([(x, .098, z) for z in (.4, .95, 1.5) for x in np.linspace(a+.06, b-.06, 4)], (0, -1, 0), .012)
    for x in (4.55, 5.34):
        post(x, 0, -.05, 2.3, .10, OLD)
    box(4.5, 5.4, 0, .16, 2.02, 2.30, 'wood', OLD, bevel=.006, step=.2)
    box(4.55, 5.40, -.22, .2, -.12, .06, 'concrete', paint('b1a590', 'concrete'), bevel=.02, step=.15)
    # Paper lantern beside the door.
    for k in range(6):
        lathe([(.075, k*.05), (.085, k*.05+.025), (.075, k*.05+.05)], 'plaster', paint('f0b765', 'plaster'), 18, (4.62, -.13, 1.62), aux=2+2.6)
    lights.append(dict(p=(4.72, -.30, 1.75), w=11., c=(1, .60, .22), r=.09, frame=list(state['frames'])))
    patterned(5.46, 6.72, .0, 1.32, .02, seed=5)
    box(5.40, 6.80, .0, .14, 1.46, 1.58, 'wood', OLD, bevel=.006, step=.25)
    window(5.52, 6.02, 1.58, 2.24, -.01, frame=.05, col=paint('3b2a20'), kind='warm')
    quad((6.05, .03, 1.58), (6.72, .03, 1.58), (6.72, .03, 2.3), (6.05, .03, 2.3), 'plaster', WHITE*.9, step=.2)
    brick_box(6.76, 7.38, -.02, .25, -.1, 2.45, red)
    # Folding board leaning by the wall.
    wood = paint('a5835a', 'plank')
    for s in (-1, 1):
        with at(4.18, -.40, float(ground(-6.99, -4.0)), axes=np.array([[.2, -.98, 0], [.98*.98, .2*.98, .2*s*-1], [.98*.2*s, .2*.2*s, .98]])):
            box(-.24, .24, -.012, .012, .02, 1.25, 'plank', wood*(1 if s > 0 else .7), bevel=.004, step=.2, grain=2)
    signs.append(('board', (4.18, -.46, .75), (.40, .9)))


def porch():
    """Lit entrance under the gable: white wall with raised letters, slatted gate, prop and cement floor."""
    z = .06
    white = paint('dcd6c4', 'plaster')
    # White wall with the raised name, set back behind the corner post.
    a, b = (-6.45, -.22), (-3.86, -.37)
    with at(**facing(b, a)):
        w = float(np.hypot(b[0]-a[0], b[1]-a[1]))
        quad((0, 0, z), (w, 0, z), (w, 0, 2.36), (0, 0, 2.36), 'plaster', white, step=.10)
        signs.append(('store', (.80, -.012, 1.31), (1.10, .15)))
    quad((-3.86, -.37, z), (-3.86, -1.6, z), (-3.86, -1.6, 2.36), (-3.86, -.37, 2.36), 'plaster', white*.95, step=.12)
    quad((-3.86, -1.6, z), (-2.5, -1.6, z), (-2.5, -1.6, 2.36), (-3.86, -1.6, 2.36), 'plaster', paint('6b5340', 'plaster'), step=.2)
    quad((-2.62, -1.6, z), (-2.62, .62, z), (-2.62, .62, 2.36), (-2.62, -1.6, 2.36), 'plaster', white*.95, step=.15)
    polygon([(-6.60, 1.0), (-6.45, -.22), (-3.86, -.37), (-3.86, -1.6), (-2.5, -1.6), (-2.5, .70)], 'concrete', paint('c9bfa6', 'concrete'), z=z+.005, step=.14)
    polygon([(-6.9, 1.1), (-6.6, -.3), (-3.86, -.45), (-3.86, -1.6), (-2.5, -1.6), (-2.5, .9)], 'wood', BROWN*1.1, z=2.36, step=.2, normal=(0, 0, -1))
    # Beam across the opening and the gable field above it.
    with at(**facing((-6.75, 1.08), (-3.35, .60))):
        # Travel east shows its right-hand side to the south, so work on the far side.
        box(0, 3.45, -.02, .16, 2.02, 2.30, 'wood', BROWN, bevel=.01, step=.2)
        k = np.linspace(0, 3.45, 24)
        z1 = np.interp(k, [0, 1.35, 3.45], [2.62, 3.20, 2.62])
        sheet(np.stack([np.stack([k, np.full(24, .06), np.full(24, 2.28)], 1), np.stack([k, np.full(24, .06), z1], 1)], 1), 'plaster', WHITE*.95, flip=True)
    post(-3.62, .40, z-.05, 2.35, .22, BROWN)
    post(-3.42, .55, z-.05, 2.35, .10, paint('7a4c2c', 'wood'))
    # Black slats beside the glazing.
    n = 9
    q = np.stack([np.linspace(-2.78, -3.40, n), np.linspace(.86, .68, n)], 1)
    boxes(np.c_[q, np.full(n, 1.16)], (.017, .032, 1.14), 'plain', paint('14161a'), axes=np.array([[.958, .285, 0], [-.285, .958, 0], [0, 0, 1.]]), bevel=.003, aux=-.15)
    for zz in (.16, 1.96):
        beam([(-2.76, .82, zz)], [(-3.42, .64, zz)], .03, .05, 'plain', paint('14161a'))
    # Inner gate with a lime label.
    q = np.stack([np.linspace(-2.72, -3.80, 11), np.full(11, -.42)], 1)
    boxes(np.c_[q, np.full(11, 1.08)], (.018, .03, 1.03), 'plain', paint('1d1c1b'), bevel=.003)
    for zz in (.12, 2.10):
        box(-3.84, -2.68, -.44, -.40, zz, zz+.05, 'plain', paint('1d1c1b'), bevel=.003, step=.3)
    box(-3.62, -2.78, -.385, -.375, 1.85, 2.04, 'plain', paint('c6d64a'), bevel=.004, step=0, aux=.1)
    # Adjustable steel prop.
    x, y = -4.46, .92
    g = float(ground(x, y))
    c = paint('6b2c25')
    rods([[x, y, g]], [[x, y, 1.25]], .030, .030, 'plain', c, 14)
    rods([[x, y, 1.2]], [[x, y, 2.02]], .022, .022, 'plain', c*1.1, 12)
    box(x-.07, x+.07, y-.07, y+.07, g, g+.012, 'plain', c, bevel=.003, step=0)
    box(x-.07, x+.07, y-.07, y+.07, 2.0, 2.02, 'plain', c, bevel=.003, step=0)
    lathe([(.045, 1.18), (.048, 1.20), (.048, 1.25), (.04, 1.27)], 'plain', c*.8, 14, (x, y, 0))
    tube(curve([(x-.02, y, 1.15), (x-.12, y+.03, 1.12), (x-.18, y+.02, 1.2)], .03), .008, 'plain', paint('8f8f8c'), 6)
    for p in ((-5.5, .35), (-4.4, .2), (-3.3, -.05)):
        lights.append(dict(p=(*p, 2.25), w=22., c=(1, .86, .62), r=.10, down=True))


def pillow(x, y, z, size, tint, angle=0., tip=0., seed=0, stripes=False):
    """A plump cushion with pinched corners."""
    n = 15
    u, v = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, n), indexing='ij')
    puff = ((1-u**4)*(1-v**4))**.55
    pull = 1-.10*(1-np.abs(u*v))*0+.06*(np.abs(u*v)-1)
    q = np.stack([u*pull, v*pull, np.zeros_like(u)], -1)
    ca, sa, ct, st = np.cos(angle), np.sin(angle), np.cos(tip), np.sin(tip)
    rot = np.array([[ca, sa, 0], [-sa, ca, 0], [0, 0, 1]])
    lean = np.array([[1, 0, 0], [0, ct, st], [0, -st, ct]])
    for s in (1, -1):
        p = q.copy()
        p[..., 2] = s*puff*(1+.12*fbm(np.stack([u*2, v*2, u*0+seed+s], -1), 1, 3, seed))
        w = (p*np.asarray(size))@lean@rot+[x, y, z]
        c = np.broadcast_to(np.asarray(tint, float), (n*n, 3)).copy()
        if stripes:
            c *= (1-.22*(np.sin(u*26) > .55)).reshape(-1, 1)
        sheet(w, 'plaster', c, flip=s < 0, aux=.4)


def glazed_wing():
    a, b = np.array([3.8, 1.41]), np.array([-2.62, .905])
    L = float(np.linalg.norm(b-a))
    with at(**facing(a, b)):
        # Local x runs west along the glass; the alley is on the right-hand side.
        zf = lambda x: float(ground(*(a+(b-a)*x/L)))
        box(-.1, L+.1, -.03, .12, -.35, .02, 'granite', paint('b9b7b0', 'granite'), bevel=.01, step=.2)
        split = [0, 1.85, L/2+.55, L]
        for x in split[1:-1]+[L+.07]:
            post(x, -.05, 0, 2.36, .13, BROWN)
        box(-.1, L+.14, -.06, .10, 2.30, 2.76, 'wood', BROWN, bevel=.008, step=.25)
        for u, v in zip(split, split[1:]):
            window(u+.065, v-.065, .02, 2.30, .0, frame=.028, depth=.05, col=paint('2a2422'), kind='clear')
        # Interior.
        y1 = 2.7
        warm = paint('ded3ba', 'plaster')
        quad((0, y1, .05), (L, y1, .05), (L, y1, 2.4), (0, y1, 2.4), 'plaster', warm, step=.25)
        quad((0, .1, .05), (0, y1, .05), (0, y1, 2.4), (0, .1, 2.4), 'plaster', warm, step=.25)
        quad((L, y1, .05), (L, .1, .05), (L, .1, 2.4), (L, y1, 2.4), 'plaster', warm, step=.25)
        quad((0, .1, .05), (L, .1, .05), (L, y1, .05), (0, y1, .05), 'plaster', warm*.95, step=.2)
        quad((0, y1, 2.4), (L, y1, 2.4), (L, .1, 2.4), (0, .1, 2.4), 'plaster', warm*.9, step=.3)
        # Timber frame of the old room behind, with a framed print.
        for x in (3.0, 4.75):
            post(x, 1.9, .05, 2.4, .15, paint('8a4f28', 'wood'))
        box(3.0, 4.75, 1.92, 2.05, 2.02, 2.18, 'wood', paint('8a4f28', 'wood'), step=.3)
        box(3.3, 4.3, 2.60, 2.64, 1.35, 1.95, 'plain', paint('3b322d'), bevel=.006, step=0)
        signs.append(('print', (3.8, 2.596, 1.65), (.90, .50)))
        blue, cream = paint('a9c0bd', 'plaster'), paint('e9e4d6', 'plaster')
        for i, (x, y, h) in enumerate(((.6, .8, .42), (1.2, 1.1, .36), (1.7, .7, .46), (2.25, .95, .40), (2.6, 1.4, .5))):
            box(x-.27, x+.27, y-.25, y+.25, .05, .05+h, 'plaster', blue*(1+.05*(i % 2)), bevel=.03, step=.15)
            pillow(x+.02, y+.05, .05+h+.26, (.33, .30, .11), cream, .3*i, 1.05, i, i % 2 == 0)
        r = np.random.default_rng(8)
        for i in range(17):
            x = 3.1+r.uniform(0, 2.9)
            y = r.uniform(.45, 1.7)
            lay = .16+.17*(i//6)+r.uniform(0, .06)
            pillow(x, y, lay+.05, (.40, .30, .13), cream*r.normal(1, .04), r.uniform(-.8, .8), r.uniform(-.25, .45), 20+i, i % 3 == 0)
        for x in (.9, 2.4, 3.9, 5.4):
            lights.append(dict(p=(x, 1.1, 2.33), w=17., c=(1, .84, .60), r=.09, down=True, frame=list(state['frames'])))
        lights.append(dict(p=(3.9, 2.4, 1.9), w=9., c=(1, .55, .22), r=.08, frame=list(state['frames'])))
        # Rendered wall and black pipe further along.
        quad((-1.9, -.02, -.3), (-.1, -.02, -.3), (-.1, -.02, 2.7), (-1.9, -.02, 2.7), 'concrete', paint('b9b8b3', 'concrete'), step=.2)
        box(-.62, -.34, -.10, -.02, -.1, 2.3, 'plain', paint('2a2c2e'), bevel=.01, step=.3)
        quad((-9.8, -.02, -.4), (-1.9, -.02, -.4), (-1.9, -.02, 2.3), (-9.8, -.02, 2.3), 'concrete', paint('a7a49c', 'concrete'), step=.4)


def roofs():
    # West wing: its north end is the open gable over the porch.
    r = Roof(8.55, 4.15, 2.80, slope=(.36, .055), lift=(.10, .10), reach=1.2, flare=.03, hips='', tilt=-.004, pitch=.262, tint=TILE, end='lime', radius=.075, apex=1.55)
    with at(**facing((-7.08, 1.22), (-7.86, -7.33))):
        for side, dp in (('front', 1.5), ('back', 2.4)):
            r.tiles(side)
            r.eave(side, depth=dp, tint=BROWN*.9)
        s = np.linspace(0, r.w, 40)
        a = r.on('front', s, .05, -.10)[0]
        beam(a[:-1], a[1:], .04, .13, 'wood', BROWN)
        r.rafters('front', spacing=.27, out=.14, into=1.4, size=.062, drop=.215, tint=BROWN*.9, cap=paint('6b4a35', 'plaster'))
        r.verge('l', tint=BROWN, board=.34)
        r.verge('r', tint=BROWN, board=.25)
        q = r.ridge_line(.02, .10)
        ridge(q, 5, .13, .08, r.tint, skirt=.14)
        for e, k in ((0, 2), (-1, -3)):
            finial(q[e]+[0, 0, .06], q[e]-q[k], .38, r.tint*.42, lean=.35, width=.26)
            rock(q[e], (.17, .17, .15), 'plaster', LIME, 16+e, 9)
    # North wing along the alley.
    r = Roof(9.0, 3.6, 2.86, slope=(.33, .05), lift=(.05, .12), reach=1.4, flare=.03, hips='', pitch=.262, tint=TILE, end='lime', radius=.075, apex=1.7)
    with at(**facing((6.05, 2.04), (-2.92, 1.33))):
        for side, dp in (('front', 1.6), ('back', 1.8)):
            r.tiles(side)
            r.eave(side, depth=dp, tint=BROWN*.9)
        r.rafters('front', spacing=.27, out=.12, into=1.5, size=.058, drop=.17, tint=BROWN*.9, cap=paint('5b3a2b', 'plaster'))
        r.verge('r', tint=BROWN, board=.22, sides='f')
        q = r.ridge_line(.02, .10)
        ridge(q, 5, .13, .08, r.tint, skirt=.14)
        finial(q[0]+[0, 0, .06], q[0]-q[2], .34, r.tint*.42, lean=.35, width=.24)
        # The gable at the far end, closed with plaster down to the garden wall.
        for side, turn in (('front', False), ('back', True)):
            t = np.linspace(.50 if side == 'front' else 0., float(r.limit(side, np.array([.3]))[0]), 9)
            up = r.on(side, .30 if side == 'front' else r.w-.30, t, -.10)[0]
            foot = up*[1, 1, 0]+[0, 0, 1.9]
            wall = np.stack([foot, foot+(up-foot)*.5, up], 1)
            sheet(wall, 'plaster', paint('c4c0b4', 'plaster'), uv=np.stack([wall[..., 1], wall[..., 2]], -1), flip=turn)
        box(.22, .34, .50, r.d-.1, 2.72, 2.88, 'wood', BROWN, bevel=.008, step=.3)


def build():
    with chunk('shop'):
        with at(**WEST):
            west_face()
        porch()
        glazed_wing()
    with chunk('shop-roof'):
        roofs()
