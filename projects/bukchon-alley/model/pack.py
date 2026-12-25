"""Pack the baked lane for the page: quantised, split into byte planes, delta coded and gzipped.

The layout is read by src/lane.ts. World axes change here from z-up to three.js's y-up.
"""
# SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
import gzip
import json
import struct
from pathlib import Path

import numpy as np

r3 = lambda v: np.round(np.asarray(v, float), 3).tolist()


def turn(v):
    """(x, y, z) → (x, z, −y), for rows."""
    return np.asarray(v, float)@np.array([[1, 0, 0], [0, 0, -1.], [0, 1, 0]])


def zigzag(d):
    d = d.astype('i8')
    return ((d << 1) ^ (d >> 63)).astype('u8')


def planes16(v):
    """Delta coded 16-bit values as a low and a high byte plane."""
    d = np.diff(v.astype('i8'), prepend=0)
    d = ((d+32768) & 65535)-32768
    z = zigzag(d).astype('u2')
    return (z & 255).astype('u1').tobytes()+(z >> 8).astype('u1').tobytes()


def plane8(v):
    return np.diff(v.astype('i2'), prepend=0).astype('u1').tobytes()


def shared_exponent(v):
    """RGBE: three mantissas and one exponent."""
    v = np.maximum(v, 0)
    top = v.max(1)
    e = np.clip(np.ceil(np.log2(np.maximum(top, 2.**-14)*(256/255))), -14, 15)
    return np.c_[np.clip(np.round(v/2.**e[:, None]*255), 0, 255), e+128].astype('u1')


def indices(i):
    """Each index as its distance below the highest one seen so far plus one."""
    f = i.reshape(-1).astype('i8')
    top = np.maximum.accumulate(np.r_[-1, f])[:-1]+1
    d = top-f
    assert d.min() >= 0
    return b''.join(((d >> s) & 255).astype('u1').tobytes() for s in (0, 8, 16))


def compact(i, *arrays):
    """Drop unused vertices and number the rest in the order the triangles meet them."""
    f = i.reshape(-1)
    first = np.full(int(f.max())+1, len(f), 'i8')
    np.minimum.at(first, f, np.arange(len(f)))
    used = np.flatnonzero(first < len(f))
    order = used[np.argsort(first[used], kind='stable')]
    back = np.full(len(first), -1, 'i8')
    back[order] = np.arange(len(order))
    return back[i], [a[order] for a in arrays]


def encode(name, p, n, uv, mat, tint, aux, sky, lamp, tri):
    from street import ground
    tri, (p, n, uv, mat, tint, aux, sky, lamp) = compact(tri, p, n, uv, mat, tint, aux, sky, lamp)
    # Rain splashes the foot of every wall; the page needs to know how far up a point is.
    rise = np.clip(np.round((p[:, 2]-ground(p[:, 0], p[:, 1]))/.02), 0, 127)
    p, n = turn(p), turn(n)
    lo = p.min(0)
    size = float((p.max(0)-lo).max())+1e-6
    reach = float(np.abs(uv).max())+1e-6
    out = [planes16(np.round((p[:, k]-lo[k])/size*65535)) for k in range(3)]
    out.append(plane8(mat))
    n = n/np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    side = np.where(aux >= 2, 63+np.clip((aux-2)*4, 1, 64), np.clip(aux, -1, 1)*62)
    out += [plane8(np.round(v).astype('i2')) for v in (*(n.T*127), side)]
    out += [planes16(np.round(uv[:, k]/reach*32767)) for k in range(2)]
    out += [plane8(np.round(np.sqrt(np.clip(tint[:, k]/4, 0, 1))*255)) for k in range(3)]
    out += [plane8(np.round(np.sqrt(np.clip(sky[:, k], 0, 1))*255)) for k in range(3)]
    out += [plane8(v) for v in shared_exponent(lamp).T]
    out.append(plane8(rise.astype('i2')))
    out.append(indices(tri))
    info = dict(name=name, vertices=len(p), indices=tri.size, origin=r3(lo), size=round(size, 5), uv=round(reach, 5))
    return info, b''.join(out)


def lamps():
    """Position, strength and colour of every artificial light, for sheen and relief."""
    from hanok import lights
    out = []
    for d in lights:
        p = np.asarray(d['p'], float)
        for o, axes in reversed(d.get('frame', [])):
            p = o+p@axes
        out.append(dict(at=r3(turn(p)), power=round(float(d['w']), 1), colour=r3(d['c'][:3])))
    return out


