"""The royal steps before Geunjeongjeon (근정전): dapdo (답도), carved risers, guardians and rails.

Shapes and proportions were read from B004584 and from photographs of both flights. See
docs/gyeongbokgung/REFERENCE.md. export_web.py puts them in place of the plain steps of the master.
"""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
from math import atan2, cos, pi, sin, tau
from random import Random

import bpy
import numpy as np
from mathutils import Matrix

# Terrace edge, foot, top, risers. Four risers carry the carvings; the lower ones run right across.
FLIGHTS = [(-33.94, 0, 1.54, 7), (-27.66, 1.54, 3, 6)]
TREAD, HALF = .36, 3.3
LOW = .10
SLAB, CARVED, BEAST = .49, 1.30, 1.53          # half width, outer edge, centre of the guardian
STONE = np.array([(k/255)**2.2 for k in bytes.fromhex('bcb4a6')])
rand = Random(1867)
V2 = lambda *p: np.array(p, float)


# Relief. Each layer covers the one below it, as a mason cuts back from the surface.

def spline(points, n=10):
    p = np.array(points, float)
    if len(p) < 3:
        return p
    q = np.vstack([2*p[0]-p[1], p, 2*p[-1]-p[-2]])
    out = []
    for a, b, c, d in zip(q, q[1:], q[2:], q[3:]):
        for t in np.arange(n)/n:
            out.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.array(out+[p[-1]])

def spiral(x, y, r, turns, start, way=1, n=26):
    return [(x+r*(1-.86*k/n)*cos(start+way*tau*turns*k/n), y+r*(1-.86*k/n)*sin(start+way*tau*turns*k/n))
            for k in range(n+1)]

class Relief:
    def __init__(self, left, right, low, high, nx, ny):
        self.x, self.y = np.meshgrid(np.linspace(left, right, nx), np.linspace(low, high, ny))
        self.h = np.zeros_like(self.x)
        self.used = np.zeros(self.x.shape, bool)

    def put(self, mask, height):
        self.h = np.where(mask, height, self.h)
        self.used |= mask

    def stroke(self, points, wide, base, rise, tip=None, groove=0, smooth=True):
        """A rounded line that narrows from `wide` to `tip`, optionally split by a quill."""
        p = spline(points) if smooth else np.array(points, float)
        tip = wide if tip is None else tip
        best = np.full(self.x.shape, 9.)
        size = np.cumsum([0]+[np.hypot(*(b-a)) for a, b in zip(p, p[1:])])
        for i, (a, b) in enumerate(zip(p, p[1:])):
            d = b-a
            n = d@d
            if n < 1e-12:
                continue
            t = np.clip(((self.x-a[0])*d[0]+(self.y-a[1])*d[1])/n, 0, 1)
            s = (size[i]+t*(size[i+1]-size[i]))/size[-1]
            w = wide+(tip-wide)*s
            best = np.minimum(best, np.hypot(self.x-a[0]-t*d[0], self.y-a[1]-t*d[1])/w)
        top = base+rise*np.sqrt(np.clip(1-best**2, 0, 1))
        if groove:
            top = top-groove*np.exp(-(best/.2)**2)
        self.put(best < 1, top)

    def oval(self, x, y, a, b, turn, base, rise, scales=0):
        u = (self.x-x)*cos(turn)+(self.y-y)*sin(turn)
        v = -(self.x-x)*sin(turn)+(self.y-y)*cos(turn)
        d = np.hypot(u/a, v/b)
        top = base+rise*np.sqrt(np.clip(1-d*d, 0, 1))
        if scales:
            row = np.floor(u/scales)
            top = top+.0035*np.hypot((u/scales) % 1, ((v/scales+.5*(row % 2)) % 1-.5)*1.6)
        self.put(d < 1, top)

def lobes(x, y):
    """Distance outside the four-lobed field."""
    side = np.minimum(np.hypot((x-.105)/.285, y/.345), np.hypot((x+.105)/.285, y/.345))
    ends = np.minimum(np.hypot(x/.29, (y-.235)/.275), np.hypot(x/.29, (y+.235)/.275))
    return (np.minimum(side, ends)-1)*.29

