# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
# Repairs the baked colours by place in space, so that a new bake can be repaired the same way.
#   blender --background --python paint.py -- near.glb painted.glb parts.png
# The second picture is for the page, which dresses her anew: how far each texel lies inside the coat (red) and inside the wool (green),
# and whether the first picture holds the light and dark of cloth there or skin (blue).
import bmesh, bpy, os, sys
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from borders import crowds, edges, sheet, smooth_points, triangles, undress
from texels import around, bleed, texels

source, target, parts = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=source)
body = next(o for o in bpy.data.objects if o.type == 'MESH'); me = body.data
picture = next(l.from_node.image for l in body.active_material.node_tree.links if l.to_socket.name == 'Base Color')
S = picture.size[0]
raw = np.empty(S * S * 4, np.float32); picture.pixels.foreach_get(raw)
C = raw.reshape(S, S, 4)[..., :3].astype(np.float64).copy()   # row 0 is the bottom, as uv is

# Where every texel sits on the body.
P, N, inside, OF, co = texels(body, S)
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
SURE = .009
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
same, tri, mid, face, beside = triangles(me, co); side = np.sign(mid[:, 0])
chest = (mid[:, 2] > .94) & (mid[:, 2] < 1.352) & (mid[:, 1] < .03) & (abs(mid[:, 0]) < .2); wool = chest & (abs(mid[:, 0]) < .03) & (face[:, 1] < -.6)
edge = chest & (mid[:, 2] < 1.3) & (abs(mid[:, 0]) > .045) & (abs(mid[:, 0]) < .1) & (face[:, 0] * side < -.55) | chest & (abs(mid[:, 0]) > .125)
# Around the neck there are three, and the bake had spilled wool over the collar. Only what lies well within one colour is sure of itself there.
count = np.maximum(np.bincount(OF[inside], minlength=len(tri)), 1); mean = np.stack([np.bincount(OF[inside], C[inside][:, e], len(tri)) for e in range(3)], -1) / count[:, None]; tone = kind(mean); tone[tone == 4] = 2; tone[tone == 3] = 0
neck_ = (mid[:, 2] > 1.3) & (mid[:, 2] < 1.43) & (abs(mid[:, 0]) < .17); ring = np.where(neck_)[0]; tree = KDTree(len(ring))
for i, t in enumerate(ring): tree.insert(mid[t], i)
tree.balance(); solid = np.zeros(len(tri), bool)
for t in ring:
    near = ring[[i for _, i, _ in tree.find_range(mid[t], SURE)]]; near = near[face[near] @ face[t] > .2]; solid[t] = (tone[near] == tone[t]).all()
# The inside of the collar stands across from the roll-neck: what looks towards the neck and sees wool there is coat, whatever the bake had laid on it.
lean = mid[:, :2] - [0, .012]; wide_ = np.linalg.norm(lean, axis=1); collar = np.zeros(len(tri), bool); all_ = BVHTree.FromPolygons(co.tolist(), tri.tolist())
for t in np.where(neck_ & (mid[:, 2] < 1.41) & (wide_ > .05) & ((face[:, :2] * lean).sum(1) < -.15 * wide_))[0]:
    way_ = Vector((-lean[t, 0], -lean[t, 1], 0)).normalized(); *_, hit, far_ = all_.ray_cast(Vector(mid[t]) + Vector(face[t]) * .0006 + way_ * .0006, way_, .035); collar[t] = hit is not None and face[hit, :2] @ np.array(way_[:2]) < 0 and tone[hit] == 1
print('triangles inside the collar', collar.sum())
owner = crowds(beside, chest | neck_, [(wool | solid & (tone == 1)) & ~collar, edge & (mid[:, 2] < 1.3) | solid & (tone == 2) | collar, solid & (tone == 0)])
# A triangle between two of the other side goes over to them: what is left is a line and not a row of teeth.
for _ in range(6):
    votes = np.array([sum(1 if owner[j] == 1 else -1 if owner[j] == 2 else 0 for j, _ in beside[i]) for i in range(len(tri))]); turn = chest & (votes * np.where(owner == 1, 1, -1) < 0) & ~wool & ~edge & (owner > 0) & (owner < 3); owner[turn] = 3 - owner[turn]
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
# What lies between the lids is drawn by the page (src/face.ts), sharp from any distance. Here only the bumps go: the light broke in them.
out_ = abs(x - MID) - EYE_X; rise = z - EYE_Z
def oval(a, b, u, v, ru, rv, soft=.8): return 1 - step(np.hypot((a - u) / ru, (b - v) / rv), soft, 1.)
gone = oval(out_, rise, .0012, -.0005, .0165, .0092) * front; blend(oval(out_, rise, -.0195, .0002, .003, .0068, .5) * front, np.median(C[front & (oval(out_, rise, -.0205, .0015, .006, .009) > 0) & (light(C) > .44)], 0))   # a stray line beside the nose
# The brows take the brown of her hair, and they do not shine.
brows = front * step(rise, .0095, .012) * (1 - step(rise, .034, .038)) * (1 - step(abs(out_), .034, .038)) * step(-light(C), -.44, -.31); blend(brows, [.215, .135, .1], .62)
w = np.clip(1 - ((x - MID) / .029) ** 2, 0, 1); dz = z - 1.4035
lips = front * (1 - step(dz / np.maximum(1e-4, .0095 * w ** .7), .7, 1.1)) * (1 - step(-dz / np.maximum(1e-4, .0140 * w ** .7), .7, 1.1)) * (w > 0)
blend(lips, np.array([.70, .355, .325]) * np.clip(light(C) / .5, .5, 1.2)[..., None], .62)

