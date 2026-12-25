"""Where the lane goes on: the hill road north, the street that turns east, the steps behind the green gate,
and the roofs of the quarter up to the painted city (src/sky.ts)."""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
import props
import tree
from far import hazard
from fronts import IRON, balcony, block, front, garden, hanok, plain, pots, tiled
from hanok import lights
from kit import *
from street import cover, ground

g = lambda x, y: float(ground(x, y))
YELLOW, WHITE = paint('a88342'), paint('b9b8b2')
DARK, RED, TAN, GREY = paint('55585c', 'brick'), paint('7d4a3e', 'brick'), paint('9a7d62', 'brick'), paint('8d8c88', 'concrete')

# Edges of the carriageway; north follows the bend of the real road, south turns east as it does.
NORTH_W = [(-8.4, 10.), (-7.5, 14.), (-7.0, 22.9), (-5.65, 29.6), (-2.75, 38.5), (1.35, 47.6), (4.0, 53.6)]
NORTH_E = [(-3.4, 10.), (-3.15, 20.5), (-1.62, 27.2), (1.45, 36.2), (5.2, 44.5), (9.6, 54.4)]
SOUTH_N = [(-5.65, -15.), (-5.65, -18.9), (3.4, -18.75), (13.9, -17.75), (21.5, -16.2), (31.2, -13.6), (40.3, -10.4), (50.2, -5.9), (58.2, -1.6)]
SOUTH_S = [(-13.6, -15.), (-14.9, -17.), (-16.3, -26.6), (4.2, -27.3), (11.6, -26.2), (21.8, -23.5), (32., -20.2), (40.2, -16.9), (49.6, -12.4), (58.4, -7.2), (66., -1.2)]


def shade(p):
    q = np.c_[p[:, :2], np.zeros(len(p))]
    v = 1+.12*fbm(q, .35, 4, 5)+.06*fbm(q, 2.2, 2, 9)
    return np.array([1.42, 1.44, 1.46])[None]*v[:, None]


def along(path, s):
    """Points and directions at distances s along a polyline."""
    p = np.asarray(path, float)
    run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    q = np.stack([np.interp(s, run, p[:, i]) for i in (0, 1)], -1)
    e = np.stack([np.interp(np.asarray(s)+.2, run, p[:, i])-np.interp(np.asarray(s)-.2, run, p[:, i]) for i in (0, 1)], -1)
    return q, e/np.linalg.norm(e, axis=-1, keepdims=True), run[-1]


def strip(path, d, width, mat, col, lift=.008, step=.6, aux=0., gaps=None, seed=0):
    """A narrow strip beside an edge, d metres to the left of travel."""
    _, _, length = along(path, 0.)
    s = np.linspace(0, length, max(2, int(length/step)+1))
    q, e, _ = along(path, s)
    n = np.stack([-e[:, 1], e[:, 0]], 1)
    a, b = q+n*(d-width/2), q+n*(d+width/2)
    row = np.stack([a, (a+b)/2, b], 1)
    p = np.concatenate([row, (ground(row[..., 0], row[..., 1])+lift)[..., None]], -1)
    uv = np.stack(np.broadcast_arrays(s[:, None], np.array([0, width/2, width])[None]), -1)
    worn = np.asarray(col)*(1+.25*fbm(p.reshape(-1, 3)+seed, 1.1, 3, 7))[:, None]
    sheet(p, mat, worn, uv=uv, aux=aux)