def phoenix(r, side, dy, tail, upper, lower):
    def P(x, y):
        return (side*x, y+dy)
    def fan(root, angles, length, wide, base, rise):
        for k, a in enumerate(angles):
            a = a*pi/180
            n = length*(.78+.22*sin(pi*(k+1)/(len(angles)+1)))
            bend = .16
            mid = (root[0]+n*.55*cos(a), root[1]+n*.55*sin(a))
            end = (root[0]+n*cos(a+bend), root[1]+n*sin(a+bend))
            r.stroke([P(*root), P(*mid), P(*end)], wide*.72, base+.0004*k, rise, wide, .004)
    for k, path in enumerate(tail):
        r.stroke([P(*p) for p in path], .012, .006+.0015*k, .008, .019, .004)
        x, y = path[-1]
        r.stroke([P(*p) for p in spiral(x, y, .03, 1.1, k*1.3, 1 if k % 2 else -1, 12)], .009, .009, .007, .006)
    fan((-.205, .035), np.linspace(*upper, 9), .235, .0165, .010, .008)
    fan((-.19, -.055), np.linspace(*lower, 9), .225, .0165, .010, .008)
    fan((-.205, .035), np.linspace(upper[0]+6, upper[1]-6, 7), .13, .0165, .017, .007)
    fan((-.19, -.055), np.linspace(lower[0]+6, lower[1]-6, 7), .12, .0165, .017, .007)
    r.oval(*P(-.2, -.01), .088, .056, side*.5, .020, .013, .017)
    # The neck bends like an S below a small head with a comb and wattle.
    r.stroke([P(-.155, .005), P(-.10, -.035), P(-.062, .0), P(-.075, .055), P(-.06, .085)], .034, .022, .012, .02)
    for k in range(3):
        r.stroke([P(-.07, .088+.006*k), P(-.095-.012*k, .118+.012*k), P(-.125-.012*k, .112+.024*k)], .009, .021, .007, .004)
    r.stroke([P(-.05, .062), P(-.046, .038), P(-.055, .022)], .009, .024, .007, .005)
    r.oval(*P(-.055, .085), .03, .023, 0, .026, .012)
    r.stroke([P(-.034, .088), P(-.012, .083), P(-.004, .071)], .0115, .025, .010, .003)
    x, y = P(-.05, .09)
    r.h -= .007*np.exp(-(((r.x-x)**2+(r.y-y)**2)/.0055**2))
    r.h += .006*np.exp(-(((r.x-x)**2+(r.y-y)**2)/.0025**2))

def flourish(r, x, y, sx, sy):
    """A curling leaf in each corner."""
    P = lambda p: [(x+sx*a, y+sy*b) for a, b in p]
    r.stroke(P(spiral(.095, .1, .062, 1.35, 3.6, -1)), .0125, .002, .011, .008)
    r.stroke(P([(.035, .025), (.10, .03), (.165, .05), (.215, .032)]), .012, .002, .010, .004)
    r.stroke(P([(.025, .05), (.03, .13), (.045, .20), (.03, .255)]), .012, .002, .010, .004)
    r.stroke(P([(.15, .055), (.175, .085), (.168, .105)]), .010, .002, .009, .004)
    r.stroke(P([(.05, .175), (.075, .20), (.10, .19)]), .010, .002, .009, .004)

def dapdo():
    w, n = SLAB, .665                          # local y runs up the slope from its middle
    r = Relief(-w, w, -n, n, 226, 306)
    d = lobes(r.x, r.y)
    r.h[:] = .002
    field = d < 0
    r.h[field] = 0
    r.used[~(d < -.014)] = True
    # Waves at the foot, then the birds, then clouds wherever stone is left over.
    for k in range(6):
        r.stroke([(-.25+.012*k, -.36-.022*k), (0, -.40-.022*k), (.25-.012*k, -.36-.022*k)], .0085, .002, .007)
    phoenix(r, 1, .055, [[(-.27, .02), (-.33, .15), (-.24, .33), (-.08, .385)],
        [(-.26, .04), (-.28, .18), (-.17, .30), (-.03, .30)], [(-.25, .05), (-.22, .19), (-.10, .23), (.04, .215)]],
        (105, 196), (214, 302))
    phoenix(r, -1, -.03, [[(-.27, -.03), (-.34, -.12), (-.26, -.27), (-.10, -.325)],
        [(-.26, -.05), (-.28, -.16), (-.17, -.245), (-.03, -.245)], [(-.25, -.06), (-.21, -.16), (-.10, -.19), (.0, -.175)]],
        (62, 152), (172, 262))
    for _ in range(900):
        x, y, s = rand.uniform(-.36, .36), rand.uniform(-.48, .48), rand.uniform(.021, .036)
        near = np.hypot(r.x-x, r.y-y) < s*1.25
        if (r.used & near).any():
            continue
        a, way = rand.uniform(0, tau), rand.choice([-1, 1])
        r.stroke(spiral(x, y, s, 1.25, a, way, 14), s*.26, .002, .010, s*.2)
        r.used |= near
    # The raised frame follows the lobes.
    frame = (d > -.004) & (d < .052)
    r.h = np.where(frame, .019+.006*np.sqrt(np.clip(1-((d-.024)/.03)**2, 0, 1)), r.h)
    r.h = np.where((d >= .052) & (d < .060), -.002, r.h)
    keep = r.h.copy()
    for sx in (-1, 1):
        for sy in (-1, 1):
            flourish(r, -sx*w*.985, -sy*n*.985, sx, sy)
    r.h = np.where(d < .060, keep, r.h)
    r.h = np.where(np.maximum(abs(r.x)-w, abs(r.y)-n) > -.016, .013, r.h)
    return r

