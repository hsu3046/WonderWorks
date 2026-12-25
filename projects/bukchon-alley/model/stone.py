"""The angular stone building across the fork: raised roof, carport, canted glass, garden wall and restaurant wing."""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
from kit import *
from gate import signs
from hanok import lights
from street import ground, leaves
from union import pane, window, FRAME, room

PALE = paint('9f9d98', 'granite')
SLATE = paint('63625f', 'slate')
MID = paint('84827d', 'slate')
ZINC = paint('54575a', 'zinc')
GOLD = paint('6e5a38', 'zinc')
A, B, C = np.array([-10.26, -12.06]), np.array([-11.98, -5.2]), np.array([-12.46, -3.32])
D, J, R = np.array([-17.18, -1.12]), np.array([-17.37, -.96]), np.array([-18.05, -.38])
GW, KW = np.array([-12.75, -9.16]), np.array([-18.25, -8.45])


def yard(x, y):
    """The drive climbs a little toward the glass."""
    return ground(x, y)+.03+.16*np.clip((-10.95-np.asarray(x))/1.8, 0, 1)


def slabs(p00, p10, p11, p01, cols, rows, mat, col, seed=0, gap=.004, jitter=.10, lift=.004, back=(.03, .03, .032), running=.5, split=None):
    """Cladding on a planar quad: p00→p10 along the foot, p01→p11 along the top. Slabs sit just off the plane."""
    r = np.random.default_rng(seed)
    p00, p10, p11, p01 = (np.array(v, float) for v in (p00, p10, p11, p01))
    f = lambda s, t: (p00*(1-s)+p10*s)*(1-t)+(p01*(1-s)+p11*s)*t
    n = np.cross(p10-p00, p01-p00)
    n /= np.linalg.norm(n)
    quad(p00-n*.004, p10-n*.004, p11-n*.004, p01-n*.004, 'plain', back, step=.5)
    w, h = np.linalg.norm(p10-p00), np.linalg.norm(p01-p00)
    out = []
    if split == 'columns':
        # Irregular ashlar: columns of changing width, each cut at its own heights.
        x = 0
        while x < w-.02:
            cw = min(r.choice(cols), w-x)
            cw = w-x if w-x-cw < .08 else cw
            z = 0
            while z < h-.02:
                ch = min(r.choice(rows), h-z)
                ch = h-z if h-z-ch < .10 else ch
                out.append((x, x+cw, z, z+ch))
                z += ch
            x += cw
    else:
        rh = h/rows
        for k in range(rows):
            x = -(k % 2)*running*w/cols if running < 1 else -r.uniform(0, w/cols)
            while x < w:
                cw = w/cols*(1 if running < 1 else r.choice([.6, .8, 1., 1.3]))
                if min(x+cw, w)-max(x, 0) > .02:
                    out.append((max(x, 0), min(x+cw, w), k*rh, (k+1)*rh))
                x += cw
    for x0, x1, z0, z1 in out:
        s0, s1, t0, t1 = (x0+gap)/w, (x1-gap)/w, (z0+gap)/h, (z1-gap)/h
        o = n*(lift+r.uniform(0, lift))
        tilt = r.normal(0, .0012, 4)
        q = [f(s, t)+o+n*e for (s, t), e in zip(((s0, t0), (s1, t0), (s1, t1), (s0, t1)), tilt)]
        c = np.asarray(col)*r.normal(1, jitter)*(1+r.normal(0, .015, 3))
        quad(*q, mat, c, step=.42, turn=bool(r.integers(0, 2)) if mat == 'slate' else False)
        # Thin edges catch light at the joints.
        for a, b in ((q[0], q[1]), (q[1], q[2]), (q[2], q[3]), (q[3], q[0])):
            quad(a-n*(lift*2+.002), b-n*(lift*2+.002), b, a, mat, c*.8, step=1.2)


def flat(p, z):
    return np.array([p[0], p[1], z])


def roof_box():
    """The cantilevered upper storey."""
    r = np.random.default_rng(31)
    low = lambda p: 4.68+.15*np.linalg.norm(p-A)/np.linalg.norm(C-A)
    # Dark flat-lock zinc on the lane side; each tray leans out of its neighbour.
    n, m = 9, 8
    e = (B-A)/np.linalg.norm(B-A)
    nrm = np.array([e[1], -e[0], 0])*1.0
    nrm = nrm if nrm[0] > 0 else -nrm
    zl, zt = (low(A), low(B)), (6.55, 7.35)
    f = lambda s, t: np.r_[A+(B-A)*s, (zl[0]*(1-s)+zl[1]*s)*(1-t)+(zt[0]*(1-s)+zt[1]*s)*t]
    quad(f(0, 0), f(1, 0), f(1, 1), f(0, 1), 'plain', (.03, .03, .035), step=.8)
    for j in range(m):
        k = -.5*(j % 2)
        while k < n:
            s0, s1 = max(k/n, 0), min((k+1)/n, 1)
            k += 1
            if s1-s0 < .01:
                continue
            c = ZINC*r.normal(1, .07)
            a, b, c2, d = f(s0, j/m)+nrm*.022, f(s1, j/m)+nrm*.006, f(s1, (j+1)/m)+nrm*.006, f(s0, (j+1)/m)+nrm*.022
            quad(a, b, c2, d, 'zinc', c, step=.4, aux=-.1)
            quad(a-nrm*.016, a, d, d-nrm*.016, 'zinc', c*1.5, step=.5)
            quad(d, c2, c2-nrm*.006, d-nrm*.02, 'zinc', c*1.4, step=.5)
    # Pale standing-seam bay beside it.
    g = lambda s, t: np.r_[B+(C-B)*s, (low(B)*(1-s)+low(C)*s)*(1-t)+5.94*t]
    for i in range(6):
        c = paint('9ba0a6', 'zinc')*r.normal(1, .06)
        quad(g(i/6, 0)-nrm*.02, g((i+1)/6, 0)-nrm*.02, g((i+1)/6, 1)-nrm*.02, g(i/6, 1)-nrm*.02, 'zinc', c, step=.35, aux=-.15)
        p, q = g(i/6, 0), g(i/6, 1)
        beam(p[None], q[None], .012, .05, 'zinc', c*1.1, up=nrm)
    # Edge flashing under both bays.
    p, q = np.r_[A, low(A)], np.r_[C, low(C)]
    beam(p[None], q[None], .05, .07, 'zinc', ZINC*.9, bevel=.006)
    # Stone fascia across the front, falling to the right.
    slabs(np.r_[C, 4.83], np.r_[J, 3.86], np.r_[J, 5.26], np.r_[C, 5.94], (.26, .36, .48), (.28, .42, .60), 'granite', PALE, seed=5, split='columns', jitter=.045, gap=.003)
    # A higher storey behind it, mostly hidden by the juniper.
    d = np.array([-.906, .423])
    E = B+d*8.5
    slabs(np.r_[B, 5.6], np.r_[E, 5.0], np.r_[E, 10.6], np.r_[B, 7.35], 9, 9, 'zinc', ZINC*.9, seed=8, jitter=.07)
    with at(*(B+d*3.2), 6.0, np.arctan2(d[1], d[0])+np.pi):
        window(-1.6, 0, .4, 1.5, -.02, kind='sky')
    # Flat top so that nothing is open to the sky, and the dark eave over the ashlar end.
    polygon([J+(-.1, -.3), J+(.35, .25), R+(.45, .75), R+(-2.2, 1.0), R+(-2.5, -1.5)], 'zinc', ZINC*.35, z=5.62, step=.5, normal=(0, 0, -1))
    polygon([J+(-.1, -.3), J+(.35, .25), R+(.45, .75), R+(-2.2, 1.0), R+(-2.5, -1.5)], 'zinc', ZINC*.8, z=5.70, step=.8)
    polygon([A, B, E, E+(0, -9), A+(-7, -1.5)], 'zinc', ZINC*.8, z=6.55, step=1.)
    polygon([B, C, J, J+(-1.5, -5)], 'zinc', ZINC*.8, z=5.25, step=1.)
    # Side of the building toward the stone façade beyond.
    quad(np.r_[A+(-7, -1.5), .0], np.r_[A, .0], np.r_[A, .02], np.r_[A+(-7, -1.5), .02], 'plain', (.1, .1, .1))