def roads():
    top = [(4.6, 56.2), (-9., 54.6), (-9., 59.2), (4.4, 60.2), (14.2, 61.7), (24., 63.), (24., 58.6), (11.2, 57.2)]
    polygon(NORTH_W+top+NORTH_E[::-1], 'asphalt', shade, step=.45, height=ground)
    end = [(62.5, 2.6)]
    polygon(SOUTH_S+end+SOUTH_N[::-1], 'asphalt', shade, step=.5, height=ground)
    # Cement gutters with their drain covers run along every wall.
    cement = paint('9a978d', 'concrete')
    for path, side, first in ((NORTH_W[2:], -1, 1.2), (NORTH_E[1:], 1, .4), (SOUTH_N[2:], -1, 1.), (SOUTH_S[3:], 1, .6)):
        strip(path, side*.19, .36, 'concrete', cement, .010, .5)
        _, _, length = along(path, 0.)
        s = np.arange(first+2, length-1, 5.2)
        q, e, _ = along(path, s)
        n = np.stack([-e[:, 1], e[:, 0]], 1)
        for c, d in zip(q+n*side*.19, e):
            with at(c[0], c[1], g(*c)+.012, float(np.arctan2(d[1], d[0]))):
                box(-.30, .30, -.15, .15, -.03, .006, 'plain', IRON*1.4, step=0, bevel=.004, skip='-z')
                xs = np.linspace(-.26, .26, 12)
                boxes([(x, 0, .0068) for x in xs], (.011, .125, .0008), 'plain', (.012, .012, .012), bevel=.0002, skip='-z')
    # No parking: a yellow line on both sides of the street, a white one up the hill.
    for path, side in ((SOUTH_N[2:], -1), (SOUTH_S[2:], 1)):
        strip(path, side*.62, .11, 'plain', YELLOW, .006, .5, aux=.4)
    strip(NORTH_W[2:], -.60, .10, 'plain', WHITE, .006, .5, aux=.4)
    strip(NORTH_E[1:], .62, .10, 'plain', WHITE, .006, .5, aux=.4)
    # A speed hump in yellow and white.
    for path, at_, w in ((NORTH_W, 24., 3.9), (SOUTH_S, 26.5, 5.2)):
        c, e, _ = along(path, at_)
        n = np.array([e[1], -e[0]]) if path is NORTH_W else np.array([-e[1], e[0]])
        k, m = 12, 9
        a, b = np.meshgrid(np.linspace(.45, w, k*2+1), np.linspace(-1.2, 1.2, m), indexing='ij')
        xy = c+n*a[..., None]+e*b[..., None]
        z = ground(xy[..., 0], xy[..., 1])+.075*np.cos(b/1.2*np.pi/2)**2+.004
        p = np.concatenate([xy, z[..., None]], -1)
        for i in range(k*2):
            q = p[i:i+2]
            worn = (YELLOW if i % 4 < 2 else WHITE)*(1+.35*fbm(q.reshape(-1, 3), 3.1, 3, 3))[:, None]
            sheet(q, 'plain', worn, flip=path is SOUTH_S, aux=.5)
    for x, y, r in ((-5.5, 15.8, .33), (-4.2, 23.6, .33), (-9.8, -20.6, .33), (-1.0, -22.6, .33)):
        cover(x, y, r, x*1.7)
    # The ground under the houses.
    polygon([(-40, -40), (30, -40), (30, 36), (-40, 36)], 'concrete', (.5, .5, .5), step=1.5, height=lambda x, y: ground(x, y)-.07)
    for loop in ([(-90, -90), (90, -90), (90, -40), (-90, -40)], [(-90, 36), (90, 36), (90, 90), (-90, 90)], [(-90, -40), (-40, -40), (-40, 36), (-90, 36)], [(30, -40), (90, -40), (90, 36), (30, 36)]):
        polygon(loop, 'concrete', (.5, .5, .5), step=6, height=lambda x, y: ground(x, y)-.45)


def back(a, b, depth):
    """The rear corners of a house whose front runs from a to b, counter-clockwise from the front."""
    a, b = np.array(a, float), np.array(b, float)
    u = (b-a)/np.linalg.norm(b-a)
    n = np.array([-u[1], u[0]])*depth
    return [a, b, b+n, a+n]


def house(a, b, depth, h, sheets, seed, col=RED, mat='brick', z=None, step=.6):
    a, b = np.array(a, float), np.array(b, float)
    z = min(g(*a), g(*b)) if z is None else z
    block(back(a, b, depth), z, h, sheets, mat, col, seed, step)
    return z