def sign_light(corners, p, n, sky, lamp):
    """The light on the wall a sign hangs on: the nearest vertices that face the same way."""
    q = np.asarray(corners, float)
    face = np.cross(q[1]-q[0], q[3]-q[0])
    face /= np.linalg.norm(face)
    near = np.flatnonzero(np.abs(p-q.mean(0)).max(1) < max(.5, np.ptp(q, 0).max()))
    near = near[n[near]@face > .6]
    if not len(near):
        return dict(sky=[.3, .3, .3], lamp=[.02, .016, .01])
    d = np.linalg.norm(p[near]-q.mean(0), axis=1)
    w = 1/(d+.03)**2
    return dict(sky=r3(w@sky[near]/w.sum()), lamp=np.round(w@lamp[near]/w.sum(), 5).tolist())


CELL, WIDTH, DEPTH, X0, Y0 = .1, 740, 730, -29., -28.


def scatter(p, tri, step, near=None):
    """Points at most `step` apart on every triangle; pieces that `near` turns down on the way are left out."""
    q, out = p[tri], []
    while len(q):
        long = np.linalg.norm(q-np.roll(q, -1, 1), axis=2)
        if near:
            keep = near(q.mean(1), long.max(1))
            q, long = q[keep], long[keep]
        done = long.max(1) < step
        out.append(q[done].mean(1) if near else q[done].reshape(-1, 3))
        q, long = q[~done], long[~done]
        k = long.argmax(1)
        r = np.arange(len(q))
        a, b, c = q[r, k], q[r, (k+1) % 3], q[r, (k+2) % 3]
        m = (a+b)/2
        q = np.concatenate([np.stack([a, m, c], 1), np.stack([m, b, c], 1)])
    return np.concatenate(out)


# The way to the hanok, south, north past the gate and the blind alley, as boxes; the hill and the street to the east
# follow the edges of their roads, so that nobody ends up between two houses.
LANES = [(-25.3, -7., 2.2, 7.4), (-13.4, -7., -13.5, 7.), (-7.4, -2.2, 0., 16.5), (-6., 1.2, 4., 12.5), (-7.5, 12.7, 1., 6.), (-13.6, -5.65, -15.6, -13.4)]
FARTHEST = dict(north=44., east=41.)


def on_road(x, y):
    from beyond import NORTH_E, NORTH_W, SOUTH_N, SOUTH_S
    inside = np.zeros(x.shape, bool)
    for loop, open_ in ((NORTH_W+NORTH_E[::-1], y < FARTHEST['north']), (SOUTH_S+SOUTH_N[::-1], x < FARTHEST['east'])):
        odd = np.zeros(x.shape, bool)
        for (ax, ay), (bx, by) in zip(loop, loop[1:]+loop[:1]):
            if ay != by:
                odd ^= ((ay > y) != (by > y)) & (x < ax+(y-ay)/(by-ay)*(bx-ax))
        inside |= odd & open_
    return inside