def soffit():
    """Metal lining under the overhang, lit along its edges."""
    r = np.random.default_rng(12)
    T0, T1 = np.array([-17.03, -8.6]), np.array([-17.35, -3.55])
    pts = {'C': np.r_[C, 4.80], 'A': np.r_[A, 4.66], 'J': np.r_[J, 3.84], 'T0': np.r_[T0, 4.92], 'T1': np.r_[T1, 4.48], 'G': np.r_[GW, 4.86]}
    # Panels fan between the front fascia and the back wall.
    n, m = 9, 6
    f = lambda s, t: (pts['C']*(1-s)+pts['J']*s)*(1-t)+(pts['G']*(1-s)+pts['T0']*s)*t if False else (pts['C']*(1-s)+pts['J']*s)*(1-t)+((pts['G']*(1-s)+pts['T0']*s)*(1-s*.0))*t
    for i in range(n):
        for j in range(m):
            s0, s1, t0, t1 = i/n+.0012, (i+1)/n-.0012, j/m+.0012, (j+1)/m-.0012
            tilt = r.normal(0, .003)
            q = [f(s0, t0), f(s1, t0), f(s1, t1), f(s0, t1)]
            quad(*(v+[0, 0, tilt] for v in q[::-1]), 'zinc', GOLD*r.normal(1, .06), step=.35, aux=-.45)
    p = [f(0, 0), f(1, 0), f(1, 1), f(0, 1)]
    quad(*(v+[0, 0, .02] for v in p[::-1]), 'plain', (.02, .018, .012), step=1.)
    q = [np.r_[C, 4.86], np.r_[A, 4.74], np.r_[GW+(.55, -2.9), 4.78], np.r_[GW, 4.90]]
    quad(*q, 'plain', (.02, .02, .02), step=1.)
    # Strip along the lane, washed by hidden lamps, and the black gap above the entrance walls.
    k = 10
    for i in range(k):
        s0, s1 = i/k+.002, (i+1)/k-.002
        a, b = pts['A']*(1-s0)+pts['C']*s0, pts['A']*(1-s1)+pts['C']*s1
        c, d = np.r_[GW+(.55, -2.9), 4.72]*(1-s0)+pts['G']*s0, np.r_[GW+(.55, -2.9), 4.72]*(1-s1)+pts['G']*s1
        mid0, mid1 = a*.45+c*.55, b*.45+d*.55
        quad(b, a, mid0, mid1, 'zinc', GOLD*1.05, step=.35, aux=-.4)
        quad(mid1, mid0, c, d, 'plain', (.025, .026, .03), step=.6)
    for s in np.linspace(.12, .92, 6):
        a, c = pts['A']*(1-s)+pts['C']*s, np.r_[GW+(.55, -2.9), 4.72]*(1-s)+pts['G']*s
        q = a*.62+c*.38-[0, 0, .07]
        lights.append(dict(p=tuple(q), w=9., c=(1, .66, .28), r=.05, up=True))
    # Cove along the head of the canted glass.
    for s in np.linspace(.08, .95, 7):
        q = np.r_[T0*(1-s)+T1*s, 4.92*(1-s)+4.48*s-.10]+[.22, 0, 0]
        lights.append(dict(p=tuple(q), w=24., c=(1, .70, .30), r=.07))
    beam([np.r_[T0+(.06, 0), 4.90]], [np.r_[T1+(.06, 0), 4.46]], .05, .02, 'plain', (1.5, 1.05, .42), aux=2+9)
    for s, t in ((.18, .45), (.32, .7), (.5, .4), (.62, .72)):
        q = f(s, t)
        lathe([(.0, -.004), (.045, -.004), (.05, 0)], 'plain', (1.6, 1.3, .8), 12, tuple(q-[0, 0, .004]), aux=2+12)
        lights.append(dict(p=tuple(q-[0, 0, .05]), w=7., c=(1, .82, .55), r=.05, down=True))


