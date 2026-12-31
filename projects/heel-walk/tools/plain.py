# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
# The second body, in a plain top: puts it back where the first one stands, lets its neck take the colour of the first one's,
# and says which texel is top (red) and which trousers (blue). The page brings the colours of both.
#   blender --background --python plain.py -- near.glb place.json first-painted.glb painted.glb parts.png
import bmesh, bpy, json, os, sys
import numpy as np
from mathutils import Vector
from mathutils.kdtree import KDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from seam import above
from texels import around, bleed, texels

source, place, first, target, parts = sys.argv[sys.argv.index('--') + 1:]
def load(path):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path)
    body = next(o for o in bpy.data.objects if o not in before and o.type == 'MESH')
    picture = next(l.from_node.image for l in body.active_material.node_tree.links if l.to_socket.name == 'Base Color')
    S = picture.size[0]; raw = np.empty(S * S * 4, np.float32); picture.pixels.foreach_get(raw); return body, picture, raw.reshape(S, S, 4)
heights = lambda P: above([None, P[..., 1], P[..., 2]])
step = lambda v, a, b: np.clip((v - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((v - a) / (b - a), 0, 1))
bpy.ops.wm.read_factory_settings(use_empty=True)

# The skin of the first body beside the seam.
other, _, old = load(first); oldP, _, there, _, _ = texels(other, len(old)); up = heights(oldP)
beside = np.argwhere(there & (up > -.002) & (up < .012) & (oldP[..., 2] > 1.3) & ((old[..., 0] - old[..., 2] > .24 * old[..., 0]) & (old[..., 0] > .3) | (old[..., 0] < .25)))   # skin or hair, not the wool below it
tree = KDTree(len(beside))
for i, (r, c) in enumerate(beside): tree.insert(oldP[r, c], i)
tree.balance(); print('texels beside the seam', len(beside)); bpy.data.objects.remove(other)

body, picture, raw = load(source); me = body.data; S = len(raw); C = raw[..., :3].astype(np.float64).copy()
me.transform(body.matrix_world); body.matrix_world.identity(); me.transform(__import__('mathutils').Matrix.Translation(Vector(json.load(open(place)))))
P, N, inside, _, _ = texels(body, S); x, y, z = P[..., 0], P[..., 1], P[..., 2]; up = heights(P)

# What each texel is: skin on the neck and the hands, the top, or the trousers below its hem.
SKIN, TOP, TROUSERS = np.array([.60, .47, .43]), np.array([.26, .41, .48]), np.array([.22, .23, .24])
kind = np.stack([((C - k) ** 2).sum(-1) for k in (SKIN, TOP, TROUSERS)]).argmin(0); part = np.where(inside, kind, 0)
part[inside & (kind == 0) & (abs(x) < .3) & (z < 1.2)] = 2; part[inside & (z < .84) & (abs(x) < .3)] = 2; part[inside & (kind == 2) & (z > 1.0)] = 1; part[inside & (up > -.004)] = 0; part[inside & (z > 1.31) & (abs(x) < .062) & (kind == 2)] = 0   # hair on the nape
part[inside & (z > 1.352) & (y > 0)] = 0   # and what carries the neck on up to the seam
for reach, where in ((3, inside),) * 4 + ((9, inside & (z > 1.25) & (abs(x) < .12)),) * 3:   # the neckline is seen from close by
    votes = np.stack([around((inside & (part == i)).astype(np.float32), reach) for i in range(3)]); most = votes.argmax(0); turn = where & (votes.max(0) > (.6 if reach < 9 else .5) * votes.sum(0)); part[turn] = most[turn]
print('skin, top, trousers', [int((inside & (part == i)).sum()) for i in range(3)])

# The skin gets the tone of the first body, and right at the seam its very colours.
# What is left of its hair at the nape becomes skin: the hair of the first body ends at the seam.
skin = inside & (part == 0) & (z > 1.2); hair = skin & ((C.sum(-1) < .9) | (C[..., 0] < C[..., 2] * 1.25)); C[hair] = np.median(C[skin & ~hair & (up > -.03)], 0); near = np.argwhere(skin); first = old[beside[:, 0], beside[:, 1], :3]; tone = np.median(first[first[:, 0] > .3], 0) / np.median(C[skin & (up > -.02)], 0)
C[inside & (part == 0)] *= tone; print('tone of the skin', tone.round(3))
for r, c in near:
    if up[r, c] < -.03: continue
    found = tree.find_n(P[r, c], 24); w = np.array([1 / (d + .001) for *_, d in found]); there = (first[[i for _, i, _ in found]] * w[:, None]).sum(0) / w.sum()
    k = step(up[r, c], -.009 if there[0] < .3 else -.03, -.001); C[r, c] = C[r, c] * (1 - k) + there * k

known = inside.copy()
for _ in range(12):
    votes = np.stack([around((known & (part == i)).astype(np.float32), 1) for i in range(3)]); grow = ~known & (votes.sum(0) > 0); part[grow] = votes.argmax(0)[grow]; known |= grow
half = np.stack([part == 1, part * 0 == 1, part == 2], -1).astype(np.float32).reshape(S // 2, 2, S // 2, 2, 3).mean((1, 3)); sheet = np.ones((S // 2, S // 2, 4), np.float32); sheet[..., :3] = np.round(half * 2) / 2
image = bpy.data.images.new('parts', S // 2, S // 2); image.colorspace_settings.name = 'Non-Color'; image.pixels.foreach_set(sheet.ravel()); image.filepath_raw = parts; image.file_format = 'PNG'; image.save(); bpy.data.images.remove(image)
line = lambda c: np.where(c <= .04045, c / 12.92, ((np.clip(c, 0, 1) + .055) / 1.055) ** 2.4)
print('middle light of top and trousers', [round(float(np.median(line(C[inside & (part == i)]) @ np.array([.2126, .7152, .0722]))), 4) for i in (1, 2)])
raw[..., :3] = np.clip(bleed(C, inside), 0, 1); picture.pixels.foreach_set(raw.ravel()); picture.update(); picture.pack()

# As in paint.py: a straight cut above the ankles leaves clean trouser legs.
bm = bmesh.new(); bm.from_mesh(me)
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=Vector((0, 0, .0125)), plane_no=(0, 0, 1), clear_inner=True)
bm.to_mesh(me); bm.free()
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=target, export_format='GLB', use_selection=True, export_yup=True, export_image_format='AUTO')
print('painted')
