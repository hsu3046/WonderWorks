"""The brick office on the corner: a raised box over a timber-lined carport, its café wing and the blind alley behind."""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
from kit import *
from gate import signs
from hanok import lights
from street import ground, ribbon

BRICK = paint('a08f76', 'brick')
FRAME = paint('24282d')
RED = paint('8d6253', 'paver')
CEDAR = paint('573629', 'plank')
CORNER, ALONG = np.array([-1.77, 4.42]), np.array([-.111, .994])
INTO = np.array([ALONG[1], -ALONG[0]])


def court(x, y):
    """Forecourt level: it meets the kerb, then climbs gently into the carport."""
    d = (np.asarray(x)-CORNER[0])*INTO[0]+(np.asarray(y)-CORNER[1])*INTO[1]
    t = np.clip((d+2.2)/2.0, 0, 1)
    t = t*t*(3-2*t)
    return (ground(x, y)+.024)*(1-t)+(.475+.05*np.clip(d, 0, 4))*t


def brick(a, b, z0, z1, holes=(), col=BRICK, uv=(1., 1.), step=.35, mat='brick', shift=(0, 0)):
    """A brick wall from a to b (its face looks to the right of travel) with rectangular openings."""
    a, b = np.array(a, float), np.array(b, float)
    w = np.linalg.norm(b-a)
    with at(**facing(a, b)), at(axes=np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]])):
        mark = len(state['chunk'].parts)
        polygon([(0, z0), (w, z0), (w, z1), (0, z1)], mat, col, step=step, holes=[[(x0, y0), (x1, y0), (x1, y1), (x0, y1)] for x0, x1, y0, y1 in holes], uv0=shift)
        parts = state['chunk'].parts
        for k in range(mark, len(parts)):
            p, n, t, m, c, x, i = parts[k]
            parts[k] = (p, n, t*np.asarray(uv), m, c, x, i)


def reveal(a, b, z0, z1, x0, x1, y0, y1, depth, mat='plain', col=FRAME):
    """The four inner faces of an opening."""
    with at(**facing(a, b)):
        box(x0, x1, 0, depth, y0-.001, y0, mat, col, step=.4, bevel=.0003)
        box(x0, x1, 0, depth, y1, y1+.001, mat, col, step=.4, bevel=.0003)
        box(x0-.001, x0, 0, depth, y0, y1, mat, col, step=.4, bevel=.0003)
        box(x1, x1+.001, 0, depth, y0, y1, mat, col, step=.4, bevel=.0003)


panes = []


def pane(a, b, c, d, kind='dark'):
    """Glass is drawn by its own shader; corners run counter-clockwise seen from outside."""
    q = np.array([a, b, c, d], float)
    for o, axes in reversed(state['frames']):
        q = o+q@axes
    panes.append((kind, q))


def window(x0, x1, z0, z1, y, bars_x=(), bars_z=(), frame=.06, depth=.07, col=FRAME, kind='dark', inner=.035):
    for a, b, u, v in ((x0, x1, z0, z0+frame), (x0, x1, z1-frame, z1), (x0, x0+frame, z0, z1), (x1-frame, x1, z0, z1)):
        box(a, b, y, y+depth, u, v, 'plain', col, bevel=.004, step=.6, aux=-.2)
    for x in bars_x:
        box(x-inner/2, x+inner/2, y+.005, y+depth-.005, z0, z1, 'plain', col, bevel=.003, step=.6, aux=-.2)
    for z in bars_z:
        box(x0, x1, y+.005, y+depth-.005, z-inner/2, z+inner/2, 'plain', col, bevel=.003, step=.6, aux=-.2)
    pane((x0, y+depth*.6, z0), (x1, y+depth*.6, z0), (x1, y+depth*.6, z1), (x0, y+depth*.6, z1), kind)