def carport():
    r = np.random.default_rng(3)
    z = lambda p: float(yard(*p))
    # Kitchen wall: dark slate with a wide window.
    d = (KW-GW)/np.linalg.norm(KW-GW)
    P = lambda s, h: np.r_[GW+d*s, h]
    L = np.linalg.norm(KW-GW)
    w0, w1, zs, zt = 2.72, 4.98, 1.63, 4.45
    slabs(P(0, z(GW)-.1), P(w0, z(GW)-.02), P(w0, 4.95), P(0, 4.95), (.62, .78, .95), (.90, 1.2, 1.5), 'slate', SLATE, seed=9, split='columns', jitter=.04, gap=.002)
    slabs(P(w0, .2), P(L, .3), P(L, zs), P(w0, zs), (.7, .9, 1.1), (.5, .75), 'slate', MID, seed=10, split='columns', jitter=.04, gap=.002)
    slabs(P(w0, zt), P(L, zt), P(L, 5.0), P(w0, 5.0), (.8,), (.6,), 'slate', SLATE*.6, seed=11, split='columns')
    with at(**facing(GW+d*w0, KW)):
        with at(0, 0, 0):
            # Local x runs west; the drive is on the right-hand side.
            window(0, w1-w0, zs, zt, -.02, bars_x=(w1-w0-.25,), frame=.07, depth=.10, kind='clear')
            kitchen(-.4, w1-w0+.6)
    # Entrance flank in pale granite, with steps between it and the gate wall.
    q = np.array([.244, -.970])
    F = GW+q*3.0
    slabs(np.r_[F, z(GW)+.0], np.r_[GW, z(GW)-.1], np.r_[GW, 4.86], np.r_[F, 4.74], (.42, .5, .62, .8), (.5, .62, .8), 'granite', PALE*.92, seed=12, split='columns', jitter=.07)
    box_at = facing(F, GW)
    with at(**box_at):
        box(.20, 1.25, -.02, .08, 1.45, 4.35, 'plain', paint('23262a'), bevel=.006, step=.4)
        for k in range(9):
            box(.24, 1.21, -.032, -.018, 1.52+k*.31, 1.80+k*.31, 'plain', paint('2b2f34'), bevel=.004, step=0)
        # Sliding-door rail and a camera.
        box(.0, 2.0, -.10, -.02, 4.42, 4.52, 'plain', paint('1b1d20'), bevel=.006, step=.4)
        beam([(2.55, -.02, 3.95)], [(2.55, -.22, 3.92)], .05, .05, 'plain', FRAME)
        rods([(2.55, -.20, 3.90)], [(2.38, -.36, 3.84)], .045, .045, 'plain', paint('2d3035'), 12, 'ab')
    # Steps rise away from the drive.
    gp = np.array([-11.52, -8.50])
    side = np.array([.86, .51])*0+(gp-GW)/np.linalg.norm(gp-GW)
    zb = z(gp)
    for k in range(7):
        a, b = GW+q*(.05+k*.29), GW+q*(.05+(k+1)*.29+.02)
        c = [a, a+side*1.42, b+side*1.42, b]
        h = zb+(k+1)*.165
        polygon(c, 'granite', PALE*1.02*r.normal(1, .03), z=h, step=.25)
        quad(np.r_[c[1], h-.18], np.r_[c[0], h-.18], np.r_[c[0], h], np.r_[c[1], h], 'granite', PALE*.82, step=.25)
        quad(np.r_[c[1], h-.035]+[q[0]*-.012, q[1]*-.012, 0], np.r_[c[0], h-.035]+[q[0]*-.012, q[1]*-.012, 0], np.r_[c[0], h]+[q[0]*-.012, q[1]*-.012, 0], np.r_[c[1], h]+[q[0]*-.012, q[1]*-.012, 0], 'granite', PALE*1.1, step=.3)
    for k, off in ((1, .52), (2, .83)):
        a = GW+q*(.18+k*.29)+side*off
        cone(a[0], a[1], zb+(k+1)*.165, .52)
    # Canted glass with spider fittings over the lit shop window.
    T0, T1, B0, B1 = np.array([-17.03, -8.6, 4.94]), np.array([-17.35, -3.55, 4.50]), np.array([-18.22, -8.45, 3.30]), np.array([-17.98, -3.45, 3.02])
    g = lambda s, t: (T0*(1-s)+T1*s)*(1-t)+(B0*(1-s)+B1*s)*t
    n = np.cross(T1-T0, B0-T0)
    n /= np.linalg.norm(n)
    n = n if n[0] > 0 else -n
    k = 5
    panel(*(g(s, t)-n*.05 for s, t in ((0, 0), (1, 0), (1, 1), (0, 1))), 'plain', paint('7f7b62'), step=.35, aux=2+.06)
    for i in range(k):
        for a, b in ((0, .5), (.5, 1)):
            s0, s1 = i/k+.003, (i+1)/k-.003
            pane(g(s0, a+.004), g(s1, a+.004), g(s1, b-.004), g(s0, b-.004), 'clear')
    for i in range(k+1):
        p, e = g(i/k, 0)+n*.0, g(i/k, 1)
        rods([p-n*.03], [e-n*.03], .018, .018, 'plain', paint('8a8f92'), 8, aux=-.4)
        for t in (.02, .5, .98):
            c = g(min(max(i/k, .01), .99), t)+n*.02
            for a in (.785, 2.356):
                u = (T1-T0)/np.linalg.norm(T1-T0)
                v = np.cross(n, u)
                w = u*np.cos(a)+v*np.sin(a)
                rods([c-w*.12], [c+w*.12], .011, .011, 'plain', paint('5b6063'), 6, aux=-.4)
            studs([c], n, .03, col=paint('70767a'), sides=8)
    zg = .30
    with at(**facing(B0[:2], B1[:2])):
        w = float(np.linalg.norm(B1[:2]-B0[:2]))
        window(0, w, zg, 3.0, .0, bars_x=(w*.2, w*.4, w*.6, w*.8), frame=.05, depth=.05, kind='clear', col=paint('4a4a40'))
        quad((0, 1.6, zg), (w, 1.6, zg), (w, 1.6, 3.2), (0, 1.6, 3.2), 'plaster', paint('a18a5e', 'plaster'), step=.4)
        quad((0, 0, zg), (w, 0, zg), (w, 1.6, zg), (0, 1.6, zg), 'concrete', (.8, .7, .5), step=.4)
        for zz in (1.05, 1.5, 1.95, 2.4):
            box(1.0, w-.4, 1.2, 1.55, zz, zz+.03, 'plain', paint('c9c5b2'), step=.6)
            m = 34
            h = r.uniform(.06, .22, m)
            boxes(np.stack([np.linspace(1.1, w-.5, m), np.full(m, 1.35), zz+.03+h/2], 1), np.stack([r.uniform(.03, .06, m), r.uniform(.03, .06, m), h/2], 1), 'plain', np.abs(vary((.55, .50, .40), .5, m)), bevel=.01)
        # The room is closed on every side, and so is the dark space above the window.
        room = paint('8d7a4c', 'plaster')
        quad((0, 1.6, zg), (0, 0, zg), (0, 0, 3.0), (0, 1.6, 3.0), 'plaster', room, step=.5)
        quad((w, 0, zg), (w, 1.6, zg), (w, 1.6, 3.0), (w, 0, 3.0), 'plaster', room, step=.5)
        quad((0, 1.6, 3.02), (w, 1.6, 3.02), (w, 0, 3.02), (0, 0, 3.02), 'plaster', room*.8, step=.5)
        quad((-.6, .04, 2.98), (w+.6, .04, 2.98), (w+.6, .04, 5.1), (-.6, .04, 5.1), 'plain', paint('34332d'), step=.4)
        for x in np.linspace(.5, w-.5, 5):
            lights.append(dict(p=(x, .75, 2.9), w=14., c=(1, .76, .42), r=.08, down=True, frame=list(state['frames'])))
    # Shadowed return wall up to the fascia, and the pale ashlar end with its wreath sign.
    I0 = np.array([-18.0, -3.40])
    slabs(np.r_[I0, .2], np.r_[J, .4], np.r_[J, 4.4], np.r_[I0, 4.6], (.40, .52, .70), (.7, 1.0, 1.4), 'slate', MID*.95, seed=20, split='columns', jitter=.05, gap=.003)
    slabs(np.r_[J, .6], np.r_[R, .6], np.r_[R, 5.55], np.r_[J, 5.27], (.16, .28, .40), (.35, .7, 1.1, 1.5), 'granite', PALE*.88, seed=21, split='columns', jitter=.05, gap=.010)
    back = R+np.array([-.65, -.76])*3
    slabs(np.r_[R, .6], np.r_[back, .6], np.r_[back, 5.6], np.r_[R, 5.55], (.4, .6), (.6, .9), 'slate', MID, seed=22, split='columns')
    for k in range(30):
        # Louvred stair wall in the gap beside the wing.
        a = np.array([-18.6, -.62])
        box(a[0]-.5, a[0]+.02, a[1]-.35, a[1]+.02, 1.0+k*.14, 1.09+k*.14, 'plain', paint('b9bcbb'), bevel=.003, step=0)
    with at(**facing(J, R)):
        w = float(np.linalg.norm(R-J))
        for k in (1., .80):
            wreath(w*.40, -.035, 2.86, .165*k, .115*k, 40)
            wreath(w*.40, -.035, 2.52, .185*k, .105*k, 40)
        box(w*.40-.15, w*.40+.15, -.05, -.01, 2.66, 2.72, 'plain', paint('17181a'), bevel=.004, step=0)


def kitchen(x0, x1):
    """Behind the wide window: counter, steel hood and the baker's shelves."""
    y1 = 3.4
    wall = paint('b7b3a4', 'plaster')
    quad((x0, y1, .8), (x1, y1, .8), (x1, y1, 4.7), (x0, y1, 4.7), 'plaster', wall, step=.5)
    quad((x0, .1, .8), (x0, y1, .8), (x0, y1, 4.7), (x0, .1, 4.7), 'plaster', wall*.9, step=.5)
    quad((x1, y1, .8), (x1, .1, .8), (x1, .1, 4.7), (x1, y1, 4.7), 'plaster', wall*.9, step=.5)
    quad((x0, y1, 4.7), (x1, y1, 4.7), (x1, .1, 4.7), (x0, .1, 4.7), 'plaster', wall*.7, step=.5)
    box(x0, x1, 1.1, 1.7, .8, 2.35, 'plain', paint('3a3d3f'), step=.4, aux=-.2)
    box(x0, x1, 1.0, 1.75, 2.35, 2.40, 'plain', paint('c8c9c5'), step=.4, aux=-.3)
    r = np.random.default_rng(6)
    m = 16
    h = r.uniform(.08, .38, m)
    boxes(np.stack([r.uniform(x0+.3, x1-.3, m), r.uniform(1.15, 1.6, m), 2.40+h/2], 1), np.stack([r.uniform(.04, .16, m), r.uniform(.04, .12, m), h/2], 1), 'plain', np.abs(vary((.45, .42, .36), .6, m)), bevel=.012)
    for zz in (2.7, 3.2, 3.7):
        box(x0+.2, x1-.2, y1-.35, y1-.02, zz, zz+.03, 'plain', paint('8b7a5c'), step=.6)
    for x in np.linspace(x0+.5, x1-.4, 4):
        box(x-.35, x+.35, 1.3, 1.36, 4.45, 4.49, 'plain', (1.5, 1.4, 1.15), step=0, aux=2+7)
        lights.append(dict(p=(x, 1.3, 4.30), w=15., c=(1, .88, .66), r=.10, down=True, frame=list(state['frames'])))


