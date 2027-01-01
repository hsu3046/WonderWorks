# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
# Raw generated body -> the same body without shoes, feet and hair knot, standing in metres and facing -Y.
#   blender --background --python prepare.py -- raw.glb prepared.glb [place.json]
# The shoes, the feet, the ponytail and the coat skirt are built in code, because they move by themselves.
# With place.json this is the second body, the one without a coat. The head of the first one goes on it, so its own is cut off a little
# above the seam. The next tool moves whatever it gets to the middle; the file says how far, so that both bodies end up in one place.
import bmesh, bpy, json, os, sys
from math import atan2, cos, pi, radians, sin
from mathutils import Vector
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from seam import above

source, target, *second = sys.argv[sys.argv.index('--') + 1:]
HEIGHT, HEM, CROTCH, LONGER = 1.74, .1825, .78, 1.06
KNOT, KNOT_R = Vector((0, .1273, 1.5718)), .0545

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=source)
body = next(o for o in bpy.data.objects if o.type == 'MESH')
bpy.context.view_layer.objects.active = body; body.select_set(True)
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.customdata_custom_splitnormals_clear(); bpy.ops.object.mode_set(mode='OBJECT')

bm = bmesh.new(); bm.from_mesh(body.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
for v in bm.verts: v.co = Vector((v.co.y, -v.co.x, v.co.z))
low, high = min(v.co.z for v in bm.verts), max(v.co.z for v in bm.verts)
middle = (min(v.co.x for v in bm.verts) + max(v.co.x for v in bm.verts)) / 2
for v in bm.verts: v.co = Vector((v.co.x - middle, v.co.y, v.co.z - low)) * (HEIGHT / (high - low))

uv = bm.loops.layers.uv.active
# Both came from pictures of one figure. In the second the middle of the box lies this much further back, and from the waist up it leaned
# further forward.
BEHIND, LEAN = .0155, .013
def near(point):
    return min(bm.faces, key=lambda f: (f.calc_center_median() - point).length_squared)
hair = near(Vector((0, .097, 1.672))).loops[0][uv].uv.copy()

# The feet go. What is left of the hem is a flat cap with a hole for the ankle.
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < HEM], context='VERTS')
if not second:
    # The knot goes, and the back of the head is closed again under the ponytail.
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if (v.co - KNOT).length < KNOT_R and v.co.y > .076], context='VERTS')
    rim = [e for e in bm.edges if e.is_boundary and e.verts[0].co.z > 1.4]
    print('knot rim', len(rim), 'edges')
    made = bmesh.ops.holes_fill(bm, edges=rim, sides=0)['faces']
    made = bmesh.ops.triangulate(bm, faces=made)['faces']
    for _ in range(3):
        inside = list({e for f in made if f.is_valid for e in f.edges if not e.is_boundary and e.calc_length() > .006})
        bmesh.ops.subdivide_edges(bm, edges=inside, cuts=1, use_grid_fill=True)
        made = [f for f in bm.faces if (f.calc_center_median() - KNOT).length < KNOT_R + .03 and all((v.co - KNOT).length < KNOT_R + .004 for v in f.verts)]
    patch = [v for v in {v for f in made for v in f.verts}]
    for _ in range(60): bmesh.ops.smooth_vert(bm, verts=patch, factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    for f in bm.faces:
        if all((v.co - KNOT).length < KNOT_R + .003 and v.co.y > .07 for v in f.verts):
            for loop in f.loops: loop[uv].uv = hair
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

# Slightly longer legs, as in the chosen picture. The change fades out over the hips.
def taller(z):
    if z < CROTCH: return z * LONGER
    u = min(1, (z - CROTCH) / .12)
    return CROTCH * LONGER + (z - CROTCH) + (LONGER - 1) * .12 * (u - u * u / 2)
for v in bm.verts: v.co.z = taller(v.co.z)
if second:
    floor = min(v.co.z for v in bm.verts)
    for v in bm.verts:
        v.co.z -= floor; u = max(0, min(1, (v.co.z - .95) / .25)); v.co.y += BEHIND + LEAN * u * u * (3 - 2 * u)
    # Its knot lay low on the neck, and behind that the model has no neck at all. The knot goes, the neckline is cut straight there, and the
    # neck is carried round from both sides.
    AXIS, SIDE, LINE, ROWS = Vector((0, .015)), radians(138), 1.342, [1.318 + .006 * i for i in range(20)]
    way = lambda a: Vector((sin(a), -cos(a), 0)); behind = lambda p: abs(atan2(p.x - AXIS.x, -(p.y - AXIS.y)))
    shell = BVHTree.FromBMesh(bm); radius = lambda a, z: (shell.ray_cast(Vector((*AXIS, z)) + way(a) * .2, -way(a), .2)[0].xy - AXIS).length
    # Inside the neckline the cloth is in the way of the measurement. There the neck goes on getting wider as it did above.
    def side(a): seen = [radius(a, z) for z in ROWS]; bare = next(i for i, z in enumerate(ROWS) if z > LINE + .008); return [min(r, seen[bare] + .7 * max(0, ROWS[bare] - z)) for r, z in zip(seen, ROWS)]
    # It goes on under both sides, so that no gap is left.
    left, right = side(SIDE), side(-SIDE); under = {k: [side(-e * (SIDE - radians(d))) for e in (-1, 1)] for k, d in ((-1, 5), (-2, 10))}; print('neck beside the knot, mm', [round(r * 1000) for r in left], [round(r * 1000) for r in right])
    skin = near(Vector((*(AXIS + way(radians(100)).xy * radius(radians(100), 1.36)), 1.36))).loops[0][uv].uv.copy()
    there = lambda p: p.z > 1.3 and (p.xy - AXIS).length < .2 and behind(p) > SIDE
    faces = [f for f in bm.faces if there(f.calc_center_median()) or all(there(v.co) for v in f.verts)]
    bmesh.ops.bisect_plane(bm, geom=list({*faces, *(e for f in faces for e in f.edges), *(v for f in faces for v in f.verts)}), plane_co=(0, 0, LINE), plane_no=(0, 0, 1))
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().z > LINE and there(f.calc_center_median())], context='FACES')
    grid = []
    for i, z in enumerate(ROWS):
        grid.append([])
        for k in range(-2, 19):
            u = max(0, min(1, k / 16)); beyond = min(k, 16 - k); a = SIDE + (2 * pi - 2 * SIDE) * u + radians(5) * (min(0, k) + max(0, k - 16))
            r = under[beyond][k > 16][i] - .0009 if beyond < 0 else left[i] * (1 - u) + right[i] * u; p = way(a) * r; grid[-1].append(bm.verts.new((AXIS.x + p.x, AXIS.y + p.y, z)))
    for i in range(1, len(grid)):
        for k in range(1, 21):
            f = bm.faces.new((grid[i - 1][k - 1], grid[i - 1][k], grid[i][k], grid[i][k - 1]))
            for loop in f.loops: loop[uv].uv = skin
    # What is above the seam goes. The chin hangs almost as low.
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z > 1.3 and (above(v.co) > .03 or v.co.z > 1.335 and not -.058 < v.co.y < .115)], context='VERTS')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    low, high = [Vector([f(v.co[i] for v in bm.verts) for i in range(3)]) for f in (min, max)]
    json.dump([(low.x + high.x) / 2, (low.y + high.y) / 2, low.z], open(second[0], 'w'))
bm.to_mesh(body.data); bm.free()
for p in body.data.polygons: p.use_smooth = True
body.name = 'body'
print('lowest', min(v.co.z for v in body.data.vertices), 'highest', max(v.co.z for v in body.data.vertices), 'triangles', sum(len(p.vertices) - 2 for p in body.data.polygons))
bpy.ops.export_scene.gltf(filepath=target, export_format='GLB', use_selection=True, export_yup=True)
