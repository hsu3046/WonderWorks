# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
# What the page has to know about the body before it draws it: the joints, and where the coat skirt hangs on the jacket.
#   blender --background --python pins.py -- rigged.glb joints.json ../src/body.json [waist]
# With `waist` it is the second body, which has no coat to open: one ring all round, added to the file that is there.
import bpy, json, os, sys
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import convex_hull_2d, intersect_line_line_2d

source, joints, target, *waist = sys.argv[sys.argv.index('--') + 1:]
COLUMNS, HEIGHT, OUT = 43, 1.012, .005
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=source)
body = max((o for o in bpy.data.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices)); me = body.data
co = np.array([body.matrix_world @ v.co for v in me.vertices]); me.calc_loop_triangles()
tris = [tuple(t.vertices) for t in me.loop_triangles]
# Arms and hands are not part of the outline.
name = [g.name for g in body.vertex_groups]
def weights(i): return {name[g.group]: g.weight for g in me.vertices[i].groups if g.weight > 1e-4}
arm = np.array([sum(w for n, w in weights(i).items() if 'Arm' in n or 'hand' in n or n.startswith(('fingers', 'tips'))) > .5 for i in range(len(co))])
trunk = [t for t in tris if not arm[list(t)].any()]
tree = BVHTree.FromPolygons([tuple(c) for c in co], trunk)

def outline(h):
    """From the left front edge of the coat round the back to the right one, as seen from the middle."""
    centre, points = Vector((0, 0, h)), []
    for a in np.radians(np.arange(0, 360, .5)):
        d = Vector((np.sin(a), -np.cos(a), 0)); hit = tree.ray_cast(centre + d * .45, -d)
        points.append((np.degrees(a), hit[0]))
    points = [(a, p) for a, p in points if p is not None]
    # The front edges stand proud of the pullover: the nearest points to the middle that reach this far forward.
    left = max((p for a, p in points if 15 < a < 50), key=lambda p: -p.y)
    right = max((p for a, p in points if 310 < a < 345), key=lambda p: -p.y)
    keep = [p for a, p in points if np.degrees(np.arctan2(left.x, -left.y)) - 1 <= a <= 361 + np.degrees(np.arctan2(right.x, -right.y))]
    keep = np.array(keep); k = np.ones(9) / 9; pad = np.pad(keep, ((4, 4), (0, 0)), 'edge')
    keep = np.stack([np.convolve(pad[:, i], k, 'valid') for i in range(3)], 1)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(keep, axis=0), axis=1))])
    at = np.linspace(0, s[-1], COLUMNS); return np.stack([np.interp(at, s, keep[:, i]) for i in range(3)], 1), s[-1]

def girdle(h, count=48):
    """All round, from the left front to the right one. A belt is stretched over the hollow of the back."""
    centre = Vector((0, 0, h)); ways = [Vector((np.sin(a), -np.cos(a), 0)) for a in np.radians(np.arange(0, 360, .5) + 12)]
    skin = np.array([tree.ray_cast(centre + d * .45, -d)[0] for d in ways])
    # One ray in a hundred meets a crumb outside the body, and a hull goes out to every one of them.
    r = np.linalg.norm(skin[:, :2], axis=1); calm = np.median(np.stack([np.roll(r, i) for i in range(-6, 7)]), 0); print('stray rays', int((abs(r - calm) > .004).sum()), 'up to', round(float(abs(r - calm).max()), 3)); skin[:, :2] *= (calm / r)[:, None]
    hull = [Vector(skin[i][:2]) for i in convex_hull_2d([Vector(p[:2]) for p in skin])]; keep = []
    for d in ways:   # as far out as the straight lines between the points that stand out
        far = max((q.length for a, b in zip(hull, hull[1:] + hull[:1]) if (q := intersect_line_line_2d(Vector((0, 0)), d.xy, a, b))), default=0); keep.append((d.x * far, d.y * far, h))
    keep = np.array(keep); k = np.ones(15) / 15; pad = np.pad(keep, ((7, 7), (0, 0)), 'wrap')
    keep = np.stack([np.convolve(pad[:, i], k, 'valid') for i in range(3)], 1); loop = np.vstack([keep, keep[:1]]); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(loop, axis=0), axis=1))])
    at = np.arange(count) / count * s[-1]; return np.stack([np.interp(at, s, loop[:, i]) for i in range(3)], 1), s[-1]

pins = []
ring, length = girdle(HEIGHT) if waist else outline(HEIGHT)
for drop in (0, .028):   # the first two rows of the cloth lie on the jacket
    h = HEIGHT - drop
    if waist: ring, length = girdle(h)
    ring[:, 2] = h; print('outline at', h, 'is', round(length, 3), 'm; ends', ring[0].round(3), ring[-1].round(3))
    along = np.roll(ring, -1, 0) - np.roll(ring, 1, 0) if waist else np.gradient(ring, axis=0); normal = np.stack([-along[:, 1], along[:, 0], along[:, 2] * 0], 1); normal /= np.linalg.norm(normal, axis=1)[:, None]
    if (normal * (ring - [0, 0, h])).sum() < 0: normal = -normal
    for p, n in zip(ring, normal):
        near, _, face, _ = tree.find_nearest(Vector(p)); t = trunk[face]
        d = np.array([1 / (np.linalg.norm(co[i] - np.array(near)) + 1e-4) for i in t]); d /= d.sum(); w = {}
        for i, k in zip(t, d):
            for bone, share in weights(i).items(): w[bone] = w.get(bone, 0) + share * k
        best = sorted(w.items(), key=lambda e: -e[1])[:4]; total = sum(k for _, k in best)
        q = p + n * OUT
        pins.append({'p': [round(float(q[0]), 5), round(float(q[2]), 5), round(float(-q[1]), 5)], 'n': [round(float(n[0]), 4), 0, round(float(-n[1]), 4)],
                     'w': [[b, round(float(k / total), 4)] for b, k in best]})

if waist:
    data = json.load(open(target)); data['waist'] = pins; json.dump(data, open(target, 'w'), separators=(',', ':')); print('added a waist of', len(pins), 'pins'); sys.exit()
J = json.load(open(joints)); axes = lambda p: [p[0], p[2], -p[1]]
rest = {}
for n, p in list(J['joints'].items()) + [(e['name'], e['head']) for e in J['extra']] :
    rest[n] = axes(p)
    if n.endswith('L') and n[:-1] + 'R' not in rest: rest[n[:-1] + 'R'] = axes([-p[0], p[1], p[2]])
rest = {n: [round(v, 5) + 0. for v in p] for n, p in rest.items()}
# The waist of the second body stays until that one is made again.
waist = json.load(open(target)).get('waist') if os.path.exists(target) else None
json.dump({'joints': rest, 'columns': COLUMNS, 'pins': pins, **({'waist': waist} if waist else {})}, open(target, 'w'), separators=(',', ':'))
print('wrote', target, len(pins), 'pins; bones used', sorted({b for q in pins for b, _ in q['w']}))