def scrolls(width, periods):
    """A vine in a sunk panel. Every bend holds a curl."""
    r = Relief(-width/2, width/2, 0, .22, round(width*138), 34)
    inside = np.maximum(abs(r.x)-width/2+.035, abs(r.y-.108)-.07)
    r.h = np.where(inside < 0, -.016, 0.)
    r.h = np.where(abs(inside+.011) < .0045, -.004, r.h)
    span = width-.13
    wave = span/periods
    line = [(-span/2+span*k/60, .108+.036*sin(tau*periods*k/60)) for k in range(61)]
    r.stroke(line, .0085, -.014, .013, smooth=False)
    for k in range(2*periods):
        x = -span/2+wave*(k+.5)/2
        up = -1 if k % 2 else 1
        r.stroke(spiral(x, .108-up*.008, .031, 1.15, -up*pi/2+.5, up, 18), .0085, -.014, .013, .006)
        r.stroke([(x+wave*.16, .108+up*.018), (x+wave*.24, .108+up*.046), (x+wave*.30, .108+up*.042)], .008, -.014, .012, .003)
    return r

def sheet(name, r, place, deep):
    """Turn a relief into a block. place(x, y, height) gives metres, deep moves the hidden edge."""
    # Round off the steps of the sampling grid.
    p = np.pad(r.h, 1, mode='edge')
    h = (p[:-2, 1:-1]+p[2:, 1:-1]+p[1:-1, :-2]+p[1:-1, 2:]+8*r.h)/12
    ny, nx = h.shape
    xyz = np.stack(place(r.x, r.y, h), -1).reshape(-1, 3)
    i = np.arange(nx*ny).reshape(ny, nx)
    quads = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    # Hollows hold dirt and lose light.
    soft = h.copy()
    for _ in range(14):
        p = np.pad(soft, 1, mode='edge')
        soft = (p[:-2, 1:-1]+p[2:, 1:-1]+p[1:-1, :-2]+p[1:-1, 2:]+2*soft)/6
    tone = np.clip(1+(h-soft)*46, .60, 1.13).ravel()
    edge = np.concatenate([i[0], i[1:, -1], i[-1, -2::-1], i[-2:0:-1, 0]])
    n, m = len(xyz), len(edge)
    rim = xyz[edge]
    verts = np.vstack([xyz, rim, rim+np.array(deep)])
    k = np.arange(m)
    skirt = np.stack([n+k, n+m+k, n+m+(k+1) % m, n+(k+1) % m], -1)
    return mesh(name, verts, np.vstack([quads, skirt]), np.concatenate([tone, np.full(2*m, .93)]))


# Sculpture in the round, from distance fields.

def union(a, b, k=.04):
    h = np.clip(.5+.5*(b-a)/k, 0, 1)
    return b+(a-b)*h-k*h*(1-h)