def walk(p, n, tri, panes, start=(-9.3, 3.4)):
    """Metres to the nearest obstacle and the height of the ground, on a 10 cm grid; row 0 is the north end."""
    from street import ground
    region = lambda v: (v[:, 0] > X0) & (v[:, 0] < X0+WIDTH*CELL) & (v[:, 1] > Y0) & (v[:, 1] < Y0+DEPTH*CELL)
    ways = np.array(LANES+[(-7.8, 8., 10., 45.), (-16., 42., -28., -9.)])

    def near(c, size):
        """Whether a piece of this size round this middle can stand in the way of a body on the lanes."""
        aside = np.maximum(np.maximum(ways[:, 0]-c[:, :1], c[:, :1]-ways[:, 1]), np.maximum(ways[:, 2]-c[:, 1:2], c[:, 1:2]-ways[:, 3])).min(1)
        up = c[:, 2]-ground(c[:, 0], c[:, 1])
        return (aside < size+.1) & (up < 2+size) & (up > -.3-size*1.1)
    v = scatter(p, tri, .05, near)
    q = np.concatenate([np.asarray(k, float)[None] for _, k in panes])
    v = np.concatenate([v, scatter(q.reshape(-1, 3), (np.array([[0, 1, 2], [0, 2, 3]])[None]+np.arange(len(q))[:, None, None]*4).reshape(-1, 3), .05, near)])
    v = v[region(v)]
    base = ground(v[:, 0], v[:, 1])
    cell = ((v[:, 0]-X0)/CELL).astype(int)+((v[:, 1]-Y0)/CELL).astype(int)*WIDTH
    # The floor is the highest thing a foot could step on; steps and kerbs are lower than 24 cm.
    low = np.abs(v[:, 2]-base) < .24
    floor = np.full(WIDTH*DEPTH, -9.)
    np.maximum.at(floor, cell[low], v[low, 2])
    body = (v[:, 2] > np.maximum(floor[cell], base-.24)+.26) & (v[:, 2] < base+1.9)
    solid = np.bincount(cell[body], minlength=WIDTH*DEPTH) > 0
    solid |= floor < -8
    solid = solid.reshape(DEPTH, WIDTH)
    # Yards and gaps between houses are not part of the walk.
    y, x = np.mgrid[:DEPTH, :WIDTH]*CELL
    x, y = x+X0+CELL/2, y+Y0+CELL/2
    solid |= ~np.any([(x > a) & (x < b) & (y > c) & (y < d) for a, b, c, d in LANES], axis=0) & ~on_road(x, y)
    floor = floor.reshape(DEPTH, WIDTH)
    # Exact enough: distance by growing a disc.
    room = np.zeros((DEPTH, WIDTH))
    grown = solid.copy()
    pad = np.pad(solid, 20, constant_values=True)
    dy, dx = np.mgrid[-20:21, -20:21]
    room[:] = 2.
    for i, j in sorted(zip(dy.ravel(), dx.ravel()), key=lambda k: -(k[0]**2+k[1]**2)):
        d = np.hypot(i, j)*CELL
        if d < 2:
            room[pad[20+i:20+i+DEPTH, 20+j:20+j+WIDTH]] = d
    # Only what can be reached on foot from the junction counts.
    free = room > .30
    seen = np.zeros_like(free)
    seen[int((start[1]-Y0)/CELL), int((start[0]-X0)/CELL)] = True
    while True:
        more = seen.copy()
        more[1:] |= seen[:-1]
        more[:-1] |= seen[1:]
        more[:, 1:] |= seen[:, :-1]
        more[:, :-1] |= seen[:, 1:]
        more &= free
        if (more == seen).all():
            break
        seen = more
    edge = seen.copy()
    for _ in range(4):
        edge[1:] |= edge[:-1].copy()
        edge[:-1] |= edge[1:].copy()
        edge[:, 1:] |= edge[:, :-1].copy()
        edge[:, :-1] |= edge[:, 1:].copy()
    room = np.where(edge, room, 0)
    print(f'walkable {seen.sum()*CELL**2:.0f} m2')
    low, step = -1.2, .012
    for _ in range(6):
        gap = floor < -8
        around = np.stack([np.roll(floor, s, a) for s, a in ((1, 0), (-1, 0), (1, 1), (-1, 1))])
        floor = np.where(gap, around.max(0), floor)
    # A foot takes a kerb over a stride, so the eyes rise along a short ramp.
    for _ in range(2):
        p5 = np.pad(floor, 2, mode='edge')
        w5 = np.pad(edge, 2).astype(float)
        total = sum(p5[2+a:2+a+DEPTH, 2+b:2+b+WIDTH]*w5[2+a:2+a+DEPTH, 2+b:2+b+WIDTH] for a in range(-2, 3) for b in range(-2, 3))
        count = sum(w5[2+a:2+a+DEPTH, 2+b:2+b+WIDTH] for a in range(-2, 3) for b in range(-2, 3))
        floor = np.where(edge, total/np.maximum(count, 1), floor)
    height = np.clip(np.round((floor-low)/step), 0, 255).astype('u1')
    info = dict(x=X0, z=round(-(Y0+DEPTH*CELL), 3), cell=CELL, width=WIDTH, depth=DEPTH, low=low, step=step)
    return info, np.round(room[::-1]*100).astype('u1').tobytes()+height[::-1].tobytes(), room, seen


def calm(v, i, n, m, rounds=3, grip=.20):
    """Average the grain of the light over neighbours that face the same way and are about as bright."""
    e = np.concatenate([i[:, [0, 1]], i[:, [1, 2]], i[:, [2, 0]]]).astype('i8')
    e = np.unique(np.concatenate([e[:, 0]*len(v)+e[:, 1], e[:, 1]*len(v)+e[:, 0]]))
    s, t = e//len(v), e % len(v)
    same = np.clip((np.einsum('ij,ij->i', n[s], n[t])-.85)/.10, 0, 1)
    s, t, same = s[same > 0], t[same > 0], same[same > 0]
    road = m[s] == 5
    v = v.astype(float)
    for k in range(rounds+7):
        if k == rounds:
            s, t, same = s[road], t[road], same[road]
        level = v.mean(1)
        w = same*np.exp(-((level[s]-level[t])/(grip*.5*(level[s]+level[t])+2e-4))**2)
        total = 1+np.bincount(s, w, len(v))
        for c in range(v.shape[1]):
            v[:, c] = (v[:, c]+np.bincount(s, w*v[t, c], len(v)))/total
    return v.astype('f4')