def wreath(x, y, z, rx, rz, n=34):
    """A ring of straw stars threaded with tiny lamps."""
    t = np.linspace(0, 2*np.pi, n, endpoint=False)
    q = np.stack([x+rx*np.cos(t), np.full(n, y), z+rz*np.sin(t)], 1)+rng.normal(0, .008, (n, 3))
    boxes(q, (.018, .010, .018), 'plain', paint('8c7434'), bevel=.006, aux=.4)
    studs(q+[0, -.015, 0], (0, -1, 0), .0085, col=(1.9, 1.30, .50), sides=6, aux=2+14)
    lights.append(dict(p=(x, y-.12, z), w=1.0, c=(1, .72, .30), r=.10, frame=list(state['frames'])))


def cone(x, y, z, h):
    """A plain folding caution stand."""
    c = paint('e0b321')
    for s in (-1, 1):
        n = np.array([0, s*.985, .17])
        for o, tint, lift in (([(-.14, 0), (.14, 0), (.055, h), (-.055, h)], c, 0), ([(-.06, .16), (.06, .16), (.045, .30), (-.045, .30)], paint('8c6a12'), .003)):
            with at(x, y, z, .35):
                p = np.array([(a, s*(.10-b*.17+lift), b) for a, b in o])
                emit(p, np.broadcast_to(n, (4, 3)), np.zeros(2), 'plain', tint, [[0, 1, 2], [0, 2, 3]], both=True)


def gate_wall():
    """Low concrete wall with the steel gate, planter and lamp."""
    a, b = np.array([-11.40, -8.38]), np.array([-10.42, -10.05])
    z0 = float(yard(*a))-.1
    with at(**facing(b, a)):
        w = float(np.linalg.norm(b-a))
        m = w*.44
        slabs((m, 0, z0), (w, 0, z0), (w, 0, 3.17), (m, 0, 3.17), 2, 5, 'concrete', paint('a9a8a2', 'concrete'), seed=3, jitter=.04, gap=.003)
        box(m, w, .006, .22, z0, 3.17, 'concrete', paint('a19f99', 'concrete'), step=.25, bevel=.006, skip='-y')
        box(-.05, m, .02, .10, z0, 2.62, 'plain', paint('2b2f34'), step=.4, bevel=.006, aux=-.1)
        for x in np.linspace(0, m-.02, 9):
            box(x, x+.012, .008, .022, z0+.05, 2.58, 'plain', paint('363b41'), step=.5, bevel=.002)
        signs.append(('gate-text', (m*.52, .004, 1.72), (.44, .34)))
        box(-.35, m+.10, -.30, .30, 2.62, 2.68, 'zinc', ZINC*.8, step=.3)
        box(-.25, m+.02, .0, .55, 2.72, 3.35, 'zinc', ZINC*.75, step=.3)
        box(m+.18, m+.58, -.02, .0, 1.66, 1.98, 'plain', paint('17191b'), step=0, bevel=.004, aux=-.4)
        box(m+.50, m+.60, -.024, .0, 1.25, 1.60, 'plain', paint('17191b'), step=0, bevel=.004)
        box(m+.76, m+.86, -.014, .0, .62, .70, 'plain', paint('5a5d5e'), step=0, bevel=.004)
        # Bronze-lit lamp under the coping.
        box(m+.30, w-.06, -.10, -.0, 2.86, 2.93, 'plain', (1.9, 1.05, .34), step=.2, aux=2+14, bevel=.006)
        box(m+.28, w-.04, -.12, .0, 2.93, 2.96, 'plain', paint('3a3d40'), step=0)
        lights.append(dict(p=((m+.3+w)/2, -.22, 2.86), w=30., c=(1, .58, .22), r=.10, frame=list(state['frames'])))
        quad((w, 0, z0), (w, .22, z0), (w, .22, 3.17), (w, 0, 3.17), 'concrete', paint('b3b1ab', 'concrete'), step=.3)
    # Clipped pine above the planter.
    from tree import spray
    r = np.random.default_rng(77)
    tube(curve([(-11.2, -10.5, 3.0), (-11.15, -10.45, 3.7), (-10.95, -10.3, 4.3)], .15), .05, 'bark', paint('6b5546', 'bark'), 6)
    for k in range(16):
        d = r.normal(size=3)*[.45, .45, .16]
        spray(np.array([-11.0, -10.4, 4.15])+d, .26, 42, .18, r, up=.6, tint=(.72, .85, .70))


def drive():
    """Reclaimed grey brick paving and the kerb along the lane."""
    edge = [(-10.88, -8.35), (-11.03, -1.12), (-12.1, -.48), (-12.31, -.28), (-13.0, -.10), (-14.6, .02), (-17.4, -.60), (-18.0, -3.4), (-18.25, -8.45), (-12.75, -9.16), (-11.45, -8.45)]

    def shade(p):
        q = np.c_[p[:, :2], np.zeros(len(p))]
        v = 1+.16*fbm(q, .9, 4, 6)+.10*fbm(q, 5, 2, 8)
        return paint('8c8d8c', 'paver')*v[:, None]
    polygon(edge, 'paver', shade, step=.18, height=lambda x, y: yard(x, y), uv_angle=.75)
    # Steel covers among the bricks.
    for x, y, w, d in ((-12.7, -6.3, .6, .42), (-13.4, -5.6, .62, .40), (-13.3, -6.7, .5, .4)):
        z = float(yard(x, y))
        with at(x, y, z, .6):
            box(-w/2, w/2, -d/2, d/2, -.02, .012, 'plain', paint('6b5544'), bevel=.004, step=.2)
    path = np.array([(-10.80, -8.35), (-10.95, -1.10), (-12.06, -.40), (-12.34, -.20)])
    for a, b in zip(path, path[1:]):
        n = max(1, int(np.linalg.norm(b-a)/.95))
        t = np.linspace(0, 1, n+1)
        q = a+(b-a)*t[:, None]
        z = ground(q[:, 0], q[:, 1])+.01
        beam(np.c_[q[:-1], z[:-1]], np.c_[q[1:], z[1:]]-np.r_[(b-a)/np.linalg.norm(b-a)*.008, 0], .13, .09, 'granite', PALE*1.02, bevel=.012)


WALL = np.array([(-12.80, .36), (-14.03, 2.51), (-17.38, 2.81)])