class Clay:
    def __init__(self, lo, hi, cell):
        self.lo, self.cell = np.array(lo), cell
        self.axes = [np.arange(a, b+cell, cell) for a, b in zip(lo, hi)]
        self.x, self.y, self.z = np.meshgrid(*self.axes, indexing='ij')
        self.d = np.full(self.x.shape, 9.)

    def ball(self, x, y, z, a, b=None, c=None):
        b, c = b or a, c or a
        k = np.sqrt(((self.x-x)/a)**2+((self.y-y)/b)**2+((self.z-z)/c)**2)
        g = np.sqrt(((self.x-x)/a**2)**2+((self.y-y)/b**2)**2+((self.z-z)/c**2)**2)
        return k*(k-1)/np.maximum(g, 1e-6)

    def limb(self, points, r, tip=None):
        p = np.array(points, float)
        tip = r if tip is None else tip
        out, n = np.full(self.x.shape, 9.), len(p)-1
        for i, (a, b) in enumerate(zip(p, p[1:])):
            d = b-a
            t = np.clip(((self.x-a[0])*d[0]+(self.y-a[1])*d[1]+(self.z-a[2])*d[2])/max(d@d, 1e-9), 0, 1)
            s = (i+t)/n
            out = np.minimum(out, np.sqrt((self.x-a[0]-t*d[0])**2+(self.y-a[1]-t*d[1])**2+(self.z-a[2]-t*d[2])**2)-r-(tip-r)*s)
        return out

    def block(self, x, y, z, a, b, c, r=.02):
        q = [np.abs(self.x-x)-a+r, np.abs(self.y-y)-b+r, np.abs(self.z-z)-c+r]
        return np.sqrt(sum(np.maximum(k, 0)**2 for k in q))+np.minimum(np.maximum(np.maximum(*q[:2]), q[2]), 0)-r

    def add(self, d, k=.04): self.d = union(self.d, d, k)
    def cut(self, d, k=.015): self.d = -union(-self.d, d, k)
    def pair(self, f, k=.04):
        for s in (-1, 1): self.add(f(s), k)

    def mesh(self, name):
        """Surface nets: one vertex in every cell that the surface crosses."""
        d, c = self.d, self.cell
        corners = np.stack([d[i:d.shape[0]-1+i, j:d.shape[1]-1+j, k:d.shape[2]-1+k]
                            for i in (0, 1) for j in (0, 1) for k in (0, 1)], -1)
        live = (corners.min(-1) < 0) & (corners.max(-1) >= 0)
        cells = np.argwhere(live)
        ids = np.full(live.shape, -1)
        ids[live] = np.arange(len(cells))
        v = corners[live]
        total, count = np.zeros((len(cells), 3)), np.zeros(len(cells))
        bit = np.array([[i, j, k] for i in (0, 1) for j in (0, 1) for k in (0, 1)], float)
        for a in range(8):
            for b in range(a+1, 8):
                if np.abs(bit[a]-bit[b]).sum() != 1:
                    continue
                hit = (v[:, a] < 0) != (v[:, b] < 0)
                t = np.where(hit, v[:, a]/np.where(hit, v[:, a]-v[:, b], 1), 0)
                total += np.where(hit[:, None], bit[a]+(bit[b]-bit[a])*t[:, None], 0)
                count += hit
        verts = self.lo+(cells+total/count[:, None])*c
        quads = []
        for axis in range(3):
            o = [k for k in range(3) if k != axis]
            lo = [slice(None)]*3; hi = [slice(None)]*3
            lo[axis], hi[axis] = slice(0, -1), slice(1, None)
            a, b = d[tuple(lo)] < 0, d[tuple(hi)] < 0
            for flip in (False, True):
                e = np.argwhere(a & ~b if flip == (axis == 1) else ~a & b)
                e = e[(e[:, o[0]] > 0) & (e[:, o[1]] > 0) & (e[:, o[0]] < ids.shape[o[0]]) & (e[:, o[1]] < ids.shape[o[1]])]
                ring = []
                for p, q in [(1, 1), (0, 1), (0, 0), (1, 0)]:
                    f = e.copy(); f[:, o[0]] -= p; f[:, o[1]] -= q
                    ring.append(ids[tuple(f.T)])
                quads.append(np.stack(ring if not flip else ring[::-1], -1))
        quads = np.vstack(quads)
        # Sample the field a little way out: crevices stay dark.
        g = np.stack(np.gradient(d, c), -1)
        at = np.clip(np.rint((verts-self.lo)/c).astype(int), 0, np.array(d.shape)-1)
        normal = g[tuple(at.T)]
        normal /= np.maximum(np.linalg.norm(normal, axis=1, keepdims=True), 1e-6)
        light = np.zeros(len(verts))
        for far in (.02, .045):
            p = np.clip(np.rint((verts+normal*far-self.lo)/c).astype(int), 0, np.array(d.shape)-1)
            light += np.clip(d[tuple(p.T)]/far, 0, 1)/2
        return mesh(name, verts, quads, .60+.46*light)

def curl(c, x, y, z, r, plane, wide=.012, turns=1.3, start=0, way=1):
    """A spiral cord lying in the side ('yz') or facing plane ('xz')."""
    return c.limb([(x, y+a, z+b) if plane == 'yz' else (x+a, y, z+b)
                   for a, b in spiral(0, 0, r, turns, start, way, 16)], wide, wide*.7)