def pack(source, folder):
    import kit
    import parts
    import props
    import tree
    from gate import signs
    from union import panes
    parts.build()
    d = np.load(source, allow_pickle=False)
    p, n, uv, m, c, a, i, sky, lamp = (d[k] for k in ('p', 'n', 'uv', 'm', 'c', 'a', 'i', 'sky', 'lamp'))
    dark = d['dark'] if 'dark' in d else np.zeros(len(p), bool)
    # Points without a direction of their own take that of their faces.
    face = np.cross(p[i[:, 1]].astype(float)-p[i[:, 0]], p[i[:, 2]].astype(float)-p[i[:, 0]])
    bare = np.linalg.norm(n, axis=1) < .5
    mean = np.stack([sum(np.bincount(i[:, k], face[:, c], len(p)) for k in range(3)) for c in range(3)], 1)
    size = np.linalg.norm(mean, axis=1, keepdims=True)
    n = np.where(bare[:, None], np.where(size > 1e-12, mean/np.maximum(size, 1e-12), [0, 0, 1.]), n)
    infos, blobs, dropped = [], [], 0
    for name, (lo, hi) in zip(d['names'], d['span']):
        name = str(name)
        if name == 'wires':
            continue
        fresh = kit.chunks[name].arrays() if name in kit.chunks else None
        mat, col, aux, uvs = [fresh[k] for k in ('m', 'c', 'a', 'uv')] if fresh is not None and len(fresh['p']) == hi-lo else (m[lo:hi], c[lo:hi], a[lo:hi], uv[lo:hi])
        if fresh is None or len(fresh['p']) != hi-lo:
            print('kept baked colours:', name)
        t = i[(i[:, 0] >= lo) & (i[:, 0] < hi)].astype('i8')-lo
        for light, grip in ((sky, .20), (lamp, .30)):
            light[lo:hi] = calm(light[lo:hi], t, n[lo:hi], m[lo:hi], grip=grip)
        print(name, end=' ', flush=True)
        # Drop what lies buried in other parts. A face counts as buried when the mesh around it is
        # dark too and it is small, because light reaches only the corners that were measured.
        deep = dark[lo:hi].copy()
        for _ in range(2):
            lit = ~deep[t].all(1)
            deep[t[lit]] = False
        q = p[lo:hi][t]
        long = np.linalg.norm(q-np.roll(q, 1, 1), axis=2).max(1)
        keep = ~(deep[t].all(1) & (long < .09))
        keep &= np.linalg.norm(np.cross(q[:, 1]-q[:, 0], q[:, 2]-q[:, 0]), axis=1) > 1e-9
        dropped += int((~keep).sum())
        info, blob = encode(name, p[lo:hi], n[lo:hi], uvs, mat, col, aux, sky[lo:hi], lamp[lo:hi], t[keep])
        infos.append(info), blobs.append(blob)
    L = tree.leaves()
    k = len(L['p'])
    quad = (np.array([[0, 1, 2], [0, 2, 3]])[None]+np.arange(k//4)[:, None, None]*4).reshape(-1, 3)
    info, blob = encode('leaves', L['p'], L['n'], L['uv'], np.zeros(k), L['tint'], np.zeros(k), np.repeat(L['sky'][:, None], 3, 1), L['lamp'], quad)
    infos.append(info), blobs.append(blob)
    solid = np.concatenate([np.arange(lo, hi) for name, (lo, hi) in zip(d['names'], d['span']) if str(name) not in ('wires', 'pollard')])
    chosen = np.zeros(len(p), bool)
    chosen[solid] = True
    grid, cells, room, seen = walk(p.astype(float), n, i[chosen[i].all(1)].astype('i8'), panes)
    np.savez(Path(source).with_name('walk.npz'), room=room, seen=seen)
    blobs.append(cells)
    head = dict(chunks=infos, lamps=lamps(), walk=grid, panes=[dict(kind=kind, at=r3(turn(q))) for kind, q in panes], signs=[dict(name=s['name'], at=r3(turn(s['corners'])), **sign_light(s['corners'], p, n, sky, lamp)) for s in signs],
                wires=[dict(r=round(float(w), 4), at=r3(turn(q))) for q, w in props.spans])
    text = json.dumps(head, separators=(',', ':')).encode()
    raw = struct.pack('<I', len(text))+text+b''.join(blobs)
    out = Path(folder)
    out.mkdir(parents=True, exist_ok=True)
    data = gzip.compress(raw, 9, mtime=0)
    (out/'lane.bin').write_bytes(data)
    total = sum(v['vertices'] for v in infos), sum(v['indices'] for v in infos)//3
    print(f'packed {total[0]} vertices, {total[1]} triangles, dropped {dropped}; {len(raw)/1e6:.1f} MB raw, {len(data)/1e6:.2f} MB gzip')
