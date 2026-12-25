"""Mesh kit for the alley: every part ends up as plain arrays that can be baked and packed.

Units are metres; x points east, y north and z up.
"""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
from contextlib import contextmanager
import numpy as np
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt

# Order is shared with textures.py and src/surface.ts. The colour is each texture's mean albedo.
LAYERS = {
    'plain': (.5, .5, .5), 'granite': (.52, .50, .46), 'wood': (.30, .17, .09), 'clay': (.155, .165, .18),
    'plaster': (.74, .73, .70), 'asphalt': (.235, .235, .24), 'brick': (.50, .50, .50), 'paver': (.42, .42, .42),
    'slate': (.215, .225, .235), 'concrete': (.47, .46, .43), 'bark': (.21, .145, .10), 'soil': (.17, .12, .08),
    'rubble': (.36, .34, .31), 'glaze': (.13, .13, .13), 'zinc': (.33, .34, .36), 'plank': (.33, .19, .095),
    'hewn': (.52, .50, .46),
    # Whole house fronts and garden walls, made by pictures.py; their coordinates run from 0 to 1.
    'front-brick': (.195, .158, .147), 'front-tile': (.349, .297, .254), 'front-cement': (.229, .211, .191), 'front-dark': (.086, .082, .078),
    'front-villa': (.201, .151, .134), 'front-stone': (.263, .253, .243), 'walls-hanok': (.278, .248, .227), 'walls-garden': (.317, .296, .283),
}
ID = {name: i for i, name in enumerate(LAYERS)}
MEAN = np.array(list(LAYERS.values()))
rng = np.random.default_rng(1917)


class Chunk:
    """One baked draw call. `glow` marks parts that shine by themselves."""

    def __init__(self, name, bake=True):
        self.name, self.bake, self.parts, self.count = name, bake, [], 0

    def arrays(self):
        out = [np.concatenate([p[i] for p in self.parts]) for i in range(7)]
        return dict(zip(('p', 'n', 'uv', 'm', 'c', 'a', 'i'), out))


chunks: dict[str, Chunk] = {}
state = {'chunk': None, 'frames': []}


@contextmanager
def chunk(name, bake=True):
    before = state['chunk']
    state['chunk'] = chunks.setdefault(name, Chunk(name, bake))
    yield
    state['chunk'] = before


@contextmanager
def at(x=0., y=0., z=0., angle=0., axes=None):
    """Work in a local frame; `angle` turns local x away from east."""
    if axes is None:
        c, s = np.cos(angle), np.sin(angle)
        axes = np.array([[c, s, 0], [-s, c, 0], [0, 0, 1.]])
    state['frames'].append((np.array([x, y, z], float), np.asarray(axes, float)))
    yield
    state['frames'].pop()


def facing(a, b):
    """A frame whose x axis runs from a to b along the ground."""
    a, b = np.array(a, float), np.array(b, float)
    return dict(x=a[0], y=a[1], angle=float(np.arctan2(b[1]-a[1], b[0]-a[0])))


def world(p):
    p = np.asarray(p, float)
    for o, axes in reversed(state['frames']):
        p = o + p @ axes
    return p


def emit(p, n, uv, mat, col, tri, aux=0., both=False):
    """aux: -1…0 glossier, 0…1 rougher or, for boards and split stone, more weathered; 2 or more shines with strength aux-2."""
    p, n = np.asarray(p, float).reshape(-1, 3), np.asarray(n, float).reshape(-1, 3)
    k = len(p)
    for o, axes in reversed(state['frames']):
        p, n = o + p @ axes, n @ axes
    n = n/np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    c = np.broadcast_to(np.asarray(col, float), (k, 3)) if np.ndim(col) < 2 else np.asarray(col, float)
    m = np.full(k, ID[mat]) if isinstance(mat, str) else np.asarray(mat)
    a = np.broadcast_to(np.asarray(aux, float), (k,))
    t = np.asarray(tri, int).reshape(-1, 3)
    if both:
        # Thin leaves and blades are seen from either side.
        t = np.concatenate([t, t[:, ::-1]])
    else:
        # The winding follows the normals, so nothing can end up inside out.
        g = np.cross(p[t[:, 1]]-p[t[:, 0]], p[t[:, 2]]-p[t[:, 0]])
        wrong = np.einsum('ij,ij->i', g, n[t].sum(1)) < 0
        t = np.where(wrong[:, None], t[:, ::-1], t)
    chunk_ = state['chunk']
    chunk_.parts.append((p, n, np.broadcast_to(np.asarray(uv, float), (k, 2)), m, c.copy(), a.copy(), t+chunk_.count))
    chunk_.count += k