def flip(name, **more):
    return dict(name=name, flip=True, **more)


def side(name, x0, x1, **more):
    """A strip of a front, for a narrow gable."""
    return dict(name=name, crop=(x0, x1, 0, 1), **more)


def hill_road():
    """West side first, going up; then the east side, coming down."""
    garden((-7.3, 9.75), (-7.05, 13.7), 1, h=2.35, x0=.0, x1=.44, cap=True, step=.6)
    hanok((-7.55, 14.0), (-6.95, 22.7), 4.7, g(-7.2, 18), 1, over=.62)
    garden((-6.75, 23.2), (-5.75, 29.4), 0, h=2.75, x0=.1, x1=.78, step=.8)
    z = house((-5.55, 30.0), (-2.85, 38.3), 8., 8.7, ['front-cement', side('front-tile', .55, 1), None, flip('front-tile')], 3, paint('b4ae9f', 'plaster'), 'plaster')
    pots((-5.55, 30.0), (-2.85, 38.3), (.5, 2.6, 3.1, 3.6, 5.9, 6.5, 7.9), 5)
    z = house((-2.6, 39.), (1.2, 47.5), 8., 9.2, ['front-brick', 'front-villa', None, side('front-cement', 0, .5, tint=(1.05, 1, .95))], 1)
    balcony((-2.6, 39.), (1.2, 47.5), *(np.array([227, 485])/700*9.31), z+9.2*(1-452/700))
    hanok((1.55, 48.2), (5.0, 55.2), 5., g(3, 52), 2, x1=.85)
    # East side.
    garden((-1.85, 26.6), (-2.98, 20.75), 1, h=2.5, x0=.35, x1=1, cap=True, step=.7)
    house((1.25, 35.9), (-1.42, 27.5), 8.5, 9.1, ['front-dark', side('front-stone', .25, 1), None, 'front-stone'], 2, DARK)
    hanok((4.95, 44.2), (1.75, 36.7), 4.8, g(3.3, 40), 1, flip=True, over=.62)
    z = house((9.4, 53.8), (5.45, 45.), 8.5, 11.2, [flip('front-tile'), 'front-brick', None, side('front-villa', .1, .9)], 5, TAN)
    # Across the top.
    house((4.2, 60.6), (13.8, 62.), 8., 11., ['front-villa', None, None, 'front-tile'], 4)
    house((-7.2, 59.4), (2.6, 60.4), 8., 8.8, [flip('front-cement', tint=(1.06, 1.02, .92)), None, None, None], 9, GREY, 'concrete')
    house((14.8, 62.2), (24.2, 63.4), 8., 9.2, [flip('front-brick'), None, None, None], 8)


