# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
"""Gives the reduced dog a skeleton and weights.  blender -b --python rig_dog.py -- near.glb out.glb
The dog faces -Y and stands on z = 0. Positions are (side, forward, up) in metres."""
import bpy, sys, json
from mathutils import Vector
src, out = sys.argv[sys.argv.index('--') + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
body = next(o for o in bpy.data.objects if o.type == 'MESH')
bpy.context.view_layer.objects.active = body
for o in bpy.data.objects: o.select_set(o == body)
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
at = lambda s, f, u: Vector((s, -f, u))

J = {  # name: (parent, head, tail)
 'hips': (None, (0, -.140, .222), (0, -.090, .226)),
 'spine': ('hips', (0, -.085, .226), (0, -.030, .226)),
 'chest': ('spine', (0, -.025, .222), (0, .055, .228)),
 'neck': ('chest', (0, .062, .240), (0, .088, .282)),
 'neck2': ('neck', (0, .088, .282), (0, .108, .318)),
 'head': ('neck2', (0, .108, .318), (0, .200, .310)),
}
for s, S in ((1, 'L'), (-1, 'R')):
    J.update({
     'ear' + S: ('head', (s * .044, .112, .352), (s * .068, .110, .326)),
     'earTip' + S: ('ear' + S, (s * .068, .110, .326), (s * .072, .108, .296)),
     'scap' + S: ('chest', (s * .026, .040, .236), (s * .042, .080, .184)),
     'hum' + S: ('scap' + S, (s * .042, .080, .184), (s * .044, .046, .138)),
     'rad' + S: ('hum' + S, (s * .044, .046, .138), (s * .045, .058, .046)),
     'paw' + S: ('rad' + S, (s * .045, .058, .046), (s * .046, .072, .014)),
     'toe' + S: ('paw' + S, (s * .046, .072, .014), (s * .046, .096, .008)),
     'fem' + S: ('hips', (s * .034, -.158, .206), (s * .042, -.128, .140)),
     'tib' + S: ('fem' + S, (s * .042, -.128, .140), (s * .044, -.178, .078)),
     'met' + S: ('tib' + S, (s * .044, -.178, .078), (s * .045, -.170, .020)),
     'hoof' + S: ('met' + S, (s * .045, -.170, .020), (s * .045, -.146, .008)),
    })
tail = [(-.186, .222), (-.204, .240), (-.206, .268), (-.190, .294), (-.164, .308), (-.136, .308)]
for i in range(5):
    J[f'tail{i+1}'] = ('hips' if i == 0 else f'tail{i}', (0, *tail[i]), (0, *tail[i + 1]))

arm = bpy.data.armatures.new('dog'); rig = bpy.data.objects.new('dog', arm); bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
for n, (p, h, t) in J.items():
    b = arm.edit_bones.new(n); b.head = at(*h); b.tail = at(*t)
    if p: b.parent = arm.edit_bones[p]
bpy.ops.object.mode_set(mode='OBJECT')
skip = {'tail2', 'tail3', 'tail4', 'tail5'}
for b in arm.bones: b.use_deform = b.name not in skip and not b.name.startswith('ear')
body.select_set(True); rig.select_set(True); bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
for b in arm.bones: b.use_deform = True

names = list(J); index = {n: i for i, n in enumerate(names)}; me = body.data
groups = {g.index: g.name for g in body.vertex_groups}
W = [{groups[g.group]: g.weight for g in v.groups if g.weight > 1e-4} for v in me.vertices]
near = [[] for _ in me.vertices]
for e in me.edges: near[e.vertices[0]].append(e.vertices[1]); near[e.vertices[1]].append(e.vertices[0])
print('no weight:', sum(not w for w in W))
for _ in range(20):
    if all(W): break
    for i, w in enumerate(W):
        if not w:
            for j in near[i]:
                for k, x in W[j].items(): w[k] = w.get(k, 0) + x / len(near[i])
def ss(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
P = [(v.co.x, -v.co.y, v.co.z) for v in me.vertices]
LIMB = ('scap', 'hum', 'rad', 'paw', 'toe', 'fem', 'tib', 'met', 'hoof')
def norm(w):
    s = sum(w.values()) or 1
    return {k: x / s for k, x in w.items() if x > 1e-5}
for _ in range(7):   # soft skin
    N = []
    for i, w in enumerate(W):
        m = {k: x * .5 for k, x in w.items()}
        for j in near[i]:
            for k, x in W[j].items(): m[k] = m.get(k, 0) + .5 * x / len(near[i])
        N.append(norm(m))
    W = N
for i, w in enumerate(W):
    x, f, z = P[i]
    for k in list(w):
        if k.startswith(LIMB):
            side = 1 if k.endswith('L') else -1
            w[k] *= ss(-.004, .010, x * side)                       # nothing from the other side
            if z > .13: w[k] *= .25 + .75 * ss(.008, .032, abs(x))  # the belly stays with the trunk
    w = norm(w) or {'spine': 1}
    # The skull is stiff from the ears forward.
    a = ss(.088, .118, f + (z - .30) * .35) * ss(.262, .285, z)
    w = {k: v * (1 - a) for k, v in w.items()}; w['head'] = w.get('head', 0) + a
    e = ss(.047, .060, abs(x)) * ss(.268, .285, z) * ss(.070, .085, f) * (1 - ss(.145, .155, f))
    if e:
        S = 'L' if x > 0 else 'R'; t = ss(.335, .305, z)
        w = {k: v * (1 - e) for k, v in w.items()}; w['ear' + S] = e * (1 - t); w['earTip' + S] = e * t
    W[i] = norm(w)
for i, w in enumerate(W):   # four bones each, faded and not cut
    s = sorted(w.items(), key=lambda q: -q[1])
    fifth = s[4][1] if len(s) > 4 else 0
    W[i] = norm({k: v - fifth for k, v in s[:4]}) or {s[0][0]: 1}
for g in list(body.vertex_groups): body.vertex_groups.remove(g)
G = {n: body.vertex_groups.new(name=n) for n in names}
for i, w in enumerate(W):
    for k, v in w.items(): G[k].add([i], v, 'REPLACE')
for s in (-1, 1):   # where the eyes sit
    hit = body.ray_cast(at(s * .0268, .5, .3275), Vector((0, 1, 0)))
    print('EYE', s, [round(q, 4) for q in (hit[1].x, -hit[1].y, hit[1].z)], [round(q, 3) for q in hit[2]])
hit = body.ray_cast(at(0, .5, .3065), Vector((0, 1, 0))); print('NOSE', [round(q, 4) for q in (hit[1].x, -hit[1].y, hit[1].z)])
for u in (.255, .27, .285, .30):   # the neck, for the collar
    r = []
    for d in ((1, 0), (0, 1), (-1, 0), (0, -1)):
        c = at(0, .062 + (u - .24) * .66, u); h = body.ray_cast(c, Vector((d[0], -d[1], 0))); r.append(round((h[1] - c).length, 4) if h[0] else None)
    print('NECK', u, r)
print('AREA', round(sum(p.area for p in me.polygons), 4))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_image_format='JPEG', export_jpeg_quality=92, export_tangents=False, export_animations=False, export_yup=True, export_influence_nb=4)