def srgb(code):
    v = np.array([int(code[i:i+2], 16) for i in (0, 2, 4)])/255
    return np.where(v <= .04045, v/12.92, ((v+.055)/1.055)**2.4)


def paint(code, mat='plain'):
    """Tint that turns a texture's mean colour into the wanted sRGB colour."""
    return srgb(code)/MEAN[ID[mat]]


def vary(col, amount, n):
    """n versions of a tint that differ mostly in brightness."""
    col = np.broadcast_to(np.asarray(col, float), (n, 3))
    return col*(1+rng.normal(0, amount, (n, 1)))*(1+rng.normal(0, amount*.22, (n, 3)))


# ---------------------------------------------------------------- surfaces

def grid_index(m, n, flip=False):
    i = np.arange(m*n).reshape(m, n)
    a, b, c, d = i[:-1, :-1].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel(), i[:-1, 1:].ravel()
    t = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])
    return t[:, ::-1] if flip else t


def sheet(p, mat, col=(1, 1, 1), uv=None, flip=False, aux=0., closed=False):
    """A smooth surface through a grid of points [m,n,3]; it faces ∂m × ∂n."""
    p = np.asarray(p, float)
    m, n = p.shape[:2]
    if closed:
        q = np.concatenate([p[:, -2:-1], p, p[:, 1:2]], 1)
        dn = q[:, 2:]-q[:, :-2]
    else:
        dn = np.gradient(p, axis=1)
    normal = np.cross(np.gradient(p, axis=0), dn)
    if flip:
        normal = -normal
    if uv is None:
        du = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=2).mean(1))]
        dv = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=1), axis=2).mean(0))]
        uv = np.stack(np.meshgrid(du, dv, indexing='ij'), -1)
    c = col if np.ndim(col) < 2 else np.asarray(col).reshape(-1, 3)
    emit(p, normal, np.asarray(uv).reshape(-1, 2), mat, c, grid_index(m, n, flip), aux if np.ndim(aux) == 0 else np.ravel(aux))


def quad(a, b, c, d, mat, col=(1, 1, 1), step=.3, turn=False, aux=0., uv0=None, bump=None):
    """A flat patch a→b→c→d (counter-clockwise from the front), split for the baked light."""
    a, b, c, d = (np.array(v, float) for v in (a, b, c, d))
    w, h = max(np.linalg.norm(b-a), np.linalg.norm(c-d)), max(np.linalg.norm(d-a), np.linalg.norm(c-b))
    m, n = max(2, int(np.ceil(w/step))+1), max(2, int(np.ceil(h/step))+1)
    s, t = np.meshgrid(np.linspace(0, 1, m), np.linspace(0, 1, n), indexing='ij')
    s, t = s[..., None], t[..., None]
    p = (a*(1-s)+b*s)*(1-t)+(d*(1-s)+c*s)*t
    normal = np.cross(b-a, d-a)
    if np.linalg.norm(normal) < 1e-9:
        normal = np.cross(c-b, d-b)
    o = np.zeros(2) if uv0 is None else np.asarray(uv0, float)
    if uv0 is None and mat not in ('brick', 'paver'):
        o = rng.uniform(0, 4, 2)
    uv = np.concatenate([s*w, t*h], -1)+o
    if turn:
        uv = uv[..., ::-1]
    colour = col if np.ndim(col) < 2 else np.asarray(col)
    if callable(bump):
        p = p+bump(p)[..., None]*normal/np.linalg.norm(normal)
    emit(p, np.broadcast_to(normal, p.shape), uv.reshape(-1, 2), mat, colour, grid_index(m, n), aux)


def panel(a, b, c, d, mat, col=(1, 1, 1), step=.35, gap=.012, **more):
    """A thin sheet that is seen from both sides: two faces a little apart, so they never fight for depth."""
    q = [np.asarray(p, float) for p in (a, b, c, d)]
    n = np.cross(q[1]-q[0], q[3]-q[0])
    n = n/np.linalg.norm(n)*gap
    quad(*q, mat, col, step=step, **more)
    quad(*(p-n for p in q[::-1]), mat, col, step=step, **more)