def street_east():
    """The street behind the crossing: north side, then south side, both towards the bend."""
    z = g(-1, -19)
    hanok((-5.6, -18.95), (3.35, -18.8), 4.0, z, 2, over=.62)
    garden((-6.9, -14.6), (-5.75, -18.2), 1, h=2.2, x0=.4, x1=.8, step=.7)
    house((4.1, -18.65), (13.9, -17.7), 8.5, 11.2, ['front-tile', 'front-brick', None, side('front-cement', .5, 1)], 5, TAN)
    garden((14.4, -17.55), (21.4, -16.15), 0, h=2.9, x0=.05, x1=.83, step=.9)
    house((21.9, -16.05), (31.1, -13.6), 8.5, 9.2, [flip('front-brick'), 'front-tile', None, 'front-cement'], 3)
    house((31.7, -13.4), (40.2, -10.4), 8., 8.7, ['front-cement', 'front-stone', None, None], 6, GREY, 'concrete')
    house((40.8, -10.15), (50.1, -5.9), 8., 11., ['front-villa', None, None, None], 7)
    hanok((50.8, -5.5), (58.2, -1.6), 4.8, g(54, -4), 1, x1=.9)
    # South side.
    garden((11.5, -26.3), (4.3, -27.3), 0, h=2.9, x0=.15, x1=.95, step=.9)
    house((21.7, -23.6), (12.2, -26.2), 8.5, 11., ['front-villa', side('front-tile', 0, .7), None, 'front-brick'], 8)
    house((31.9, -20.2), (22.4, -23.4), 8.5, 12., ['front-stone', None, None, None], 9, GREY, 'concrete')
    hanok((40.1, -16.9), (32.6, -20.), 4.8, g(36, -18), 1, flip=True, x1=.92)
    house((49.4, -12.4), (40.7, -16.7), 8., 11.2, [flip('front-tile'), None, None, None], 10, TAN)
    house((58.2, -7.2), (50.0, -12.1), 8., 9.2, ['front-brick', None, None, None], 11)
    house((66., -1.1), (58.8, -6.8), 8., 8.7, ['front-cement', None, None, None], 12, GREY, 'concrete')
    house((66.5, 8.), (66.7, -.6), 8., 11., [flip('front-villa'), None, None, None], 13)
    # The west corner of the crossing.
    garden((-14.6, -16.4), (-12.55, -12.15), 1, h=2.5, x0=.0, x1=.5, cap=True, step=.7)
    house((-16.5, -26.3), (-15.1, -16.9), 8.5, 9.2, ['front-dark', 'front-stone', None, None], 14, DARK)


def steps():
    """What the open gate shows: a stair between two garden walls, a yard with a tree, a house with its lamp on."""
    white = paint('c9c7bf', 'plaster')
    z0 = g(4, 2)+.02
    a, n, rise = 14.6, 13, .155
    for k in range(n):
        x = a+k*.31
        box(x, x+.33, 1.95, 3.75, z0+k*rise-.4, z0+(k+1)*rise, 'granite', paint('a29e95', 'granite')*(1+.05*np.sin(k*7.)), step=.6, bevel=.014)
    top = z0+n*rise
    box(13.1, a, 1.9, 3.95, z0-.4, z0, 'concrete', paint('8f8c84', 'concrete'), step=.6, bevel=.01)
    box(a+n*.31, 25.2, -6., 12., top-1.2, top, 'concrete', paint('8d8a80', 'concrete'), step=1., bevel=.01)
    # Plaster on both sides, higher as the steps climb.
    for y0, y1, s in ((3.62, 3.80, -1), (1.98, 2.16, 1)):
        for i, (x0, x1) in enumerate(((13.35, 15.9), (15.9, 18.75))):
            zt = z0+2.35+i*1.15
            box(x0, x1, y0, y1, z0-.3, zt, 'plaster', white*(1-.06*i), step=.4, bevel=.01)
            box(x0-.03, x1+.03, y0-.05, y1+.05, zt, zt+.08, 'concrete', paint('a19e95', 'concrete'), step=.6, bevel=.012)
    rods([(a, 2.26, z0+.9)], [(a+n*.31, 2.26, top+.9)], .022, .022, 'plain', IRON*1.5, 7)
    for k in range(0, n, 3):
        rods([(a+k*.31+.15, 2.26, z0+(k+1)*rise)], [(a+k*.31+.15, 2.26, z0+.9+(k+.5)*rise)], .014, .014, 'plain', IRON*1.5, 6)
    # A caged lamp half way up.
    x = 16.4
    beam([(x, 3.62, z0+3.05)], [(x, 3.38, z0+3.05)], .03, .03, 'plain', IRON)
    lathe([(.0, -.07), (.05, -.05), (.06, 0), (.04, .06), (.0, .07)], 'plain', (1.9, 1.5, .9), 12, (x, 3.36, z0+2.98), aux=2+16)
    lights.append(dict(p=(x, 3.25, z0+2.95), w=26., c=(1, .78, .46), r=.06))
    house((24.4, 7.6), (24.7, -1.4), 7.5, 8.7, ['front-cement', None, None, None], 15, GREY, 'concrete', z=top)
    pots((24.4, 7.6), (24.7, -1.4), (2.6, 3.2, 5.6, 6.3), 11)
    fruit(21.7, 4.7, top, 4.6, 61)
    lights.append(dict(p=(23.6, 3.4, top+2.2), w=30., c=(1, .74, .42), r=.2))