def main_block():
    rows = np.random.default_rng(31)
    n = ALONG
    e = np.array([n[1], -n[0]])
    sw, nw = CORNER, CORNER+n*5.4
    se = sw+e*7.6
    # West face (seen from the lane): travel from north to south keeps the lane on the right.
    L = 5.4
    s = lambda v: L-v
    west = facing(nw, sw)
    top, low = 7.48, 3.23
    brick(nw, sw, low, top, [(s(2.25), s(.0)-.02, 4.09, 6.13)])
    with at(**west):
        window(s(2.25), L-.02, 4.09, 6.13, -.015, frame=.075, depth=.12, kind='sky')
        box(-.03, L+.03, -.03, .25, top, top+.05, 'plain', FRAME, step=.5, aux=-.2)
        # Corner post, and the pier that carries the north side farther back.
        brick_box(s(.37), s(0), 0, .55, .30, low)
        brick_box(s(5.06), s(4.57), 2.33, 3.9, .30, low)
        with at(s(4.57)+.002, 2.62, 1.62):
            box(0, .05, -.18, .18, 0, .34, 'plain', paint('1b1c1e'), bevel=.006, step=0)
        # Glazed cafe wall in the recess north of the pier.
        with at(0, 2.45):
            brick((s(7.02), 0), (s(5.0), 0), .3, low+.12, [(s(6.72)-s(7.02), s(5.12)-s(7.02), .95, 2.98)])
            brick((s(7.02), 1.6), (s(7.02), 0), .3, low+.12)
            quad((s(7.02), 0, low+.12), (s(5.0), 0, low+.12), (s(5.0), 1.6, low+.12), (s(7.02), 1.6, low+.12), 'concrete', paint('8f8c85', 'concrete'), step=.6)
            window(s(6.72), s(5.12), .95, 2.98, .03, bars_x=(s(5.95),), kind='cafe')
            room(s(6.8), s(5.06), .2, 3.0, .7, 3.05, seed=2)
        signs.append(('union', (s(.215), -.10, 3.44), (.67, .28)))
        box(s(.55), s(-.12), -.095, -.0, 3.30, 3.58, 'plain', paint('1e2226'), bevel=.004, step=0)
        box(s(.30), s(.12), -.018, 0, 1.54, 1.81, 'plain', paint('23272a'), bevel=.003, step=0)
        signs.append(('no55', (s(.21), -.020, 1.675), (.18, .27)))
        cafe_front(s)
        plank_ceiling(s)
    brick(nw+e*3.0, nw, low, top)
    # South face with its own corner glazing.
    brick(sw, se, low, top, [(.02, 1.9, 4.09, 6.13)])
    with at(**facing(sw, se)):
        window(.02, 1.9, 4.09, 6.13, -.015, frame=.075, depth=.12, kind='sky')
        brick_box(3.84, 7.6, 0, .3, -.2, low)
        # Cedar boards outside too, on the wall that closes the carport.
        k = 22
        for i in range(k):
            z = -.1+(low+.1)/k*i
            quad((.55, -.004, z+.002), (3.84, -.004, z+.002), (3.84, -.004, z+(low+.1)/k-.003), (.55, -.004, z+(low+.1)/k-.003), 'plank', CEDAR*1.15*rows.normal(1, .10), step=.35)
        quad((.55, .0, -.1), (3.84, .0, -.1), (3.84, .0, low), (.55, .0, low), 'plain', (.02, .015, .012), step=1)
        box(-.03, 7.6, -.03, .25, top, top+.05, 'plain', FRAME, step=.5, aux=-.2)
    brick(se, se+n*5.4, -.2, top)
    # Glass balustrade on the roof.
    with at(**west):
        for a, b in ((.6, 1.9), (1.95, 3.2), (3.25, 4.5)):
            pane((a, .5, top+.05), (b, .5, top+.05), (b, .5, top+.72), (a, .5, top+.72), 'clear')
            box(a, b, .49, .51, top+.71, top+.73, 'plain', FRAME*2, bevel=.002, step=0)


def brick_box(x0, x1, y0, y1, z0, z1, col=BRICK):
    """A brick pier; texture coordinates follow each face."""
    for a, b in (((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))):
        brick(a, b, z0, z1, col=col, step=.3)
    quad((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1), 'brick', col, step=.4)