def polygon(points, mat, col=(1, 1, 1), z=0., step=.3, holes=(), height=None, normal=(0, 0, 1), uv_angle=0., aux=0., uv0=(0, 0)):
    """A flat polygon in xy, triangulated around a grid of points. height(x,y) lifts it onto terrain."""
    loops = [np.asarray(points, float)]+[np.asarray(h, float) for h in holes]
    verts, edges = [], []
    for loop in loops:
        dense = []
        for a, b in zip(loop, np.roll(loop, -1, 0)):
            k = max(1, int(np.ceil(np.linalg.norm(b-a)/step)))
            dense += [a+(b-a)*i/k for i in range(k)]
        edges += [(len(verts)+i, len(verts)+(i+1) % len(dense)) for i in range(len(dense))]
        verts += dense
    lo, hi = loops[0].min(0), loops[0].max(0)
    gx, gy = np.meshgrid(np.arange(lo[0]+step*.5, hi[0], step), np.arange(lo[1]+step*.5, hi[1], step))
    q = np.stack([gx.ravel(), gy.ravel()], 1)
    keep = inside(q, loops[0]) & (edge_distance(q, loops[0]) > step*.35)
    for h in loops[1:]:
        keep &= ~inside(q, h) & (edge_distance(q, h) > step*.35)
    verts += list(q[keep])
    out = delaunay_2d_cdt([Vector(v) for v in verts], edges, [], 0, 1e-5)
    p, tri = np.array([v[:] for v in out[0]]), np.array(out[2])
    mid = p[tri].mean(1)
    ok = inside(mid, loops[0])
    for h in loops[1:]:
        ok &= ~inside(mid, h)
    tri = tri[ok]
    e1, e2 = p[tri[:, 1]]-p[tri[:, 0]], p[tri[:, 2]]-p[tri[:, 0]]
    area = e1[:, 0]*e2[:, 1]-e1[:, 1]*e2[:, 0]
    tri = np.where((area < 0)[:, None], tri[:, ::-1], tri)[np.abs(area) > 1e-9]
    c, s = np.cos(uv_angle), np.sin(uv_angle)
    uv = np.stack([p[:, 0]*c+p[:, 1]*s, -p[:, 0]*s+p[:, 1]*c], 1)+uv0
    if height is None:
        zz, nn = np.full(len(p), z), np.broadcast_to(np.array(normal, float), (len(p), 3))
        if normal[2] < 0:
            tri = tri[:, ::-1]
    else:
        zz = height(p[:, 0], p[:, 1])+z
        e = .05
        gx = (height(p[:, 0]+e, p[:, 1])-height(p[:, 0]-e, p[:, 1]))/(2*e)
        gy = (height(p[:, 0], p[:, 1]+e)-height(p[:, 0], p[:, 1]-e))/(2*e)
        nn = np.stack([-gx, -gy, np.ones(len(p))], 1)
    colour = col(p) if callable(col) else col
    emit(np.c_[p, zz], nn, uv, mat, colour, tri, aux(p) if callable(aux) else aux)


def inside(q, loop):
    r = np.zeros(len(q), bool)
    for (x1, y1), (x2, y2) in zip(loop, np.roll(loop, -1, 0)):
        cross = (y1 > q[:, 1]) != (y2 > q[:, 1])
        r ^= cross & (q[:, 0] < (x2-x1)*(q[:, 1]-y1)/(y2-y1 if y2 != y1 else 1e-12)+x1)
    return r


def edge_distance(q, loop):
    d = np.full(len(q), 1e9)
    for a, b in zip(loop, np.roll(loop, -1, 0)):
        e = b-a
        t = np.clip(((q-a)@e)/max(e@e, 1e-12), 0, 1)
        d = np.minimum(d, np.linalg.norm(q-a-t[:, None]*e, axis=1))
    return d


# ---------------------------------------------------------------- solids

FACES = [(0, 1, 2, 1), (0, 1, 2, -1), (1, 2, 0, 1), (1, 2, 0, -1), (2, 0, 1, 1), (2, 0, 1, -1)]
_edge, _corner = [], []


def _template():
    """24 face corners of a chamfered cube plus the strips that join them."""
    sign, normal, face = [], [], []
    for axis, u, v, s in FACES:
        for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            q, m = np.zeros(3), np.zeros(3)
            q[axis], q[u], q[v], m[axis] = s, a, b*s, s
            sign.append(q), normal.append(m), face.append(axis)
    sign, normal, face = np.array(sign), np.array(normal), np.array(face)
    tri = [[f*4+k for k in t] for f in range(6) for t in ((0, 1, 2), (0, 2, 3))]
    # Chamfers: corners that share two signs meet along an edge.
    idx = {(tuple(sign[i]), int(face[i])): i for i in range(24)}
    for axis in range(3):
        u, v = (axis+1) % 3, (axis+2) % 3
        for su in (-1, 1):
            for sv in (-1, 1):
                c0, c1 = np.zeros(3), np.zeros(3)
                c0[axis], c1[axis] = -1, 1
                c0[u] = c1[u] = su
                c0[v] = c1[v] = sv
                q = [idx[tuple(c0), u], idx[tuple(c1), u], idx[tuple(c1), v], idx[tuple(c0), v]]
                e = np.cross(sign[q[1]]-sign[q[0]], normal[q[2]]-normal[q[0]])
                if e@(normal[q[0]]+normal[q[2]]) < 0:
                    q.reverse()
                tri += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1):
                key = (sx, sy, sz)
                t = [idx[key, 0], idx[key, 1], idx[key, 2]]
                tri.append(t if sx*sy*sz > 0 else t[::-1])
    return sign, normal, face, np.array(tri)