def guardian():
    """It lies head down over four risers. y points down the steps, zero is its lowest tread."""
    c = Clay((-.32, -.10, -.03), (.32, 1.92, 1.36), .0165)
    spine = [(.27, 1.00, .225), (.50, .93, .235), (.80, .78, .235), (1.08, .61, .24), (1.30, .47, .235)]
    for (a, b, r), (e, f, q) in zip(spine, spine[1:]):
        c.add(c.limb([(0, a, b), (0, e, f)], r, q), .03)
    for y, z in [(.25, .80), (.6, .66), (.95, .45), (1.25, .30)]:        # down onto the steps
        c.add(c.block(0, y, z, .195, .22, .17, .06), .06)
    # Overlapping scales down the back, and a ridge.
    u = (c.y*.87-c.z*.5)/.068
    row = np.floor(u)
    v = (np.arctan2(c.x, .05+np.maximum(c.z-.95+.55*c.y-.1, .02))*3.1+.5*(row % 2)) % 1-.5
    back = np.clip((c.y-.10)/.1, 0, 1)*np.clip((1.24-c.y)/.1, 0, 1)
    c.d = c.d-.019*back*(1-np.hypot(u % 1, v*1.5))
    c.pair(lambda s: c.ball(s*.155, .36, .87, .10, .23, .20))             # haunch
    c.pair(lambda s: c.limb([(s*.20, .50, .78), (s*.215, .68, .69)], .065, .055))
    c.pair(lambda s: curl(c, s*.245, .34, .90, .085, 'yz', .016, 1.3, .4, 1), .02)
    c.add(c.limb([(0, .05, .95), (.02, .035, 1.10), (-.02, .10, 1.22), (.0, .2, 1.255)], .05, .03), .03)
    # Forelegs and paws.
    c.pair(lambda s: c.limb([(s*.125, 1.28, .34), (s*.135, 1.50, .19), (s*.135, 1.60, .09)], .12, .088))
    c.add(c.block(0, 1.42, .16, .16, .16, .19, .08), .06)
    for s in (-1, 1):
        for k in range(4):
            x = s*.14+(k-1.5)*.043
            c.add(c.limb([(x, 1.60, .065), (x, 1.715, .045)], .034, .03), .012)
    c.z = c.z+LOW                                                       # the chin rests just above the paws
    # Head: a broad mask with a heavy brow.
    c.add(c.ball(0, 1.46, .44, .225, .22, .205), .05)
    c.add(c.ball(0, 1.62, .35, .165, .16, .125), .05)
    c.add(c.ball(0, 1.60, .245, .135, .13, .065), .03)
    c.add(c.ball(0, 1.765, .405, .078, .045, .045), .025)
    c.pair(lambda s: c.ball(s*.055, 1.765, .385, .042, .035, .032), .018)
    c.pair(lambda s: c.ball(s*.105, 1.70, .33, .065, .065, .055), .025)
    c.cut(c.limb([(-.15, 1.60, .285), (-.085, 1.735, .275), (0, 1.775, .282), (.085, 1.735, .275), (.15, 1.60, .285)], .014))
    for x in (-.075, .075):
        c.add(c.limb([(x, 1.735, .30), (x, 1.735, .25)], .015, .008), .006)
    c.pair(lambda s: c.ball(s*.095, 1.635, .475, .05, .045, .045), .012)
    for s in (-1, 1):
        c.cut(c.ball(s*.10, 1.685, .475, .016), .006)
        c.cut(c.ball(s*.036, 1.802, .385, .013), .006)
        c.add(c.limb([(s*.02, 1.69, .50), (s*.085, 1.665, .55), (s*.165, 1.585, .52), (s*.2, 1.53, .46)], .026, .018), .02)
        c.add(c.limb([(s*.13, 1.67, .385), (s*.19, 1.60, .37), (s*.215, 1.52, .41)], .018, .012), .012)
        c.add(c.ball(s*.20, 1.44, .55, .035, .05, .06), .02)
        c.cut(c.ball(s*.222, 1.475, .55, .018, .03, .038), .01)
    # Two rows of curls make the mane.
    for y0, size, n in [(1.39, .046, 13), (1.305, .048, 14), (1.22, .046, 13)]:
        for k in range(n):
            a = -.55+(pi+1.1)*k/(n-1)+(.12 if n == 14 else 0)
            x, z = .225*cos(a), .50+.235*sin(a)
            c.add(c.ball(x, y0+.05*sin(a), z, size), .012)
            c.cut(c.ball(x*1.17, y0+.05*sin(a)+.018, .5+(z-.5)*1.17, .013), .012)
    c.z = c.z-LOW
    return c.mesh('Guardian of the royal steps')