def plank_ceiling(s):
    """Cedar lining of the carport: ceiling boards, a boarded back wall and the entrance."""
    low, zb, depth = 3.23, .60, 3.82
    x0, x1 = s(5.40), s(0)
    k = 44
    w = (x1-x0)/k
    for i in range(k):
        a = x0+i*w
        quad((a+.002, depth, low), (a+w-.002, depth, low), (a+w-.002, .005, low), (a+.002, .005, low), 'plank', CEDAR*1.3*rng.normal(1, .10), step=.35, turn=True)
    quad((x0, depth+.1, low+.02), (x1, depth+.1, low+.02), (x1, 0, low+.02), (x0, 0, low+.02), 'plain', (.02, .02, .02), step=1)
    x0 = s(4.62)
    rows = 24
    h = (low+.01-zb)/rows
    door = (s(3.59), s(2.93))
    for i in range(rows):
        z = zb+i*h
        for a, b in (((x0, door[0]), (door[1], x1)) if z < 2.37 else ((x0, x1),)):
            quad((a, depth, z+.002), (b, depth, z+.002), (b, depth, z+h-.002), (a, depth, z+h-.002), 'plank', CEDAR*rng.normal(1, .09), step=.35)
    quad((x0, depth+.02, zb), (x1, depth+.02, zb), (x1, depth+.02, low), (x0, depth+.02, low), 'plain', (.02, .02, .02), step=1)
    window(door[0], door[1], zb, 2.38, depth-.03, kind='dark')
    box(door[1]-.13, door[1]-.10, depth-.07, depth-.03, 1.2, 1.9, 'plain', paint('8d9092'), bevel=.004, step=0, aux=-.4)
    # Seams of the hidden garage doors.
    for x in (s(2.67), s(1.95), s(1.1)):
        box(x-.006, x+.006, depth-.006, depth, zb, 2.52, 'plain', (.02, .015, .012), bevel=.001, step=.6)
    box(s(2.67), x1, depth-.012, depth, 2.50, 2.53, 'plain', (.03, .02, .018), bevel=.002, step=.6)
    for x, z, a, b in ((s(2.38), 1.92, .085, .085), (s(1.72), 1.80, .10, .035)):
        box(x-a, x+a, depth-.012, depth, z-b, z+b, 'plain', paint('d9d6cd'), bevel=.002, step=0)
    box(s(4.02), s(3.86), depth-.04, depth, 2.13, 2.36, 'plain', paint('111315'), bevel=.004, step=0)
    lights.append(dict(p=(s(2.2), depth-1.3, low-.15), w=9., c=(1, .74, .45), r=.12, frame=list(state['frames'])))
    quad((x1, depth, .3), (x1, .55, .3), (x1, .55, low), (x1, depth, low), 'plank', CEDAR, step=.35)
    # Umbrella bin beside the door.
    z = .665
    lathe([(.0, 0), (.21, 0), (.21, .012), (.0, .012)], 'plain', paint('24262a'), 24, (s(4.0), 3.35, z))
    lathe([(.10, .01), (.125, .42), (.115, .42), (.10, .40), (.0, .40)], 'plain', paint('d9dbd8'), 24, (s(4.0), 3.35, z))
    rock((s(4.0), 3.35, z+.52), (.14, .14, .13), 'plain', paint('17181a'), 4, 9, aux=.4)


def room(x0, x1, y0, y1, z0, z1, seed=0, wall=paint('c9b790', 'plaster'), lamps=2, power=16., shelves=True, colour=(1, .80, .50)):
    """A lit interior seen through glass: walls, shelves with goods, and pendant lamps."""
    r = np.random.default_rng(seed)
    quad((x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1), 'plaster', wall, step=.5)
    quad((x0, y0, z0), (x0, y1, z0), (x0, y1, z1), (x0, y0, z1), 'plaster', wall*.9, step=.5)
    quad((x1, y1, z0), (x1, y0, z0), (x1, y0, z1), (x1, y1, z1), 'plaster', wall*.9, step=.5)
    quad((x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), 'plank', paint('8a6a48', 'plank'), step=.5)
    quad((x0, y1, z1), (x1, y1, z1), (x1, y0, z1), (x0, y0, z1), 'plaster', wall*.8, step=.5)
    if shelves:
        w = x1-x0
        for k in range(3):
            z = z0+.75+k*.42
            box(x0+w*.08, x1-w*.08, y1-.28, y1-.02, z, z+.03, 'plank', paint('5f4128', 'plank'), step=.6)
            n = int(w/.14)
            xs = x0+w*.1+np.arange(n)*(w*.8/n)
            h = r.uniform(.08, .26, n)
            boxes(np.stack([xs, np.full(n, y1-.15), z+.03+h/2], 1), np.stack([r.uniform(.02, .05, n), r.uniform(.03, .06, n), h/2], 1), 'plain', np.abs(vary((.55, .42, .30), .45, n)), bevel=.008)
        box(x0+w*.12, x1-w*.12, y0+.9, y0+1.5, z0, z0+.82, 'plank', paint('6b4a30', 'plank'), step=.5)
    for i in range(lamps):
        x, y = x0+(x1-x0)*(i+.5)/lamps, y0+(y1-y0)*.38
        z = z1-.75
        rods([[x, y, z+.08]], [[x, y, z1]], .006, .006, 'plain', FRAME, 5)
        lathe([(.0, -.07), (.05, -.05), (.07, 0), (.05, .05), (.0, .07)], 'plain', np.array(colour)*1.9, 12, (x, y, z), aux=2+14)
        lights.append(dict(p=(x, y, z-.12), w=power, c=colour, r=.08, frame=list(state['frames'])))


