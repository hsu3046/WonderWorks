# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
# Repairs the baked colours by place in space, so that a new bake can be repaired the same way.
#   blender --background --python paint.py -- near.glb painted.glb
import bmesh, bpy, heapq, sys
import numpy as np
from mathutils import Vector
from mathutils.kdtree import KDTree

source, target = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=source)
body = next(o for o in bpy.data.objects if o.type == 'MESH'); me = body.data
picture = next(l.from_node.image for l in body.active_material.node_tree.links if l.to_socket.name == 'Base Color')
S = picture.size[0]
raw = np.empty(S * S * 4, np.float32); picture.pixels.foreach_get(raw)
C = raw.reshape(S, S, 4)[..., :3].astype(np.float64).copy()   # row 0 is the bottom, as uv is

# Where every texel sits on the body.
me.calc_loop_triangles()
co = np.array([body.matrix_world @ v.co for v in me.vertices]); uv = np.empty(len(me.loops) * 2, np.float32)
me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2) * S - .5
P, N, inside, OF = np.zeros((S, S, 3)), np.zeros((S, S, 3)), np.zeros((S, S), bool), np.full((S, S), -1)
for number, t in enumerate(me.loop_triangles):
    a, b, c = uv[list(t.loops)]; q = co[list(t.vertices)]
    x0, y0 = np.floor(np.minimum(np.minimum(a, b), c)).astype(int); x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int)
    d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
    if abs(d) < 1e-9: continue
    X, Y = np.meshgrid(np.arange(max(0, x0), min(S, x1 + 1)), np.arange(max(0, y0), min(S, y1 + 1)))
    v = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / d; w = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / d
    k = (v > -.02) & (w > -.02) & (v + w < 1.02)
    X, Y, v, w = X[k], Y[k], v[k, None], w[k, None]
    P[Y, X] = q[0] * (1 - v - w) + q[1] * v + q[2] * w
    N[Y, X] = t.normal; inside[Y, X] = True; OF[Y, X] = number
x, y, z = P[..., 0], P[..., 1], P[..., 2]
print('texels on the body', inside.sum())