SIGN, NORMAL, FACE, SOLID = _template()


def boxes(centre, half, mat, col=(1, 1, 1), axes=None, bevel=.004, grain=0, skip='', aux=0., uv0=None):
    """Many chamfered boxes at once. `grain` is the axis that follows texture u; `skip` drops faces like '-z'."""
    centre = np.atleast_2d(np.asarray(centre, float))
    k = len(centre)
    half = np.broadcast_to(np.asarray(half, float), (k, 3))
    b = np.minimum(bevel, half.min(1)*.45)[:, None, None]
    local = SIGN[None]*(half[:, None]-b)+NORMAL[None]*b
    n = np.broadcast_to(NORMAL, (k, 24, 3))
    # Texture coordinates follow the grain on every face.
    o1, o2 = [a for a in range(3) if a != grain]
    uv = np.empty((k, 24, 2))
    for f in range(3):
        s = FACE == f
        if f == grain:
            uv[:, s, 0], uv[:, s, 1] = local[:, s, o1], local[:, s, o2]
        else:
            uv[:, s, 0], uv[:, s, 1] = local[:, s, grain], local[:, s, o1 if f == o2 else o2]
    uv += (rng.uniform(0, 4, (k, 1, 2)) if uv0 is None else np.asarray(uv0))
    if axes is not None:
        axes = np.broadcast_to(np.asarray(axes, float), (k, 3, 3))
        local, n = np.einsum('kij,kjl->kil', local, axes), np.einsum('kij,kjl->kil', n, axes)
    c = np.broadcast_to(np.asarray(col, float), (k, 3))
    a = np.broadcast_to(np.asarray(aux, float), (k,))
    tri = SOLID
    for s in skip.split():
        axis, sg = 'xyz'.index(s[1]), 1 if s[0] == '+' else -1
        gone = np.where(NORMAL[:, axis] == sg)[0]
        tri = tri[~np.isin(tri, gone).any(1)]
    index = (tri[None]+np.arange(k)[:, None, None]*24).reshape(-1, 3)
    emit(local+centre[:, None], n, uv.reshape(-1, 2), mat, np.repeat(c, 24, 0), index, np.repeat(a, 24))


def box(x0, x1, y0, y1, z0, z1, mat, col=(1, 1, 1), step=.45, bevel=.004, grain=None, skip='', aux=0., uv0=None):
    """One box; long faces are split so that baked light can change along them."""
    lo, hi = np.minimum([x0, y0, z0], [x1, y1, z1]), np.maximum([x0, y0, z0], [x1, y1, z1])
    size = hi-lo
    g = int(np.argmax(size)) if grain is None else grain
    if size.max() <= step*1.6 or step <= 0:
        return boxes((lo+hi)/2, size/2, mat, col, bevel=bevel, grain=g, skip=skip, aux=aux, uv0=uv0)
    b = min(bevel, size.min()*.45)
    o = rng.uniform(0, 4, 2) if uv0 is None else np.asarray(uv0, float)
    drop = skip.split()
    rim = {}
    for axis, u, v, s in FACES:
        if ('+' if s > 0 else '-')+'xyz'[axis] in drop:
            continue
        m, n = (max(2, int(np.ceil(size[w]/step))+1) for w in (u, v))
        a, c = np.linspace(lo[u]+b, hi[u]-b, m), np.linspace(lo[v]+b, hi[v]-b, n)
        A, C = np.meshgrid(a, c, indexing='ij')
        p = np.empty((m, n, 3))
        p[..., axis], p[..., u], p[..., v] = hi[axis] if s > 0 else lo[axis], A, C
        q = np.zeros(3)
        q[axis] = s
        o1, o2 = [w for w in range(3) if w != g]
        uv = np.stack([p[..., o1], p[..., o2]] if axis == g else [p[..., g], p[..., o1 if axis == o2 else o2]], -1)+o
        emit(p, np.broadcast_to(q, p.shape), uv.reshape(-1, 2), mat, col, grid_index(m, n, s < 0), aux)
        rim[axis, s] = (p, uv, q)
    # Chamfer strips between neighbouring faces.
    for axis in range(3):
        u, v = (axis+1) % 3, (axis+2) % 3
        for su in (-1, 1):
            for sv in (-1, 1):
                if (u, su) not in rim or (v, sv) not in rim:
                    continue
                pu, qu = _side(rim[u, su], u, v, sv, axis)
                pv, qv = _side(rim[v, sv], v, u, su, axis)
                p = np.stack([pu, pv], 1)
                e = np.cross(p[-1, 0]-p[0, 0], p[0, 1]-p[0, 0])
                nn = np.stack([np.broadcast_to(qu, pu.shape), np.broadcast_to(qv, pv.shape)], 1)
                uv = np.stack([np.repeat(pu[:, axis:axis+1], 2, 1), np.tile([0, b*1.4], (len(pu), 1))], -1)+o
                emit(p, nn, uv.reshape(-1, 2), mat, col, grid_index(len(pu), 2, e@(qu+qv) < 0), aux)
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1):
                if all((k, s) in rim for k, s in enumerate((sx, sy, sz))):
                    q = np.where([sx > 0, sy > 0, sz > 0], hi-b, lo+b)
                    t = np.array([[0, 1, 2]] if sx*sy*sz > 0 else [[0, 2, 1]])
                    emit(q+np.diag([sx, sy, sz])*b, np.diag([sx, sy, sz]), o, mat, col, t, aux)