def fruit(x, y, z, h, seed, tint='4d423b', count=70):
    """A bare persimmon tree that kept its fruit for the birds."""
    ends = tree.bare(x, y, z, h, seed, tint, 3)
    r = np.random.default_rng(seed)
    pick = ends[ends[:, 2] > z+.42*h]
    pick = pick[r.integers(0, len(pick), count)]
    th = np.linspace(0, np.pi, 5)
    for p in pick:
        s = r.uniform(.032, .046)
        lathe(np.stack([np.sin(th)*s, -np.cos(th)*s*.88], 1)*[1, 1], 'plain', paint('c0561e')*r.uniform(.75, 1.1), 7, tuple(p-[0, 0, s]), aux=-.2)


def pine(x, y, z, h, seed, tint=(.55, .74, .66)):
    """A red pine with flat layered boughs."""
    r = np.random.default_rng(seed)
    bark = paint('7a5440', 'bark')
    lean = r.normal(0, .10, 2)*h
    trunk, _ = tree.limb([(x, y, z), (x+lean[0]*.3, y+lean[1]*.3, z+.35*h), (x+lean[0]*.9, y+lean[1]*.7, z+.68*h), (x+lean[0], y+lean[1], z+.95*h)], .030*h, .010*h, 5, seed=seed, step=.3, col=bark, sides=10)
    for k in range(13):
        t = r.uniform(.45, 1.)
        p = trunk[int((len(trunk)-1)*t)]
        turn = k*2.4+r.uniform(-.3, .3)
        reach = h*(.36-.20*t)*r.uniform(.6, 1.15)
        q = p+np.array([np.cos(turn)*reach, np.sin(turn)*reach, h*.05*r.uniform(-.3, 1.2)])
        tree.tube(curve([p, (p+q)/2-[0, 0, .03*h], q], .3), np.linspace(.012*h, .004*h, len(curve([p, (p+q)/2-[0, 0, .03*h], q], .3))), 'bark', bark*.8, 5)
        for s in (.62, 1.):
            c = p+(q-p)*s
            for _ in range(3):
                tree.spray(c+r.normal(0, 1, 3)*[.075*h, .075*h, .02*h], .075*h, 26, .055*h, r, up=.9, tint=tint)


def pole(x, y, h=8.6, arm=None, lamp=True, box_=False, stripes=True):
    """A concrete utility pole with cross-arms; the wires hang from the returned height."""
    z = g(x, y)
    grey = paint('96958f', 'concrete')
    tube([(x, y, z-.2), (x, y, z+h*.5), (x, y, z+h)], [.155, .135, .105], 'concrete', grey, 14, cap=True)
    if stripes:
        hazard(x, y, z, .158, .6, 1.5)
    turn = 0. if arm is None else arm
    with at(x, y, z, turn):
        for up in (h-.35, h-1.1):
            box(-.85, .85, .10, .17, up, up+.08, 'plain', IRON*2, step=0, bevel=.005)
            for k in (-.75, -.25, .25, .75):
                lathe([(.0, 0), (.035, 0), (.045, .03), (.025, .05), (.045, .08), (.02, .11), (.0, .11)], 'plain', paint('b9b2a6'), 8, (k, .135, up+.08), aux=-.5)
        if box_:
            for k in (-.33, .33):
                lathe([(.0, 0), (.23, 0), (.24, .05), (.24, .72), (.2, .8), (.0, .82)], 'plain', paint('8e9294'), 16, (k, .42, h-2.6))
            box(-.62, .62, .12, .66, h-2.7, h-2.6, 'plain', IRON*1.6, step=0, bevel=.006)
        # Meters, splice boxes and old cable bound to the shaft.
        box(-.13, .13, -.30, -.12, 1.9, 2.4, 'plain', paint('8f9396'), step=0, bevel=.01)
        box(-.09, .10, -.26, -.12, 2.6, 2.85, 'plain', paint('b7b6ae'), step=0, bevel=.01)
        for k in range(4):
            rods([(.05*k-.08, -.15-.01*(k % 2), 1.0+.3*k)], [(.05*k-.08, -.13, h-1.2)], .011, .011, 'plain', IRON, 5)
        if lamp:
            beam([(0, 0, h-3.1)], [(0, -1.25, h-2.75)], .05, .05, 'plain', IRON*1.6)
            box(-.10, .10, -1.65, -1.05, h-2.82, h-2.70, 'plain', IRON*1.6, step=0)
            box(-.08, .08, -1.60, -1.12, h-2.84, h-2.82, 'plain', (1.8, 1.6, 1.2), step=0, aux=2+12)
            lights.append(dict(p=(0, -1.36, h-2.9), w=120., c=(1, .83, .60), r=.12, down=True, frame=list(state['frames'])))
    return np.array([x, y, z+h])