def garden_wall():
    """Blue-grey stone wall under the juniper with a winter net of creeper."""
    top = 1.57
    blue = paint('6c7274', 'slate')
    for k, (a, b) in enumerate(zip(WALL, WALL[1:])):
        za, zb = float(ground(*a))-.06, float(ground(*b))-.06
        slabs(np.r_[a, za], np.r_[b, zb], np.r_[b, top-.045], np.r_[a, top-.045], (.55, .72, .9, 1.15), (.34, .42, .55), 'slate', blue, seed=30+k, split='columns', jitter=.055, gap=.003, lift=.003)
        with at(**facing(a, b)):
            w = float(np.linalg.norm(b-a))
            box(-.02, w+.02, -.022, .24, top-.045, top, 'slate', blue*.92, step=.14, bevel=.006)
            box(0, w, .02, .22, min(za, zb), top-.045, 'slate', blue*.7, step=.4, bevel=.004, skip='-y')
            creeper(w, float(ground(*a)), float(ground(*b)), top, 50+k)
            r = np.random.default_rng(60+k)
            m = int(w*55)
            pts = np.stack([r.uniform(0, w, m), r.uniform(.0, .22, m)], 1)
            litter(pts, top+.004, r)
            if k == 0:
                # Vent and a small no-smoking plate near the corner.
                box(w-.74, w-.60, -.016, .0, 1.20, 1.44, 'plain', (.03, .03, .03), step=0, bevel=.002)
                box(w-.52, w-.10, -.020, -.006, 1.27, 1.42, 'plain', paint('4a7f8a'), step=0, bevel=.003)
                signs.append(('smoke', (w-.31, -.023, 1.345), (.41, .14)))
    # Planting bed behind it.
    bed = [tuple(WALL[0]+(-.15, .05)), tuple(WALL[1]+(-.05, -.2)), tuple(WALL[2]+(0, -.2)), (-18.4, 1.6), (-17.9, .1), (-14.6, .05), (-13.1, -.08)]
    polygon(bed, 'soil', lambda p: (1+.25*fbm(np.c_[p[:, :2], np.zeros(len(p))], 2.5, 4, 5))[:, None]*np.array([1.2, 1.1, 1.0]), z=1.47, step=.18)
    # The other sides of the bed, seen from the passage and the drive.
    rim = np.array([WALL[2], (-18.4, 1.6), (-17.9, .1), (-14.6, .05), (-13.0, -.08), (-12.84, .30)])
    for k, (p, q) in enumerate(zip(rim, rim[1:])):
        zp, zq = float(ground(*p))-.10, float(ground(*q))-.10
        m = max(1, round(float(np.linalg.norm(q-p))/.8))
        slabs(np.r_[p, zp], np.r_[q, zq], np.r_[q, top-.045], np.r_[p, top-.045], m, 4, 'slate', blue*.95, seed=60+k, jitter=.055, gap=.003, lift=.003)
        with at(**facing(p, q)):
            box(-.02, float(np.linalg.norm(q-p))+.02, -.022, .20, top-.045, top, 'slate', blue*.92, step=.16, bevel=.006)
    # Mesh gate and its posts.
    a, b = np.array([-12.19, -.24]), np.array([-12.80, .34])
    z = float(ground(*a))
    with at(**facing(b, a)):
        w = float(np.linalg.norm(b-a))
        c = paint('16181a')
        box(w-.04, w+.06, -.05, .05, z-.05, 1.62, 'plain', c, step=.3, bevel=.006, aux=-.1)
        for zz in (z+.12, 1.50):
            box(0, w, -.02, .02, zz, zz+.04, 'plain', c, step=.3, bevel=.003)
        box(-.0, .035, -.02, .02, z, 1.54, 'plain', c, step=.3, bevel=.003)
        chain(0.03, w-.04, z+.16, 1.50, 0)
    bush(-11.80, -.72, float(ground(-11.8, -.72)))
    # Bare soil and a drift of needles round the bush and behind the mesh.
    r = np.random.default_rng(71)
    soil = [(-11.06, -.98), (-11.98, -.44), (-12.32, -.18), (-12.78, .30), (-13.10, -.02), (-14.5, .02), (-14.3, -.55), (-13.1, -.98), (-12.1, -1.32), (-11.3, -1.45)]
    lift = lambda x, y: yard(x, y)+.022+.022*fbm(np.stack([x, y, np.zeros_like(x)], -1), 3.1, 3, 8)
    polygon(soil, 'soil', lambda p: (1.25+.35*fbm(np.c_[p[:, :2], np.zeros(len(p))], 4., 3, 5))[:, None]*np.array([1.25, 1.05, .90]), step=.10, height=lift)
    q = np.stack([r.uniform(-14.5, -11.0, 2600), r.uniform(-1.5, .35, 2600)], 1)
    q = q[inside(q, np.array(soil))]
    litter(q, lift(q[:, 0], q[:, 1])[:, None]+.006, r, '8a5c36')
    # Needles and leaves swept against the foot of the wall.
    for a, b, m in ((WALL[0], WALL[1], 420), (WALL[1], WALL[2], 620), (WALL[2], np.array([-18.7, 2.62]), 160)):
        e = (b-a)/np.linalg.norm(b-a)
        t, o = r.uniform(0, 1, m), np.abs(r.normal(0, .11, m))+.015
        q = a+(b-a)*t[:, None]+np.array([-e[1], e[0]])*o[:, None]*(-1 if np.array([-e[1], e[0]])@(np.array([-12., 4.])-a) < 0 else 1)
        litter(q, ground(q[:, 0], q[:, 1])[:, None]+.006, r, '7d4f2c')


def chain(x0, x1, z0, z1, y, pitch=.052):
    """Chain link as two families of thin diagonal wires."""
    w, h = x1-x0, z1-z0
    a, b = [], []
    for k in np.arange(-h, w, pitch):
        s0, s1 = max(0, -k), min(h, w-k)
        if s1 > s0:
            a.append((x0+k+s0, y, z0+s0)), b.append((x0+k+s1, y, z0+s1))
            a.append((x1-k-s0, y+.004, z0+s0)), b.append((x1-k-s1, y+.004, z0+s1))
    rods(np.array(a), np.array(b), .0019, .0019, 'plain', paint('3b4040'), 4)


def creeper(w, za, zb, top, seed):
    """Leafless vines: stems climb, wander and fork."""
    r = np.random.default_rng(seed)
    bark, red = paint('5a4a3d', 'bark'), paint('7d5236')
    tips = []

    def grow(x, z, angle, length, radius, depth):
        n = max(3, int(length/.06))
        pts = [(x, z)]
        for i in range(n):
            angle += r.normal(0, .30)+(np.pi/2-angle)*.015
            x, z = x+np.cos(angle)*length/n, z+np.sin(angle)*length/n
            if not (0 < x < w) or z > top-.01:
                break
            pts.append((x, z))
            if depth and r.uniform() < .22:
                grow(x, z, angle+r.choice([-1, 1])*r.uniform(.4, 1.1), length*r.uniform(.3, .7), radius*.62, depth-1)
        if len(pts) > 2:
            p = np.array(pts)
            q = np.c_[p[:, 0], np.full(len(p), -.012-radius), p[:, 1]]
            tube(q, np.linspace(radius, radius*.45, len(q)), 'bark', bark*r.normal(1, .15), 4)
            tips.append(q[-1])

    for x in np.sort(r.uniform(.05, w-.05, int(w*7.5))):
        z = za+(zb-za)*x/w
        grow(x, z+.0, np.pi/2+r.normal(0, .45), r.uniform(.6, 1.7), r.uniform(.0018, .0046), 2)
    tips = np.array(tips)
    m = len(tips)
    s = r.uniform(.004, .011, m)
    q = np.array([(-1, 0, 0), (0, -.3, -.8), (1, 0, 0), (0, 0, .9)])
    p = tips[:, None]+q[None]*s[:, None, None]
    emit(p, np.broadcast_to([0, -1., .2], p.shape), np.zeros(2), 'plain', np.repeat(vary(red, .3, m), 4, 0), (np.array([[0, 1, 2], [0, 2, 3]])[None]+np.arange(m)[:, None, None]*4).reshape(-1, 3), .4, both=True)