def _side(face, axis, other, sign, along):
    p, _, q = face
    # The grid is indexed (u, v) for this face's own axes.
    u = (axis+1) % 3
    line = (p[-1] if sign > 0 else p[0]) if other == u else (p[:, -1] if sign > 0 else p[:, 0])
    return line, q


def frame_of(direction, up=(0, 0, 1)):
    """Rows: along, side, up — for beams that lie along `direction`."""
    d = np.asarray(direction, float)
    d = d/np.linalg.norm(d, axis=-1, keepdims=True)
    side = np.cross(np.broadcast_to(np.asarray(up, float), d.shape), d)
    side = side/np.maximum(np.linalg.norm(side, axis=-1, keepdims=True), 1e-9)
    return np.stack([d, side, np.cross(d, side)], -2)


def beam(a, b, width, height, mat, col=(1, 1, 1), bevel=.004, up=(0, 0, 1), aux=0.):
    """Square timbers from a to b (arrays allowed); width is sideways, height along `up`."""
    a, b = np.atleast_2d(np.asarray(a, float)), np.atleast_2d(np.asarray(b, float))
    half = np.stack([np.linalg.norm(b-a, axis=1)/2, np.broadcast_to(width/2, len(a)), np.broadcast_to(height/2, len(a))], 1)
    boxes((a+b)/2, half, mat, col, axes=frame_of(b-a, up), bevel=bevel, aux=aux)


def plankway(points, width, height, mat, col=(1, 1, 1), aux=0.):
    """One continuous bent board along a curve: width is sideways, height is upright."""
    p = np.asarray(points, float)
    d = np.gradient(p, axis=0)
    ax = frame_of(d)
    side, up = ax[:, 1]*width/2, ax[:, 2]*height/2
    run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    o = rng.uniform(0, 4, 2)
    k = max(2, int(max(width, height)/.09)+1)
    for a, b, n in ((side-up, side+up, side), (-side+up, -side-up, -side), (side+up, -side+up, up), (-side-up, side-up, -up)):
        t = np.linspace(0, 1, k)[None, :, None]
        q = p[:, None]+a[:, None]*(1-t)+b[:, None]*t
        uv = np.stack(np.broadcast_arrays(run[:, None], np.linspace(0, np.linalg.norm(b[0]-a[0]), k)[None]), -1)+o
        emit(q, np.broadcast_to(n[:, None], q.shape), uv.reshape(-1, 2), mat, col, grid_index(len(p), k), aux)
    for e, s in ((0, -1), (-1, 1)):
        q = p[e]+np.stack([-side[e]-up[e], side[e]-up[e], side[e]+up[e], -side[e]+up[e]])
        emit(q, np.broadcast_to(d[e]*s, (4, 3)), np.array([(0, 0), (width, 0), (width, height), (0, height)])+o, mat, np.asarray(col)*1.2, [[0, 1, 2], [0, 2, 3]], aux)


