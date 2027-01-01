# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
# Where one cloth ends and the next begins, for paint.py and plain.py. A picture that says "coat" or "wool" for each texel has a row
# of teeth for an edge. Here every texel learns how far away the edge is, on one smooth line, and the page draws the line from that.
import heapq
import numpy as np

REACH = .008   # the picture of distances goes this far to either side, in metres

def triangles(me, co):
    """Corners of each triangle with points at one place taken as one, its middle, the way it faces, and its neighbours with the cost of going there: creases cost most."""
    place = np.round(co, 6); _, same = np.unique(place, axis=0, return_inverse=True); same = same.reshape(-1)
    tri = np.array([t.vertices[:] for t in me.loop_triangles]); mid = co[tri].mean(1); face = np.cross(co[tri[:, 1]] - co[tri[:, 0]], co[tri[:, 2]] - co[tri[:, 0]]); face /= np.maximum(np.linalg.norm(face, axis=1), 1e-12)[:, None]
    edges, beside = {}, [[] for _ in tri]
    for i, corner in enumerate(same[tri]):
        for a, b in ((0, 1), (1, 2), (2, 0)): edges.setdefault((min(corner[a], corner[b]), max(corner[a], corner[b])), []).append(i)
    for pair in edges.values():
        if len(pair) != 2: continue
        i, j = pair; way = mid[j] - mid[i]; bend = np.arccos(np.clip(face[i] @ face[j], -1, 1)) * (way @ (face[i] - face[j]) > 0)
        cost = np.linalg.norm(way) * .3 + max(0., bend - .1) ** 2; beside[i].append((j, cost)); beside[j].append((i, cost))
    return same, tri, mid, face, beside

def crowds(beside, where, starts):
    """From each start a crowd walks over the triangles. Each triangle belongs to whoever is there first: 1, 2, 3 … or 0 where nobody came."""
    owner, best = np.zeros(len(beside), int), np.full(len(beside), np.inf); queue = [(0., int(i), k + 1) for k, s in enumerate(starts) for i in np.where(s & where)[0]]; heapq.heapify(queue)
    while queue:
        cost, i, k = heapq.heappop(queue)
        if cost >= best[i]: continue
        best[i], owner[i] = cost, k
        for j, more in beside[i]:
            if where[j] and cost + more < best[j]: heapq.heappush(queue, (cost + more, j, k))
    return owner

def even(P, where, values, valid, sigma, cell=.0015):
    """The mean of `values` around each texel in `where`, over the texels that are `valid`, and how many of those lie there. Works in space, so it goes on across the charts."""
    values = np.asarray(values, float); p = P[where | valid]; low = p.min(0) - 3 * sigma; n = np.ceil((p.max(0) + 3 * sigma - low) / cell).astype(int) + 2; values = values.reshape(*values.shape[:2], -1); C = values.shape[-1]
    # Each place counts once, however fine the picture is there.
    size = int(np.prod(n)); g = (P[valid] - low) / cell; i = np.floor(g).astype(np.int32); f = (g - i).astype(np.float32); v = values[valid].astype(np.float32); corners = [np.array([k & 1, k >> 1 & 1, k >> 2]) for k in range(8)]
    spot = [(np.ravel_multi_index((i + o).T, n), np.prod(np.where(o, f, 1 - f), 1)) for o in corners]; lay = lambda c: sum(np.bincount(at, w if c is None else w * v[:, c], size).astype(np.float32) for at, w in spot)
    r = int(np.ceil(3 * sigma / cell)); kernel = np.exp(-.5 * (np.arange(-r, r + 1) * cell / sigma) ** 2).astype(np.float32); kernel /= kernel.sum()
    def blur(f):
        # The border is empty for more than the width of the kernel, so nothing has to come round from the other side.
        f = f.reshape(n)
        for ax in range(3):
            to = np.zeros_like(f); a, b = np.moveaxis(f, ax, 0), np.moveaxis(to, ax, 0)
            for s, k in enumerate(kernel): d = s - r; b[max(0, -d):len(b) - max(0, d)] += k * a[max(0, d):len(a) - max(0, -d)]
            f = to
        return f.ravel()
    many = lay(None); full = np.minimum(1, many); scale = full / np.maximum(many, 1e-9); count = blur(full); q = P[where]; g = (q - low) / cell; i = np.floor(g).astype(np.int32); f = (g - i).astype(np.float32)
    at = [(np.ravel_multi_index((i + o).T, n), np.prod(np.where(o, f, 1 - f), 1)) for o in corners]; look = lambda grid: sum(grid[k] * w for k, w in at); b = look(count)
    return np.stack([look(blur(lay(c) * scale)) for c in range(C)], -1) / np.maximum(b, 1e-9)[:, None], b