def warden():
    """The open-mouthed head and paws at the foot of each rail. y points away from the steps."""
    c = Clay((-.38, -.06, -.03), (.38, 1.14, .92), .0155)
    c.add(c.block(0, .52, .055, .315, .54, .07, .025), .01)
    c.add(c.ball(0, .20, .38, .30, .34, .42), .05)
    c.add(c.block(0, .18, .33, .285, .22, .30, .1), .06)
    # Combed mane, in waves that sweep up and back.
    lines = np.sin((c.y*.75+c.z*.8+.05*np.sin(c.z*22))*tau/.052)
    c.d = c.d-.009*lines*np.clip((.47-c.y)/.1, 0, 1)*np.clip((c.z-.30)/.08, 0, 1)
    c.add(c.ball(0, .50, .53, .265, .28, .20), .05)
    c.add(c.limb([(0, .55, .53), (0, .80, .53), (0, .93, .55)], .165, .105), .05)       # muzzle
    c.add(c.ball(0, .955, .575, .115, .095, .085), .035)
    c.add(c.limb([(0, .50, .32), (0, .84, .345)], .155, .115), .03)                         # jaw
    mouth = c.block(0, .84, .425, .30, .27, .027, .012)
    c.cut(mouth, .012)
    for s in (-1, 1):
        for k in range(7):
            y = .60+.052*k
            x = s*(.162-.0085*k-(.02 if k > 5 else 0))
            tall = .030 if k != 5 else .042
            c.add(c.block(x, y, .442, .018, .0245, tall, .010), .003)
            c.add(c.block(x-s*.008, y+.01, .404, .016, .0225, .020, .009), .003)
        c.add(curl(c, s*.185, .565, .425, .062, 'yz', .024, 1.25, 1.2, 1), .012)
        c.add(c.ball(s*.155, .665, .655, .060, .065, .052), .012)
        c.cut(c.ball(s*.205, .69, .66, .017), .006)
        c.add(c.limb([(s*.05, .77, .665), (s*.14, .71, .735), (s*.225, .58, .72), (s*.255, .43, .66), (s*.245, .37, .60)], .042, .030), .04)
        c.add(c.limb([(s*.06, .62, .735), (s*.10, .45, .785), (s*.15, .29, .735)], .055, .04), .05)
        for k in range(3):
            c.cut(c.limb([(0, .80+.045*k, .665-.004*k), (s*.07, .79+.045*k, .645), (s*.13, .76+.045*k, .59)], .008), .012)
        c.cut(c.ball(s*.045, 1.045, .565, .018, .025, .016), .008)
        for k in range(4):                                                                 # flame behind the jaw
            c.add(c.limb([(s*.235, .50-.02*k, .30+.07*k), (s*.272, .40-.02*k, .33+.07*k), (s*.262, .31, .385+.07*k)], .028, .010), .012)
        c.add(curl(c, s*.285, .26, .215, .075, 'yz', .016, 1.5, 0, -1), .012)
        # Paw with four long toes.
        c.add(c.ball(s*.165, .72, .20, .135, .24, .10), .04)
        for k in range(4):
            x = s*(.06+.07*k)
            c.add(c.limb([(x, .78, .245), (x, .93, .215), (x, 1.02, .125)], .037, .034), .014)
    return c.mesh('Warden of the rail')

def sitter():
    """The small animal on the lower post."""
    c = Clay((-.17, -.20, -.02), (.17, .24, .46), .014)
    c.add(c.block(0, 0, .015, .145, .165, .03, .012), .01)
    c.add(c.limb([(0, -.055, .12), (0, .0, .25)], .115, .09), .04)
    c.pair(lambda s: c.ball(s*.085, -.05, .11, .055, .095, .085), .025)
    c.pair(lambda s: c.limb([(s*.055, .07, .23), (s*.06, .105, .06)], .04, .034), .02)
    c.add(c.ball(0, .075, .325, .098, .1, .085), .03)
    c.add(c.ball(0, .155, .30, .062, .055, .045), .02)
    c.cut(c.limb([(-.06, .165, .282), (0, .215, .28), (.06, .165, .282)], .007), .006)
    for s in (-1, 1):
        c.add(c.ball(s*.046, .15, .352, .021), .008)
        c.add(c.limb([(s*.02, .165, .37), (s*.075, .125, .385)], .013, .01), .01)
        c.add(c.ball(s*.085, .045, .385, .02, .028, .035), .012)
        for k in range(4):
            c.add(c.ball(s*.088, -.0-.028*k, .33-.055*k, .026), .01)
    c.add(c.limb([(0, -.15, .08), (0, -.165, .2), (0, -.13, .27)], .035, .022), .02)
    return c.mesh('Animal of the lower post')