def rods(a, b, r0, r1, mat, col=(1, 1, 1), sides=10, caps='', cap=None, aux=0.):
    """Many straight round bars. caps: 'a', 'b' or 'ab'; cap = (material, tint) of the end discs."""
    a, b = np.atleast_2d(np.asarray(a, float)), np.atleast_2d(np.asarray(b, float))
    k = len(a)
    r0, r1 = np.broadcast_to(np.asarray(r0, float), k), np.broadcast_to(np.asarray(r1, float), k)
    ax = frame_of(b-a, (0.031, .017, 1))
    t = np.linspace(0, 2*np.pi, sides+1)
    ring = np.cos(t)[None, :, None]*ax[:, None, 1]+np.sin(t)[None, :, None]*ax[:, None, 2]
    p = np.stack([a[:, None]+ring*r0[:, None, None], b[:, None]+ring*r1[:, None, None]], 1)
    n = np.stack([ring, ring], 1)+((r0-r1)/np.linalg.norm(b-a, axis=1))[:, None, None, None]*ax[:, None, None, 0]
    length = np.linalg.norm(b-a, axis=1)
    uv = np.empty((k, 2, sides+1, 2))
    uv[:, 0, :, 0], uv[:, 1, :, 0] = 0, length[:, None]
    uv[..., 1] = t[None, None]*r0[:, None, None]
    uv += rng.uniform(0, 4, (k, 1, 1, 2))
    base = grid_index(2, sides+1, True)
    c = np.broadcast_to(np.asarray(col, float), (k, 3))
    step = 2*(sides+1)
    emit(p, n, uv.reshape(-1, 2), mat, np.repeat(c, step, 0), (base[None]+np.arange(k)[:, None, None]*step).reshape(-1, 3), aux)
    fan = np.array([[0, i, i+1] for i in range(1, sides-1)])
    for end in caps:
        o, s, r = (a, -1, r0) if end == 'a' else (b, 1, r1)
        disc = o[:, None]+ring[:, :-1]*r[:, None, None]
        q = np.stack([np.cos(t[:-1]), np.sin(t[:-1])], 1)[None]*r[:, None, None]+rng.uniform(0, 4, (k, 1, 2))
        m2, c2 = cap or (mat, col)
        c2 = np.repeat(np.broadcast_to(np.asarray(c2, float), (k, 3)), sides, 0)
        f = fan if s > 0 else fan[:, ::-1]
        emit(disc, np.broadcast_to(s*ax[:, None, 0], disc.shape), q.reshape(-1, 2), m2, c2, (f[None]+np.arange(k)[:, None, None]*sides).reshape(-1, 3), aux)


def tube(points, radius, mat, col=(1, 1, 1), sides=8, twist=0., aux=0., wobble=None, cap=False):
    """A round sweep along a curve; radius may change per point."""
    p = np.asarray(points, float)
    k = len(p)
    r = np.broadcast_to(np.asarray(radius, float), k)
    d = np.gradient(p, axis=0)
    d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
    n = np.cross(d[0], [.3, .2, 1.] if abs(d[0][2]) < .9 else [1., .1, 0])
    n /= np.linalg.norm(n)
    t = np.linspace(0, 2*np.pi, sides+1)
    rings, run = [], np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    for i in range(k):
        n = n-d[i]*(n@d[i])
        n /= np.linalg.norm(n)
        b = np.cross(d[i], n)
        a = t+twist*run[i]
        rr = r[i]*(1 if wobble is None else wobble(run[i], a))
        rings.append(p[i]+(np.cos(a)[:, None]*n+np.sin(a)[:, None]*b)*np.reshape(rr, (-1, 1) if np.ndim(rr) else ()))
    q = np.array(rings)
    uv = np.stack(np.meshgrid(run, t*float(np.mean(r)), indexing='ij'), -1)+rng.uniform(0, 4, 2)
    sheet(q, mat, col, uv=uv, aux=aux, closed=True, flip=True)
    if cap:
        for e, s in ((0, -1), (-1, 1)):
            f = np.array([[0, i, i+1] for i in range(1, sides-1)])
            emit(q[e, :-1], np.broadcast_to(d[e]*s, (sides, 3)), q[e, :-1, :2], mat, col, f if s > 0 else f[:, ::-1], aux)


def curve(points, step=.1):
    """Catmull-Rom through the points, resampled by distance."""
    p = np.asarray(points, float)
    q = np.concatenate([[2*p[0]-p[1]], p, [2*p[-1]-p[-2]]])
    out = []
    for i in range(1, len(q)-2):
        k = max(1, int(np.ceil(np.linalg.norm(q[i+1]-q[i])/step)))
        t = (np.arange(k)/k)[:, None]
        out.append(.5*(2*q[i]+(q[i+1]-q[i-1])*t+(2*q[i-1]-5*q[i]+4*q[i+1]-q[i+2])*t**2+(-q[i-1]+3*q[i]-3*q[i+1]+q[i+2])*t**3))
    return np.concatenate(out+[p[-1:]])