# What each texel is, by its finished colour and its place. Crumbs go over to whatever lies around them.
# The coat ends at 98 cm. Below it there is only the hem of the wool, which is pale, and the trousers, which are dark.
k = kind(C); part = np.zeros((S, S), int); legs = inside & (abs(x) < .25) & (z < .935); up = inside & ~legs & (z < 1.4)
part[legs] = np.where(light(C[legs]) > .45, 2, 3); part[up & (k == 1)] = 2; part[up & ((k == 2) | (k == 4) | (k == 3) & (z < 1.33))] = 1; bare = up & (part == 0) & (who > 0); part[bare] = np.where(who[bare] == 2, 1, 2)   # no skin shows on the chest
for _ in range(3):
    votes = np.stack([around((inside & (part == i)).astype(np.float32), 3) for i in range(4)]); most = votes.argmax(0); turn = inside & (votes.max(0) > .6 * votes.sum(0)); part[turn] = most[turn]
# At the neck the pale wool runs a little into the skin beside it. Dark wool would show that as a line.
for _ in range(3): part[inside & (part == 0) & (z < 1.4) & (z > 1.2) & (around((inside & (part == 2)).astype(np.float32), 1) > 0)] = 2
# The crowds know better than the colours.
part[who == 1] = 2; part[(who == 2) & ((z > 1.) | (k != 1))] = 1; part[who == 3] = 0
trunk = inside & (abs(x) < .21) & (z > .83) & (z < 1.43); throat = trunk & (z > 1.28) & (abs(x) < .17) & ~((part == 0) & (k == 3) & (y > .03)); rough_ = trunk * step(z, 1.318, 1.332) * np.maximum(step(abs(x), .032, .046), step(y, -.01, .01)); d = edges(P, part, [trunk])
k[(k == 3) & (part == 1) | (k == 4) | (k == 2) & (part == 3)] = 2; true = np.array([0, 2, 1, 2])[part] == k; C, shaded = undress(C, P, inside, part, d, trunk, throat, true, rough_); edge_ = np.where(trunk, abs(d[:-1]).min(0), 1.)
image = bpy.data.images.new('parts', S // 2, S // 2); image.colorspace_settings.name = 'Non-Color'; image.pixels.foreach_set(sheet(d, shaded, inside, bleed).ravel()); image.filepath_raw = parts; image.file_format = 'PNG'; image.save(); bpy.data.images.remove(image)
# The bake looked up under the hem of the wool, so there the relief faces the floor and stays black. Pale trousers show that.
fold = inside & (abs(x) < .25) & (z > .84) & (z < .935) & (around((inside & (part == 2)).astype(np.float32), 9) > 0) & (around((inside & (part == 3)).astype(np.float32), 9) > 0)
def smooth_fold(px, small): m = small(fold); px[m, :3] = [.5, .5, 1]; return m
def light_fold(px, small): m = small(fold); px[m, 0] = np.maximum(px[m, 0], .75); px[m, 1] = np.maximum(px[m, 1], .85); return m
repair('NORMAL_MAP', smooth_fold); repair('SEPARATE_COLOR', light_fold); print('texels in the fold under the wool', fold.sum())
# Along an edge no bumps and no shadows of the bake: they follow its teeth. And the front of the trousers hangs straight, where the model had
# drawn it into deep folds round the fork. Its fly and its waistband stay.
def press(x, y, z): return (step(z, .58, .67) * (1 - step(z, .845, .885)) * (1 - step(y, .04, .1)) * (1 - (1 - step(abs(x - .012), .02, .03)) * step(z, .785, .8)))
pressed = np.where(inside & (abs(x) < .25), press(x, y, z), 0.); border = np.maximum(np.where(trunk, 1 - step(edge_, .002, .006), 0.), np.maximum(rough_ * (part > 0), gone))
def soften(socket, amount, value):
    image = next(l.from_node.image for l in body.active_material.node_tree.links if l.to_node.type == socket and l.from_node.type == 'TEX_IMAGE'); W = image.size[0]; at = S // W; px = np.empty(W * W * 4, np.float32); image.pixels.foreach_get(px); px = px.reshape(W, W, 4)
    on = inside.reshape(W, at, W, at).sum((1, 3)); w = (amount * inside).reshape(W, at, W, at).sum((1, 3)) / np.maximum(on, 1); w = bleed(w[..., None], on > 0, 4)[..., 0]
    for e, v in enumerate(value):
        if v is not None: px[..., e] = px[..., e] * (1 - w) + v * w
    image.pixels.foreach_set(px.ravel()); image.update(); image.pack()
# The bake had cut the painted brows and lashes into the skin like grooves. They lie on it: only their colour stays.
brow = front * oval(out_, rise, .001, .0085, .034, .024, .8)
soften('NORMAL_MAP', np.maximum(np.maximum(pressed, border), brow), (.5, .5, 1.)); soften('SEPARATE_COLOR', np.maximum(pressed, border), (.9, None, None)); soften('SEPARATE_COLOR', brow, (.95, .62, 0.)); soften('SEPARATE_COLOR', brows, (None, 1., None))
own_ = np.bincount(OF[inside], part[inside] == 3, len(tri)) / count > .5; weight = np.where(abs(co[:, 0]) < .25, press(*co.T), 0.); free = np.zeros(len(co), bool); free[tri[~own_]] = True; stays = np.zeros(same.max() + 1, bool); stays[same[free]] = True; weight[stays[same]] = 0
settled = smooth_points(co, same, tri, weight, 110)
# The model had small pits for eyes, and the light broke in them. They fill up, and the lids rise a little over the balls of the eyes.
ou, ri = abs(co[:, 0] - MID) - EYE_X, co[:, 2] - EYE_Z; ahead = (co[:, 1] < -.03) & (co[:, 2] > 1.4); socket = ahead * oval(ou, ri, .0005, 0, .0195, .0115, .5); settled = smooth_points(settled, same, tri, socket, 40)
settled[:, 1] -= ahead * .0016 * np.clip(1 - (ou / .017) ** 2 - (ri / .0095) ** 2, 0, 1); weight = np.maximum(weight, socket)
far_ = np.linalg.norm(settled - co, axis=1); print('furthest moved', co[np.argsort(-far_)[:6]].round(3).tolist()); print('points pressed', int((np.linalg.norm(settled - co, axis=1) > .0005).sum()), 'by at most', round(float(np.linalg.norm(settled - co, axis=1).max()), 4)); home = np.array(body.matrix_world.inverted())
# The light follows the new shape as well.
looks = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', looks); looks = looks.reshape(-1, 3) @ home[:3, :3]; turn = np.cross(settled[tri[:, 1]] - settled[tri[:, 0]], settled[tri[:, 2]] - settled[tri[:, 0]]); new = np.zeros((same.max() + 1, 3))
for e in range(3): np.add.at(new, same[tri[:, e]], turn)
new /= np.maximum(np.linalg.norm(new, axis=1), 1e-12)[:, None]; at_ = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', at_); share = np.clip(weight[at_] * 4, 0, 1)[:, None]; looks = looks * (1 - share) + new[same[at_]] * share; looks = looks @ np.linalg.inv(home[:3, :3]); looks /= np.linalg.norm(looks, axis=1)[:, None]
me.vertices.foreach_set('co', (settled @ home[:3, :3].T + home[:3, 3]).ravel()); me.update(); me.normals_split_custom_set(looks.tolist()); me.update()

C = bleed(C, inside)
raw = raw.reshape(S, S, 4); raw[..., :3] = np.clip(C, 0, 1); picture.pixels.foreach_set(raw.ravel()); picture.update(); picture.pack()
# Scraps of the ankles stick to the inside of the hems. A straight cut just above them leaves clean trouser legs.
bm = bmesh.new(); bm.from_mesh(me)
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=body.matrix_world.inverted() @ Vector((0, 0, .0125)), plane_no=(0, 0, 1), clear_inner=True)
bm.to_mesh(me); bm.free()
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=target, export_format='GLB', use_selection=True, export_yup=True, export_image_format='AUTO')
print('painted')