# Plain masonry.

class Blocks:
    def __init__(self): self.v, self.f, self.t = [], [], []

    def solid(self, base, top, tone=1.):
        n = len(base)
        for ring in [base[::-1], top]+[[base[i-1], base[i], top[i], top[i-1]] for i in range(n)]:
            k = len(self.v)
            self.v += ring; self.f.append(tuple(range(k, k+len(ring)))); self.t += [tone]*len(ring)

    def box(self, x0, x1, y0, y1, z0, z1, tone=1., worn=.012):
        ring = lambda g, z: [(x0+g, y0+g, z), (x1-g, y0+g, z), (x1-g, y1-g, z), (x0+g, y1-g, z)]
        self.solid(ring(0, z0), ring(0, z1-worn), tone)
        self.solid(ring(0, z1-worn), ring(worn, z1), tone)

    def lathe(self, x, y, z, steps, n=14, tone=1.):
        rings = [[(x+r*cos(tau*i/n), y+r*sin(tau*i/n), z+h) for i in range(n)] for h, r in steps]
        for a, b in zip(rings, rings[1:]): self.solid(a, b, tone)

def masonry(name, y, foot, top, risers):
    b = Blocks()
    step = (top-foot)/risers
    for j in range(risers):
        front, z = y-TREAD*(j+1), top-step*j
        # Long stones below. Above, each side has its own, clear of the carved middle.
        runs = [(-HALF, -CARVED), (CARVED, HALF)] if j < 4 else [(-HALF, HALF)]
        for a, e in runs:
            cuts = [a, *([rand.uniform(-1.9, -1.2), rand.uniform(1.2, 2.2)] if j >= 4 else []), e]
            for u, v in zip(cuts, cuts[1:]):
                b.box(u+.003, v-.003, front, front+TREAD+.06, foot-.05, z, rand.uniform(.9, 1.1))
        if j < 4:
            # Nothing but the slab shows in the middle, below its top edge.
            for a, e in [(-CARVED, -SLAB+.06), (SLAB-.06, CARVED)] if j else [(-CARVED, CARVED)]:
                b.box(a, e, front+.014, front+TREAD+.06, foot-.05, z-.001, rand.uniform(.95, 1.05))
    run = TREAD*risers
    for s in (-1, 1):
        x = s*(HALF+.19)
        # Cheek stone, two lotus balusters and the sloping rail.
        def bar(t0, z0, t1, z1, half, low, high, tone):
            ends = [[(x-half, y-t, z+low), (x+half, y-t, z+low), (x+half, y-t, z+high), (x-half, y-t, z+high)] for t, z in [(t0, z0), (t1, z1)]]
            b.solid(*ends, tone)
        b.solid([(x-.19, y+.0, foot-.05), (x-.19, y-run-.1, foot-.05), (x-.19, y-run-.1, foot+.34), (x-.19, y-.0, top+.12)],
                [(x+.19, y+.0, foot-.05), (x+.19, y-run-.1, foot-.05), (x+.19, y-run-.1, foot+.34), (x+.19, y-.0, top+.12)], .97)
        slope = lambda t: top+.12+(foot+.34-top-.12)*t/(run+.1)
        for t in (run*.30, run*.60):
            b.lathe(x, y-t, slope(t)-.06, [(0, .15), (.09, .165), (.16, .115), (.25, .085), (.33, .10), (.43, .165), (.50, .155), (.58, .13)])
        bar(-.02, top+.80, run+.02, foot+1.02, .095, -.085, .085, 1.03)
        # Lower post.
        t = run+.10
        b.box(x-.20, x+.20, y-t-.20, y-t+.20, foot-.05, foot+.36, 1.0)
        b.box(x-.155, x+.155, y-t-.155, y-t+.155, foot+.36, foot+1.16, 1.04)
        b.box(x-.20, x+.20, y-t-.20, y-t+.20, foot+1.16, foot+1.24, 1.0)
    return mesh(name, np.array(b.v), b.f, np.array(b.t), flat=True)


def material():
    name = 'Granite · carved'
    return bpy.data.materials.get(name) or bpy.data.materials.new(name)

def mesh(name, verts, faces, tone, flat=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(map(float, v)) for v in verts], [], [tuple(map(int, f)) for f in faces])
    me.update()
    plain = bpy.data.materials.get('Granite · stippled')
    me.materials.append(plain if flat and plain else material())
    if not flat:
        me.shade_smooth()
    colour = np.ones((len(verts), 4), 'f')
    colour[:, :3] = STONE*np.asarray(tone)[:, None]
    me.color_attributes.new(name='Pigment', type='FLOAT_COLOR', domain='POINT').data.foreach_set('color', colour.ravel())
    return me