def poles():
    """Poles along both streets and the wires between them; src/wires.ts draws the wires."""
    r = np.random.default_rng(77)
    line = lambda a, b, d, w: props.spans.append((props.sag(a, b, d*r.uniform(.85, 1.15), max(10, int(np.linalg.norm(np.asarray(b)-np.asarray(a))/1.4))), w))
    north = [np.array([-6.35, 17.4, g(-6.35, 17.4)+8.9]), pole(-5.35, 29.75, 8.8, 1.25), pole(-2.55, 38.65, 8.8, 1.15, box_=True), pole(1.45, 47.85, 8.8, 1.1), pole(5.1, 56.0, 8.8, .3)]
    south = [np.array([-9.75, -22.8, 6.9]), pole(3.75, -19.05, 8.8, 0., box_=True), pole(14.15, -17.95, 8.8, .15), pole(31.4, -13.85, 8.8, .3, box_=True), pole(50.45, -6.05, 8.8, .45), pole(64.2, 1.2, 8.8, .8)]
    for row in (north, south):
        for a, b in zip(row, row[1:]):
            d = (b-a)[:2]/np.linalg.norm((b-a)[:2])
            n = np.array([-d[1], d[0], 0])
            for k in (-.75, -.25, .25, .75):
                line(a+n*k-[0, 0, .15], b+n*k-[0, 0, .15], .5, .006)
            for k in (-.6, .0, .6):
                line(a+n*k-[0, 0, .95], b+n*k-[0, 0, .95], .62, .008)
            line(a-[0, 0, 2.4], b-[0, 0, 2.4], .75, .014)
            line(a-[0, 0, 2.75], b-[0, 0, 2.75], .95, .010)
    # Service drops to the houses.
    for a, b in ((north[1], (-1.2, 28.2, 7.6)), (north[1], (-5.1, 31.4, 8.2)), (north[2], (2.1, 37.4, 4.4)), (north[2], (-2.2, 39.9, 8.6)), (north[3], (6., 46.4, 8.4)), (north[3], (2.0, 49.2, 4.4)), (north[0], (-3.2, 19.6, 7.2)),
                 (south[1], (4.8, -18.6, 8.8)), (south[1], (2.6, -18.9, 3.6)), (south[1], (6.2, -26.9, 4.6)), (south[2], (13.2, -25.9, 9.4)), (south[2], (12.4, -17.9, 8.2)), (south[3], (30.2, -20.8, 9.6)), (south[3], (32.4, -13.2, 7.4))):
        b = np.array(b, float)
        for k in range(3):
            line(a-[0, 0, 1.6+.35*k], b+[.12*k, 0, -.16*k], .3, (.008, .006, .005)[k])