def cafe_front(s):
    """Terrace edge north of the carport: fence, plants, pallet, menu stand."""
    c = paint('1d2022')
    gz = .56
    # The fence runs from the plant boxes back to the pier.
    with at(**facing((s(4.80), -.55), (s(4.98), 2.30))):
        for z in (gz+.08, gz+.92):
            box(0, 2.86, 0, .025, z, z+.03, 'plain', c, bevel=.003, step=.4)
        xs = np.arange(.02, 2.86, .085)
        boxes([(x, .012, gz+.50) for x in xs], (.006, .006, .42), 'plain', c, bevel=.002)
        # A dark cloth thrown over its end.
        k = np.linspace(2.05, 2.86, 18)
        fold = .02*np.sin(k*23)
        sheet(np.stack([np.stack([k, -.05+fold, np.full(18, gz+.22)], 1), np.stack([k, -.03+fold*.4, np.full(18, gz+.93)], 1), np.stack([k, .02+fold*0, np.full(18, gz+.97)], 1)], 1), 'plain', c*.8, aux=.6)
        # Pallet leaning on it.
        with at(1.38, -.36, gz, axes=np.array([[1, 0, 0], [0, .966, -.259], [0, .259, .966]])):
            wood = paint('c39a63', 'plank')
            for i in range(6):
                box(-.38, .38, 0, .018, .04+i*.118, .13+i*.118, 'plank', wood*rng.normal(1, .08), bevel=.002, step=0)
            for x in (-.35, 0, .35):
                box(x-.02, x+.02, .018, .09, .0, .76, 'plank', wood*.9, bevel=.002, step=0)
    for i, (x, y) in enumerate(((s(4.98), -.42), (s(5.35), -.30), (s(5.2), .35), (s(5.6), .55))):
        box(x-.19, x+.19, y-.19, y+.19, gz-.02, gz+.42, 'plain', paint('6b7176' if i else '32363a'), bevel=.008, step=0, aux=-.1)
        grass(x, y, gz+.42, .70+.16*(i % 2), 70, 40+i, paint('66704a') if i % 2 else paint('a99a70'))
    # Tall menu stand on a rubber foot.
    with at(s(4.52), -.12, gz-.01, .08):
        box(-.36, .36, -.16, .16, .0, .11, 'plain', c, bevel=.02, step=0, aux=.4)
        box(-.23, .23, -.02, .02, .11, 1.80, 'plain', paint('6f2733'), bevel=.006, step=.3)
        signs.append(('menu', (0, -.024, .97), (.46, 1.66)))
        rods([(-.26, 0, .1), (.26, 0, .1)], [(-.26, 0, 1.86), (.26, 0, 1.86)], .012, .012, 'plain', c, 8, 'b')


def grass(x, y, z, h, n, seed, col, spread=.22):
    r = np.random.default_rng(seed)
    a, b = r.uniform(0, 6.283, n), r.uniform(.15, 1, n)
    base = np.stack([x+r.normal(0, .06, n), y+r.normal(0, .05, n), np.full(n, z)], 1)
    d = np.stack([np.cos(a)*spread*b, np.sin(a)*spread*b, h*r.uniform(.6, 1.1, n)], 1)
    side = np.stack([-np.sin(a), np.cos(a), 0*a], 1)*.004
    mid, tip = base+d*[.35, .35, .62], base+d*[1.05, 1.05, 1.]
    p = np.stack([base-side, base+side, mid+side, mid-side, tip], 1)
    c = np.repeat(vary(col, .2, n), 5, 0)
    t = np.array([[0, 1, 2], [0, 2, 3], [3, 2, 4]])
    emit(p, np.broadcast_to([0, -.3, .95], p.shape), np.zeros(2), 'plain', c, (t[None]+np.arange(n)[:, None, None]*5).reshape(-1, 3), .3, both=True)