def litter(p, z, r, col='7a5230'):
    """Fallen leaves and needles on a flat ledge."""
    k = len(p)
    a, s = r.uniform(0, 6.28, k), r.uniform(.008, .022, k)
    q = np.array([(-1, 0, .1), (0, -.4, 0), (1, 0, .4), (0, .4, 0)])
    c, n = np.cos(a), np.sin(a)
    v = np.stack([q[None, :, 0]*c[:, None]-q[None, :, 1]*n[:, None], q[None, :, 0]*n[:, None]+q[None, :, 1]*c[:, None], np.broadcast_to(q[None, :, 2], (k, 4))], -1)*s[:, None, None]
    v[..., :2] += p[:, None]
    v[..., 2] += z
    emit(v, np.broadcast_to([0, 0, 1.], v.shape), np.zeros(2), 'plain', np.repeat(vary(paint(col), .35, k), 4, 0), (np.array([[0, 1, 2], [0, 2, 3]])[None]+np.arange(k)[:, None, None]*4).reshape(-1, 3), .4, both=True)


bushes = []


def bush(x, y, z):
    """Stems of the young juniper by the gate; tree.py hangs its foliage."""
    bark = paint('5b4a3c', 'bark')
    tube([(x, y, z-.02), (x+.02, y, z+.16), (x+.01, y+.02, z+.34)], [.035, .026, .018], 'bark', bark, 8)
    for a in np.linspace(0, 6.28, 7)[:-1]:
        tube([(x+.01, y+.01, z+.24), (x+.16*np.cos(a), y+.16*np.sin(a), z+.45), (x+.26*np.cos(a), y+.26*np.sin(a), z+.70)], [.012, .008, .004], 'bark', bark, 5)
    bushes.append((x, y, z+.58, .42, .46))