def quarter():
    """Everything over the roofs, up to the painted ring. Seen from far away, so walls are coarse."""
    r = np.random.default_rng(404)
    W = lambda n, **k: dict(name=n, step=2.2, **k)
    names = ['front-brick', 'front-tile', 'front-cement', 'front-villa', 'front-stone', 'front-dark']
    tall = {'front-brick': 9., 'front-tile': 11.2, 'front-cement': 8.7, 'front-villa': 11., 'front-stone': 12., 'front-dark': 9.}
    walls = {'front-brick': (RED, 'brick'), 'front-tile': (paint('c0b096', 'plaster'), 'plaster'), 'front-cement': (paint('a7a196', 'plaster'), 'plaster'), 'front-villa': (paint('8f5b46', 'brick'), 'brick'), 'front-stone': (GREY, 'concrete'), 'front-dark': (DARK, 'brick')}

    def flat(x, y, w, d, turn, k, lift=0., low=1.):
        c, s = np.cos(turn), np.sin(turn)
        q = [np.array([x+a*c-b*s, y+a*s+b*c]) for a, b in ((-w/2, -d/2), (w/2, -d/2), (w/2, d/2), (-w/2, d/2))]
        n = names[k % 6]
        col, mat = walls[n]
        tone = r.uniform(.88, 1.1)
        eye = np.array([-8., 2.])
        # Only the sides that face the lane carry a picture.
        sheets = []
        for a, b in zip(q, q[1:]+q[:1]):
            e = b-a
            out = np.array([e[1], -e[0]])/np.linalg.norm(e)
            see = (eye-(a+b)/2)@out/np.linalg.norm(eye-(a+b)/2)
            span = min(1., np.linalg.norm(e)/9.4)
            sheets.append(W(n, flip=bool(r.integers(0, 2)), crop=(0, span, 0, low), tint=(tone, tone*r.uniform(.97, 1.02), tone*r.uniform(.94, 1.02)), still=True) if see > .12 else None)
        block(q, g(x, y)-.2+lift, tall[n]*low, sheets, mat, col*tone, int(r.integers(0, 99)), near=False)

    def low(x, y, w, d, turn, h=2.8):
        c, s = np.cos(turn), np.sin(turn)
        q = [np.array([x+a*c-b*s, y+a*s+b*c]) for a, b in ((-w/2, -d/2), (w/2, -d/2), (w/2, d/2), (-w/2, d/2))]
        z = g(x, y)
        for a, b in zip(q, q[1:]+q[:1]):
            plain(a, b, z-.5, h+.6, 'plaster', paint('cbc7bb', 'plaster'), 3.)
        tiled(q[0], q[1], d, z+h, over=.7, tint=paint(['474a4f', '50545a', '43454a'][int(r.integers(0, 3))], 'clay'), near=False)

    # Roofs next to the lane: hanok on the hill to the north-west, houses over the walls elsewhere.
    where = lambda x, y: chunk('quarter-'+('north' if y > 16+abs(x+8)*.3 else 'south' if y < -14-abs(x+8)*.2 else 'east' if x > -8 else 'west'))
    for v in ((-14.6, 17.6, 8.6, 5.4, 1.52), (-20.8, 13.2, 9.4, 5.2, .06), (-21.5, 21.8, 9., 5.4, 1.5), (-29.6, 19.2, 8.4, 5.4, .02), (-31., 27.4, 9., 5.2, 1.4), (-37.4, 13.6, 9., 5.4, 1.6), (-41., 4.4, 8.6, 5.4, .1), (-33.4, -7.6, 8.4, 5.2, 1.5),
              (-24.2, -13.4, 8., 5., .05), (-34., -16.6, 9., 5.2, .1), (-14.4, 25.4, 7.4, 5., .08), (17.9, -11.8, 7.2, 4.8, .18), (8.2, 22.8, 7.6, 5., .1), (-47.5, 12.5, 9., 5.2, 1.5), (-46., -6., 9., 5.2, .3), (-26.5, 34.5, 8.6, 5.2, .1)):
        with where(*v[:2]):
            low(*v)
    for v in ((-13.8, 34.2, 9., 8., .12, 1), (4.2, 25.2, 7., 8., -.12, 3), (13.6, 19.6, 8.6, 9., .06, 0), (14.6, 32.4, 9., 9., -.1, 2), (24.4, 24.4, 9., 9., .1, 1), (22.6, 16.2, 8.4, 7.4, .05, 4), (35.6, 10.4, 9., 9., .1, 3), (34.4, -3.6, 9., 9., -.05, 0), (22.4, -5.4, 7.4, 8., -.05, 5),
              (-24.6, 45., 9., 9., .12, 0), (-13.2, 47.6, 9., 9., .1, 3), (18.4, 45.2, 9., 9., -.2, 4), (-37.5, 37.5, 9.4, 9., .1, 2), (-47., 24.6, 9., 9., .05, 0), (-50.5, 2.2, 9., 9., .1, 3), (-44.8, -17.8, 9., 9., .05, 0), (-28.4, -24.4, 9.4, 9., .05, 1),
              (-36.4, -34.2, 9., 9., .1, 4), (-22., -47., 11., 9., .02, 3), (-6., -49., 12., 9., 0., 4), (8.6, -45.4, 10., 9., .05, 1), (20.4, -38.4, 9., 9., .25, 0), (33.6, -33.4, 9., 9., .3, 2), (46., -27.6, 9., 9., .4, 3), (47.4, 12., 9., 9., .1, 1), (38.6, 24., 9., 9., .05, 5),
              (33.4, 38.4, 9., 9., -.1, 0), (-2.4, 72., 9., 9., .1, 1), (17.4, 74., 9., 9., .05, 2), (-20., 61., 9., 9., .1, 5), (-36.4, 54., 9., 9., .1, 4), (32., 56., 9., 9., 0., 3), (-54., 38., 9., 9., 0., 1), (-60.5, -10., 9., 9., .1, 2), (60., -26., 9., 9., .3, 4), (58., 20., 9., 9., 0., 0)):
        with where(*v[:2]):
            flat(*v[:5], v[5])