def wing():
    """The farther block with its two-storey cafe window, and the planter that ends the forecourt."""
    a, d = np.array([-2.53, 13.29]), np.array([.994, .10])
    n = np.array([-d[1], d[0]])
    b = a+d*5.6
    top = 8.2
    brick(a, b, .2, top, [(1.98, 4.35, 1.48, 6.83)])
    brick(a+n*7, a, .2, top)
    # The sides that show from the hill road, with two plain windows to the north.
    c, d_ = b+n*7, a+n*7
    brick(b, c, .2, top)
    brick(c, d_, .2, top, [(1.2, 2.0, 4.5, 6.5), (3.3, 4.7, 5.3, 6.5)])
    with at(**facing(c, d_)):
        for x0, x1, z0 in ((1.2, 2.0, 4.5), (3.3, 4.7, 5.3)):
            window(x0, x1, z0, 6.5, .05, frame=.06, depth=.09, kind='dark')
        box(-.03, 5.63, -.03, .25, top, top+.08, 'plain', FRAME, step=.6, aux=-.2)
    quad(tuple(a)+(top-.3,), tuple(b)+(top-.3,), tuple(c)+(top-.3,), tuple(d_)+(top-.3,), 'concrete', paint('77766f', 'concrete'), step=1.2)
    with at(**facing(a, b)):
        x0, x1 = 1.98, 4.35
        window(x0, x1, 1.48, 6.83, .04, bars_x=(x0+.79, x0+1.58), bars_z=(2.25, 3.70, 4.40, 5.6), frame=.07, kind='cafe', inner=.06)
        box(-.03, 5.6, -.03, .25, top, top+.08, 'plain', FRAME, step=.6, aux=-.2)
        room(x0-1.2, x1+.6, .2, 4.2, 1.2, 3.95, seed=4, lamps=3, power=26., colour=(1, .80, .42))
        room(x0-1.2, x1+.6, .2, 4.2, 4.25, 6.95, seed=5, lamps=3, power=20., shelves=False, wall=paint('c9c8c2', 'plaster'), colour=(1, .93, .80))
        box(x0-1.2, x1+.6, .2, 4.2, 3.95, 4.25, 'plaster', paint('8d8f8c', 'plaster'), step=.6)
        # Blinds in the upper room.
        for k in range(9):
            box(x0+.05, x0+.76, .22, .235, 6.70-k*.10, 6.745-k*.10, 'plain', paint('cfcdc6'), bevel=.002, step=0)
    # Planter of dry grasses between road and terrace.
    p0, p1 = np.array([-4.45, 9.65]), np.array([-3.62, 8.62])
    g = float(court(*p1))
    with at(**facing(p0, p1)):
        w = float(np.linalg.norm(p1-p0))
        brick_box(0, w, 0, .22, g-.2, g+.42)
        brick_box(0, .22, .22, 1.3, g-.2, g+.42)
        quad((0, .22, g+.36), (w, .22, g+.36), (w, 1.3, g+.36), (0, 1.3, g+.36), 'soil', (1, 1, 1), step=.3)
        for i in range(9):
            grass(.1+i*.12, .45+.35*(i % 3)*.6, g+.36, .75+.12*(i % 3), 80, 70+i, paint('c0a87c'), .36)
        # Lit gift tower at its end, easel with a printed card in front.
        with at(w+.02, .75, g):
            for i in range(6):
                box(-.17, .17, -.17, .17, i*.25, i*.25+.23, 'plain', paint('b3564a')*rng.normal(1, .1), bevel=.006, step=0)
            q = np.random.default_rng(5).uniform(-1, 1, (80, 3))*[.18, .18, .75]+[0, 0, .75]
            q[:40, 1], q[40:, 0] = -.178, .178
            studs(q[:40], (0, -1, 0), .008, col=(1.9, 1.5, .8), sides=5, aux=2+14)
            studs(q[40:], (1, 0, 0), .008, col=(1.9, 1.5, .8), sides=5, aux=2+14)
            lights.append(dict(p=(.0, -.5, .8), w=5., c=(1, .75, .38), r=.2, frame=list(state['frames'])))
        with at(w*.72, -.35, g, -.25):
            c = paint('1d2022')
            rods([(0, 0, 0)], [(0, 0, .82)], .012, .012, 'plain', c, 8)
            box(-.16, .16, -.12, .12, 0, .012, 'plain', c, bevel=.003, step=0)
            with at(0, -.02, .82, axes=np.array([[1, 0, 0], [0, .87, .5], [0, -.5, .87]])):
                box(-.17, .17, -.012, .0, .0, .25, 'plain', paint('e4e4df'), bevel=.002, step=0)
                signs.append(('card', (0, -.014, .125), (.32, .23)))