_x = np.linspace(-4, 4, 4001); _cdf = np.cumsum(np.exp(-_x ** 2 / 2)); _cdf /= _cdf[-1]
def edges(P, part, regions, sigma=.006, cell=.002, kinds=4):
    """For each kind of `part` how far each texel lies within (+) or outside (-) of it, in metres. Smoothing rounds every tooth off, and across a
    straight edge the smoothed share tells the distance. A place belongs to the kind that leads, so that no gap opens where three meet. A last one tells how far skin is, whatever lies between."""
    d = np.stack([np.where(part == i, REACH, -REACH) for i in [*range(kinds), 0]]).astype(float)
    for where in regions:
        share, _ = even(P, where, np.stack([part == i for i in range(kinds)], -1), where, sigma, cell)
        for i in range(kinds): d[i][where] = np.clip(np.interp((1 + share[:, i] - np.delete(share, i, 1).max(1)) / 2, _cdf, _x) * sigma, -REACH, REACH)
        d[kinds][where] = np.clip(np.interp(share[:, 0], _cdf, _x) * sigma, -REACH, REACH)
    return d

step = lambda v, a, b: np.clip((v - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((v - a) / (b - a), 0, 1))
line = lambda c: np.where(c <= .04045, c / 12.92, ((np.clip(c, 0, 1) + .055) / 1.055) ** 2.4)
back = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 0) ** (1 / 2.4) - .055)
GREY = .3   # the light of cloth that is neither in shadow nor bright. src/dressed.ts reads the picture against it.

def undress(C, P, inside, part, d, trunk, throat, true, rough=0.):
    """The colours of the body without the colours of its clothes: cloth keeps only its light and dark, as a grey, so that no old edge is left in the picture.
    `part` is 0 for skin, `true` says where a texel is painted in the colour of its part, `throat` is where skin and cloth meet, `rough` where the bake was torn and its light and dark are of no use."""
    lum = line(C) @ np.array([.2126, .7152, .0722]); cloth = inside & (part > 0); usual = np.array([1.] + [float(np.median(lum[inside & (part == i) & true])) if (inside & (part == i) & true).any() else 1. for i in (1, 2, 3)]); print('middle light of the cloths', usual[1:].round(4))
    near = np.where(trunk, abs(d[:-1]).min(0), 1.); shade = np.ones(part.shape); shade[cloth] = np.clip(lum[cloth] / usual[part[cloth]], .25, 1.6)
    # Right at an edge the painted light belongs to the other cloth as often as not. There it comes from a little further in.
    sure = trunk & cloth & (near > .004) & true; filled, there = even(P, trunk, shade, sure, .006, .002); keep = np.where(sure, step(near, .004, .0075), 0.)[trunk]; wide, _ = even(P, trunk, shade, sure, .02, .005); shade[trunk] = shade[trunk] * keep + np.where(there > .01, filled[:, 0], wide[:, 0]) * (1 - keep); shade = shade * (1 - rough) + rough
    # Lone bright dots along the seams of the picture are leftovers of the other cloth.
    mean, _ = even(P, trunk, shade, cloth & trunk, .003); shade[trunk] = np.minimum(shade[trunk], mean[:, 0] * 1.08)
    # Skin goes on for a little under the cloth, without the red and the white that had run into it.
    pure = throat & (part == 0) & (d[0] > .004) & true & (C[..., 0] - C[..., 2] > .15) & (C[..., 0] < .8); skin, there = even(P, throat, C, pure, .006); old = np.where(part == 0, step(d[0], .003, .007) * true, 0.)[throat][:, None]
    out = np.where(cloth[..., None], back(GREY * shade)[..., None], C); under = np.where(there[:, None] > .004, C[throat] * old + skin * (1 - old), np.median(C[pure], 0)); out[throat] = np.where((d[-1][throat] > -.005)[:, None], under, out[throat])
    return out, np.where(cloth, step(-d[-1], .006, .0078), 0.)

def sheet(d, shaded, inside, bleed):
    """The picture for the page: how far inside coat and wool, and whether the other picture holds cloth or skin."""
    S = len(inside); full = bleed(np.stack([d[1] / REACH * .5 + .5, d[2] / REACH * .5 + .5, shaded], -1), inside, 12); half = np.clip(full.reshape(S // 2, 2, S // 2, 2, 3).mean((1, 3)), 0, 1)
    half[..., 2] = np.round(half[..., 2] * 15) / 15; return np.concatenate([half, np.ones((S // 2, S // 2, 1))], -1).astype(np.float32)

def smooth_points(co, same, tri, weight, rounds):
    """Lets the points in `weight` settle between their neighbours, so that folds go and the shape stays."""
    n = same.max() + 1; p = np.zeros((n, 3)); p[same] = co; w = np.zeros(n); w[same] = weight; t = same[tri]; a = np.concatenate([t[:, 0], t[:, 1], t[:, 2], t[:, 1], t[:, 2], t[:, 0]]); b = np.concatenate([t[:, 1], t[:, 2], t[:, 0], t[:, 0], t[:, 1], t[:, 2]])
    many = np.maximum(np.bincount(a, minlength=n), 1)
    for k in range(rounds):
        mean = np.stack([np.bincount(a, p[b, c], n) for c in range(3)], -1) / many[:, None]; p += (mean - p) * (w * (.5 if k % 2 == 0 else -.34))[:, None]   # a step back after each step keeps the volume (Taubin 1995)
    return p[same]