def strip(me, y, top):
    """Remove the plain steps that court.py set between the side stairs and the north stairs."""
    n = len(me.polygons)
    count = np.empty(n, int); me.polygons.foreach_get('loop_total', count)
    first = np.empty(n, int); me.polygons.foreach_get('loop_start', first)
    v = np.empty(len(me.vertices)*3); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3)
    at = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', at)
    # Six faces of the first and widest step open the run, and the first north step ends it.
    lo = np.minimum.reduceat(v[at], first); hi = np.maximum.reduceat(v[at], first)
    wide = np.flatnonzero((lo[:, 0] < -3.48) & (hi[:, 0] > 3.48) & (hi[:, 0] < 3.5) & (hi[:, 1] < y+.01))
    north = np.flatnonzero((abs(hi[:, 0]-1.405) < .002) & (abs(lo[:, 0]+1.405) < .002) & (lo[:, 1] > 0))
    a, b = wide[0], north[0]
    assert count[a] == 4 and 500 < b-a < 6000 and (hi[a:b, 1] < y+.31).all() and (abs(v[at[first[a]:first[b]], 0]) < 3.9).all()
    import bmesh
    bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=bm.faces[a:b], context='FACES')
    bm.to_mesh(me); bm.free()
    print('Removed', b-a, 'faces of the plain steps')

def royal_steps():
    home = next(c for c in bpy.data.collections if c.name.startswith('00'))
    def put(name, me, m):
        ob = bpy.data.objects.new(name, me)
        home.objects.link(ob)
        ob.matrix_world = m
    slab, small, wide = dapdo(), scrolls(CARVED-SLAB-.01, 3), scrolls(2*SLAB, 4)
    lion, head, pet = guardian(), warden(), sitter()
    front = lambda r, name: sheet(name, r, lambda x, y, h: (x, -h, y), (0, .05, 0))
    small, wide = front(small, 'Scrolls of the carved steps'), front(wide, 'Scrolls below the phoenixes')
    for n, (y, foot, top, risers) in enumerate(FLIGHTS):
        label = ('Lower', 'Upper')[n]
        strip(next(o.data for o in bpy.data.objects if o.name.startswith(f'Terrace {n+1} ')), y, top)
        step = (top-foot)/risers
        put(label+' royal steps', masonry(label+' royal steps', y, foot, top, risers), Matrix())
        for j in range(4):
            z = top-step*(j+1)
            size = Matrix.Diagonal((1, 1, step/.22, 1))
            for s in (-1, 1):
                put(f'{label} scrolls {j+1} {"LR"[s > 0]}', small,
                    Matrix.Translation((s*(CARVED+SLAB)/2, y-TREAD*(j+1), z)) @ Matrix.Diagonal((s, 1, 1, 1)) @ size)
        put(label+' scrolls, middle', wide, Matrix.Translation((0, y-TREAD*4-.052, top-step*4)) @ size)
        # The slab rises from the fourth riser to the terrace, just proud of the steps.
        a, b = V2(-TREAD*4-.03, top-step*3), V2(-TREAD*.84, top+.05)
        along = (b-a)/(2*.665)
        out = V2(-along[1], along[0])/np.hypot(*along)
        mid = (a+b)/2
        put(label+' dapdo (답도)', sheet(label+' phoenixes', slab,
            lambda x, v, h: (x, y+mid[0]+along[0]*v+out[0]*h, mid[1]+along[1]*v+out[1]*h), (0, 0, -.34)), Matrix())
        for s in (-1, 1):
            # Local y points down the steps, so turn about the vertical axis and mirror one side.
            turn = Matrix.Diagonal((s, -1, 1, 1))
            put(f'{label} guardian {"LR"[s > 0]}', lion, Matrix.Translation((s*BEAST, y, top-step*4)) @ turn @ Matrix.Diagonal((1, 1, step/.22, 1)))
            run = TREAD*risers
            put(f'{label} warden {"LR"[s > 0]}', head, Matrix.Translation((s*(HALF+.19), y-run-.16, foot)) @ turn)
            put(f'{label} post animal {"LR"[s > 0]}', pet, Matrix.Translation((s*(HALF+.19), y-run-.10, foot+1.24)) @ turn)
    print('Royal steps', sum(len(o.data.vertices) for o in home.objects if 'Terrace' not in o.name), 'vertices in the collection')