def restaurant():
    """Two-storey wing at the bend: display window, balustrade with a light line, dark folded roof."""
    X = -19.2
    stone, light = paint('8f9192', 'granite'), paint('a79c8c', 'granite')
    with at(**facing((X, -.86), (X, 2.55))):
        # Local x runs north along the façade; east (the camera) is on the right-hand side.
        n = lambda y: y+.86
        slabs((0, 0, .8), (n(1.50), 0, .8), (n(1.50), 0, 3.50), (0, 0, 3.50), 3, 6, 'granite', stone, seed=40, jitter=.06)
        signs.append(('posters', (n(.36), -.012, 2.42), (1.62, 1.72)))
        # Display window: cream room behind frameless glass.
        x0, x1, z0, z1 = n(1.50), n(2.36), 1.0, 3.56
        cream = paint('d6c39c', 'plaster')
        quad((x0, .95, z0), (x1+.1, .95, z0), (x1+.1, .95, z1), (x0, .95, z1), 'plaster', cream, step=.2)
        quad((x0, 0, z0), (x0, .95, z0), (x0, .95, z1), (x0, 0, z1), 'plaster', cream, step=.2)
        quad((x1+.1, .95, z0), (x1+.02, 0, z0), (x1+.02, 0, z1), (x1+.1, .95, z1), 'plaster', cream, step=.2)
        # Stone return towards the passage, down to the ground.
        slabs((x1+.12, .0, -.2), (x1+.2, 1.0, -.2), (x1+.2, 1.0, 3.5), (x1+.12, .0, 3.5), 2, 6, 'granite', stone*.8, seed=41, jitter=.06)
        slabs((x0, 0, -.2), (x1+.12, 0, -.2), (x1+.12, 0, z0), (x0, 0, z0), 1, 2, 'granite', stone*.9, seed=47, jitter=.05)
        slabs((0, 0, -.2), (x0, 0, -.2), (x0, 0, .8), (0, 0, .8), 3, 2, 'granite', stone*.95, seed=48, jitter=.05)
        quad((x0, 0, z0), (x1, 0, z0), (x1, .95, z0), (x0, .95, z0), 'plaster', cream*.95, step=.2)
        quad((x0, .95, z1), (x1, .95, z1), (x1, 0, z1), (x0, 0, z1), 'plaster', cream*.95, step=.2)
        pane((x0, .02, z0), (x1, .02, z0), (x1, .02, z1), (x0, .02, z1), 'clear')
        # A brass stand with hangers, and a glass box.
        g = paint('8d7a45')
        rods([(x0+.24, .45, z0), (x0+.66, .45, z0), (x0+.24, .45, z0+1.02)], [(x0+.24, .45, z0+1.02), (x0+.66, .45, z0+1.02), (x0+.66, .45, z0+1.02)], .008, .008, 'plain', g, 6, aux=-.3)
        for i, x in enumerate((.36, .44, .52)):
            for s in (-1, 1):
                rods([(x0+x, .45, z0+1.0)], [(x0+x+s*.03, .45+s*.19, z0+.90)], .006, .006, 'plain', paint('b9853f'), 5)
        box(x0+.08, x0+.36, .10, .34, z0, z0+.42, 'plain', paint('cfcdb8'), step=0, bevel=.004)
        for zz in (2.95, 2.55, 1.9):
            studs([(x0+.52, .93, zz)], (0, -1, 0), .022, col=(1.9, 1.7, 1.2), sides=8, aux=2+18)
        for x, zz, y in ((x0+.3, 3.45, .5), (x0+.65, 3.45, .5)):
            lights.append(dict(p=(x, y, zz), w=8., c=(1, .72, .36), r=.07, down=True, frame=list(state['frames'])))
        # Splayed black post and the timber screen beside it.
        beam([(x1+.05, .05, z0-.2)], [(x1+.03, -.01, 3.55)], .11, .16, 'wood', paint('2b2724', 'wood'))
        slabs((x1+.10, .3, 2.86), (n(2.75), .3, 2.86), (n(2.75), .3, 4.0), (x1+.10, .3, 4.0), 1, 2, 'granite', light, seed=42)
        # Deck edge.
        ex = n(2.70)
        slabs((-.1, -.42, 3.50), (ex, -.42, 3.50), (ex, -.42, 4.05), (-.1, -.42, 4.05), 6, 1, 'granite', light, seed=43, jitter=.05, running=0)
        slabs((ex, -.42, 3.50), (ex, 2.4, 3.50), (ex, 2.4, 4.05), (ex, -.42, 4.05), 5, 1, 'granite', light*.9, seed=44, jitter=.05, running=0)
        quad((-.1, 2.4, 3.50), (ex, 2.4, 3.50), (ex, -.42, 3.50), (-.1, -.42, 3.50), 'plaster', paint('b9b3a4', 'plaster'), step=.35)
        quad((-.1, -.42, 4.05), (ex, -.42, 4.05), (ex, 4.4, 4.05), (-.1, 4.4, 4.05), 'plank', paint('5d5248', 'plank'), step=.5)
        for x in (.55, 1.55):
            lathe([(.0, -.005), (.05, -.005), (.055, 0)], 'plain', (1.9, 1.5, .8), 12, (x, -.20, 3.498), aux=2+16)
            lights.append(dict(p=(x, -.22, 3.42), w=10., c=(1, .66, .28), r=.05, down=True, frame=list(state['frames'])))
        # Glass balustrade that leans outward, topped by a line of light.
        zr = 5.0
        o = -.55
        pane((-.1, -.40, 4.08), (ex, -.40, 4.08), (ex+.20, o, zr), (-.1, o, zr), 'clear')
        pane((ex, -.40, 4.08), (ex, 2.3, 4.08), (ex+.20, 2.3, zr), (ex+.20, o, zr), 'clear')
        beam([(-.1, o, zr+.01)], [(ex+.20, o, zr+.01)], .05, .035, 'plain', (1.5, 1.55, 1.8), aux=2+10)
        beam([(ex+.20, o, zr+.01)], [(ex+.20, 2.3, zr+.01)], .05, .035, 'plain', paint('b7b9bb'), aux=-.3)
        for x in np.linspace(.3, n(2.4), 4):
            lights.append(dict(p=(x, o-.02, zr+.05), w=4.5, c=(.80, .84, 1.), r=.12, frame=list(state['frames'])))
        steel = paint('a5a8aa')
        for x in (.0, .85, 1.7, 2.55, ex):
            k = .20 if x == ex else 0
            beam([(x, -.41, 3.85)], [(x+k, o, zr)], .012, .045, 'plain', steel, aux=-.35)
        rods([(-.1, -.49, 4.62)], [(ex+.13, -.49, 4.62)], .012, .012, 'plain', steel, 8, aux=-.35)
        rods([(ex, -.38, 4.62)], [(ex+.1, 2.3, 4.62)], .012, .012, 'plain', steel, 8, aux=-.35)
        # Upper room: dark mullions, warm lamps, chairs.
        dark = paint('1b1a1b')
        a, b = -.2, n(2.18)
        for x in np.linspace(a, b, 5):
            box(x-.045, x+.045, .52, .64, 4.05, 6.02, 'plain', dark, step=.5, bevel=.005)
        for zz in (4.08, 5.42):
            box(a, b, .54, .62, zz, zz+.05, 'plain', dark, step=.6, bevel=.004)
        pane((a, .60, 4.10), (b, .60, 4.10), (b, .60, 6.0), (a, .60, 6.0), 'cafe')
        pane((b, .60, 4.10), (b, 4.2, 4.10), (b, 4.2, 6.0), (b, .60, 6.0), 'cafe')
        box(b-.045, b+.045, 2.2, 2.32, 4.05, 6.02, 'plain', dark, step=.5)
        quad((a, 4.2, 4.05), (b, 4.2, 4.05), (b, 4.2, 6.0), (a, 4.2, 6.0), 'plaster', paint('54483c', 'plaster'), step=.5)
        quad((a, .6, 4.05), (a, 4.2, 4.05), (a, 4.2, 6.0), (a, .6, 6.0), 'plaster', paint('54483c', 'plaster'), step=.5)
        quad((a, 4.2, 6.0), (b, 4.2, 6.0), (b, .6, 6.0), (a, .6, 6.0), 'plank', paint('38291f', 'plank'), step=.5)
        for i, (x, y) in enumerate(((.4, 1.3), (1.4, 1.5), (2.3, 1.2), (.9, 2.6))):
            box(x-.28, x+.28, y-.28, y+.28, 4.74, 4.78, 'plank', paint('6b4a30', 'plank'), step=0)
            rods([(x, y, 4.05)], [(x, y, 4.74)], .02, .02, 'plain', dark, 6)
            box(x-.52, x-.48, y-.18, y+.18, 4.5, 4.95, 'plank', paint('503523', 'plank'), step=0)
            lathe([(.02, .12), (.09, 0), (.085, 0), (.0, .05)], 'plain', (1.8, 1.25, .6), 12, (x, y, 5.45), aux=2+9)
            rods([(x, y, 5.55)], [(x, y, 6.0)], .005, .005, 'plain', dark, 4)
            lights.append(dict(p=(x, y, 5.38), w=3.5, c=(1, .70, .36), r=.05, frame=list(state['frames'])))
        # Folded roof with a deep plank soffit.
        z0, tip = 6.0, n(3.2)
        e0, e1 = -1.1, tip-.18
        fascia = paint('57504e', 'zinc')
        box(e0, e1, -.70, -.62, 5.82, 6.07, 'zinc', fascia, step=.4, bevel=.01)
        box(e0, e1, -.78, -.62, 6.05, 6.09, 'zinc', fascia*1.2, step=.4, bevel=.006)
        roof = paint('30333b', 'zinc')
        # The sheet-metal roof climbs steeply from the awning to a peak over the south end.
        P0, P1, Q0, Q1 = (e0, -.66, 6.09), (tip, -.72, 6.0), (e0, 1.5, 9.5), (e0+.45, 1.5, 9.4)
        slabs(P0, P1, Q1, Q0, 4, 4, 'zinc', roof, seed=45, jitter=.05, gap=.006)
        slabs(P1, (tip, 5.2, 6.0), (e0+.45, 4.4, 9.4), Q1, 5, 4, 'zinc', roof*.92, seed=46, jitter=.05, gap=.006)
        under = paint('2d2a2b', 'zinc')
        quad((e0, 5.2, 5.80), (tip, 5.2, 5.80), (tip, -.70, 5.84), (e0, -.70, 5.84), 'zinc', under, step=.35, turn=False)
        panel((tip, -.72, 6.0), (tip, 5.2, 6.0), (b, 5.2, 5.0), (b, .7, 5.05), 'zinc', under*1.1, step=.3)
        panel((e0, 5.2, 5.80), (e0, -.66, 5.82), P0, (e0, 5.2, 6.0), 'zinc', roof, step=.5)
        panel((e0, 5.2, 6.0), P0, Q0, (e0, 4.4, 9.5), 'zinc', roof, step=.6)
        panel((tip, 5.2, 6.0), (e0, 5.2, 6.0), (e0, 4.4, 9.5), (e0+.45, 4.4, 9.4), 'zinc', roof, step=.8)
        with at(n(.57), -.46, 3.76, axes=np.eye(3)*1.4):
            santa(0, 0, 0)
    # Lane side of the wing: timber annex with fairy lights.
    lane_side()
    # Slab path, hose, mesh fence.
    r = np.random.default_rng(14)
    xs = np.linspace(-24.6, -17.5, 9)
    lo, hi = np.interp(xs, [-24.6, -19, -17.5], [1.6, 2.15, 2.52]), np.interp(xs, [-24.6, -17.5], [2.42, 2.80])
    for i in range(8):
        q = [(xs[i]+.008, lo[i]), (xs[i+1]-.008, lo[i+1]), (xs[i+1]-.008, hi[i+1]), (xs[i]+.008, hi[i])]
        c = paint('a9a9a4', 'concrete')*r.normal(1, .05)
        polygon(q, 'concrete', c, z=.03, step=.2, height=ground)
        a, b = np.array(q[2]), np.array(q[3])
        za, zb = float(ground(*a)), float(ground(*b))
        quad(np.r_[a, za-.05], np.r_[b, zb-.05], np.r_[b, zb+.03], np.r_[a, za+.03], 'concrete', c*.85, step=.3)
    q = curve([(-24.6, 2.5, 0), (-22.6, 2.62, 0), (-20.8, 2.86, 0), (-19.4, 2.78, 0), (-18.2, 2.95, 0), (-17.42, 2.86, 0), (-17.0, 2.90, 0)], .08)
    q[:, 2] = ground(q[:, 0], q[:, 1])+.045
    tube(q, .016, 'plain', paint('d6d7d4'), 8)
    a, b = np.array([-18.92, 2.50]), np.array([-18.50, 3.0])
    z = float(ground(*a))
    with at(**facing(a, b)):
        w = float(np.linalg.norm(b-a))
        c = paint('1b1c1d')
        for x in (0, w):
            rods([(x, 0, z)], [(x, 0, z+.98)], .02, .02, 'plain', c, 10, 'b')
        for zz in (z+.06, z+.94):
            rods([(0, 0, zz)], [(w, 0, zz)], .012, .012, 'plain', c, 8)
        chain(0, w, z+.06, z+.94, 0, .045)
        box(.10, .30, -.012, -.008, z+.72, z+.86, 'plain', paint('dcdad2'), step=0, bevel=.001)