KERB = [(-3.45, 20.3), (-4.3, 17.6), (-4.55, 14.), (-4.35, 11.2), (-4.02, 9.6), (-4.30, 7.6), (-4.32, 6.7), (-3.92, 5.5), (-3.52, 4.01), (-3.06, 3.05), (-1.12, 3.13), (1.5, 3.0), (6.2, 2.75)]


def forecourt():
    """Red brick paving with a pale kerb and a steel strip at the property line."""
    edge = KERB+[(6.2, 5.2), (2.4, 5.1), (1.6, 10.), (-.3, 13.6), (-2.5, 13.3), (-3.2, 20)]
    white = paint('bdbcb6', 'granite')

    def shade(p):
        q = np.c_[p[:, :2], np.zeros(len(p))]
        return RED*(1+.10*fbm(q, 1.1, 4, 21)+.10*fbm(q, 6, 2, 3))[:, None]
    polygon(edge, 'paver', shade, step=.18, height=court, uv_angle=.32)
    line = curve([(x, y, 0) for x, y in KERB[:8]], .3)[:, :2]
    line = np.concatenate([line, np.array(KERB[8:])])
    ribbon(line, .12, 'granite', white, lambda x, y: court(x, y)+.006)
    out = np.stack([line[:, 0], line[:, 1]], 1)
    from street import offset_line
    out = offset_line(out, -.06)
    z = court(out[:, 0], out[:, 1])
    sheet(np.stack([np.c_[out, ground(out[:, 0], out[:, 1])-.03], np.c_[out, z+.006]], 1), 'granite', white*.88)
    # Where the paving ends towards the blind alley, a granite edge and a step lead down.
    y = np.linspace(2.72, 4.72, 14)
    x = np.full(14, 6.2)
    low, high = ground(x, y), court(x, y)
    sheet(np.stack([np.stack([x, y, low-.05], 1), np.stack([x, y, (low+high)/2], 1), np.stack([x, y, high+.004], 1)], 1), 'granite', white*.85)
    drop = float((high-low).mean())
    if drop > .12:
        with at(6.2, 0, 0):
            box(-.02, .34, 2.95, 4.45, float(low.min())-.2, float(low.mean())+drop*.52, 'granite', white*.92, bevel=.012, step=.3)
    ribbon([CORNER+ALONG*5.3, CORNER], .03, 'plain', paint('b0b2b2'), lambda x, y: court(x, y)+.003)
    ribbon([CORNER, CORNER+INTO*7], .02, 'plain', paint('b0b2b2'), lambda x, y: court(x, y)+.003)
    lathe([(.19, .004), (.18, .010), (.0, .011)], 'plain', paint('6b5c55'), 26, (-1.2, 3.75, float(court(-1.2, 3.75))))


