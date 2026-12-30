# SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
# Raw generated body -> the same body without shoes, feet and hair knot, standing in metres and facing -Y.
#   blender --background --python prepare.py -- raw.glb prepared.glb
# The shoes, the feet, the ponytail and the coat skirt are built in code, because they move by themselves.
import bmesh, bpy, sys
from mathutils import Vector

source, target = sys.argv[sys.argv.index('--') + 1:]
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
def near(point):
    return min(bm.faces, key=lambda f: (f.calc_center_median() - point).length_squared)
hair = near(Vector((0, .097, 1.672))).loops[0][uv].uv.copy()

# The feet go. What is left of the hem is a flat cap with a hole for the ankle.
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < HEM], context='VERTS')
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
bm.to_mesh(body.data); bm.free()
for p in body.data.polygons: p.use_smooth = True
body.name = 'body'
print('lowest', min(v.co.z for v in body.data.vertices), 'highest', max(v.co.z for v in body.data.vertices), 'triangles', sum(len(p.vertices) - 2 for p in body.data.polygons))
bpy.ops.export_scene.gltf(filepath=target, export_format='GLB', use_selection=True, export_yup=True)