step = lambda v, a, b: np.clip((v - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((v - a) / (b - a), 0, 1))
light = lambda c: c @ np.array([.3, .59, .11])
def blend(mask, colour, k=1.):
    global C
    m = (np.asarray(mask, float) * k)[..., None]; C = C * (1 - m) + np.asarray(colour) * m
KINDS = np.array([[.62, .47, .40], [.80, .76, .71], [.21, .23, .31], [.10, .19, .38], [.20, .12, .11], [.20, .20, .21]])
kind = lambda c: np.array([0, 1, 2, 2, 3, 4])[((c[..., None, :] - KINDS) ** 2).sum(-1).argmin(-1)]  # skin wool coat hair trousers

# 1. Ragged borders around the neck: each texel takes the kind that most of its neighbours on the surface have.
neck = np.argwhere(inside & (z > 1.2) & (z < 1.385) & (abs(x) < .17) & (y < .14)); rng = np.random.default_rng(1)
pick = neck[rng.permutation(len(neck))[:60000]]
pc, pp, pn, pk = C[pick[:, 0], pick[:, 1]], P[pick[:, 0], pick[:, 1]], N[pick[:, 0], pick[:, 1]], None
pk = kind(pc); pk[pk == 4] = 2
tree = KDTree(len(pick))
for i, p in enumerate(pp): tree.insert(p, i)
tree.balance(); changed = 0
new = {}
own = kind(C[neck[:, 0], neck[:, 1]]); own[own == 4] = 2
for (r, c), mine in zip(neck, own):
    near = np.array([i for _, i, d in tree.find_n(P[r, c], 70) if d < .008])
    if len(near) < 12: continue
    near = near[pn[near] @ N[r, c] > .25]
    if len(near) < 8: continue
    votes = np.bincount(pk[near], minlength=5); best = votes.argmax()
    if best != mine and votes[best] > .55 * len(near): new[r, c] = np.median(pc[near][pk[near] == best], 0); changed += 1
for (r, c), colour in new.items(): C[r, c] = colour
print('neck texels', len(neck), 'moved to the other side of a border', changed)

# 2. Even cloth: one hue for the coat and one for the wool, with their own light and dark kept.
Y = light(C); k = kind(C); k[(k == 4) & (z > .985)] = 2   # half dark texels on a border belong to the coat
hand = (abs(x) > .515) & inside
coat = inside & (k == 2) & (z < 1.39) & (z > .9) & ~(hand & (abs(x) > .55))
blend(coat, np.array([.196, .226, .345]) * np.clip(Y / .235, .72, 1.3)[..., None], .85)
wool = inside & (k == 1) & (z < 1.39) & ~hand
blend(wool, np.array([.83, .785, .72]) * np.clip(Y / .765, .8, 1.06)[..., None], .8); wool_all = wool
# 2b. Where the wool ends and the coat begins. The bake had let the wool run over the inside of the right front, so the colours
# are no guide here. The shape is: between both lies a crease. From the middle of the chest and from the edges of the coat
# two crowds walk over the triangles, creases cost them most, and each triangle belongs to whoever is there first.
place = np.round(co, 6); _, same = np.unique(place, axis=0, return_inverse=True); same = same.reshape(-1); tri = np.array([t.vertices[:] for t in me.loop_triangles]); shared, mid, face = same[tri], co[tri].mean(1), np.array([t.normal[:] for t in me.loop_triangles]); side = np.sign(mid[:, 0])
edges, beside = {}, [[] for _ in tri]
for i, corner in enumerate(shared):
    for a, b in ((0, 1), (1, 2), (2, 0)): edges.setdefault((min(corner[a], corner[b]), max(corner[a], corner[b])), []).append(i)
for pair in edges.values():
    if len(pair) != 2: continue
    i, j = pair; way = mid[j] - mid[i]; bend = np.arccos(np.clip(face[i] @ face[j], -1, 1)) * (way @ (face[i] - face[j]) > 0); cost = np.linalg.norm(way) * .3 + max(0., bend - .1) ** 2; beside[i].append((j, cost)); beside[j].append((i, cost))
chest = (mid[:, 2] > .94) & (mid[:, 2] < 1.352) & (mid[:, 1] < .03) & (abs(mid[:, 0]) < .2); wool = chest & (abs(mid[:, 0]) < .03) & (face[:, 1] < -.6)
edge = chest & (mid[:, 2] < 1.3) & (abs(mid[:, 0]) > .045) & (abs(mid[:, 0]) < .1) & (face[:, 0] * side < -.55) | chest & (abs(mid[:, 0]) > .125)
owner, best = np.zeros(len(tri), int), np.full(len(tri), np.inf); crowd = [(0., int(i), k) for k, start in ((1, wool), (2, edge)) for i in np.where(start)[0]]; heapq.heapify(crowd)
while crowd:
    cost, i, k = heapq.heappop(crowd)
    if cost >= best[i]: continue
    best[i], owner[i] = cost, k
    for j, more in beside[i]:
        if chest[j] and cost + more < best[j]: heapq.heappush(crowd, (cost + more, j, k))
# A triangle between two of the other side goes over to them: what is left is a line and not a row of teeth.
for _ in range(6):
    votes = np.array([sum(1 if owner[j] == 1 else -1 if owner[j] == 2 else 0 for j, _ in beside[i]) for i in range(len(tri))]); turn = chest & (votes * np.where(owner == 1, 1, -1) < 0) & ~wool & ~edge & (owner > 0); owner[turn] = 3 - owner[turn]
who = np.where(OF >= 0, owner[OF], 0); Y = light(C); k = kind(C)
# On the inside of the coat lies the same cloth, in its own shade.
dark = step(-N[..., 0] * np.sign(x), .05, .5); inner = (who == 2) & (abs(x) < .1) & ((z > 1.) | (z > .93) & (dark > .3)) & (z < 1.352); navy = np.array([.196, .226, .345])
blend(inner & (k != 2), navy * np.clip(Y / .765, .8, 1.06)[..., None]); blend(inner * dark, navy * .8, .7)
sides = (who == 1) & (abs(x) > .045) & (z > .962) & (z < 1.3); blend(sides, np.array([.83, .785, .72]) * np.clip(Y / .765, .74, 1.04)[..., None])
print('texels of the lining', (inner & (k != 2)).sum(), 'and of the wool beside it', sides.sum())
# There the bumps and the shadows of the bake are wrong too, and wool does not shine.
def repair(socket, change):
    image = next(l.from_node.image for l in body.active_material.node_tree.links if l.to_node.type == socket and l.from_node.type == 'TEX_IMAGE'); W = image.size[0]; at = S // W
    px = np.empty(W * W * 4, np.float32); image.pixels.foreach_get(px); px = px.reshape(W, W, 4); small = lambda m: m.reshape(W, at, W, at).max((1, 3)); touched, known = change(px, small), small(inside)
    for _ in range(5):
        total, count = np.zeros((W, W, 4)), np.zeros((W, W))
        for ax, d in ((0, 1), (0, -1), (1, 1), (1, -1)): f = np.roll(touched, d, ax); total += np.roll(px, d, ax) * f[..., None]; count += f
        grow = ~known & ~touched & (count > 0); px[grow] = total[grow] / count[grow][:, None]; touched = touched | grow
    image.pixels.foreach_set(px.ravel()); image.update(); image.pack()
knit = (who == 1) & (z < 1.3) & (z > .962); crease = knit & (abs(x) > .04) | inner & (dark > .15)
def flat(px, small): m = small(crease); px[m, :3] = [.5, .5, 1]; return m
def dull(px, small):
    m, c = small(knit | wool_all), small(inner); px[m, 0] = np.maximum(px[m, 0], .8); px[m, 1] = .93; px[c, 0] = np.maximum(px[c, 0], .7); px[c, 1] = np.maximum(px[c, 1], .85); return m | c
repair('NORMAL_MAP', flat); repair('SEPARATE_COLOR', dull)
# 3. The back of the head is hair, whatever the patch under the knot brought along.
back = inside & (y > .055) & (z > 1.425) & (k != 3)
blend(back & ~((k == 0) & (abs(x) > .05)), [.20, .125, .115])
# 4. Between the fingers the bake looked into the dark.
fingers = inside & (abs(x) > .548)
flesh = np.median(C[fingers & (k == 0)], 0)
blend(fingers * step(-light(C), -.42, -.33), flesh * .86)

# 5. Skin: warmer and a little deeper, towards the chosen picture.
Y = light(C); warm = step(C[..., 0] - C[..., 2], .08, .16) * step(Y, .24, .36) * (1 - step(Y, .66, .74)) * inside * ((z > 1.29) | (abs(x) > .49))
C = np.where(warm[..., None] > 0, C * (1 - warm[..., None]) + np.clip(C * [1.07, .96, .885], 0, 1) * warm[..., None], C)

# 6. Eyes and lips. The face looks towards -y; its middle is a little off zero.
front = inside & (y < -.045) & (N[..., 1] < .2)
MID, EYE_X, EYE_Z = -.0018, .0352, 1.4684
def from_other_side(cx, cz, rx, rz):
    m = front * (1 - step(np.hypot((x - cx) / rx, (z - cz) / rz), .72, 1.))
    src = np.argwhere(front & (np.hypot((x - 2 * MID + cx) / rx, (z - cz) / rz) < 1.25)); t = KDTree(len(src))
    for i, (r, c) in enumerate(src): t.insert(P[r, c], i)
    t.balance(); out = C.copy()
    for r, c in np.argwhere(m > 0):
        found = t.find_n((2 * MID - x[r, c], y[r, c], z[r, c]), 4); w = np.array([1 / (d + 1e-5) for *_, d in found])
        out[r, c] = (C[src[[i for _, i, _ in found]][:, 0], src[[i for _, i, _ in found]][:, 1]] * w[:, None]).sum(0) / w.sum()
    blend(m, out)
from_other_side(MID - EYE_X, EYE_Z + .003, .031, .024)
for side in (-1, 1):
    dx, dz = x - (MID + side * EYE_X), z - EYE_Z; r = np.hypot(dx, dz)
    iris = np.array([.33, .185, .105]) * (1.15 - .75 * step(r, .0032, .0062) - .45 * step(dz, .0, .005))[..., None]
    blend(front * (1 - step(r, .0056, .0066)), iris, .95)
    blend(front * (1 - step(r, .0023, .0031)), [.03, .02, .02])
    blend(front * (1 - step(np.hypot(dx - .0017, dz - .0022), .0008, .0014)), [.95, .95, .95], .9)
w = np.clip(1 - ((x - MID) / .029) ** 2, 0, 1); dz = z - 1.4035
lips = front * (1 - step(dz / np.maximum(1e-4, .0095 * w ** .7), .7, 1.1)) * (1 - step(-dz / np.maximum(1e-4, .0140 * w ** .7), .7, 1.1)) * (w > 0)
blend(lips, np.array([.70, .355, .325]) * np.clip(light(C) / .5, .5, 1.2)[..., None], .62)

# Colours run on past the edges of the charts.
filled = inside.copy()
for _ in range(10):
    total, count = np.zeros_like(C), np.zeros((S, S))
    for ax, d in ((0, 1), (0, -1), (1, 1), (1, -1)):
        f = np.roll(filled, d, ax); total += np.roll(C, d, ax) * f[..., None]; count += f
    grow = ~filled & (count > 0); C[grow] = total[grow] / count[grow][:, None]; filled |= grow
raw = raw.reshape(S, S, 4); raw[..., :3] = np.clip(C, 0, 1); picture.pixels.foreach_set(raw.ravel()); picture.update(); picture.pack()
# Scraps of the ankles stick to the inside of the hems. A straight cut just above them leaves clean trouser legs.
bm = bmesh.new(); bm.from_mesh(me)
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=body.matrix_world.inverted() @ Vector((0, 0, .0125)), plane_no=(0, 0, 1), clear_inner=True)
bm.to_mesh(me); bm.free()
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=target, export_format='GLB', use_selection=True, export_yup=True, export_image_format='AUTO')
print('painted')