def alley():
    """Blind alley: garden walls, a green gate under a bare bulb and the red-brick houses above it."""
    red, white = paint('7c584c', 'brick'), paint('d3d2cc', 'plaster')
    # North side beyond the office.
    from fronts import garden
    garden((5.95, 4.6), (13.02, 3.72), 1, z=float(ground(4, 3))-.05, h=2.35, x0=.0, x1=.78, step=.3, cap=True)
    garden((5.75, 9.6), (5.95, 4.6), 2, z=float(ground(4, 3))-.05, h=2.35, x0=.4, x1=.95, step=.8)
    # End wall with the gate.
    z = float(ground(4, 2))
    with at(**facing((13.0, 4.0), (13.3, .4))):
        w, x0, x1 = 3.6, .45, 1.62
        box(-.1, x0, 0, .25, z-.3, 2.35, 'plaster', white*.8, step=.2)
        box(x1, w, 0, .25, z-.3, 2.35, 'plaster', white*.8, step=.3)
        box(x0-.12, x1+.12, -.1, .35, 2.15, 2.42, 'concrete', paint('b1a779', 'concrete'), step=.3)
        # Somebody left both leaves open; model/beyond.py builds the steps behind them.
        for x, turn, s in ((x0+.02, 1.36, 1), (x1-.02, np.pi-1.22, -1)):
            with at(x, .20, 0, turn):
                box(0, .57, -.02, .02, z+.03, 2.1, 'plain', paint('2f4137'), step=.3, bevel=.01)
                for k in range(4):
                    box(.06, .51, *sorted((s*-.035, s*-.02)), z+.12+k*.48, z+.54+k*.48, 'plain', paint('33473c'), step=0, bevel=.007)
                    box(.06, .51, *sorted((s*.035, s*.02)), z+.12+k*.48, z+.54+k*.48, 'plain', paint('33473c'), step=0, bevel=.007)
        for x in np.linspace(x0, x1, 12):
            rods([[x, .1, 2.42]], [[x, .1, 2.72]], .008, .008, 'plain', paint('b59a4a'), 6)
        lathe([(.0, -.06), (.04, -.05), (.055, 0), (.03, .05), (.02, .09)], 'plain', (1.9, 1.45, .8), 14, (1.95, -.16, 2.5), aux=2+22)
        lights.append(dict(p=(1.95, -.22, 2.48), w=22., c=(1, .78, .46), r=.05, frame=list(state['frames'])))
    # Pale three-storey house to the north-east.
    from fronts import block, front
    pale = (1.22, 1.23, 1.24)
    block([(12.2, 11.), (11.4, 4.3), (17.16, 3.61), (17.96, 10.31)], -.1, 9., [dict(name='front-tile', crop=(0, .72, 0, .80), tint=pale), dict(name='front-cement', crop=(.40, 1, 0, 1), tint=pale), None, None], 'plaster', white, 2, .6)
    # Red-brick villa with its chimney and terrace.
    with at(**facing((12.6, 2.2), (12.2, -7.4))):
        w = 9.6
        front('front-brick', (0, 0), (w, 0), -.2, 6.2, (0, 1, 0, .67), flip=True, step=.6)
        front('front-brick', (0, 7), (0, 0), -.2, 6.2, (.25, 1, 0, .67), step=.6)
        brick((w, 0), (w, 7), -.2, 6.0, col=red, step=.6)
        for a, b in (((2.2, 1.8), (w, 1.8)), ((2.2, 7), (2.2, 1.8))):
            brick(a, b, 6.0, 8.0, col=red*1.05, step=.6)
        quad((0, 0, 6.0), (w, 0, 6.0), (w, 7, 6.0), (0, 7, 6.0), 'concrete', (.8, .8, .8), step=1)
        quad((2.0, 1.6, 8.0), (w+.2, 1.6, 8.0), (w+.2, 4.5, 9.2), (2.0, 4.5, 9.2), 'slate', (1.4, 1.4, 1.5), step=1)
        box(-.05, .45, .4, .9, 5.8, 8.6, 'brick', red*.9, step=.4)
        box(-.12, .52, .33, .97, 8.6, 8.75, 'concrete', (1, 1, 1), step=0)
        for x in np.linspace(.1, w, 40):
            rods([[x, .1, 6.0]], [[x, .1, 6.85]], .01, .01, 'plain', FRAME, 5)
        for zz in (6.45, 6.85):
            rods([[0, .1, zz]], [[w, .1, zz]], .018, .018, 'plain', FRAME, 6)
        for x, zz in ((4.4, 6.6), (7., 6.6)):
            yy = 1.78
            box(x, x+1.5, yy, yy+.03, zz, zz+1.05, 'plaster', white, step=0)
            box(x+.07, x+1.43, yy-.01, yy, zz+.07, zz+.98, 'plain', paint('3d4a50'), step=0, aux=-.7)


def build():
    with chunk('union'):
        main_block()
        wing()
    with chunk('union-yard'):
        forecourt()
    with chunk('alley-end'):
        alley()