def lathe(profile, mat, col=(1, 1, 1), sides=20, centre=(0, 0, 0), aux=0., arc=(0, 2*np.pi), flat=False):
    """Turn a profile of (radius, height) around z."""
    pr = np.asarray(profile, float)
    if flat:
        for a, b in zip(pr, pr[1:]):
            lathe([a, b], mat, col, sides, centre, aux, arc)
        return
    t = np.linspace(*arc, sides+1)
    p = np.empty((len(pr), sides+1, 3))
    p[..., 0], p[..., 1], p[..., 2] = pr[:, :1]*np.cos(t), pr[:, :1]*np.sin(t), pr[:, 1:]
    sheet(p+np.asarray(centre), mat, col, aux=aux, flip=True, closed=abs(arc[1]-arc[0]-2*np.pi) < 1e-6)


def noise3(p, scale=1., seed=0):
    """Smooth value noise in -1…1."""
    p = np.asarray(p, float)*scale+seed*17.13
    i = np.floor(p).astype(int)
    f = p-i
    f = f*f*(3-2*f)
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                j = i+(dx, dy, dz)
                h = (j[..., 0]*73856093 ^ j[..., 1]*19349663 ^ j[..., 2]*83492791) & 0x7fffffff
                h = (h*1103515245+12345) & 0x7fffffff
                h = ((h ^ (h >> 13))*1274126177) & 0x7fffffff
                w = np.abs(1-dx-f[..., 0])*np.abs(1-dy-f[..., 1])*np.abs(1-dz-f[..., 2])
                out = out+w*((h % 65536)/32767.5-1)
    return out


def fbm(p, scale=1., octaves=4, seed=0, gain=.5):
    return sum(noise3(p, scale*2.03**k, seed+k)*gain**k for k in range(octaves))


def rock(centre, size, mat='rubble', col=(1, 1, 1), seed=0, detail=10, squash=.55, angle=0., boxy=.35, aux=0.):
    """A field stone: a cube pulled toward a sphere, then chipped by flat cuts."""
    lines = np.linspace(-1, 1, detail)
    r = np.random.default_rng(seed)
    cuts = [(lambda v: v/np.linalg.norm(v))(r.normal(0, 1, 3)) for _ in range(9)]
    depth = r.uniform(.62, .95, 9)
    for axis, u, v, s in FACES:
        A, B = np.meshgrid(lines, lines, indexing='ij')
        p = np.empty((detail, detail, 3))
        p[..., axis], p[..., u], p[..., v] = s, A, B
        ball = p/np.linalg.norm(p, axis=-1, keepdims=True)
        p = ball*(1-boxy)+p*boxy*.8
        for c, d in zip(cuts, depth):
            over = np.maximum(p@c-d, 0)
            p = p-over[..., None]*c*.92
        p = p+ball*fbm(ball*1.7, 1.4, 3, seed)[..., None]*.07
        ca, sa = np.cos(angle), np.sin(angle)
        p = p*np.asarray(size)
        p = p@np.array([[ca, sa, 0], [-sa, ca, 0], [0, 0, 1]])+np.asarray(centre)
        sheet(p, mat, col, flip=s < 0, aux=aux)


def facets(x, z, size, seed=0, tilt=.55):
    """Chipped-stone relief: each jittered cell is a small tilted plane."""
    u, v = np.asarray(x)/size, np.asarray(z)/size
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    h = lambda a, b, k: (np.sin(a*127.1+b*311.7+k*74.7+seed*13.7)*43758.5453) % 1
    best, out = np.full(np.shape(u), 9.), np.zeros(np.shape(u))
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            a, b = i+di, j+dj
            du, dv = u-a-h(a, b, 1), v-b-h(a, b, 2)
            d = du*du+dv*dv
            value = h(a, b, 3)-.5+tilt*((h(a, b, 4)-.5)*du+(h(a, b, 5)-.5)*dv)*2
            near = d < best
            best, out = np.where(near, d, best), np.where(near, value, out)
    return out