def lane_side():
    """Rough timber porch between the wing and the old house."""
    wood, old, iron = paint('6e4a2b', 'wood'), paint('3a2a20', 'wood'), paint('1c1b1b')
    a, b = np.array([-19.3, 2.36]), np.array([-24.4, 1.70])
    w = float(np.linalg.norm(b-a))
    foot = lambda v: float(ground(*(a+(b-a)*v/w)))
    r = np.random.default_rng(18)
    with at(**facing(a, b)):
        posts = (.24, 1.10, 2.36, 3.16, 4.16, w-.07)
        bays = ((wood, 1), (wood*.78, 2), (old*1.5, 0), (old*1.25, 0), (wood*.62, 0))
        for (p, q), (tint, leaves) in zip(zip(posts, posts[1:]), bays):
            x0, x1 = p+.07, q-.07
            z = min(foot(x0), foot(x1))
            # Upright boards, some proud of their neighbours, over a stone sill.
            m = max(3, round((x1-x0)/.135))
            e = np.linspace(x0, x1, m+1)
            for u, v in zip(e, e[1:]):
                y = .035+r.uniform(0, .008)
                box(u+.002, v-.002, y, y+.04, z+.10, 2.62, 'plank', tint*r.normal(1, .11), step=.3, bevel=.004, grain=2, aux=.36)
            box(x0, x1, -.05, .14, z-.12, z+.12, 'granite', PALE*.72, step=.3, bevel=.012)
            # A rail, then short boards up to the beam.
            box(x0, x1, -.005, .11, 2.60, 2.70, 'wood', old, step=.3, bevel=.006)
            m = max(2, round((x1-x0)/.24))
            e = np.linspace(x0, x1, m+1)
            for u, v in zip(e, e[1:]):
                box(u+.002, v-.002, .05, .08, 2.70, 3.13, 'plank', old*r.normal(1.3, .12), step=.3, bevel=.003, grain=2)
            for k in range(leaves):
                g0, g1 = x0+(x1-x0)*k/leaves, x0+(x1-x0)*(k+1)/leaves
                for zz in (z+.42, 2.22):
                    box(g0+.02, g1-.02, .008, .036, zz, zz+.11, 'plank', tint*.86, step=.3, bevel=.005)
                    studs([(x, .006, zz+.055) for x in np.linspace(g0+.08, g1-.08, 5)], (0, -1, 0), .011, col=iron, sides=8)
                x = g1-.10 if k == 0 else g0+.10
                box(x-.022, x+.022, .0, .036, 1.12, 1.34, 'plain', iron, step=0, bevel=.003)
                rods([(x, -.03, 1.16)], [(x, -.03, 1.30)], .007, .007, 'plain', iron, 8, aux=-.2)
        for x in posts:
            box(x-.07, x+.07, -.05, .14, foot(x)-.1, 3.14, 'wood', old, step=.35, bevel=.01, grain=2)
        box(-.12, .18, .03, .09, foot(0)-.1, 3.14, 'plank', old*1.2, step=.3, bevel=.004, grain=2)
        box(0, w, -.07, .16, 3.12, 3.32, 'wood', old, step=.35, bevel=.01)
        # The end wall, and the roof that runs back from the lane.
        quad((w, -.02, -.3), (w, 2.6, -.3), (w, 2.6, 3.2), (w, -.02, 3.2), 'plank', old*1.3, step=.35)
        quad((0, .5, 3.60), (w, .5, 3.60), (w, 2.7, 3.95), (0, 2.7, 3.95), 'zinc', paint('4a4643', 'zinc'), step=.5)
        # Lean-to eaves with a ragged edge on thin rafters.
        for x in np.linspace(.12, w-.12, 13):
            beam([(x, -.52, 3.10)], [(x, .45, 3.50)], .045, .07, 'wood', old*r.normal(1.2, .1))
        for i in range(24):
            x, v = i*w/24, (i+1)*w/24
            d = r.normal(0, .012)
            quad((x, -.62+d, 3.18), (v-.006, -.62+d, 3.18), (v-.006, .5, 3.62), (x, .5, 3.62), 'zinc', paint('4a4643', 'zinc')*r.normal(1, .1), step=.4)
            quad((x, .5, 3.575), (v, .5, 3.575), (v, -.60+d, 3.145), (x, -.60+d, 3.145), 'plank', wood*.7, step=.3)
        box(0, w, -.625, -.605, 3.12, 3.19, 'plank', old*1.2, step=.3, bevel=.004)
        # Strings of tiny lamps.
        m = 230
        p = np.stack([r.uniform(.12, 2.5, m), r.uniform(-.06, -.01, m), r.uniform(1.0, 3.05, m)], 1)
        studs(p, (0, -1, 0), .006, col=(1.9, 1.4, .6), sides=5, aux=2+15)
        for x, zz in ((.66, 1.6), (.66, 2.4), (1.75, 2.0)):
            lights.append(dict(p=(x, -.30, zz), w=5., c=(1, .70, .30), r=.18, frame=list(state['frames'])))
        lathe([(.0, -.05), (.04, -.03), (.045, .02), (.0, .05)], 'plain', (1.9, 1.5, .8), 10, (.35, -.30, 3.0), aux=2+18)
        lights.append(dict(p=(.35, -.34, 2.92), w=16., c=(1, .74, .36), r=.05, frame=list(state['frames'])))


def santa(x, y, z):
    """An inflatable climber hung from the balustrade."""
    red, white, green, black = paint('d02a22'), paint('ece8e2'), paint('2f9a4b'), paint('17181a')

    def blob(c, size, tint):
        t = np.linspace(-np.pi/2, np.pi/2, 13)
        u = np.linspace(0, 2*np.pi, 25)
        p = np.stack([np.stack([np.cos(a)*np.cos(u), np.cos(a)*np.sin(u), np.full(25, np.sin(a))], -1) for a in t])
        sheet(p*np.asarray(size)+np.asarray(c), 'plain', tint, flip=True, closed=True, aux=-.05)
    tube(curve([(x, y, z+.0), (x+.01, y-.02, z+.22), (x, y, z+.44)], .05), .19, 'plain', red, 18)
    blob((x, y, z+.02), (.20, .18, .16), red)
    blob((x+.02, y-.02, z+.42), (.185, .17, .15), red)
    lathe([(.195, -.03), (.205, 0), (.195, .03)], 'plain', black, 20, (x, y-.005, z+.09))
    lathe([(.20, -.03), (.215, 0), (.20, .03)], 'plain', white, 20, (x, y-.005, z+.0))
    blob((x+.03, y-.15, z+.34), (.165, .12, .18), green)
    blob((x+.05, y-.01, z+.68), (.125, .125, .13), red)
    lathe([(.13, -.035), (.155, 0), (.13, .035)], 'plain', white, 20, (x+.05, y-.01, z+.62))
    blob((x+.05, y-.03, z+.54), (.12, .11, .09), white)
    for side, hand in ((-1, (x-.24, y-.02, z+.78)), (1, (x+.34, y-.03, z+.40))):
        a = (x+side*.12, y, z+.44)
        m = (x+side*.24, y-.02, z+(.55 if side < 0 else .30))
        tube(curve([a, m, hand], .04), .065, 'plain', red, 12)
        blob(hand, (.075, .07, .055), white)
        blob((hand[0]+side*.01, hand[1], hand[2]+(.07 if side < 0 else .06)), (.06, .055, .065), green)
    for side, foot in ((-1, (x-.18, y-.04, z-.42)), (1, (x+.26, y-.04, z-.44))):
        tube(curve([(x+side*.08, y, z-.02), (x+side*.16, y-.03, z-.2), foot], .04), .085, 'plain', red, 12)
        blob(foot, (.085, .08, .05), white)
        blob((foot[0]+side*.03, foot[1]-.02, foot[2]-.06), (.095, .075, .055), black)


def build():
    with chunk('stone'):
        roof_box()
        soffit()
        carport()
    with chunk('stone-yard'):
        drive()
        gate_wall()
        garden_wall()
    with chunk('wing'):
        restaurant()