def green():
    """Trees behind the walls: pines, bare zelkovas and two persimmons."""
    for k, v in enumerate(((-9.8, 25.6, 6.8), (-8.4, 28.2, 5.4), (-7.6, -28.6, 0), (17., -13.6, 7.2), (7.4, -29.4, 7.4), (10.2, -28.6, 6.2), (-18.6, -13.4, 6.6), (-4.6, 55.2, 6.4), (26.4, 33.2, 8.), (-26.8, 9.6+18., 7.4))):
        if v[2]:
            tree.grove[0] = 1+k
            pine(v[0], v[1], g(v[0], v[1]), v[2], 200+k)
    tree.grove[0] = 0
    fruit(.6, 23.4, g(.6, 23.4), 5.6, 71)
    fruit(19.6, -13.4, g(19.6, -13.4), 5.2, 72)
    for k, v in enumerate(((-12.4, 22.2, 8.4), (-16.8, 29.6, 9.4), (-1.8, -30.2, 8.2), (-16.2, -13.8, 7.6), (44.6, -21.8, 9.), (10.6, 40.6, 8.6), (28.6, 4., 9.4), (-43.4, -11.4, 10.), (-55., 15., 11.), (-30.4, 41.2, 10.), (28.8, -26.6, 9.))):
        tree.bare(v[0], v[1], g(v[0], v[1])-.2, v[2], 300+k, '564b44', 3 if np.hypot(v[0]+8, v[1]-2) < 34 else 2)


def build():
    with chunk('roads'):
        roads()
    with chunk('hill'):
        hill_road()
    with chunk('avenue'):
        street_east()
    with chunk('steps'):
        steps()
    with chunk('poles'):
        poles()
    quarter()
    with chunk('trees'):
        green()