def hewn(x0, x1, z0, z1, y, mat='granite', col=(1, 1, 1), margin=.028, bulge=.022, lip=.012, step=.022, seed=0, chip=.055):
    """Pitch-faced masonry seen from -y: a smooth drafted margin around a chipped hump."""
    m, n = max(6, int((x1-x0)/step)), max(6, int((z1-z0)/step))
    X, Z = np.meshgrid(np.linspace(x0, x1, m), np.linspace(z0, z1, n), indexing='ij')
    e = np.minimum(np.minimum(X-x0, x1-X), np.minimum(Z-z0, z1-Z))
    q = np.stack([X, Z, np.zeros_like(X)+seed*3.7], -1)
    ragged = margin*(1+.45*fbm(q, 28., 2, seed+3))
    hump = np.clip((e-ragged)/.011, 0, 1)
    # Only the large breaks are modelled; the texture carries everything smaller.
    r = .74+.40*facets(X, Z, chip*1.3, seed)+.16*facets(X, Z, chip*.6, seed+7)+.14*fbm(q, 22., 2, seed)
    Y = y-lip*np.clip(e/.006, 0, 1)-hump*bulge*np.clip(r, .12, 1.4)
    # The drafted margin is clean and pale; dirt sits in the hollows of the rough middle.
    tone = (1+.05*fbm(q, 9., 3, seed+9))*(1.12-hump*(.34-.24*np.clip(r, 0, 1.2)))
    # Facing -y means ∂x × ∂z. For this layer `aux` says how broken the face is: the margin is dressed smooth.
    sheet(np.stack([X, Y, Z], -1), 'hewn' if mat == 'granite' else mat, np.asarray(col)*tone.reshape(-1, 1), uv=np.stack([X, Z], -1)+rng.uniform(0, 3, 2),
          aux=.12+.88*hump)


@contextmanager
def recolour(fn):
    """Repaint everything made inside: fn(world positions, normals, tints) → tints."""
    c = state['chunk']
    start = len(c.parts)
    yield
    for k in range(start, len(c.parts)):
        p, n, uv, m, col, a, t = c.parts[k]
        c.parts[k] = (p, n, uv, m, fn(p, n, col), a, t)


def studs(centre, normal, r, mat='plain', col=(.05, .05, .05), sides=8, height=.8, aux=0.):
    """Small domed nail heads."""
    centre = np.atleast_2d(np.asarray(centre, float))
    k = len(centre)
    ax = frame_of(np.broadcast_to(np.asarray(normal, float), (k, 3)), (.01, .02, 1))
    t, f = np.linspace(0, 2*np.pi, sides+1), np.array([0, .42, .75, 1])*np.pi/2
    ring = np.cos(t)[None, :, None]*ax[:, None, 1]+np.sin(t)[None, :, None]*ax[:, None, 2]
    p = centre[:, None, None]+r*(np.cos(f)[None, :, None, None]*ring[:, None]+height*np.sin(f)[None, :, None, None]*ax[:, None, None, 0])
    n = np.cos(f)[None, :, None, None]*ring[:, None]+np.sin(f)[None, :, None, None]*ax[:, None, None, 0]
    step = 4*(sides+1)
    emit(p, n, rng.uniform(0, 4, (k, 2)).repeat(step, 0), mat, np.repeat(np.broadcast_to(np.asarray(col, float), (k, 3)), step, 0),
         (grid_index(4, sides+1, True)[None]+np.arange(k)[:, None, None]*step).reshape(-1, 3), aux)


def plate(outline, thickness, mat, col=(1, 1, 1), holes=(), aux=0., step=.2):
    """A flat cut-out in local xz whose front faces -y; the back is left open."""
    o = np.asarray(outline, float)
    with at(axes=np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]])):
        polygon(o, mat, col, z=thickness, holes=holes, step=step, aux=aux)
    for loop, s in [(o, 1)]+[(np.asarray(h, float), -1) for h in holes]:
        area = np.sum(loop[:, 0]*np.roll(loop[:, 1], -1)-np.roll(loop[:, 0], -1)*loop[:, 1])
        q = loop if area*s > 0 else loop[::-1]
        r = np.roll(q, -1, 0)
        k = len(q)
        p = np.stack([np.c_[q[:, 0], np.full(k, -thickness), q[:, 1]], np.c_[r[:, 0], np.full(k, -thickness), r[:, 1]],
                      np.c_[r[:, 0], np.zeros(k), r[:, 1]], np.c_[q[:, 0], np.zeros(k), q[:, 1]]], 1)
        d = r-q
        n = np.stack([d[:, 1], np.zeros(k), -d[:, 0]], 1)
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        tri = (np.array([[0, 2, 1], [0, 3, 2]])[None]+np.arange(k)[:, None, None]*4).reshape(-1, 3)
        emit(p, np.repeat(n, 4, 0), np.zeros(2), mat, col, tri, aux)


def ellipse(cx, cy, rx, ry, n=24, phase=0.):
    t = np.linspace(0, 2*np.pi, n, endpoint=False)+phase
    return np.stack([cx+rx*np.cos(t), cy+ry*np.sin(t)], 1)
